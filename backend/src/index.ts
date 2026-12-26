import dotenv from "dotenv";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { Resvg } from "@resvg/resvg-js";
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
  randomUUID,
} from "node:crypto";
import { promisify } from "node:util";
import { createPostgresStore } from "./db/store.js";
import { migrate } from "./db/migrate.js";
import { createCertificatePdfFromArtwork, createCertificateSvg } from "./certificates.js";
import { sendStaffInvitationEmail } from "./email/brevo.js";

// Load backend-specific configuration first, then use the repository root as fallback.
dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const scrypt = promisify(scryptCallback);
const { Pool } = pg;
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Set it in backend/.env or the repository root .env.");
}
const databaseHost = new URL(process.env.DATABASE_URL).hostname;
const databaseSsl = process.env.DATABASE_SSL === "true" || databaseHost.endsWith(".render.com");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.DB_POOL_MAX || 10),
  connectionTimeoutMillis: 5000,
  ...(databaseSsl ? { ssl: { rejectUnauthorized: true } } : {}),
});
const store = createPostgresStore(pool);
const port = Number(process.env.PORT || process.env.API_PORT || 3001);
const allowedOrigin = process.env.APP_ORIGIN || `http://localhost:3000`;
const cookieName = "weblox_session";
const sessionTtl = 1000 * 60 * 60 * 24 * 7;
const cookieSecure = process.env.NODE_ENV === "production" ? "; Secure" : "";

function send(res, status, data, headers = {}) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(data));
}

function sendImage(res, image) {
  if (image.cloudinaryUrl) {
    res.writeHead(302, {
      location: image.cloudinaryUrl,
      "cache-control": "public, max-age=3600",
      "x-content-type-options": "nosniff",
    });
    return res.end();
  }
  res.writeHead(200, {
    "content-type": image.contentType,
    "content-length": image.content.length,
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  });
  res.end(image.content);
}

function getCloudinaryCredentials() {
  const cloudinaryUrl = process.env.CLOUDINARY_URL?.trim();
  if (cloudinaryUrl) {
    try {
      const parsed = new URL(cloudinaryUrl);
      if (parsed.protocol === "cloudinary:") {
        return {
          cloudName: parsed.hostname,
          apiKey: decodeURIComponent(parsed.username),
          apiSecret: decodeURIComponent(parsed.password),
        };
      }
    } catch {
      return null;
    }
  }

  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

function cloudinarySignature(params, apiSecret) {
  const value = Object.entries(params)
    .filter(([, item]) => item !== undefined && item !== null && item !== "")
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, item]) => `${key}=${item}`)
    .join("&");
  return createHash("sha1").update(`${value}${apiSecret}`).digest("hex");
}

async function uploadCloudinaryMedia({ id, content, contentType, originalName }) {
  const credentials = getCloudinaryCredentials();
  if (!credentials) return null;

  const resourceType = contentType.startsWith("image/") ? "image" : "raw";
  const folder = process.env.CLOUDINARY_FOLDER?.trim() || "weblox";
  const timestamp = Math.floor(Date.now() / 1000);
  const extension = contentType === "application/pdf" ? "pdf"
    : contentType === "application/msword" ? "doc"
      : contentType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ? "docx" : "";
  const publicId = resourceType === "raw" ? `${id}.${extension}` : id;
  const params = { folder, public_id: publicId, timestamp };
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(content)], { type: contentType }), originalName);
  form.append("api_key", credentials.apiKey);
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("timestamp", String(timestamp));
  form.append("signature", cloudinarySignature(params, credentials.apiSecret));

  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(credentials.cloudName)}/${resourceType}/upload`, {
      method: "POST",
      body: form,
    });
    const result = await response.json() as Record<string, any>;
    if (!response.ok || typeof result.secure_url !== "string" || typeof result.public_id !== "string")
      throw new Error("Cloudinary rejected the upload.");
    const secureUrl = new URL(result.secure_url);
    if (secureUrl.protocol !== "https:" || secureUrl.hostname !== "res.cloudinary.com")
      throw new Error("Cloudinary returned an invalid media URL.");
    return { url: secureUrl.href, publicId: result.public_id, resourceType };
  } catch {
    throw new Error("The file could not be saved to Cloudinary. Check the server settings and try again.");
  }
}

async function deleteCloudinaryMedia({ publicId, resourceType }) {
  const credentials = getCloudinaryCredentials();
  if (!credentials || !publicId || !["image", "raw"].includes(resourceType)) return;

  const timestamp = Math.floor(Date.now() / 1000);
  const params = { invalidate: true, public_id: publicId, timestamp };
  const form = new FormData();
  form.append("api_key", credentials.apiKey);
  form.append("invalidate", "true");
  form.append("public_id", publicId);
  form.append("timestamp", String(timestamp));
  form.append("signature", cloudinarySignature(params, credentials.apiSecret));
  try {
    await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(credentials.cloudName)}/${resourceType}/destroy`, {
      method: "POST",
      body: form,
    });
  } catch {
    // The local copy is authoritative if Cloudinary cleanup is temporarily unavailable.
  }
}

function sendCertificatePdf(res, certificate) {
  res.writeHead(200, {
    "content-type": "application/pdf",
    "content-length": certificate.pdf.length,
    "content-disposition": `attachment; filename="${certificate.credentialId}.pdf"`,
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(certificate.pdf);
}

function readBody(req, maxBytes = 16_384): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) reject(new Error("Request body is too large"));
    });
    req.on("end", () => {
      try {
    resolve(JSON.parse(raw || "{}"));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim().split("=").map(decodeURIComponent))
      .filter((pair) => pair.length === 2),
  );
}

async function passwordRecord(password, salt = randomBytes(16)) {
  const hash = await scrypt(password, salt, 64) as Buffer;
  return { salt: Buffer.from(salt).toString("hex"), hash: Buffer.from(hash).toString("hex") };
}

function publicAccount(account) {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    profilePhotoUrl: account.profilePhotoUrl || "",
    accountType: account.accountType || account.account_type || (account.role === "admin" ? "admin" : "staff"),
  };
}

async function currentSession(req) {
  const token = parseCookies(req.headers.cookie)[cookieName];
  if (!token) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const account = await store.findSession(tokenHash);
  return account ? { token, tokenHash, account } : null;
}

function reportDateInZone(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.REPORT_TIME_ZONE || 'Africa/Lagos' }).format(date);
}

function reportTimeInZone(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: process.env.REPORT_TIME_ZONE || 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.hour}:${values.minute}`;
}

async function getMarketingSetting(key, fallback) {
  const { rows } = await pool.query("SELECT setting_value FROM marketing_settings WHERE setting_key=$1", [key]);
  return rows[0]?.setting_value ?? fallback;
}

function isFridayEveningInZone(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: process.env.REPORT_TIME_ZONE || 'Africa/Lagos', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return value.weekday === 'Fri' && (Number(value.hour) > 18 || (Number(value.hour) === 18 && Number(value.minute) >= 30));
}

async function runScheduledWeeklyReport() {
  if (!isFridayEveningInZone()) return;
  const reportDate = reportDateInZone();
  if (await store.hasScheduledReport(reportDate)) return;
  const { people, attendance, checkins } = await store.getWeeklyReportData();
  const lines = [`Weekly attendance and check-in summary for the week ending ${reportDate}.`, ''];
  for (const person of people) {
    const personAttendance = attendance.filter((row) => row.accountId === person.id);
    const personCheckins = checkins.filter((row) => row.accountId === person.id);
    if (person.accountType === 'staff') {
      const clockedIn = personAttendance.filter((row) => row.clockInAt).length;
      lines.push(`${person.name} (${person.role}) — attendance: ${clockedIn} day(s) recorded out of 5; ${personAttendance.filter((row) => row.clockOutAt).length} clock-outs recorded.`);
    } else {
      lines.push(`${person.name} (Intern) — check-ins: ${personCheckins.filter((row) => row.morning).length} morning and ${personCheckins.filter((row) => row.evening).length} evening updates recorded.`);
    }
  }
  const result = await store.sendWorkspaceMessage({
    type: 'weekly_report', subject: `Weekly team report · ${reportDate}`, body: lines.join('\n'),
    sender: { name: 'webloxel Weekly Reports', email: '' }, recipientIds: people.map((person) => person.id), reportDate,
  });
  return result;
}

setInterval(() => runScheduledWeeklyReport().catch((error) => console.error('Scheduled weekly report failed:', error)), 60_000).unref();

async function runMissingDailyReportReminders() {
  const date = reportDateInZone();
  const preferences = await getMarketingSetting('notification_preferences', { reportReminders: true });
  if (preferences?.reportReminders === false) return;
  const workingDays = await getMarketingSetting('working_days', [1, 2, 3, 4, 5]);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  if (!Array.isArray(workingDays) || !workingDays.includes(weekday)) return;
  const deadline = await getMarketingSetting('report_deadline', '17:00');
  if (reportTimeInZone() < String(deadline)) return;
  await pool.query(`
    INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id)
    SELECT recipient.id,'daily_report_missing',
      CASE WHEN recipient.id=marketer.id THEN 'Daily report is overdue' ELSE 'Missing daily report' END,
      CASE WHEN recipient.id=marketer.id THEN 'Your report for '||$1||' has not been submitted.' ELSE marketer.name||' has not submitted a report for '||$1||'.' END,
      'daily_report',$1||':'||marketer.id
    FROM accounts marketer
    CROSS JOIN LATERAL (
      SELECT id FROM accounts
      WHERE active=true AND (id=marketer.id OR account_type IN ('marketing_lead','admin','master_admin'))
    ) recipient
    WHERE marketer.active=true AND marketer.account_type='marketer'
      AND NOT EXISTS (SELECT 1 FROM marketing_daily_reports r WHERE r.owner_id=marketer.id AND r.report_date=$1::date)
    ON CONFLICT (recipient_id,kind,entity_id) WHERE kind='daily_report_missing' DO NOTHING
  `, [date]);
  if (preferences?.performanceAlerts !== false) {
    await pool.query(`INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id)
      SELECT a.id,'departmental_performance_alert','Daily reporting is incomplete',
        (SELECT count(*)::text FROM accounts m WHERE m.active=true AND m.account_type='marketer'
          AND NOT EXISTS(SELECT 1 FROM marketing_daily_reports r WHERE r.owner_id=m.id AND r.report_date=$1::date))
        ||' marketer report(s) are still missing for '||$1||'.','daily_report',$1
      FROM accounts a WHERE a.active=true AND a.account_type IN ('marketing_lead','admin','master_admin')
        AND EXISTS(SELECT 1 FROM accounts m WHERE m.active=true AND m.account_type='marketer'
          AND NOT EXISTS(SELECT 1 FROM marketing_daily_reports r WHERE r.owner_id=m.id AND r.report_date=$1::date))
      ON CONFLICT(recipient_id,kind,entity_id) WHERE kind IN ('followup_approaching','followup_overdue','weekly_report_deadline','departmental_performance_alert') DO NOTHING`, [date]);
  }
}
setInterval(() => runMissingDailyReportReminders().catch((error) => console.error('Daily report reminder failed:', error)), 60_000).unref();

async function runMarketingFollowupReminders() {
  const preferences = await getMarketingSetting('notification_preferences', { followupReminders: true });
  if (preferences?.followupReminders === false) return;
  await pool.query(`INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id)
    SELECT f.owner_id,'followup_approaching','Follow-up coming up',
      l.lead_code||' - '||l.business_name||' follow-up is due at '||to_char(f.due_at AT TIME ZONE $1,'YYYY-MM-DD HH24:MI')||'.',
      'followup',f.id::text
    FROM marketing_followups f JOIN marketing_leads l ON l.id=f.lead_id
    WHERE f.state='Scheduled' AND f.due_at>now() AND f.due_at<=now()+interval '2 hours'
    ON CONFLICT(recipient_id,kind,entity_id) WHERE kind IN ('followup_approaching','followup_overdue','weekly_report_deadline','departmental_performance_alert') DO NOTHING`, [process.env.REPORT_TIME_ZONE || 'Africa/Lagos']);
  await pool.query(`INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id)
    SELECT recipient.id,'followup_overdue',
      CASE WHEN recipient.id=f.owner_id THEN 'Follow-up overdue' ELSE 'Team follow-up overdue' END,
      l.lead_code||' - '||l.business_name||' follow-up for '||owner.name||' is overdue since '||to_char(f.due_at AT TIME ZONE $1,'YYYY-MM-DD HH24:MI')||'.',
      'followup',f.id::text
    FROM marketing_followups f JOIN marketing_leads l ON l.id=f.lead_id JOIN accounts owner ON owner.id=f.owner_id
    CROSS JOIN LATERAL (SELECT id FROM accounts a WHERE a.active=true
      AND (a.id=f.owner_id OR a.account_type IN ('marketing_lead','admin','master_admin'))) recipient
    WHERE f.state='Scheduled' AND f.due_at<now()
    ON CONFLICT(recipient_id,kind,entity_id) WHERE kind IN ('followup_approaching','followup_overdue','weekly_report_deadline','departmental_performance_alert') DO NOTHING`, [process.env.REPORT_TIME_ZONE || 'Africa/Lagos']);
}
setInterval(() => runMarketingFollowupReminders().catch((error) => console.error('Follow-up reminder failed:', error)), 60_000).unref();

async function runWeeklyReportReminders() {
  const preferences = await getMarketingSetting('notification_preferences', { weeklyReportReminders: true });
  if (preferences?.weeklyReportReminders === false || await getMarketingSetting('reporting_period', 'daily_and_weekly') === 'daily') return;
  const date=reportDateInZone();const weekday=new Date(`${date}T00:00:00Z`).getUTCDay();
  if(weekday!==5)return;
  const deadline=String(await getMarketingSetting('weekly_report_deadline','18:00'));
  if(reportTimeInZone()<deadline)return;
  const monday=new Date(`${date}T00:00:00Z`);monday.setUTCDate(monday.getUTCDate()-4);const weekStart=monday.toISOString().slice(0,10);
  await pool.query(`INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id)
    SELECT a.id,'weekly_report_deadline',
      CASE WHEN a.account_type='marketing_lead' THEN 'Weekly department report is due' ELSE 'Weekly department report missing' END,
      CASE WHEN a.account_type='marketing_lead' THEN 'Submit the department report for the week beginning '||$1||'.' ELSE 'The Marketing Team Lead has not submitted the weekly report beginning '||$1||'.' END,
      'weekly_report',$1
    FROM accounts a WHERE a.active=true AND a.account_type IN ('marketing_lead','admin','master_admin')
      AND NOT EXISTS(SELECT 1 FROM marketing_weekly_reports w WHERE w.team_lead_id=a.id AND w.week_start=$1::date)
    ON CONFLICT(recipient_id,kind,entity_id) WHERE kind IN ('followup_approaching','followup_overdue','weekly_report_deadline','departmental_performance_alert') DO NOTHING`,[weekStart]);
}
setInterval(() => runWeeklyReportReminders().catch((error) => console.error('Weekly report reminder failed:', error)), 60_000).unref();

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isAdministrator(account) {
  return account?.accountType === "admin" || account?.accountType === "master_admin";
}

function isMarketingUser(account) {
  return ["marketing_lead", "marketer"].includes(account?.accountType);
}

function canViewMarketingDepartment(account) {
  return isAdministrator(account) || account?.accountType === "marketing_lead";
}

function cleanText(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function safeWebUrl(value) {
  const text = cleanText(value, 2048);
  if (!text) return "";
  try {
    const url = new URL(text);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

function cleanStringList(value, maxItems = 40, maxLength = 60) {
  const values = Array.isArray(value) ? value : String(value ?? "").split(",");
  return [...new Set(values.map((item) => cleanText(item, maxLength)).filter(Boolean))].slice(0, maxItems);
}

function cleanPortfolio(body, account) {
  const experience = Array.isArray(body.experience) ? body.experience : [];
  const education = Array.isArray(body.education) ? body.education : [];
  const projects = Array.isArray(body.projects) ? body.projects : [];
  const metrics = Array.isArray(body.metrics) ? body.metrics : [];
  const repositories = Array.isArray(body.repositories) ? body.repositories : [];
  const testimonials = Array.isArray(body.testimonials) ? body.testimonials : Array.isArray(body.recommendations) ? body.recommendations : [];
  const social = body.socialLinks && typeof body.socialLinks === "object" ? body.socialLinks : {};
  const email = cleanText(body.contactEmail, 254).toLowerCase();
  const accentColor = /^#[0-9a-f]{6}$/i.test(body.accentColor) ? body.accentColor : "#a259ff";
  return {
    name: cleanText(body.name, 120) || account.name,
    title: cleanText(body.title, 120),
    photoUrl: safeWebUrl(body.photoUrl),
    location: cleanText(body.location, 100),
    availability: cleanText(body.availability, 120),
    cvUrl: safeWebUrl(body.cvUrl),
    biography: cleanText(body.biography, 3000),
    skills: cleanStringList(body.skills),
    metrics: metrics.slice(0, 8).map((item) => ({
      id: cleanText(item?.id, 80) || randomUUID(),
      value: cleanText(item?.value, 50),
      label: cleanText(item?.label, 80),
      detail: cleanText(item?.detail, 100),
    })).filter((item) => item.value && item.label),
    experience: experience.slice(0, 30).map((item) => ({
      id: cleanText(item?.id, 80) || randomUUID(),
      title: cleanText(item?.title, 120),
      organization: cleanText(item?.organization, 120),
      location: cleanText(item?.location, 100),
      startDate: cleanText(item?.startDate, 30),
      endDate: cleanText(item?.endDate, 30),
      description: cleanText(item?.description, 1500),
      technologies: cleanStringList(item?.technologies, 15, 50),
    })).filter((item) => item.title || item.organization),
    education: education.slice(0, 30).map((item) => ({
      id: cleanText(item?.id, 80) || randomUUID(),
      qualification: cleanText(item?.qualification, 120),
      institution: cleanText(item?.institution, 120),
      location: cleanText(item?.location, 100),
      startDate: cleanText(item?.startDate, 30),
      endDate: cleanText(item?.endDate, 30),
      description: cleanText(item?.description, 1000),
    })).filter((item) => item.qualification || item.institution),
    socialLinks: {
      linkedin: safeWebUrl(social.linkedin),
      github: safeWebUrl(social.github),
      website: safeWebUrl(social.website),
      instagram: safeWebUrl(social.instagram),
    },
    contactEmail: validEmail(email) ? email : "",
    projects: projects.slice(0, 40).map((item) => ({
      id: cleanText(item?.id, 80) || randomUUID(),
      title: cleanText(item?.title, 120),
      description: cleanText(item?.description, 2000),
      imageUrl: safeWebUrl(item?.imageUrl),
      technologies: cleanStringList(item?.technologies, 30, 50),
      liveUrl: safeWebUrl(item?.liveUrl),
      sourceUrl: safeWebUrl(item?.sourceUrl),
      startDate: cleanText(item?.startDate, 30),
      endDate: cleanText(item?.endDate, 30),
      featured: item?.featured === true,
      category: cleanText(item?.category, 60),
    })).filter((item) => item.title || item.description),
    repositories: repositories.slice(0, 30).map((item) => ({
      id: cleanText(item?.id, 80) || randomUUID(),
      name: cleanText(item?.name, 120),
      description: cleanText(item?.description, 600),
      language: cleanText(item?.language, 50),
      url: safeWebUrl(item?.url),
      stars: cleanText(item?.stars, 30),
    })).filter((item) => item.name || item.description),
    testimonials: testimonials.slice(0, 20).map((item) => ({
      id: cleanText(item?.id, 80) || randomUUID(),
      quote: cleanText(typeof item === "string" ? item : item?.quote || item?.recommendation || item?.text, 1000),
      name: cleanText(item?.name || item?.author, 120),
      title: cleanText(item?.title, 120),
      organization: cleanText(item?.organization, 120),
    })).filter((item) => item.quote),
    layout: body.layout === "cards" ? "cards" : "editorial",
    accentColor,
  };
}

async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && origin !== allowedOrigin)
    return send(res, 403, { error: "Origin not allowed" });
  res.setHeader("access-control-allow-origin", allowedOrigin);
  res.setHeader("access-control-allow-credentials", "true");
  res.setHeader("vary", "Origin");
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
      "access-control-allow-headers": "content-type",
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && url.pathname === "/api/health")
    return send(res, 200, { status: "ok", database: "connected" });

  if (url.pathname.startsWith("/api/marketing/")) {
    const current = await currentSession(req);
    if (!current || (!isMarketingUser(current.account) && !isAdministrator(current.account)))
      return send(res, 403, { error: "Marketing workspace access is required." });
    const actor = current.account;
    const department = canViewMarketingDepartment(actor);
    const scopeSql = department ? "" : " AND owner_id = $1";
    const scopeArgs = department ? [] : [actor.id];

    if (url.pathname === "/api/marketing/attendance") {
      const attendanceDate = reportDateInZone();
      if (req.method === "GET") {
        const [attendance, recent, team, teamHistory] = await Promise.all([
          store.getAttendance(actor.id, attendanceDate),
          store.getAttendanceHistory(actor.id, 14),
          department ? store.getMarketingAttendance(attendanceDate) : Promise.resolve([]),
          department ? store.getMarketingAttendanceHistory(180) : Promise.resolve([]),
        ]);
        return send(res, 200, { date: attendanceDate, attendance, recent, team, teamHistory });
      }
      if (req.method === "POST") {
        const body = await readBody(req);
        if (!["clock_in", "clock_out"].includes(body.action)) return send(res, 400, { error: "Choose clock in or clock out." });
        const result = await store.recordAttendance(actor.id, body.action, attendanceDate);
        if (result.error) return send(res, 409, { error: result.error });
        await pool.query(
          "INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,$2,'attendance',$3,$4::jsonb)",
          [actor.id, body.action, actor.id, JSON.stringify({ attendanceDate, attendance: result.attendance })],
        );
        return send(res, 200, { attendance: result.attendance });
      }
      return send(res, 405, { error: "Method not allowed." });
    }

    if (req.method === "GET" && url.pathname === "/api/marketing/leads") {
      const { rows } = await pool.query(`SELECT l.*, a.name AS "ownerName", (l.attribution_expires_at<=now() AND l.status NOT IN ('Won','Lost','Rejected')) AS "attributionExpired" FROM marketing_leads l JOIN accounts a ON a.id=l.owner_id WHERE true${scopeSql} ORDER BY l.created_at DESC`, scopeArgs);
      return send(res, 200, { leads: rows });
    }
    if (req.method === "POST" && url.pathname === "/api/marketing/leads") {
      const body = await readBody(req);
      const businessName = cleanText(body.businessName, 180);
      const service = cleanText(body.service, 180);
      if (!businessName || !service) return send(res, 400, { error: "Business name and service of interest are required." });
      const email = cleanText(body.email, 254).toLowerCase();
      const phone = cleanText(body.phone, 50);
      const website = safeWebUrl(body.website);
      const socialUrl = safeWebUrl(body.socialUrl);
      const websiteDomain = website ? new URL(website).hostname.toLowerCase().replace(/^www\./, "") : "";
      const estimatedValue = body.estimatedValue == null || body.estimatedValue === "" ? null : Number(body.estimatedValue);
      if (estimatedValue !== null && (!Number.isFinite(estimatedValue) || estimatedValue < 0)) return send(res,400,{error:"Estimated value must be a non-negative amount."});
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(7192384)");
        const settings = await client.query("SELECT setting_key,setting_value FROM marketing_settings WHERE setting_key IN ('attribution_validity_days','lead_approval_required')");
        const settingValues = Object.fromEntries(settings.rows.map((row) => [row.setting_key, row.setting_value]));
        const attributionDays = Math.max(1, Math.min(3650, Number(settingValues.attribution_validity_days ?? 90)));
        const approvalRequired = settingValues.lead_approval_required !== false;
        const { rows: matches } = await client.query(`SELECT lead_code, business_name FROM marketing_leads WHERE (lower(business_name)=lower($1) OR ($2<>'' AND lower(email)=$2) OR ($3<>'' AND phone=$3) OR ($4<>'' AND lower(split_part(regexp_replace(website,'^https?://(www\\.)?','','i'),'/',1))=$4) OR ($5<>'' AND lower(social_url)=$5)) ORDER BY created_at LIMIT 4`, [businessName,email,phone,websiteDomain,socialUrl]);
        const { rows } = await client.query(`INSERT INTO marketing_leads (owner_id,business_name,contact_name,email,phone,website,social_url,country,location,service,opportunity,estimated_value,source,notes,status,attribution_started_at,attribution_expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,CASE WHEN $15 THEN 'Pending Verification' ELSE 'Approved' END,now(),now()+($16::int*interval '1 day')) RETURNING *`, [actor.id,businessName,cleanText(body.contactName,160),email,phone,website,socialUrl,cleanText(body.country,100),cleanText(body.location,140),service,cleanText(body.opportunity,4000),estimatedValue,cleanText(body.source,120),cleanText(body.notes,4000),approvalRequired,attributionDays]);
        const lead = rows[0];
        const leadCode = `WEB-LEAD-${String(lead.id).padStart(6,"0")}`;
        await client.query("UPDATE marketing_leads SET lead_code=$2 WHERE id=$1",[lead.id,leadCode]);
        await client.query("INSERT INTO marketing_lead_history (lead_id,actor_id,action,to_status,note) VALUES ($1,$2,$3,$4,$5)",[lead.id,actor.id,approvalRequired?'registered':'registered_auto_approved',approvalRequired?'Pending Verification':'Approved',matches.length ? `Potential duplicate: ${matches.map((item)=>item.lead_code).join(", ")}` : ""]);
        await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'lead_registered','lead',$2,$3::jsonb)",[actor.id,String(lead.id),JSON.stringify({leadCode,businessName,possibleDuplicates:matches.map(item=>item.lead_code)})]);
        await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'lead_registered','Lead registered',$2,'lead',$3)",[actor.id,approvalRequired?`${leadCode} was received and is waiting for verification.`:`${leadCode} was registered and approved automatically.`,String(lead.id)]);
        if(approvalRequired){const reviewers=await client.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('marketing_lead','admin','master_admin') AND id<>$1",[actor.id]);for(const reviewer of reviewers.rows)await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'lead_pending_review','Lead requires verification',$2,'lead',$3)",[reviewer.id,`${leadCode} · ${businessName} was registered by ${actor.name}.`,String(lead.id)]);}
        await client.query("COMMIT");
        return send(res,201,{lead:{...lead,lead_code:leadCode},possibleDuplicates:matches});
      } catch(error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    }
    const leadRoute = url.pathname.match(/^\/api\/marketing\/leads\/(\d+)(?:\/(approve|reject|status|followups|evidence(?:\/\d+)?|disputes|request-info|ownership|attribution-extension))?$/);
    if (leadRoute) {
      const leadId = Number(leadRoute[1]);
      const action = leadRoute[2] || "";
      const { rows } = await pool.query("SELECT * FROM marketing_leads WHERE id=$1",[leadId]);
      const lead = rows[0];
      if (!lead || (!department && lead.owner_id !== actor.id)) return send(res,404,{error:"Lead not found."});
      if (req.method === "GET" && !action) {
        const [history, followups, evidence, disputes, ownershipHistory] = await Promise.all([
          pool.query('SELECT h.*,a.name AS "actorName" FROM marketing_lead_history h JOIN accounts a ON a.id=h.actor_id WHERE lead_id=$1 ORDER BY h.created_at DESC',[leadId]),
          pool.query("SELECT * FROM marketing_followups WHERE lead_id=$1 ORDER BY due_at",[leadId]),
          pool.query('SELECT id,file_name AS "fileName",content_type AS "contentType",byte_size AS "byteSize",created_at AS "createdAt" FROM marketing_lead_evidence WHERE lead_id=$1 ORDER BY created_at DESC',[leadId]),
          pool.query('SELECT d.*,a.name AS "openedByName" FROM marketing_lead_disputes d JOIN accounts a ON a.id=d.opened_by WHERE lead_id=$1 ORDER BY created_at DESC',[leadId]),
          pool.query('SELECT h.*,p.name AS "previousOwnerName",n.name AS "newOwnerName",a.name AS "changedByName" FROM marketing_lead_ownership_history h LEFT JOIN accounts p ON p.id=h.previous_owner_id JOIN accounts n ON n.id=h.new_owner_id JOIN accounts a ON a.id=h.changed_by WHERE lead_id=$1 ORDER BY h.created_at DESC',[leadId]),
        ]);
        return send(res,200,{lead,history:history.rows,followups:followups.rows,evidence:evidence.rows,disputes:disputes.rows,ownershipHistory:ownershipHistory.rows});
      }
      const evidenceFile=url.pathname.match(/^\/api\/marketing\/leads\/(\d+)\/evidence\/(\d+)$/);
      if(req.method==="GET"&&evidenceFile){
        const file=await pool.query("SELECT file_name,content_type,content,byte_size FROM marketing_lead_evidence WHERE id=$1 AND lead_id=$2",[Number(evidenceFile[2]),leadId]);
        if(!file.rowCount)return send(res,404,{error:"Evidence not found."});
        const item=file.rows[0];
        res.writeHead(200,{"content-type":item.content_type,"content-length":item.byte_size,"content-disposition":`attachment; filename="${item.file_name.replace(/[\"\\]/g,'_')}"`,"cache-control":"private, no-store","x-content-type-options":"nosniff"});
        return res.end(item.content);
      }
      if(req.method==="POST"&&action==="evidence"){
        const body=await readBody(req,7_000_000); const fileName=cleanText(body.fileName,180).replace(/[\/\\]/g,'_'); const contentType=cleanText(body.contentType,80); const encoded=String(body.contentBase64||"").replace(/^data:[^,]+;base64,/,"");
        if(!fileName||!['image/jpeg','image/png','image/webp','application/pdf'].includes(contentType)||!encoded||!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))return send(res,400,{error:"Attach a JPG, PNG, WEBP, or PDF evidence file."});
        const content=Buffer.from(encoded,"base64");
        if(!content.length||content.length>5*1024*1024)return send(res,400,{error:"Evidence files must be no larger than 5 MB."});
        const validSignature=contentType==="image/jpeg"?content[0]===0xff&&content[1]===0xd8&&content[2]===0xff:contentType==="image/png"?content.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])):contentType==="image/webp"?content.toString("ascii",0,4)==="RIFF"&&content.toString("ascii",8,12)==="WEBP":content.toString("ascii",0,5)==="%PDF-";
        if(!validSignature)return send(res,400,{error:"The file contents do not match the selected evidence type."});
        const result=await pool.query("INSERT INTO marketing_lead_evidence(lead_id,uploaded_by,file_name,content_type,content,byte_size) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,file_name AS \"fileName\",content_type AS \"contentType\",byte_size AS \"byteSize\",created_at AS \"createdAt\"",[leadId,actor.id,fileName,contentType,content,content.length]);
        await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'lead_evidence_added','lead',$2,$3::jsonb)",[actor.id,String(leadId),JSON.stringify({evidenceId:result.rows[0].id,fileName,contentType,byteSize:content.length})]);
        return send(res,201,{evidence:result.rows[0]});
      }
      if(req.method==="POST"&&action==="disputes"){
        const body=await readBody(req); const description=cleanText(body.description,2000);
        if(description.length<10)return send(res,400,{error:"Describe the attribution concern in at least 10 characters."});
        const result=await pool.query("INSERT INTO marketing_lead_disputes(lead_id,opened_by,description) VALUES($1,$2,$3) RETURNING *",[leadId,actor.id,description]);
        await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'attribution_dispute_opened','lead',$2,$3::jsonb)",[actor.id,String(leadId),JSON.stringify({disputeId:result.rows[0].id,description})]);
        const managers=await pool.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('admin','master_admin','marketing_lead')");
        for(const manager of managers.rows)await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'attribution_dispute','Attribution dispute raised',$2,'lead',$3)",[manager.id,`${lead.lead_code}: ${description}`,String(leadId)]);
        return send(res,201,{dispute:result.rows[0]});
      }
      if(req.method==="POST"&&action==="request-info"){
        if(!department)return send(res,403,{error:"Only a team lead or management can request lead information."});
        if(lead.owner_id===actor.id&&!isAdministrator(actor))return send(res,403,{error:"A lead owner cannot request additional information from their own submission."});
        const body=await readBody(req);const note=cleanText(body.note,1000);
        if(!note)return send(res,400,{error:"Add the information needed to continue verification."});
        const client=await pool.connect();try{await client.query("BEGIN");const changed=await client.query("UPDATE marketing_leads SET review_note=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$1 AND status='Pending Verification' RETURNING id",[leadId,note,actor.id]);if(!changed.rowCount){await client.query("ROLLBACK");return send(res,409,{error:"Only pending leads can receive an information request."});}await client.query("INSERT INTO marketing_lead_history(lead_id,actor_id,action,from_status,to_status,note) VALUES($1,$2,'information_requested',$3,$3,$4)",[leadId,actor.id,lead.status,note]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'lead_information_requested','Additional lead information requested',$2,'lead',$3)",[lead.owner_id,`${lead.lead_code}: ${note}`,String(leadId)]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'lead_information_requested','lead',$2,$3::jsonb)",[actor.id,String(leadId),JSON.stringify({note})]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
        return send(res,200,{ok:true});
      }
      if(req.method==="POST"&&action==="ownership"){
        if(!isAdministrator(actor))return send(res,403,{error:"Management access is required to change lead ownership."});
        const body=await readBody(req);const newOwner=cleanText(body.ownerId,120);const reason=cleanText(body.reason,1000);
        if(!newOwner||reason.length<8)return send(res,400,{error:"Choose a new owner and provide a reason."});
        const owner=await pool.query("SELECT id FROM accounts WHERE id=$1 AND active=true AND account_type IN ('marketer','marketing_lead')",[newOwner]);
        if(!owner.rowCount)return send(res,400,{error:"Choose an active marketing account."});
        if(lead.owner_id===newOwner)return send(res,400,{error:"That person already owns this lead."});
        const client=await pool.connect();
        try{await client.query("BEGIN");const validity=await client.query("SELECT setting_value FROM marketing_settings WHERE setting_key='attribution_validity_days'");const days=Math.max(1,Math.min(3650,Number(validity.rows[0]?.setting_value??90)));await client.query("UPDATE marketing_leads SET owner_id=$2,attribution_started_at=now(),attribution_expires_at=now()+($3::int*interval '1 day'),updated_at=now() WHERE id=$1",[leadId,newOwner,days]);await client.query("INSERT INTO marketing_lead_ownership_history(lead_id,previous_owner_id,new_owner_id,changed_by,reason) VALUES($1,$2,$3,$4,$5)",[leadId,lead.owner_id,newOwner,actor.id,reason]);await client.query("INSERT INTO marketing_lead_history(lead_id,actor_id,action,note) VALUES($1,$2,'ownership_changed',$3)",[leadId,actor.id,reason]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'lead_ownership_changed','lead',$2,$3::jsonb)",[actor.id,String(leadId),JSON.stringify({previousOwner:lead.owner_id,newOwner,reason,attributionValidityDays:days})]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'lead_assigned','Lead assigned to you',$2,'lead',$3)",[newOwner,`${lead.lead_code} ownership was assigned to you. Reason: ${reason}`,String(leadId)]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
        return send(res,200,{ok:true,ownerId:newOwner});
      }
      if(req.method==="POST"&&action==="attribution-extension"){
        if(!isAdministrator(actor))return send(res,403,{error:"Only management can approve an attribution extension."});
        const body=await readBody(req);const reason=cleanText(body.reason,1000);
        if(reason.length<8)return send(res,400,{error:"Provide a reason of at least 8 characters for this extension."});
        const setting=await getMarketingSetting('attribution_renewal_days',30);const days=Math.max(1,Math.min(365,Number(setting)||30));
        const client=await pool.connect();let changed;
        try{await client.query("BEGIN");changed=await client.query("UPDATE marketing_leads SET attribution_expires_at=GREATEST(COALESCE(attribution_expires_at,now()),now())+($2::int*interval '1 day'),updated_at=now() WHERE id=$1 RETURNING attribution_expires_at",[leadId,days]);await client.query("INSERT INTO marketing_lead_history(lead_id,actor_id,action,note) VALUES($1,$2,'attribution_extension_approved',$3)",[leadId,actor.id,`${days} days: ${reason}`]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'attribution_extension_approved','lead',$2,$3::jsonb)",[actor.id,String(leadId),JSON.stringify({days,reason,expiresAt:changed.rows[0].attribution_expires_at})]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'attribution_extended','Lead attribution extended',$2,'lead',$3)",[lead.owner_id,`${lead.lead_code} attribution was extended by ${days} days.`,String(leadId)]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
        return send(res,200,{ok:true,attributionExpiresAt:changed.rows[0].attribution_expires_at,days});
      }
      if (req.method === "POST" && action === "followups") {
        const body=await readBody(req); const dueAt=new Date(body.dueAt);
        if (Number.isNaN(dueAt.getTime()) || dueAt.getTime() < Date.now()-60_000) return send(res,400,{error:"Choose a valid future follow-up date."});
        const note=cleanText(body.note,1500);if(note.length<8)return send(res,400,{error:"Add at least 8 characters describing the planned follow-up."});
        const result=await pool.query("INSERT INTO marketing_followups (lead_id,owner_id,due_at,method,note) VALUES ($1,$2,$3,$4,$5) RETURNING *",[leadId,lead.owner_id,dueAt.toISOString(),cleanText(body.method,40)||"Call",note]);
        return send(res,201,{followup:result.rows[0]});
      }
      if (req.method === "POST" && ["approve","reject"].includes(action)) {
        if (!department) return send(res,403,{error:"Team lead or management review is required."});
        if(lead.owner_id===actor.id&&!isAdministrator(actor))return send(res,403,{error:"A lead owner cannot approve or reject their own submission."});
        if(lead.status!=="Pending Verification")return send(res,409,{error:"Only pending leads can be reviewed."});
        const body=await readBody(req); const next=action === "approve" ? "Approved" : "Rejected";const note=cleanText(body.note,1000);
        const client=await pool.connect();
        try{await client.query("BEGIN");const updated=await client.query("UPDATE marketing_leads SET status=$2,review_note=$3,reviewed_by=$4,reviewed_at=now(),updated_at=now() WHERE id=$1 AND status='Pending Verification' RETURNING id",[leadId,next,note,actor.id]);if(!updated.rowCount){await client.query("ROLLBACK");return send(res,409,{error:"This lead was already reviewed."});}await client.query("INSERT INTO marketing_lead_history(lead_id,actor_id,action,from_status,to_status,note) VALUES($1,$2,'review',$3,$4,$5)",[leadId,actor.id,lead.status,next,note]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'lead_review',$2,$3,'lead',$4)",[lead.owner_id,`Lead ${next.toLowerCase()}`,`${lead.lead_code}: ${note||`Your lead was ${next.toLowerCase()}.`}`,String(leadId)]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'lead_review','lead',$2,$3::jsonb)",[actor.id,String(leadId),JSON.stringify({from:lead.status,to:next,note})]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
        return send(res,200,{ok:true,status:next});
      }
      if (req.method === "POST" && action === "status") {
        const body=await readBody(req); const next=cleanText(body.status,40);
        const transitions={Approved:["Contacted","Lost","Inactive"],Contacted:["Engaged","Qualified","Lost","Inactive"],Engaged:["Qualified","Lost","Inactive"],Qualified:["Proposal Sent","Negotiation","Won","Lost","Inactive"],"Proposal Sent":["Negotiation","Won","Lost","Inactive"],Negotiation:["Won","Lost","Inactive"],Inactive:["Contacted","Lost"]};
        if (!transitions[lead.status]?.includes(next) || next === "Won") return send(res,400,{error:next === "Won"?"Management must verify the client and payment before a lead can be marked Won.":"This lead cannot move to that status."});
        const note=cleanText(body.note,1000);const client=await pool.connect();
        try{await client.query("BEGIN");const updated=await client.query("UPDATE marketing_leads SET status=$2,updated_at=now() WHERE id=$1 AND status=$3 RETURNING id",[leadId,next,lead.status]);if(!updated.rowCount){await client.query("ROLLBACK");return send(res,409,{error:"The lead changed while you were updating it. Refresh and try again."});}await client.query("INSERT INTO marketing_lead_history(lead_id,actor_id,action,from_status,to_status,note) VALUES($1,$2,'status_change',$3,$4,$5)",[leadId,actor.id,lead.status,next,note]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'lead_status_changed','lead',$2,$3::jsonb)",[actor.id,String(leadId),JSON.stringify({from:lead.status,to:next,note})]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'lead_status_changed','Lead status updated',$2,'lead',$3)",[lead.owner_id,`${lead.lead_code} moved from ${lead.status} to ${next}.${note?` ${note}`:''}`,String(leadId)]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
        return send(res,200,{ok:true,status:next});
      }
    }
    if (req.method === "GET" && url.pathname === "/api/marketing/followups") {
      const result=await pool.query(`SELECT f.*,l.lead_code,l.business_name FROM marketing_followups f JOIN marketing_leads l ON l.id=f.lead_id WHERE f.state='Scheduled'${department?"":" AND f.owner_id=$1"} ORDER BY f.due_at`,scopeArgs);
      return send(res,200,{followups:result.rows});
    }
    const followupDone=url.pathname.match(/^\/api\/marketing\/followups\/(\d+)\/complete$/);
    if(req.method==="POST"&&followupDone){
      const client=await pool.connect();let completed;
      try{await client.query("BEGIN");const existing=await client.query(`SELECT f.*,l.lead_code,l.attribution_expires_at FROM marketing_followups f JOIN marketing_leads l ON l.id=f.lead_id WHERE f.id=$1${department?"":" AND f.owner_id=$2"} FOR UPDATE OF f`,department?[Number(followupDone[1])]:[Number(followupDone[1]),actor.id]);if(!existing.rowCount){await client.query("ROLLBACK");return send(res,404,{error:"Follow-up not found."});}const followup=existing.rows[0];if(followup.state!=="Scheduled"){await client.query("ROLLBACK");return send(res,409,{error:"This follow-up has already been completed or cancelled."});}if(String(followup.note||'').trim().length<8){await client.query("ROLLBACK");return send(res,400,{error:"Document the outcome before completing this follow-up."});}const renewal=await client.query("SELECT setting_value FROM marketing_settings WHERE setting_key='attribution_renewal_days'");const days=Math.max(1,Math.min(365,Number(renewal.rows[0]?.setting_value??30)));completed=await client.query("UPDATE marketing_followups SET state='Completed',completed_at=now() WHERE id=$1 AND state='Scheduled' RETURNING id,lead_id,owner_id,note",[followup.id]);await client.query("UPDATE marketing_leads SET attribution_expires_at=GREATEST(COALESCE(attribution_expires_at,now()),now())+($2::int*interval '1 day'),updated_at=now() WHERE id=$1",[followup.lead_id,days]);await client.query("INSERT INTO marketing_lead_history(lead_id,actor_id,action,note) VALUES($1,$2,'attribution_renewed',$3)",[followup.lead_id,actor.id,`Documented ${followup.method} follow-up completed; attribution renewed ${days} days. ${followup.note}`]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'attribution_renewed','lead',$2,$3::jsonb)",[actor.id,String(followup.lead_id),JSON.stringify({followupId:followup.id,days,note:followup.note})]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      return send(res,200,{ok:true,followup:completed.rows[0]});
    }
    if (url.pathname === "/api/marketing/reports/daily" && req.method === "GET") {
      const result=await pool.query(`SELECT r.*,a.name AS "ownerName",(SELECT count(*) FROM marketing_leads l WHERE l.owner_id=r.owner_id AND l.created_at::date=r.report_date) AS "leadsRegistered" FROM marketing_daily_reports r JOIN accounts a ON a.id=r.owner_id WHERE true${department?"":" AND r.owner_id=$1"} ORDER BY report_date DESC LIMIT 100`,scopeArgs);
      return send(res,200,{reports:result.rows});
    }
    if(req.method==="GET"&&url.pathname==="/api/marketing/reports/compliance"){
      if(!department)return send(res,403,{error:"Team lead or management access is required to view missing reports."});
      const end=url.searchParams.get('end')||reportDateInZone();const defaultStart=new Date(`${end}T00:00:00Z`);defaultStart.setUTCDate(defaultStart.getUTCDate()-29);const start=url.searchParams.get('start')||defaultStart.toISOString().slice(0,10);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end)return send(res,400,{error:"Choose a valid report compliance date range."});
      const days=await getMarketingSetting('working_days',[1,2,3,4,5]);const deadline=await getMarketingSetting('report_deadline','17:00');
      const result=await pool.query(`WITH workdays AS (SELECT d::date AS report_date FROM generate_series($1::date,$2::date,interval '1 day') d WHERE extract(isodow FROM d)::int=ANY($3::int[])) SELECT a.id AS "ownerId",a.name AS "ownerName",w.report_date AS "reportDate",r.id AS "reportId",r.submitted_at AS "submittedAt",r.late_submitted AS "lateSubmitted",CASE WHEN r.id IS NULL THEN 'Missing' WHEN r.late_submitted THEN 'Late' ELSE 'Submitted' END AS state FROM accounts a CROSS JOIN workdays w LEFT JOIN marketing_daily_reports r ON r.owner_id=a.id AND r.report_date=w.report_date WHERE a.active=true AND a.account_type='marketer' ORDER BY w.report_date DESC,a.name`,[start,end,Array.isArray(days)?days:[1,2,3,4,5]]);
      return send(res,200,{start,end,deadline,workingDays:days,entries:result.rows});
    }
    if (url.pathname === "/api/marketing/reports/daily" && req.method === "POST") {
      const body=await readBody(req); const date=cleanText(body.reportDate,10)||reportDateInZone();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return send(res,400,{error:"Choose a valid report date."});
      const today=reportDateInZone();if(date>today)return send(res,400,{error:"Daily reports cannot be submitted for a future date."});
      const workingDays=await getMarketingSetting('working_days',[1,2,3,4,5]);const day=new Date(`${date}T00:00:00Z`).getUTCDay()||7;
      if(!Array.isArray(workingDays)||!workingDays.includes(day))return send(res,400,{error:"Daily reports are only required on configured working days."});
      const deadline=String(await getMarketingSetting('report_deadline','17:00'));const lateSubmitted=date<today||(date===today&&reportTimeInZone()>deadline);
      const n=(key)=>Math.max(0,Math.min(100000,Math.floor(Number(body[key])||0)));
      const previous=await pool.query("SELECT id,submitted_at,late_submitted,prospects_identified,outreach,emails,linkedin,responses,followups,meetings,interested,proposals,challenges,priorities FROM marketing_daily_reports WHERE owner_id=$1 AND report_date=$2",[actor.id,date]);
      const result=await pool.query(`INSERT INTO marketing_daily_reports (owner_id,report_date,prospects_identified,outreach,emails,linkedin,responses,followups,meetings,interested,proposals,challenges,priorities,late_submitted) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT(owner_id,report_date) DO UPDATE SET prospects_identified=EXCLUDED.prospects_identified,outreach=EXCLUDED.outreach,emails=EXCLUDED.emails,linkedin=EXCLUDED.linkedin,responses=EXCLUDED.responses,followups=EXCLUDED.followups,meetings=EXCLUDED.meetings,interested=EXCLUDED.interested,proposals=EXCLUDED.proposals,challenges=EXCLUDED.challenges,priorities=EXCLUDED.priorities,late_submitted=marketing_daily_reports.late_submitted OR EXCLUDED.late_submitted,updated_at=now() WHERE marketing_daily_reports.updated_at > now()-(SELECT (setting_value#>>'{}')::int FROM marketing_settings WHERE setting_key='report_correction_hours')*interval '1 hour' RETURNING *`,[actor.id,date,n("prospectsIdentified"),n("outreach"),n("emails"),n("linkedin"),n("responses"),n("followups"),n("meetings"),n("interested"),n("proposals"),cleanText(body.challenges,3000),cleanText(body.priorities,3000),lateSubmitted]);
      if(!result.rowCount) return send(res,403,{error:"The daily report correction window has closed."});
      await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,$2,'daily_report',$3,$4::jsonb)",[actor.id,previous.rows[0]?.submitted_at?"daily_report_updated":"daily_report_submitted",String(result.rows[0].id),JSON.stringify({reportDate:date,previous:previous.rows[0]||null,current:result.rows[0]})]);
      if(!previous.rows[0]?.submitted_at){const managers=await pool.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('marketing_lead','admin','master_admin') AND id<>$1",[actor.id]);for(const manager of managers.rows)await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'daily_report_submitted','Daily activity report submitted',$2,'daily_report',$3)",[manager.id,`${actor.name} submitted the ${date} activity report.`,String(result.rows[0].id)]);}
      return send(res,200,{report:result.rows[0]});
    }
    if(req.method==="GET"&&url.pathname==="/api/marketing/analytics/overview"){
      if(!department)return send(res,403,{error:"Department analytics are available to team leads and management."});
      const end=url.searchParams.get("end")||reportDateInZone();
      const defaultStart=new Date(`${end}T00:00:00Z`);defaultStart.setUTCDate(defaultStart.getUTCDate()-29);
      const start=url.searchParams.get("start")||defaultStart.toISOString().slice(0,10);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end)return send(res,400,{error:"Choose a valid analytics date range."});
      const workingDays=await getMarketingSetting('working_days',[1,2,3,4,5]);
      const [leadRows,activityRows,paymentRows,individualRows]=await Promise.all([
        pool.query("SELECT status,count(*)::int AS count FROM marketing_leads WHERE created_at::date BETWEEN $1 AND $2 GROUP BY status",[start,end]),
        pool.query("SELECT count(*)::int AS reports,COALESCE(sum(outreach),0)::int AS outreach,COALESCE(sum(responses),0)::int AS responses,COALESCE(sum(followups),0)::int AS followups,COALESCE(sum(meetings),0)::int AS meetings,COALESCE(sum(proposals),0)::int AS proposals FROM marketing_daily_reports WHERE report_date BETWEEN $1 AND $2",[start,end]),
        pool.query("SELECT count(DISTINCT p.lead_id)::int AS clients,COALESCE(sum(p.amount-p.vat),0)::numeric(14,2) AS revenue FROM marketing_client_payments p WHERE p.received_at::date BETWEEN $1 AND $2",[start,end]),
        pool.query("WITH days AS (SELECT count(*)::int AS working_days FROM generate_series($1::date,$2::date,interval '1 day') d WHERE extract(isodow from d)::int=ANY($3::int[])), lead_stats AS (SELECT owner_id,count(*)::int AS leads,count(*) FILTER(WHERE status='Approved')::int AS approved,count(*) FILTER(WHERE status='Qualified')::int AS qualified,count(*) FILTER(WHERE status IN ('Proposal Sent','Negotiation'))::int AS proposals FROM marketing_leads WHERE created_at::date BETWEEN $1 AND $2 GROUP BY owner_id), activity AS (SELECT owner_id,count(*)::int AS reports,COALESCE(sum(outreach),0)::int AS outreach,COALESCE(sum(responses),0)::int AS responses,COALESCE(sum(followups),0)::int AS followups FROM marketing_daily_reports WHERE report_date BETWEEN $1 AND $2 GROUP BY owner_id), money AS (SELECT l.owner_id,count(DISTINCT p.lead_id)::int AS clients,COALESCE(sum(p.amount-p.vat),0)::numeric(14,2) AS revenue FROM marketing_client_payments p JOIN marketing_leads l ON l.id=p.lead_id WHERE p.received_at::date BETWEEN $1 AND $2 GROUP BY l.owner_id) SELECT a.id,a.name,COALESCE(l.leads,0)::int AS leads,COALESCE(l.approved,0)::int AS approved,COALESCE(l.qualified,0)::int AS qualified,COALESCE(l.proposals,0)::int AS proposals,COALESCE(x.outreach,0)::int AS outreach,COALESCE(x.responses,0)::int AS responses,COALESCE(x.followups,0)::int AS followups,COALESCE(x.reports,0)::int AS reports,d.working_days,CASE WHEN d.working_days=0 THEN 100 ELSE round(COALESCE(x.reports,0)*100.0/d.working_days,1) END AS reporting_compliance,COALESCE(m.clients,0)::int AS clients,COALESCE(m.revenue,0)::numeric(14,2) AS revenue FROM accounts a CROSS JOIN days d LEFT JOIN lead_stats l ON l.owner_id=a.id LEFT JOIN activity x ON x.owner_id=a.id LEFT JOIN money m ON m.owner_id=a.id WHERE a.active=true AND a.account_type='marketer' ORDER BY revenue DESC,leads DESC,a.name",[start,end,Array.isArray(workingDays)?workingDays:[1,2,3,4,5]]),
      ]);
      const rangeDays=Math.floor((Date.parse(`${end}T00:00:00Z`)-Date.parse(`${start}T00:00:00Z`))/86400000)+1;const previousEndDate=new Date(`${start}T00:00:00Z`);previousEndDate.setUTCDate(previousEndDate.getUTCDate()-1);const previousEnd=previousEndDate.toISOString().slice(0,10);previousEndDate.setUTCDate(previousEndDate.getUTCDate()-rangeDays+1);const previousStart=previousEndDate.toISOString().slice(0,10);
      const [priorLeads,priorPayments,priorActivity]=await Promise.all([pool.query("SELECT count(*)::int AS count FROM marketing_leads WHERE created_at::date BETWEEN $1 AND $2",[previousStart,previousEnd]),pool.query("SELECT count(DISTINCT lead_id)::int AS clients,COALESCE(sum(amount-vat),0)::numeric(14,2) AS revenue FROM marketing_client_payments WHERE received_at::date BETWEEN $1 AND $2",[previousStart,previousEnd]),pool.query("SELECT COALESCE(sum(outreach),0)::int AS outreach FROM marketing_daily_reports WHERE report_date BETWEEN $1 AND $2",[previousStart,previousEnd])]);
      const counts=Object.fromEntries(leadRows.rows.map(row=>[row.status,row.count]));const activity=activityRows.rows[0];const payments=paymentRows.rows[0];const totalLeads=(Object.values(counts) as number[]).reduce<number>((sum,value)=>sum+Number(value),0);const qualified=Number(counts.Qualified||0);const clients=Number(payments.clients||0);
      return send(res,200,{start,end,summary:{leads:totalLeads,approved:Number(counts.Approved||0),contacted:Number(counts.Contacted||0),engaged:Number(counts.Engaged||0),qualified,proposals:Number(counts["Proposal Sent"]||0)+Number(counts.Negotiation||0),clients,revenue:Number(payments.revenue||0),conversionRate:totalLeads?Math.round(clients/totalLeads*1000)/10:0,activity,reportingCompliance:individualRows.rows.length?Math.round(individualRows.rows.reduce<number>((sum,row)=>sum+Number(row.reporting_compliance),0)/individualRows.rows.length*10)/10:0},comparison:{start:previousStart,end:previousEnd,leads:Number(priorLeads.rows[0].count),clients:Number(priorPayments.rows[0].clients),revenue:Number(priorPayments.rows[0].revenue),outreach:Number(priorActivity.rows[0].outreach)},individuals:individualRows.rows});
    }
    if (req.method === "GET" && url.pathname === "/api/marketing/overview") {
      const leads=await pool.query(`SELECT status,count(*)::int AS count FROM marketing_leads WHERE true${scopeSql} GROUP BY status`,scopeArgs);
      const [pending,followups,team]=await Promise.all([department?pool.query("SELECT count(*)::int AS count FROM marketing_leads WHERE status='Pending Verification'"):Promise.resolve({rows:[{count:0}]}),pool.query(`SELECT count(*)::int AS count FROM marketing_followups WHERE state='Scheduled' AND due_at<now()${department?"":" AND owner_id=$1"}`,scopeArgs),department?pool.query("SELECT id,name,email,account_type AS \"accountType\" FROM accounts WHERE active=true AND account_type IN ('marketing_lead','marketer') ORDER BY account_type,name"):Promise.resolve({rows:[]})]);
      return send(res,200,{counts:Object.fromEntries(leads.rows.map((row)=>[row.status,row.count])),pendingReviews:pending.rows[0].count,overdueFollowups:followups.rows[0].count,team:team.rows});
    }
    if(req.method==="GET"&&url.pathname==="/api/marketing/notifications"){
      const result=await pool.query("SELECT * FROM marketing_notifications WHERE recipient_id=$1 ORDER BY created_at DESC LIMIT 80",[actor.id]);
      return send(res,200,{notifications:result.rows});
    }
    if(req.method==="GET"&&url.pathname==="/api/marketing/disputes"){
      if(!department)return send(res,403,{error:"Department access is required for attribution disputes."});
      const result=await pool.query("SELECT d.*,l.lead_code,l.business_name,a.name AS \"openedByName\",r.name AS \"resolvedByName\" FROM marketing_lead_disputes d JOIN marketing_leads l ON l.id=d.lead_id JOIN accounts a ON a.id=d.opened_by LEFT JOIN accounts r ON r.id=d.resolved_by ORDER BY (d.state='Open') DESC,d.created_at DESC");
      return send(res,200,{disputes:result.rows});
    }
    const disputeResolution=url.pathname.match(/^\/api\/marketing\/disputes\/(\d+)\/resolve$/);
    if(req.method==="PATCH"&&disputeResolution){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required to resolve attribution disputes."});
      const body=await readBody(req);const state=["Resolved","Rejected"].includes(body.state)?body.state:"";const resolution=cleanText(body.resolution,2000);
      if(!state||resolution.length<8)return send(res,400,{error:"Choose a resolution and document the decision."});
      const client=await pool.connect();let result;try{await client.query("BEGIN");result=await client.query("UPDATE marketing_lead_disputes SET state=$2,resolution=$3,resolved_by=$4,resolved_at=now() WHERE id=$1 AND state='Open' RETURNING id,lead_id,opened_by",[Number(disputeResolution[1]),state,resolution,actor.id]);if(!result.rowCount){await client.query("ROLLBACK");return send(res,409,{error:"This dispute is no longer open."});}await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'attribution_dispute_resolved','lead',$2,$3::jsonb)",[actor.id,String(result.rows[0].lead_id),JSON.stringify({disputeId:result.rows[0].id,state,resolution})]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'attribution_dispute_resolved','Attribution dispute reviewed',$2,'lead',$3)",[result.rows[0].opened_by,`Management marked the attribution dispute ${state.toLowerCase()}: ${resolution}`,String(result.rows[0].lead_id)]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      return send(res,200,{ok:true,state});
    }
    const notificationRead=url.pathname.match(/^\/api\/marketing\/notifications\/(\d+)\/read$/);
    if(req.method==="PATCH"&&notificationRead){
      const body=await readBody(req);const read=body.read!==false;
      const result=await pool.query("UPDATE marketing_notifications SET read_at=CASE WHEN $3 THEN COALESCE(read_at,now()) ELSE NULL END WHERE id=$1 AND recipient_id=$2 RETURNING id,read_at",[Number(notificationRead[1]),actor.id,read]);
      return result.rowCount?send(res,200,{ok:true}):send(res,404,{error:"Notification not found."});
    }
    if (url.pathname === "/api/marketing/commissions" && req.method === "GET") {
      const result=await pool.query(`SELECT c.*,c.amount+COALESCE(adj.total,0) AS "adjustedAmount",COALESCE(adj.total,0) AS "adjustmentTotal",p.reference,p.amount AS "paymentAmount",p.vat,p.currency,p.received_at AS "receivedAt",l.lead_code,l.business_name,a.name AS "beneficiaryName",COALESCE(events.items,'[]'::json) AS events FROM marketing_commissions c JOIN marketing_client_payments p ON p.id=c.payment_id JOIN marketing_leads l ON l.id=p.lead_id JOIN accounts a ON a.id=c.beneficiary_id LEFT JOIN LATERAL (SELECT sum(amount_delta) AS total FROM marketing_commission_adjustments WHERE commission_id=c.id) adj ON true LEFT JOIN LATERAL (SELECT json_agg(json_build_object('action',e.action,'fromState',e.from_state,'toState',e.to_state,'note',e.note,'createdAt',e.created_at) ORDER BY e.created_at DESC) AS items FROM marketing_commission_events e WHERE e.commission_id=c.id) events ON true WHERE ${isAdministrator(actor)?"true":"c.beneficiary_id=$1"} ORDER BY c.created_at DESC LIMIT 200`,isAdministrator(actor)?[]:[actor.id]);
      return send(res,200,{commissions:result.rows});
    }
    if (url.pathname === "/api/marketing/payments" && req.method === "GET") {
      if(!isAdministrator(actor)) return send(res,403,{error:"Management access is required for payment records."});
      const result=await pool.query("SELECT p.*,l.lead_code,l.business_name,a.name AS \"recorderName\" FROM marketing_client_payments p JOIN marketing_leads l ON l.id=p.lead_id JOIN accounts a ON a.id=p.recorded_by ORDER BY received_at DESC LIMIT 200");
      return send(res,200,{payments:result.rows});
    }
    const paymentEdit=url.pathname.match(/^\/api\/marketing\/payments\/(\d+)$/);
    if(req.method==="PATCH"&&paymentEdit){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required to correct payment records."});
      const body=await readBody(req);const amount=Number(body.amount);const vat=Number(body.vat);const reference=cleanText(body.reference,120)||null;const currency=cleanText(body.currency,3).toUpperCase()||null;const receivedAt=body.receivedAt?new Date(body.receivedAt):null;
      const correctionReason=cleanText(body.reason,1000);if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(vat)||vat<0||vat>amount||(reference!==null&&reference.length<1)||(currency!==null&&!/^[A-Z]{3}$/.test(currency))||(receivedAt!==null&&Number.isNaN(receivedAt.getTime()))||correctionReason.length<8)return send(res,400,{error:"Enter valid payment details and a correction reason of at least 8 characters."});
      const client=await pool.connect();let corrected;
      try{await client.query("BEGIN");const existing=await client.query("SELECT p.*,l.business_name FROM marketing_client_payments p JOIN marketing_leads l ON l.id=p.lead_id WHERE p.id=$1 FOR UPDATE OF p",[Number(paymentEdit[1])]);if(!existing.rowCount){await client.query("ROLLBACK");return send(res,404,{error:"Payment record not found."});}const old=existing.rows[0];const commissions=await client.query("SELECT c.*,(SELECT COALESCE(sum(x.amount_delta),0) FROM marketing_commission_adjustments x WHERE x.commission_id=c.id) AS adjustment_total FROM marketing_commissions c WHERE c.payment_id=$1 FOR UPDATE",[old.id]);if(commissions.rows.some((commission)=>['Paid','Disputed','Reversed'].includes(commission.state))){await client.query("ROLLBACK");return send(res,409,{error:"This payment has paid, disputed, or reversed commissions. Correct the commission through its audited adjustment workflow first."});}const rates=await client.query("SELECT setting_key,setting_value FROM marketing_settings WHERE setting_key IN ('vat_treatment','commission_approval_required')");const settings=Object.fromEntries(rates.rows.map((row)=>[row.setting_key,row.setting_value]));const qualifying=old.vat_treatment==='include'?amount:amount-vat;const approvalRequired=settings.commission_approval_required!==false;const nextReference=reference||old.reference;const nextCurrency=currency||old.currency;const nextReceivedAt=receivedAt?.toISOString()||old.received_at;corrected=await client.query("UPDATE marketing_client_payments SET reference=COALESCE($2,reference),amount=$3,vat=$4,currency=COALESCE($5,currency),received_at=COALESCE($6,received_at),note=$7 WHERE id=$1 RETURNING *",[old.id,reference,amount,vat,currency,receivedAt?.toISOString()||null,cleanText(body.note,1000)]);for(const commission of commissions.rows){const expected=Math.round(qualifying*Number(commission.rate)*100)/100;const delta=Math.round((expected-(Number(commission.amount)+Number(commission.adjustment_total)))*100)/100;let state=commission.state;if(delta){await client.query("INSERT INTO marketing_commission_adjustments(commission_id,actor_id,amount_delta,reason) VALUES($1,$2,$3,$4)",[commission.id,actor.id,delta,`Payment correction ${old.reference} to ${nextReference}: ${correctionReason}`]);if(approvalRequired&&state==='Approved')state='Pending Approval';await client.query("UPDATE marketing_commissions SET state=$2,approved_by=CASE WHEN $2='Pending Approval' THEN NULL ELSE approved_by END,approved_at=CASE WHEN $2='Pending Approval' THEN NULL ELSE approved_at END WHERE id=$1",[commission.id,state]);await client.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,from_state,to_state,note) VALUES($1,$2,'payment_correction',$3,$4,$5)",[commission.id,actor.id,commission.state,state,`Adjusted by ${delta>=0?'+':''}${delta.toFixed(2)} after verified payment correction.`]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'commission_adjusted','Commission recalculated',$2,'commission',$3)",[commission.beneficiary_id,`The payment for ${old.business_name} was corrected; commission balance changed by ${delta>=0?'+':''}${delta.toFixed(2)}.`,String(commission.id)]);}}await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'payment_modified','payment',$2,$3::jsonb)",[actor.id,String(old.id),JSON.stringify({previous:{reference:old.reference,amount:old.amount,vat:old.vat,currency:old.currency,receivedAt:old.received_at},current:{reference:nextReference,amount,vat,currency:nextCurrency,receivedAt:nextReceivedAt},reason:correctionReason})]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");if(error.code==='23505')return send(res,409,{error:"That payment reference is already in use."});throw error;}finally{client.release();}return send(res,200,{payment:corrected.rows[0]});
    }
    if (url.pathname === "/api/marketing/payments" && req.method === "POST") {
      if(!isAdministrator(actor)) return send(res,403,{error:"Management access is required to verify client payments."});
      const body=await readBody(req); const leadId=Number(body.leadId); const amount=Number(body.amount); const vat=Number(body.vat||0); const reference=cleanText(body.reference,120); const receivedAt=new Date(body.receivedAt||Date.now());
      if(!Number.isInteger(leadId)||!Number.isFinite(amount)||amount<=0||!Number.isFinite(vat)||vat<0||vat>amount||!reference||Number.isNaN(receivedAt.getTime())) return send(res,400,{error:"Enter a lead, valid payment reference, amount, VAT, and received date."});
      const client=await pool.connect();
      try{
        await client.query("BEGIN");
        const {rows:leadRows}=await client.query("SELECT * FROM marketing_leads WHERE id=$1 FOR UPDATE",[leadId]); const lead=leadRows[0];
        if(!lead||!["Approved","Contacted","Engaged","Qualified","Proposal Sent","Negotiation","Won"].includes(lead.status)){await client.query("ROLLBACK");return send(res,400,{error:"Payment requires a verified active lead."});}
        const settings=await client.query("SELECT setting_key,setting_value FROM marketing_settings WHERE setting_key IN ('commission_rates','commission_approval_required','vat_treatment','notification_preferences')");const settingValues=Object.fromEntries(settings.rows.map((row)=>[row.setting_key,row.setting_value]));const rates=settingValues.commission_rates||{marketer:0.1,teamLead:0.02};const approvalRequired=settingValues.commission_approval_required!==false;const vatTreatment=settingValues.vat_treatment||'exclude';const qualifying=vatTreatment==='include'?Number(amount):Number(amount)-Number(vat);const commissionState=approvalRequired?'Pending Approval':'Approved';
        const {rows:paymentRows}=await client.query("INSERT INTO marketing_client_payments (lead_id,recorded_by,reference,amount,vat,currency,received_at,note,vat_treatment) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *",[leadId,actor.id,reference,amount,vat,cleanText(body.currency,3).toUpperCase()||"NGN",receivedAt.toISOString(),cleanText(body.note,1000),vatTreatment]);
        const payment=paymentRows[0];
        const marketerCommission=await client.query("INSERT INTO marketing_commissions(payment_id,beneficiary_id,rate,amount,state,approved_by,approved_at) VALUES($1,$2,$3,$4,$5,CASE WHEN $5='Approved' THEN $6 END,CASE WHEN $5='Approved' THEN now() END) ON CONFLICT(payment_id,beneficiary_id) DO NOTHING RETURNING id,beneficiary_id,amount,state",[payment.id,lead.owner_id,Number(rates.marketer),Math.round(qualifying*Number(rates.marketer)*100)/100,commissionState,approvalRequired?null:actor.id]);
        if(marketerCommission.rowCount){await client.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,to_state,note) VALUES($1,$2,'calculated',$3,$4)",[marketerCommission.rows[0].id,actor.id,commissionState,`Verified payment ${reference}; qualifying amount ${qualifying} ${payment.currency}.`]);}
        const leadOwner=await client.query("SELECT account_type FROM accounts WHERE id=$1",[lead.owner_id]);
        if(leadOwner.rows[0]?.account_type==="marketer"){
          const teamLead=await client.query("SELECT id FROM accounts WHERE active=true AND account_type='marketing_lead' ORDER BY created_at LIMIT 1");
          if(teamLead.rows[0]){const leadCommission=await client.query("INSERT INTO marketing_commissions(payment_id,beneficiary_id,rate,amount,state,approved_by,approved_at) VALUES($1,$2,$3,$4,$5,CASE WHEN $5='Approved' THEN $6 END,CASE WHEN $5='Approved' THEN now() END) ON CONFLICT(payment_id,beneficiary_id) DO NOTHING RETURNING id,beneficiary_id,amount,state",[payment.id,teamLead.rows[0].id,Number(rates.teamLead),Math.round(qualifying*Number(rates.teamLead)*100)/100,commissionState,approvalRequired?null:actor.id]);if(leadCommission.rowCount)await client.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,to_state,note) VALUES($1,$2,'calculated',$3,$4)",[leadCommission.rows[0].id,actor.id,commissionState,`Team lead share for marketer-acquired payment ${reference}.`]);}
        }
        if(lead.status!=="Won"){
          await client.query("UPDATE marketing_leads SET status='Won',updated_at=now() WHERE id=$1",[leadId]);
          await client.query("INSERT INTO marketing_lead_history(lead_id,actor_id,action,from_status,to_status,note) VALUES($1,$2,'payment_verified',$3,'Won',$4)",[leadId,actor.id,lead.status,`Payment verified: ${reference}`]);
        }
        await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'payment_verified','payment',$2,$3::jsonb)",[actor.id,String(payment.id),JSON.stringify({reference,leadId,amount,vat})]);
        await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'payment_verified','Client payment verified',$2,'lead',$3)",[lead.owner_id,`${lead.business_name}: ${payment.currency} ${payment.amount} received. Commission calculation is now available.`,String(leadId)]);
        const beneficiaries=await client.query("SELECT id,beneficiary_id,amount,state,rate FROM marketing_commissions WHERE payment_id=$1",[payment.id]);for(const item of beneficiaries.rows){await client.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,to_state,note) VALUES($1,$2,'calculation_audit',$3,$4)",[item.id,actor.id,item.state,`Rate ${item.rate}; qualifying amount ${qualifying}; verified payment ${reference}.`]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'commission_calculated','commission',$2,$3::jsonb)",[actor.id,String(item.id),JSON.stringify({paymentId:payment.id,reference,beneficiaryId:item.beneficiary_id,rate:item.rate,qualifyingAmount:qualifying,commissionAmount:item.amount,state:item.state})]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'commission_calculated','Commission calculated',$2,'commission',$3)",[item.beneficiary_id,`${lead.business_name}: ${payment.currency} ${item.amount} commission is ${item.state.toLowerCase()}.`,String(item.id)]);}
        if(settingValues.notification_preferences?.financialUpdates!==false){const managers=await client.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('admin','master_admin') AND id<>$1",[actor.id]);for(const manager of managers.rows){await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'payment_recorded','Client payment recorded',$2,'payment',$3)",[manager.id,`${lead.business_name}: ${payment.currency} ${payment.amount} received under reference ${reference}.`,String(payment.id)]);if(approvalRequired)for(const commission of beneficiaries.rows)await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'commission_awaiting_approval','Commission awaiting approval',$2,'commission',$3)",[manager.id,`${commission.beneficiary_id}: ${payment.currency} ${commission.amount} for ${lead.business_name}.`,String(commission.id)]);}}
        await client.query("COMMIT"); return send(res,201,{payment});
      }catch(error){await client.query("ROLLBACK");if(error.code==="23505")return send(res,409,{error:"That payment reference has already been recorded."});throw error;}finally{client.release();}
    }
    const commissionResolution=url.pathname.match(/^\/api\/marketing\/commissions\/(\d+)\/(dispute|resolve|reverse|adjust)$/);
    if(commissionResolution&&req.method==="POST"){
      const commissionId=Number(commissionResolution[1]);const action=commissionResolution[2];const body=await readBody(req);const note=cleanText(body.reason??body.note,1500);
      if(note.length<8)return send(res,400,{error:"Add a reason of at least 8 characters so the financial decision is auditable."});
      if(action==="dispute"){
        const existing=await pool.query("SELECT id,beneficiary_id,state FROM marketing_commissions WHERE id=$1",[commissionId]);if(!existing.rowCount)return send(res,404,{error:"Commission not found."});
        if(existing.rows[0].beneficiary_id!==actor.id&&!isAdministrator(actor))return send(res,403,{error:"Only the commission beneficiary can dispute this record."});
        const updated=await pool.query("UPDATE marketing_commissions SET state='Disputed' WHERE id=$1 AND state IN ('Pending Approval','Approved') RETURNING beneficiary_id,state",[commissionId]);if(!updated.rowCount)return send(res,409,{error:"Only an unpaid commission awaiting approval or payment can be disputed."});
        await pool.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,from_state,to_state,note) VALUES($1,$2,'disputed',$3,'Disputed',$4)",[commissionId,actor.id,existing.rows[0].state,note]);await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'commission_disputed','commission',$2,$3::jsonb)",[actor.id,String(commissionId),JSON.stringify({from:existing.rows[0].state,reason:note})]);const managers=await pool.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('admin','master_admin')");for(const manager of managers.rows)await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'commission_disputed','Commission dispute raised',$2,'commission',$3)",[manager.id,`Commission #${commissionId}: ${note}`,String(commissionId)]);return send(res,200,{ok:true,state:'Disputed'});
      }
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required to resolve or adjust commissions."});
      if(action==="adjust"){
        const delta=Number(body.amountDelta);if(!Number.isFinite(delta)||delta===0||Math.abs(delta)>100_000_000_000)return send(res,400,{error:"Enter a non-zero adjustment amount within the supported range."});
        const client=await pool.connect();let adjusted;
        try{await client.query("BEGIN");const current=await client.query("SELECT c.amount+COALESCE(sum(x.amount_delta),0) AS amount,c.state,c.beneficiary_id FROM marketing_commissions c LEFT JOIN marketing_commission_adjustments x ON x.commission_id=c.id WHERE c.id=$1 GROUP BY c.id",[commissionId]);if(!current.rowCount){await client.query("ROLLBACK");return send(res,404,{error:"Commission not found."});}if(Number(current.rows[0].amount)+delta<0){await client.query("ROLLBACK");return send(res,400,{error:"The adjustment cannot reduce the commission below zero."});}adjusted=await client.query("INSERT INTO marketing_commission_adjustments(commission_id,actor_id,amount_delta,reason) VALUES($1,$2,$3,$4) RETURNING id,amount_delta,created_at",[commissionId,actor.id,Math.round(delta*100)/100,note]);await client.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,from_state,to_state,note) VALUES($1,$2,'adjusted',$3,$3,$4)",[commissionId,actor.id,current.rows[0].state,`${delta>=0?'+':''}${delta.toFixed(2)}: ${note}`]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'commission_adjusted','commission',$2,$3::jsonb)",[actor.id,String(commissionId),JSON.stringify({previousAmount:current.rows[0].amount,amountDelta:delta,reason:note})]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'commission_adjusted','Commission adjusted',$2,'commission',$3)",[current.rows[0].beneficiary_id,`Commission #${commissionId} was adjusted by ${delta>=0?'+':''}${delta.toFixed(2)}. ${note}`,String(commissionId)]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}return send(res,201,{adjustment:adjusted.rows[0]});
      }
      if(action==="reverse"){
        const result=await pool.query("UPDATE marketing_commissions SET state='Reversed' WHERE id=$1 AND state IN ('Pending Approval','Approved','Disputed') RETURNING state,beneficiary_id",[commissionId]);if(!result.rowCount)return send(res,409,{error:"Paid commissions cannot be reversed. Record a reasoned adjustment for a paid record instead."});
        await pool.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,from_state,to_state,note) VALUES($1,$2,'reversed',$3,'Reversed',$4)",[commissionId,actor.id,result.rows[0].state,note]);await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'commission_reversed','commission',$2,$3::jsonb)",[actor.id,String(commissionId),JSON.stringify({from:result.rows[0].state,reason:note})]);await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'commission_reversed','Commission reversed',$2,'commission',$3)",[result.rows[0].beneficiary_id,`Commission #${commissionId} was reversed. ${note}`,String(commissionId)]);return send(res,200,{ok:true,state:'Reversed'});
      }
      const next=cleanText(body.state,40);if(!['Pending Approval','Approved','Reversed'].includes(next))return send(res,400,{error:"Choose pending approval, approved, or reversed as the dispute resolution."});
      const result=await pool.query("UPDATE marketing_commissions SET state=$2,approved_by=CASE WHEN $2='Approved' THEN $3 ELSE approved_by END,approved_at=CASE WHEN $2='Approved' THEN now() ELSE approved_at END WHERE id=$1 AND state='Disputed' RETURNING state,beneficiary_id",[commissionId,next,actor.id]);if(!result.rowCount)return send(res,409,{error:"This commission is not currently disputed."});
      await pool.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,from_state,to_state,note) VALUES($1,$2,'dispute_resolved','Disputed',$3,$4)",[commissionId,actor.id,next,note]);await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'commission_dispute_resolved','commission',$2,$3::jsonb)",[actor.id,String(commissionId),JSON.stringify({state:next,reason:note})]);await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'commission_dispute_resolved','Commission dispute reviewed',$2,'commission',$3)",[result.rows[0].beneficiary_id,`Commission #${commissionId} dispute resolved as ${next.toLowerCase()}. ${note}`,String(commissionId)]);return send(res,200,{ok:true,state:next});
    }
    const commissionAction=url.pathname.match(/^\/api\/marketing\/commissions\/(\d+)\/(approve|mark-paid)$/);
    if(req.method==="POST"&&commissionAction){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required for commission approval."});
      const [,_id,action]=commissionAction; const state=action==="approve"?"Approved":"Paid";
      const updated=await pool.query(`UPDATE marketing_commissions SET state=$2,${action==="approve"?"approved_by=$3,approved_at=now()":"paid_by=$3,paid_at=now()"} WHERE id=$1 AND state=$4 RETURNING id,beneficiary_id`,[Number(_id),state,actor.id,action==="approve"?"Pending Approval":"Approved"]);
      if(!updated.rowCount)return send(res,400,{error:action==="approve"?"Commission is not awaiting approval.":"Approve the commission before marking it paid."});
      await pool.query("INSERT INTO marketing_commission_events(commission_id,actor_id,action,from_state,to_state) VALUES($1,$2,$3,$4,$5)",[Number(_id),actor.id,action,action==="approve"?"Pending Approval":"Approved",state]);await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id) VALUES($1,$2,'commission',$3)",[actor.id,action,String(_id)]);await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,$2,$3,$4,'commission',$5)",[updated.rows[0].beneficiary_id,action==="approve"?'commission_approved':'commission_paid',action==="approve"?'Commission approved':'Commission paid',`Commission #${_id} has been marked ${state.toLowerCase()}.`,String(_id)]);
      const notificationPreferences=await getMarketingSetting('notification_preferences',{financialUpdates:true});if(notificationPreferences?.financialUpdates!==false){const managers=await pool.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('admin','master_admin') AND id<>$1",[actor.id]);for(const manager of managers.rows)await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,$2,$3,$4,'commission',$5)",[manager.id,action==="approve"?'commission_approval_recorded':'commission_payment_processed',action==="approve"?'Commission approval recorded':'Commission payment processed',`Commission #${_id} was marked ${state.toLowerCase()}.`,String(_id)]);}
      return send(res,200,{ok:true,state});
    }
    if(url.pathname==="/api/marketing/reports/weekly"&&req.method==="GET"){
      if(!department)return send(res,403,{error:"Team lead or management access is required."});
      if(await getMarketingSetting('reporting_period','daily_and_weekly')==='daily')return send(res,200,{reports:[]});
      const result=await pool.query("SELECT w.*,a.name AS \"teamLeadName\" FROM marketing_weekly_reports w JOIN accounts a ON a.id=w.team_lead_id ORDER BY week_start DESC LIMIT 52");
      return send(res,200,{reports:result.rows});
    }
    if(url.pathname==="/api/marketing/reports/weekly"&&req.method==="POST"){
      if(actor.accountType!=="marketing_lead"&&!isAdministrator(actor))return send(res,403,{error:"Team lead access is required to submit the weekly report."});
      if(await getMarketingSetting('reporting_period','daily_and_weekly')==='daily')return send(res,400,{error:"Weekly department reporting is disabled by the current management configuration."});
      const body=await readBody(req); const start=cleanText(body.weekStart,10); const end=cleanText(body.weekEnd,10);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end)return send(res,400,{error:"Choose a valid reporting week."});
      const [leadSummary,activitySummary,revenueSummary,individualSummary]=await Promise.all([
        pool.query("SELECT status,count(*)::int AS count FROM marketing_leads WHERE created_at::date BETWEEN $1 AND $2 GROUP BY status",[start,end]),
        pool.query("SELECT COALESCE(sum(prospects_identified),0)::int AS prospects,COALESCE(sum(outreach),0)::int AS outreach,COALESCE(sum(responses),0)::int AS responses,COALESCE(sum(followups),0)::int AS followups,COALESCE(sum(meetings),0)::int AS meetings,COALESCE(sum(proposals),0)::int AS proposals FROM marketing_daily_reports WHERE report_date BETWEEN $1 AND $2",[start,end]),
        pool.query("SELECT count(DISTINCT lead_id)::int AS clients,COALESCE(sum(amount-vat),0)::numeric(14,2) AS revenue FROM marketing_client_payments WHERE received_at::date BETWEEN $1 AND $2",[start,end]),
        pool.query("WITH lead_stats AS (SELECT owner_id,count(*)::int AS leads FROM marketing_leads WHERE created_at::date BETWEEN $1 AND $2 GROUP BY owner_id), report_stats AS (SELECT owner_id,sum(outreach)::int AS outreach,sum(responses)::int AS responses FROM marketing_daily_reports WHERE report_date BETWEEN $1 AND $2 GROUP BY owner_id) SELECT a.id,a.name,COALESCE(l.leads,0)::int AS leads,COALESCE(r.outreach,0)::int AS outreach,COALESCE(r.responses,0)::int AS responses FROM accounts a LEFT JOIN lead_stats l ON l.owner_id=a.id LEFT JOIN report_stats r ON r.owner_id=a.id WHERE a.account_type='marketer' AND a.active=true ORDER BY a.name",[start,end]),
      ]);
      const snapshot={statuses:leadSummary.rows,activity:activitySummary.rows[0],clientsAcquired:Number(revenueSummary.rows[0].clients),revenueExcludingVat:revenueSummary.rows[0].revenue,individuals:individualSummary.rows};
      const result=await pool.query(`INSERT INTO marketing_weekly_reports(week_start,week_end,team_lead_id,observations,recommendations,priorities,snapshot,state,submitted_at) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,'Submitted',now()) ON CONFLICT(week_start,team_lead_id) DO UPDATE SET observations=EXCLUDED.observations,recommendations=EXCLUDED.recommendations,priorities=EXCLUDED.priorities,snapshot=EXCLUDED.snapshot,state='Submitted',submitted_at=now() WHERE marketing_weekly_reports.state IN ('Draft','Revision Requested','Rejected') RETURNING *`,[start,end,actor.id,cleanText(body.observations,3000),cleanText(body.recommendations,3000),cleanText(body.priorities,3000),JSON.stringify(snapshot)]);
      if(!result.rowCount)return send(res,409,{error:"This weekly report is already submitted and locked."});
      await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'weekly_report_submitted','weekly_report',$2,$3::jsonb)",[actor.id,String(result.rows[0].id),JSON.stringify({weekStart:start,weekEnd:end,snapshot})]);
      const managers=await pool.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('admin','master_admin')");for(const manager of managers.rows)await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'weekly_report_submitted','Weekly report submitted',$2,'weekly_report',$3)",[manager.id,`${actor.name} submitted the ${start}–${end} department report.`,String(result.rows[0].id)]);
      return send(res,201,{report:result.rows[0]});
    }
    const weeklyReview=url.pathname.match(/^\/api\/marketing\/reports\/weekly\/(\d+)\/review$/);
    if(req.method==="POST"&&weeklyReview){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required to review weekly reports."});
      const body=await readBody(req); const state=["Approved","Rejected","Revision Requested"].includes(body.state)?body.state:"";
      if(!state)return send(res,400,{error:"Choose approve, reject, or request revision."});
      const result=await pool.query("UPDATE marketing_weekly_reports SET state=$2,review_note=$3,reviewed_by=$4,reviewed_at=now() WHERE id=$1 AND state='Submitted' RETURNING id",[Number(weeklyReview[1]),state,cleanText(body.note,2000),actor.id]);
      if(!result.rowCount)return send(res,404,{error:"Submitted weekly report not found."});
      const report=await pool.query("SELECT team_lead_id,week_start,week_end FROM marketing_weekly_reports WHERE id=$1",[Number(weeklyReview[1])]);
      await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'weekly_report_reviewed','weekly_report',$2,$3::jsonb)",[actor.id,String(weeklyReview[1]),JSON.stringify({state,note:cleanText(body.note,2000)})]);
      await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'weekly_report_reviewed','Weekly report reviewed',$2,'weekly_report',$3)",[report.rows[0].team_lead_id,`Management marked the ${report.rows[0].week_start}–${report.rows[0].week_end} report ${state.toLowerCase()}.${body.note?` ${cleanText(body.note,2000)}`:''}`,String(weeklyReview[1])]);
      return send(res,200,{ok:true,state});
    }
    if(url.pathname==="/api/marketing/settings"&&req.method==="GET"){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required for marketing configuration."});
      const result=await pool.query("SELECT setting_key AS key,setting_value AS value,updated_at AS \"updatedAt\" FROM marketing_settings ORDER BY setting_key");
      return send(res,200,{settings:result.rows});
    }
    if(url.pathname==="/api/marketing/settings"&&req.method==="PATCH"){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required for marketing configuration."});
      const body=await readBody(req);const marketer=Number(body.marketerRate);const teamLead=Number(body.teamLeadRate);const hours=Number(body.reportCorrectionHours);const deadline=cleanText(body.reportDeadline,5);const weeklyDeadline=cleanText(body.weeklyReportDeadline,5);const workingDays=Array.isArray(body.workingDays)?[...new Set(body.workingDays.map(Number))]:[];const attributionDays=Number(body.attributionValidityDays);const renewalDays=Number(body.attributionRenewalDays);const reportingPeriod=cleanText(body.reportingPeriod,32);const vatTreatment=cleanText(body.vatTreatment,16);const notificationPreferences=body.notificationPreferences;
      if(!Number.isFinite(marketer)||marketer<0||marketer>0.5||!Number.isFinite(teamLead)||teamLead<0||teamLead>0.25||!Number.isInteger(hours)||hours<1||hours>168)return send(res,400,{error:"Use marketer commission 0–50%, team lead commission 0–25%, and a report correction window of 1–168 hours."});
      if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(deadline)||!workingDays.length||workingDays.some((day)=>!Number.isInteger(day)||day<1||day>7))return send(res,400,{error:"Set a valid reporting deadline and choose at least one working day."});
      if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(weeklyDeadline))return send(res,400,{error:"Set a valid weekly reporting deadline."});
      if(!Number.isInteger(attributionDays)||attributionDays<1||attributionDays>3650||!Number.isInteger(renewalDays)||renewalDays<1||renewalDays>365)return send(res,400,{error:"Attribution validity must be 1–3650 days and renewal extensions 1–365 days."});
      if(!['daily','daily_and_weekly'].includes(reportingPeriod)||!['exclude','include'].includes(vatTreatment)||typeof body.leadApprovalRequired!=='boolean'||typeof body.commissionApprovalRequired!=='boolean')return send(res,400,{error:"Choose a supported reporting period, VAT rule, and approval workflow."});
      if(!notificationPreferences||['reportReminders','followupReminders','weeklyReportReminders','financialUpdates','performanceAlerts'].some((key)=>typeof notificationPreferences[key]!=='boolean'))return send(res,400,{error:"Choose valid in-platform notification preferences."});
      const values={commission_rates:{marketer,teamLead},report_correction_hours:hours,report_deadline:deadline,weekly_report_deadline:weeklyDeadline,working_days:workingDays,reporting_period:reportingPeriod,attribution_validity_days:attributionDays,attribution_renewal_days:renewalDays,lead_approval_required:body.leadApprovalRequired,vat_treatment:vatTreatment,commission_approval_required:body.commissionApprovalRequired,notification_preferences:{inApp:true,reportReminders:notificationPreferences.reportReminders,followupReminders:notificationPreferences.followupReminders,weeklyReportReminders:notificationPreferences.weeklyReportReminders,financialUpdates:notificationPreferences.financialUpdates,performanceAlerts:notificationPreferences.performanceAlerts,email:false}};
      const previous=await pool.query("SELECT setting_key,setting_value FROM marketing_settings WHERE setting_key=ANY($1::text[])",[Object.keys(values)]);const oldValues=Object.fromEntries(previous.rows.map((row)=>[row.setting_key,row.setting_value]));
      for(const [key,value] of Object.entries(values))await pool.query("INSERT INTO marketing_settings(setting_key,setting_value,updated_by,updated_at) VALUES($1,$2::jsonb,$3,now()) ON CONFLICT(setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value,updated_by=EXCLUDED.updated_by,updated_at=now()",[key,JSON.stringify(value),actor.id]);
      await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'settings_updated','settings','marketing',$2::jsonb)",[actor.id,JSON.stringify({previous:oldValues,current:values})]);
      return send(res,200,{ok:true});
    }
    if(url.pathname==="/api/marketing/targets"&&req.method==="GET"){
      if(!department)return send(res,403,{error:"Department access is required for targets."});
      const result=await pool.query(`SELECT t.*,a.name AS "accountName",CASE t.metric WHEN 'leads' THEN (SELECT count(*) FROM marketing_leads l WHERE l.created_at::date BETWEEN t.starts_on AND t.ends_on AND (t.account_id IS NULL OR l.owner_id=t.account_id)) WHEN 'qualified' THEN (SELECT count(*) FROM marketing_leads l WHERE l.status='Qualified' AND l.updated_at::date BETWEEN t.starts_on AND t.ends_on AND (t.account_id IS NULL OR l.owner_id=t.account_id)) WHEN 'proposals' THEN (SELECT count(*) FROM marketing_leads l WHERE l.status IN ('Proposal Sent','Negotiation') AND l.updated_at::date BETWEEN t.starts_on AND t.ends_on AND (t.account_id IS NULL OR l.owner_id=t.account_id)) WHEN 'won' THEN (SELECT count(*) FROM marketing_client_payments p JOIN marketing_leads l ON l.id=p.lead_id WHERE p.received_at::date BETWEEN t.starts_on AND t.ends_on AND (t.account_id IS NULL OR l.owner_id=t.account_id)) WHEN 'outreach' THEN (SELECT COALESCE(sum(r.outreach),0) FROM marketing_daily_reports r WHERE r.report_date BETWEEN t.starts_on AND t.ends_on AND (t.account_id IS NULL OR r.owner_id=t.account_id)) END AS actual FROM marketing_targets t LEFT JOIN accounts a ON a.id=t.account_id ORDER BY starts_on DESC,account_id NULLS FIRST`);
      return send(res,200,{targets:result.rows});
    }
    if(url.pathname==="/api/marketing/targets"&&req.method==="POST"){
      if(!department)return send(res,403,{error:"Marketing team lead or management access is required to propose a target."});
      const body=await readBody(req); const period=body.period; const metric=body.metric; const start=cleanText(body.startsOn,10);const end=cleanText(body.endsOn,10);const value=Number(body.targetValue);const accountId=cleanText(body.accountId,120)||null;
      if(!["weekly","monthly"].includes(period)||!["leads","qualified","proposals","won","outreach"].includes(metric)||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end||!Number.isInteger(value)||value<0)return send(res,400,{error:"Enter a valid period, metric, date range, and non-negative target."});
      if(accountId){const owner=await pool.query("SELECT 1 FROM accounts WHERE id=$1 AND account_type='marketer' AND active=true",[accountId]);if(!owner.rowCount)return send(res,400,{error:"Choose an active marketer."});}
      const status=isAdministrator(actor)?"Approved":"Pending Approval";
      const result=await pool.query("INSERT INTO marketing_targets(period,starts_on,ends_on,metric,target_value,account_id,created_by,approval_status,reviewed_by,reviewed_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $8='Approved' THEN $7 END,CASE WHEN $8='Approved' THEN now() END) RETURNING *",[period,start,end,metric,value,accountId,actor.id,status]);
      await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,$2,'target',$3,$4::jsonb)",[actor.id,isAdministrator(actor)?"target_created":"target_proposed",String(result.rows[0].id),JSON.stringify(result.rows[0])]);
      if(!isAdministrator(actor)){const managers=await pool.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('admin','master_admin')");for(const manager of managers.rows)await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'target_pending_approval','Performance target needs approval',$2,'target',$3)",[manager.id,`${actor.name} proposed a ${period} target for ${metric}.`,String(result.rows[0].id)]);}else{const recipients=await pool.query("SELECT id FROM accounts WHERE active=true AND account_type IN ('marketing_lead','marketer') AND ($1::text IS NULL OR id=$1 OR account_type='marketing_lead')",[accountId]);for(const recipient of recipients.rows)await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'target_created','New departmental target',$2,'target',$3)",[recipient.id,`${actor.name} set a ${period} ${metric} target (${value}) for ${accountId||'the department'}.`,String(result.rows[0].id)]);}
      return send(res,201,{target:result.rows[0]});
    }
    const targetUpdate=url.pathname.match(/^\/api\/marketing\/targets\/(\d+)$/);
    if(req.method==="PATCH"&&targetUpdate){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required to modify performance targets."});
      const body=await readBody(req);const value=Number(body.targetValue);const reason=cleanText(body.reason,1000);
      if(!Number.isInteger(value)||value<0||reason.length<8)return send(res,400,{error:"Enter a non-negative target and a reason of at least 8 characters."});
      const client=await pool.connect();let result;
      try{await client.query("BEGIN");const previous=await client.query("SELECT target_value,approval_status,created_by FROM marketing_targets WHERE id=$1 FOR UPDATE",[Number(targetUpdate[1])]);if(!previous.rowCount){await client.query("ROLLBACK");return send(res,404,{error:"Performance target not found."});}if(previous.rows[0].approval_status!=='Approved'){await client.query("ROLLBACK");return send(res,409,{error:"Only approved targets can be modified. Review pending proposals first."});}result=await client.query("UPDATE marketing_targets SET target_value=$2,reviewed_by=$3,reviewed_at=now(),review_note=$4 WHERE id=$1 RETURNING *",[Number(targetUpdate[1]),value,actor.id,reason]);await client.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'target_modified','target',$2,$3::jsonb)",[actor.id,String(targetUpdate[1]),JSON.stringify({previousValue:previous.rows[0].target_value,newValue:value,reason})]);await client.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'target_modified','Performance target updated',$2,'target',$3)",[previous.rows[0].created_by,`Management changed an approved target from ${previous.rows[0].target_value} to ${value}. ${reason}`,String(targetUpdate[1])]);await client.query("COMMIT");}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}return send(res,200,{target:result.rows[0]});
    }
    const targetReview=url.pathname.match(/^\/api\/marketing\/targets\/(\d+)\/review$/);
    if(req.method==="POST"&&targetReview){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required to approve performance targets."});
      const body=await readBody(req);const state=["Approved","Rejected"].includes(body.state)?body.state:"";const note=cleanText(body.note,1000);if(!state)return send(res,400,{error:"Choose approve or reject."});
      const result=await pool.query("UPDATE marketing_targets SET approval_status=$2,reviewed_by=$3,reviewed_at=now(),review_note=$4 WHERE id=$1 AND approval_status='Pending Approval' RETURNING id,created_by",[Number(targetReview[1]),state,actor.id,note]);if(!result.rowCount)return send(res,409,{error:"This target is no longer awaiting approval."});
      await pool.query("INSERT INTO marketing_audit_log(actor_id,action,entity_type,entity_id,details) VALUES($1,'target_reviewed','target',$2,$3::jsonb)",[actor.id,String(targetReview[1]),JSON.stringify({state,note})]);
      await pool.query("INSERT INTO marketing_notifications(recipient_id,kind,title,body,entity_type,entity_id) VALUES($1,'target_reviewed','Performance target reviewed',$2,'target',$3)",[result.rows[0].created_by,`Management ${state.toLowerCase()} your target proposal.${note?` ${note}`:''}`,String(targetReview[1])]);return send(res,200,{ok:true,state});
    }
    if(url.pathname==="/api/marketing/audit"&&req.method==="GET"){
      if(!isAdministrator(actor))return send(res,403,{error:"Management access is required for audit history."});
      const result=await pool.query("SELECT l.*,a.name AS \"actorName\" FROM marketing_audit_log l JOIN accounts a ON a.id=l.actor_id ORDER BY l.created_at DESC LIMIT 500");
      return send(res,200,{events:result.rows});
    }
    return send(res,404,{error:"Marketing endpoint not found."});
  }

  if (req.method === "GET" && url.pathname === "/api/internship-tracks")
    return send(res, 200, { tracks: await store.listInternshipTracks() });

  const publicImageRoute = url.pathname.match(/^\/api\/media\/([0-9a-f-]{36})$/i);
  if (req.method === "GET" && publicImageRoute) {
    const image = await store.findDashboardImage(publicImageRoute[1]);
    if (!image) return send(res, 404, { error: "Image not found." });
    return sendImage(res, image);
  }

  if ((url.pathname === "/api/media/library" && ["GET", "POST"].includes(req.method)) || (url.pathname.startsWith("/api/media/library/") && req.method === "DELETE")) {
    const current = await currentSession(req);
    if (!current || !["staff", "intern", "admin", "master_admin", "marketer", "marketing_lead"].includes(current.account.accountType))
      return send(res, 401, { error: "Sign in to manage your files and media." });

    if (req.method === "GET") {
      const [images, usage] = await Promise.all([
        store.listDashboardImages(current.account.id),
        store.getDashboardImageUsage(current.account.id),
      ]);
      return send(res, 200, { images: images.map((image) => ({ ...image, url: `/api/media/${image.id}` })), usage });
    }

    if (req.method === "POST") {
      const body = await readBody(req, 7_100_000);
      const contentType = String(body.contentType || "").toLowerCase();
      if (!["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(contentType))
        return send(res, 400, { error: "Upload a JPEG, PNG, WebP, GIF, PDF, DOC, or DOCX file." });
      if (typeof body.data !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.data) || body.data.length % 4 !== 0)
        return send(res, 400, { error: "The selected file could not be read." });
      const content = Buffer.from(body.data, "base64");
      if (!content.length || content.length > 5 * 1024 * 1024 || content.toString("base64") !== body.data)
        return send(res, 400, { error: "Files must be smaller than 5 MB." });
      const signatures = {
        "image/jpeg": content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff,
        "image/png": content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
        "image/webp": content.length >= 12 && content.toString("ascii", 0, 4) === "RIFF" && content.toString("ascii", 8, 12) === "WEBP",
        "image/gif": ["GIF87a", "GIF89a"].includes(content.toString("ascii", 0, 6)),
        "application/pdf": content.length >= 5 && content.toString("ascii", 0, 5) === "%PDF-",
        "application/msword": content.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": content.length >= 4 && content.toString("ascii", 0, 4) === "PK\u0003\u0004",
      };
      if (!signatures[contentType]) return send(res, 400, { error: "The selected file does not match its file type." });
      const usage = await store.getDashboardImageUsage(current.account.id);
      if (usage.byteSize + content.length > 50 * 1024 * 1024 || usage.count >= 200)
        return send(res, 413, { error: "Your file library is full. Remove a file before uploading more." });
      const originalName = cleanText(body.name, 180).replace(/[\\/\u0000-\u001f]/g, "_") || "image";
      const id = randomUUID();
      const cloudinaryMedia = await uploadCloudinaryMedia({ id, content, contentType, originalName });
      let image;
      try {
        image = await store.saveDashboardImage({
          id, accountId: current.account.id, originalName, contentType, content, cloudinaryMedia,
        });
      } catch (error) {
        if (cloudinaryMedia) await deleteCloudinaryMedia(cloudinaryMedia);
        throw error;
      }
      return send(res, 201, { image: { ...image, url: `/api/media/${image.id}` } });
    }

    const deleteRoute = url.pathname.match(/^\/api\/media\/library\/([0-9a-f-]{36})$/i);
    if (deleteRoute) {
      const image = await store.findOwnedDashboardImage(current.account.id, deleteRoute[1]);
      if (!image) return send(res, 404, { error: "File not found in your library." });
      if (await store.isDashboardImageInUse(current.account.id, deleteRoute[1]))
        return send(res, 409, { error: "This file is being used as a profile or portfolio photo. Change or remove that photo before deleting the file." });
      const removed = await store.deleteDashboardImage(current.account.id, deleteRoute[1]);
      if (!removed && await store.isDashboardImageInUse(current.account.id, deleteRoute[1]))
        return send(res, 409, { error: "This file is being used as a profile or portfolio photo. Change or remove that photo before deleting the file." });
      if (removed && image?.cloudinaryPublicId) await deleteCloudinaryMedia({ publicId: image.cloudinaryPublicId, resourceType: image.cloudinaryResourceType });
      return removed ? send(res, 200, { ok: true }) : send(res, 404, { error: "File not found in your library." });
    }
  }

  const certificateRoute = url.pathname.match(/^\/api\/certificates\/([0-9a-f-]{36})\/(image|pdf)$/i);
  if (certificateRoute && req.method === "GET") {
    const certificate = await store.findInternshipCertificate(certificateRoute[1]);
    if (!certificate) return send(res, 404, { error: "Certificate not found." });
    if (certificateRoute[2] === "image") {
      res.writeHead(200, { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" });
      return res.end(certificate.imageSvg);
    }
    const current = await currentSession(req);
    if (!current || (current.account.id !== certificate.internAccountId && !isAdministrator(current.account)))
      return send(res, 403, { error: "Only this intern and administrators can download the certificate." });
    const logo = await readFile(new URL("../../frontend/public/assets/weblox-logo-light.png", import.meta.url));
    let artwork = certificate.imageSvg.replace(/xlink:href="(?:https?:\/\/[^\"]*)?\/assets\/weblox-logo-light\.png"/g, `xlink:href="data:image/png;base64,${logo.toString("base64")}"`);
    for (const field of ["signature1Url", "signature2Url"]) {
      const imageUrl = certificate.certificateData?.[field];
      const imageMatch = typeof imageUrl === "string" && imageUrl.match(/\/api\/media\/([0-9a-f-]{36})$/i);
      if (!imageMatch) continue;
      const signature = await store.findDashboardImage(imageMatch[1]);
      if (signature?.contentType === "image/png") {
        const dataUri = `data:image/png;base64,${signature.content.toString("base64")}`;
        artwork = artwork.replaceAll(`xlink:href="${imageUrl}"`, `xlink:href="${dataUri}"`)
          .replaceAll(`xlink:href="${allowedOrigin.replace(/\/$/, "")}${imageUrl}"`, `xlink:href="${dataUri}"`);
      }
    }
    const rendered = new Resvg(artwork, { fitTo: { mode: "width", value: 3600 } }).render().asPng();
    return sendCertificatePdf(res, { ...certificate, pdf: createCertificatePdfFromArtwork(rendered) });
  }

  if (url.pathname === "/api/admin/certificates" && ["GET", "POST"].includes(req.method)) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    if (req.method === "GET") {
      const certificates = await store.listInternshipCertificates();
      return send(res, 200, { certificates: certificates.map((item) => ({
        ...item,
        imageUrl: `/api/certificates/${item.id}/image`,
        pdfUrl: `/api/certificates/${item.id}/pdf`,
      })) });
    }
    const body = await readBody(req);
    const internId = cleanText(body.internAccountId, 100);
    const intern = (await store.listPeople("intern")).find((person) => person.id === internId);
    if (!intern) return send(res, 404, { error: "Select an existing intern account." });
    const name = cleanText(body.name, 120) || intern.name;
    const track = cleanText(body.track, 120);
    const dateValue = (value) => {
      const text = cleanText(value, 10);
      if (!text) return "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
      const parsed = new Date(`${text}T00:00:00.000Z`);
      return Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== text ? null : text;
    };
    const startDate = dateValue(body.startDate);
    const completionDate = dateValue(body.completionDate);
    if (!name || !track || startDate === null || completionDate === null || (startDate && completionDate && completionDate < startDate))
      return send(res, 400, { error: "Enter the intern name, program or track, and valid dates." });
    const id = randomUUID();
    const credentialId = `webloxel-INT-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const signatureAsset = async (field) => {
      const value = cleanText(body[field], 2048);
      if (!value) return null;
      if (!/^\/api\/media\/[0-9a-f-]{36}$/i.test(value)) throw new Error(`Choose a PNG from your uploaded files for ${field}.`);
      const asset = await store.findOwnedDashboardImage(current.account.id, value.slice("/api/media/".length));
      if (!asset || asset.contentType !== "image/png") throw new Error(`Choose an uploaded PNG for ${field}.`);
      const storedAsset = await store.findDashboardImage(value.slice("/api/media/".length));
      return { url: value, content: storedAsset.content };
    };
    let signature1, signature2, logo;
    try {
      [signature1, signature2, logo] = await Promise.all([
        signatureAsset("signature1Url"), signatureAsset("signature2Url"),
        readFile(new URL("../../frontend/public/assets/weblox-logo-light.png", import.meta.url)),
      ]);
    } catch (error) {
      if (error.code === "ENOENT") throw error;
      return send(res, 400, { error: error.message || "Could not load certificate image assets." });
    }
    const imageAssets = { signature1: signature1?.content, signature2: signature2?.content, logo };
    const certificateData = {
      name, track, startDate, completionDate,
      description: cleanText(body.description, 500) || "For outstanding dedication, practical contribution, and successful completion of the webloxel Internship Program.",
      credentialId,
      issuedAt: new Date().toISOString().slice(0, 10),
      signatory1Name: cleanText(body.signatory1Name, 120) || "Chukwuemeka Nkama",
      signatory1Title: cleanText(body.signatory1Title, 120) || "Founder & Team Lead",
      signatory2Name: cleanText(body.signatory2Name, 120),
      signatory2Title: cleanText(body.signatory2Title, 120),
      signature1Url: signature1?.url || "",
      signature2Url: signature2?.url || "",
    };
    const imageSvg = createCertificateSvg({ certificateData }, allowedOrigin.replace(/\/$/, ""), imageAssets);
    const certificatePng = new Resvg(imageSvg, { fitTo: { mode: "width", value: 3600 } }).render().asPng();
    const pdf = createCertificatePdfFromArtwork(certificatePng);
    const saved = await store.issueInternshipCertificate({
      id, credentialId, internAccountId: intern.id, issuedByAccountId: current.account.id,
      certificateData, pdf, imageSvg,
    });
    return send(res, 201, {
      certificate: {
        ...saved, internName: intern.name, internEmail: intern.email,
        imageUrl: `/api/certificates/${id}/image`, pdfUrl: `/api/certificates/${id}/pdf`,
      },
    });
  }

  const publicPortfolioRoute = url.pathname.match(/^\/api\/portfolios\/public\/([a-z0-9-]{1,180})$/i);
  if (req.method === "GET" && publicPortfolioRoute) {
    const portfolio = await store.findPublishedPortfolio(publicPortfolioRoute[1].toLowerCase());
    if (!portfolio) return send(res, 404, { error: "This portfolio is unavailable." });
    return send(res, 200, { portfolio });
  }

  if (url.pathname === "/api/portfolios/me") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "staff")
      return send(res, 401, { error: "A staff session is required." });
    if (req.method === "GET")
      return send(res, 200, { portfolio: await store.getPortfolio(current.account.id) });
    if (req.method === "PUT") {
      const body = await readBody(req, 2 * 1024 * 1024);
      if (!body || typeof body !== "object" || Array.isArray(body))
        return send(res, 400, { error: "Portfolio data must be a JSON object." });
      const draft = cleanPortfolio(body, current.account);
      return send(res, 200, { portfolio: await store.savePortfolioDraft(current.account.id, draft) });
    }
  }

  const adminPortfolioRoute = url.pathname.match(/^\/api\/admin\/staff\/([^/]+)\/portfolio$/);
  if (adminPortfolioRoute) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Master administrator access is required." });
    const accountId = decodeURIComponent(adminPortfolioRoute[1]);
    const staff = await store.findStaffAccount(accountId);
    if (!staff) return send(res, 404, { error: "Staff account not found." });
    if (req.method === "GET")
      return send(res, 200, { portfolio: await store.getPortfolio(accountId) });
    if (req.method === "PUT") {
      const body = await readBody(req, 2 * 1024 * 1024);
      if (!body || typeof body !== "object" || Array.isArray(body))
        return send(res, 400, { error: "Portfolio data must be a JSON object." });
      const draft = cleanPortfolio(body, staff);
      const portfolio = await store.savePortfolioDraft(accountId, draft);
      await store.recordPortfolioAdminEdit({ accountId, actor: current.account });
      return send(res, 200, { portfolio });
    }
  }

  const adminPortfolioPublishRoute = url.pathname.match(/^\/api\/admin\/staff\/([^/]+)\/portfolio\/(publish|unpublish)$/);
  if (req.method === "POST" && adminPortfolioPublishRoute) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Master administrator access is required." });
    const accountId = decodeURIComponent(adminPortfolioPublishRoute[1]);
    const staff = await store.findStaffAccount(accountId);
    if (!staff) return send(res, 404, { error: "Staff account not found." });
    if (adminPortfolioPublishRoute[2] === "unpublish") {
      const portfolio = await store.unpublishPortfolio(accountId);
      if (!portfolio) return send(res, 404, { error: "There is no saved portfolio to unpublish." });
      return send(res, 200, { portfolio });
    }
    const portfolio = await store.getPortfolio(accountId);
    const draft = portfolio?.draft;
    if (!draft?.name || !draft?.title || !draft?.biography)
      return send(res, 400, { error: "Add the staff member's name, professional title, and biography before publishing." });
    const slugBase = draft.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "staff-portfolio";
    const published = await store.publishPortfolio(accountId, slugBase);
    return send(res, 200, { portfolio: published });
  }

  if (req.method === "POST" && url.pathname === "/api/portfolios/me/publish") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "staff")
      return send(res, 401, { error: "A staff session is required." });
    const portfolio = await store.getPortfolio(current.account.id);
    const draft = portfolio?.draft;
    if (!draft?.name || !draft?.title || !draft?.biography)
      return send(res, 400, { error: "Add your name, professional title, and biography before publishing." });
    const slugBase = (draft.name || current.account.name)
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "staff-portfolio";
    const published = await store.publishPortfolio(current.account.id, slugBase);
    return send(res, 200, { portfolio: published });
  }

  if (req.method === "POST" && url.pathname === "/api/portfolios/me/unpublish") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "staff")
      return send(res, 401, { error: "A staff session is required." });
    const portfolio = await store.unpublishPortfolio(current.account.id);
    if (!portfolio) return send(res, 404, { error: "There is no saved portfolio to unpublish." });
    return send(res, 200, { portfolio });
  }

  if (req.method === "POST" && url.pathname === "/api/enquiries") {
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    const company = String(body.company || "").trim();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const phone = String(body.phone || "").trim();
    const projectType = String(body.projectType || "").trim();
    const budgetRange = String(body.budgetRange || "").trim();
    const description = String(body.description || "").trim();
    const timeline = String(body.timeline || "").trim();
    if (
      !name ||
      !email ||
      !projectType ||
      !budgetRange ||
      !description ||
      !timeline
    ) {
      return send(res, 400, {
        error:
          "Name, email, project type, budget range, project description, and timeline are required.",
      });
    }
    const enquiry = await store.createEnquiry({
      name,
      company,
      email,
      phone,
      projectType,
      budgetRange,
      description,
      timeline,
    });
    return send(res, 201, { enquiry });
  }

  if (req.method === "POST" && url.pathname === "/api/internship-applications") {
    const body = await readBody(req, 8 * 1024 * 1024);
    const fields = [
      "fullName", "email", "phone", "track", "background", "skills",
      "motivation", "startDate", "duration", "availability",
    ];
    const application: Record<string, any> = Object.fromEntries(
      fields.map((field) => [field, String(body[field] || "").trim()]),
    );
    application.email = application.email.toLowerCase();
    if (application.duration !== "3 months")
      return send(res, 400, { error: "The internship program duration must be three months." });
    if (fields.some((field) => !application[field]) || body.consent !== true)
      return send(res, 400, { error: "Complete all required fields and confirm the accuracy statement." });
    if (!await store.isInternshipTrackSelectable(application.track))
      return send(res, 400, { error: "Choose an internship track that is currently open for applications." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(application.email))
      return send(res, 400, { error: "Enter a valid email address." });
    const resume = body.resume;
    if (!resume || typeof resume !== "object" || typeof resume.data !== "string")
      return send(res, 400, { error: "Please attach your CV or résumé." });
    const fileTypes = {
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
    const extension = String(resume.name || "").split(".").pop().toLowerCase();
    const size = Buffer.from(resume.data, "base64").length;
    if (!fileTypes[extension] || size > 5 * 1024 * 1024)
      return send(res, 400, { error: "Upload a PDF, DOC, or DOCX file no larger than 5 MB." });
    application.backgroundDetails = String(body.backgroundDetails || "").trim();
    application.portfolioUrl = String(body.portfolioUrl || "").trim();
    application.githubUrl = String(body.githubUrl || "").trim();
    application.linkedinUrl = String(body.linkedinUrl || "").trim();
    application.contribution = String(body.contribution || "").trim();
    application.resume = { name: String(resume.name || "resume"), type: fileTypes[extension], size, data: resume.data };
    const saved = await store.createInternshipApplication(application);
    return send(res, 201, { application: { id: saved.id, createdAt: saved.createdAt } });
  }

  if (req.method === "POST" && url.pathname === "/api/auth/activate") {
    const body = await readBody(req);
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");
    const invite = String(body.invite || "").trim();
    if (!validEmail(email) || invite.length < 32 || password.length < 8)
      return send(res, 400, { error: "Enter a valid email, a valid staff invitation, and a password of at least 8 characters." });
    const credentials = await passwordRecord(password);
    const account = {
      id: randomUUID(),
      email,
      name: "",
      role: "staff",
      accountType: "staff",
      ...credentials,
      createdAt: new Date().toISOString(),
    };
    try {
      const activated = await store.activateStaffInvitation({
        email,
        tokenHash: createHash("sha256").update(invite).digest("hex"),
        account,
      });
      if (!activated) return send(res, 400, { error: "That staff invitation is invalid, expired, or already used." });
      account.accountType = activated;
      return send(res, 201, { account: publicAccount(account) });
    } catch (error) {
      if (error.code === "23505") return send(res, 409, { error: "An account already exists for this email." });
      throw error;
    }
  }

  if (req.method === "POST" && url.pathname === "/api/admin/staff/invitations") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const body = await readBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const role = String(body.role || "").trim();
    const accountType = String(body.accountType || "staff").trim();
    const jobType = String(body.jobType || "Full-time").trim();
    const gender = String(body.gender || "").trim().slice(0, 60);
    if (!validEmail(email) || !name || name.length > 120 || !role || role.length > 80 || !jobType || jobType.length > 80 || !["staff", "marketing_lead", "marketer"].includes(accountType))
      return send(res, 400, { error: "Enter a valid email, full name, and job role." });
    const token = randomBytes(32).toString("base64url");
    try {
      await store.createStaffInvitation({
        email,
        name,
        role,
        jobType,
        gender,
        accountType,
        actor: current.account,
        tokenHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 48).toISOString(),
      });
    } catch (error) {
      if (error.code === "STAFF_ACCOUNT_EXISTS") return send(res, 409, { error: error.message });
      throw error;
    }
    const inviteUrl = new URL("/staff-sign-in", allowedOrigin);
    inviteUrl.searchParams.set("email", email);
    inviteUrl.searchParams.set("invite", token);
    const workspaceRoles = { staff: "Staff member", marketer: "Digital marketer", marketing_lead: "Marketing team lead" };
    const delivery = await sendStaffInvitationEmail({
      email,
      name,
      jobRole: role,
      workspaceRole: workspaceRoles[accountType] || "Staff member",
      inviteUrl: inviteUrl.toString(),
    });
    return send(res, 201, {
      inviteUrl: inviteUrl.toString(),
      expiresInHours: 48,
      emailSent: delivery.sent,
      emailStatus: delivery.status,
    }, { "cache-control": "no-store" });
  }

  if (req.method === "GET" && url.pathname === "/api/admin/staff") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    return send(res, 200, { staff: await store.listStaff() });
  }

  const promoteStaffMatch = url.pathname.match(/^\/api\/admin\/staff\/([^/]+)\/promote$/);
  if (req.method === "POST" && promoteStaffMatch) {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    const temporaryPassword = randomBytes(12).toString("base64url");
    const credentials = await passwordRecord(temporaryPassword);
    const promoted = await store.promoteStaffToAdmin({ id: decodeURIComponent(promoteStaffMatch[1]), ...credentials, actor: current.account });
    if (!promoted) return send(res, 404, { error: "Active staff account not found." });
    return send(res, 200, { staff: promoted, temporaryPassword }, { "cache-control": "no-store" });
  }

  if (url.pathname === "/api/staff/attendance") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "staff")
      return send(res, 401, { error: "A staff session is required for attendance." });
    if (req.method === "GET") return send(res, 200, { attendance: await store.getAttendance(current.account.id, reportDateInZone()) });
    if (req.method === "POST") {
      const body = await readBody(req);
      if (!["clock_in", "clock_out"].includes(body.action))
        return send(res, 400, { error: "Choose clock in or clock out." });
      const result = await store.recordAttendance(current.account.id, body.action, reportDateInZone());
      return result.error ? send(res, 409, { error: result.error }) : send(res, 200, { attendance: result.attendance });
    }
  }

  if (url.pathname === "/api/workspace/inbox" && req.method === "GET") {
    const current = await currentSession(req);
    if (!current || !["staff", "intern"].includes(current.account.accountType))
      return send(res, 401, { error: "A staff or intern session is required." });
    return send(res, 200, { messages: await store.listInbox(current.account.id) });
  }

  const inboxReadMatch = url.pathname.match(/^\/api\/workspace\/inbox\/([^/]+)\/read$/);
  if (req.method === "POST" && inboxReadMatch) {
    const current = await currentSession(req);
    if (!current || !["staff", "intern"].includes(current.account.accountType))
      return send(res, 401, { error: "A staff or intern session is required." });
    const messageId = decodeURIComponent(inboxReadMatch[1]);
    if (!await store.markInboxRead(current.account.id, messageId))
      return send(res, 404, { error: "Inbox message not found." });
    return send(res, 200, { ok: true });
  }

  if (url.pathname === "/api/admin/workspace/recipients" && req.method === "GET") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    return send(res, 200, { recipients: await store.listReportRecipients(), sentMessages: await store.listSentWorkspaceMessages() });
  }

  if (url.pathname === "/api/admin/internship-applications" && req.method === "GET") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    return send(res, 200, { applications: await store.listInternshipApplications() });
  }

  if (url.pathname === "/api/admin/enquiries" && req.method === "GET") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    return send(res, 200, { enquiries: await store.listEnquiries() });
  }

  if (url.pathname === "/api/admin/internship-tracks") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    if (req.method === "GET")
      return send(res, 200, { tracks: await store.listInternshipTracks() });
    if (req.method === "POST") {
      const body = await readBody(req);
      const name = String(body.name || "").trim();
      if (!name || name.length > 100)
        return send(res, 400, { error: "Track name must be between 1 and 100 characters." });
      if (body.isSelectable !== undefined && typeof body.isSelectable !== "boolean")
        return send(res, 400, { error: "Choose whether applications are open for this track." });
      const track = await store.createInternshipTrack(name, body.isSelectable === true);
      if (!track) return send(res, 409, { error: "An internship track with that name already exists." });
      return send(res, 201, { track });
    }
  }

  const internshipTrackMatch = url.pathname.match(/^\/api\/admin\/internship-tracks\/(\d+)$/);
  if (internshipTrackMatch && ["PATCH", "DELETE"].includes(req.method)) {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    if (req.method === "PATCH") {
      const body = await readBody(req);
      if (typeof body.isSelectable !== "boolean")
        return send(res, 400, { error: "Choose whether applications are open for this track." });
      const track = await store.setInternshipTrackSelectable(internshipTrackMatch[1], body.isSelectable);
      if (!track) return send(res, 404, { error: "Internship track not found." });
      return send(res, 200, { track });
    }
    if (!await store.deleteInternshipTrack(internshipTrackMatch[1]))
      return send(res, 404, { error: "Internship track not found." });
    return send(res, 200, { ok: true });
  }

  const applicantResumeMatch = url.pathname.match(/^\/api\/admin\/internship-applications\/(\d+)\/resume$/);
  if (req.method === "GET" && applicantResumeMatch) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const resume = await store.getInternshipApplicationResume(applicantResumeMatch[1]);
    if (!resume?.data) return send(res, 404, { error: "Applicant CV not found." });
    res.writeHead(200, { "content-type": resume.type, "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(resume.name || 'applicant-cv')}`, "cache-control": "private, no-store" });
    return res.end(Buffer.from(resume.data, "base64"));
  }

  if (url.pathname === "/api/admin/portfolio/me") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    if (req.method === "GET") return send(res, 200, { portfolio: await store.getPortfolio(current.account.id) });
    if (req.method === "PUT") {
      const body = await readBody(req, 2 * 1024 * 1024);
      if (!body || typeof body !== "object" || Array.isArray(body)) return send(res, 400, { error: "Portfolio data must be a JSON object." });
      return send(res, 200, { portfolio: await store.savePortfolioDraft(current.account.id, cleanPortfolio(body, current.account)) });
    }
  }

  if (url.pathname === "/api/admin/portfolio/me/publish" && req.method === "POST") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin") return send(res, 403, { error: "Master administrator access is required." });
    const portfolio = await store.getPortfolio(current.account.id);
    if (!portfolio?.draft) return send(res, 400, { error: "Save your portfolio before publishing." });
    const slugBase = (current.account.name || "master-admin").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "master-admin";
    return send(res, 200, { portfolio: await store.publishPortfolio(current.account.id, slugBase) });
  }

  if (url.pathname === "/api/admin/portfolio/me/unpublish" && req.method === "POST") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin") return send(res, 403, { error: "Master administrator access is required." });
    const portfolio = await store.unpublishPortfolio(current.account.id);
    if (!portfolio) return send(res, 404, { error: "There is no saved portfolio to unpublish." });
    return send(res, 200, { portfolio });
  }


  if (url.pathname === "/api/admin/workspace/report-preview" && req.method === "GET") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account)) return send(res, 403, { error: "Administrator access is required." });
    const { people, attendance, checkins } = await store.getWeeklyReportData();
    const lines = [`Weekly attendance and check-in summary · ${reportDateInZone()}`, ''];
    for (const person of people) {
      const attended = attendance.filter((row) => row.accountId === person.id);
      const updates = checkins.filter((row) => row.accountId === person.id);
      lines.push(person.accountType === 'staff'
        ? `${person.name} (${person.role}) — ${attended.filter((row) => row.clockInAt).length} attendance days; ${attended.filter((row) => row.clockOutAt).length} clock-outs.`
        : `${person.name} (Intern) — ${updates.filter((row) => row.morning).length} morning and ${updates.filter((row) => row.evening).length} evening check-ins.`);
    }
    const reportDate = reportDateInZone();
    const sent = await store.findScheduledReport(reportDate);
    return send(res, 200, { subject: `Weekly team report · ${reportDate}`, body: lines.join('\n'), alreadySent: Boolean(sent?.id) });
  }

  if (url.pathname === "/api/admin/workspace/messages" && req.method === "POST") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const body = await readBody(req, 100_000);
    const type = body.type === "weekly_report" ? "weekly_report" : "announcement";
    const subject = cleanText(body.subject, 180);
    const messageBody = cleanText(body.body, 20_000);
    const recipientIds = [...new Set(Array.isArray(body.recipientIds) ? body.recipientIds.map((id) => cleanText(id, 120)).filter(Boolean) : [])].slice(0, 1000);
    if (!subject || !messageBody || !recipientIds.length)
      return send(res, 400, { error: "Enter a subject and message, and select at least one recipient." });
    const result = await store.sendWorkspaceMessage({ type, subject, body: messageBody, sender: current.account, recipientIds });
    return send(res, 201, result);
  }

  if (url.pathname === "/api/intern/me/certificates" && req.method === "GET") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "intern")
      return send(res, 401, { error: "An intern session is required." });
    const certificates = await store.listMyInternshipCertificates(current.account.id);
    return send(res, 200, { certificates: certificates.map((item) => ({
      ...item,
      imageUrl: `/api/certificates/${item.id}/image`,
      pdfUrl: `/api/certificates/${item.id}/pdf`,
    })) });
  }

  if (url.pathname === "/api/profile" && req.method === "PUT") {
    const current = await currentSession(req);
    if (!current) return send(res, 401, { error: "Sign in to update your profile." });
    const body = await readBody(req, 4_096);
    const name = cleanText(body.name, 120);
    if (!name) return send(res, 400, { error: "Enter a display name." });
    const account = await store.updateAccountProfile(current.account.id, name);
    if (!account) return send(res, 404, { error: "Your account could not be updated." });
    return send(res, 200, { account: publicAccount(account) });
  }

  if (["/api/profile/photo", "/api/intern/me/profile"].includes(url.pathname) && req.method === "PUT") {
    const current = await currentSession(req);
    const internOnlyRoute = url.pathname === "/api/intern/me/profile";
    if (!current || (internOnlyRoute && current.account.accountType !== "intern"))
      return send(res, 401, { error: internOnlyRoute ? "An intern session is required." : "Sign in to update your profile photo." });
    const body = await readBody(req, 4_096);
    const profilePhotoUrl = cleanText(body.profilePhotoUrl, 2048);
    if (profilePhotoUrl && !/^\/api\/media\/[0-9a-f-]{36}$/i.test(profilePhotoUrl))
      return send(res, 400, { error: "Choose a profile picture from your uploaded files." });
    if (profilePhotoUrl) {
      const photoId = profilePhotoUrl.slice("/api/media/".length);
      const photo = await store.findOwnedDashboardImage(current.account.id, photoId);
      if (!photo || !photo.contentType.startsWith("image/"))
        return send(res, 400, { error: "Choose an image you uploaded to your files." });
    }
    const account = await store.updateAccountProfilePhoto(current.account.id, profilePhotoUrl);
    if (!account) return send(res, 404, { error: "Your account could not be updated." });
    return send(res, 200, { account: publicAccount(account) });
  }

  if (url.pathname === "/api/intern/me/checkins") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "intern")
      return send(res, 401, { error: "An intern session is required." });
    if (req.method === "GET") {
      return send(res, 200, { checkins: await store.listMyInternCheckins(current.account.id) });
    }
    if (req.method === "POST") {
      const body = await readBody(req);
      if (!["morning", "evening"].includes(body.slot) || typeof body.text !== "string" || !body.text.trim() || body.text.length > 3000)
        return send(res, 400, { error: "Enter a check-in update of up to 3,000 characters." });
      return send(res, 200, { checkin: await store.saveInternCheckin(current.account.id, body.slot, body.text.trim()) });
    }
  }

  if (url.pathname === "/api/admin/activity") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    if (req.method === "GET")
      return send(res, 200, { staffActivity: await store.listStaffActivity(), internCheckins: await store.listInternCheckins(), audit: await store.listAdminAudit() });
  }

  const staffRecordMatch = url.pathname.match(/^\/api\/admin\/staff\/([^/]+)$/);
  if (staffRecordMatch && ["PUT", "DELETE"].includes(req.method)) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const id = decodeURIComponent(staffRecordMatch[1]);
    if (req.method === "DELETE") {
      if (!await store.setPersonActive(id, "staff", false, current.account)) return send(res, 404, { error: "Staff account not found." });
      return send(res, 200, { ok: true });
    }
    const body = await readBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const role = String(body.role || "").trim();
    const jobType = String(body.jobType || "Full-time").trim();
    const gender = String(body.gender || "").trim().slice(0, 60);
    const oldEmail = String(body.oldEmail || "").trim().toLowerCase();
    if (!validEmail(email) || !validEmail(oldEmail) || !name || name.length > 120 || !role || role.length > 80 || !jobType || jobType.length > 80)
      return send(res, 400, { error: "Enter a valid name, email, and role." });
    try {
      const staff = await store.updateStaff({ id, oldEmail, email, name, role, jobType, gender, actor: current.account });
      return staff ? send(res, 200, { staff }) : send(res, 404, { error: "Staff account not found." });
    } catch (error) {
      if (error.code === "23505") return send(res, 409, { error: "An account already exists for this email." });
      throw error;
    }
  }

  const pendingStaffMatch = url.pathname.match(/^\/api\/admin\/staff-directory\/([^/]+)$/);
  if (pendingStaffMatch && ["PUT", "DELETE"].includes(req.method)) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const email = decodeURIComponent(pendingStaffMatch[1]).trim().toLowerCase();
    if (req.method === "DELETE") {
      if (!await store.removePendingStaff(email, current.account)) return send(res, 404, { error: "Pending staff invitation not found." });
      return send(res, 200, { ok: true });
    }
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    const role = String(body.role || "").trim();
    const jobType = String(body.jobType || "Full-time").trim();
    const gender = String(body.gender || "").trim().slice(0, 60);
    if (!name || name.length > 120 || !role || role.length > 80 || !jobType || jobType.length > 80)
      return send(res, 400, { error: "Enter a valid name and role." });
    if (!await store.updatePendingStaff(email, name, role, jobType, gender, current.account)) return send(res, 404, { error: "Pending staff invitation not found." });
    return send(res, 200, { ok: true });
  }

  const restoreMatch = url.pathname.match(/^\/api\/admin\/(staff|interns)\/([^/]+)\/restore$/);
  if (req.method === "POST" && restoreMatch) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const type = restoreMatch[1] === "staff" ? "staff" : "intern";
    if (!await store.setPersonActive(decodeURIComponent(restoreMatch[2]), type, true, current.account))
      return send(res, 404, { error: "Account not found." });
    return send(res, 200, { ok: true });
  }

  if (url.pathname === "/api/admin/interns") {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    if (req.method === "GET") return send(res, 200, { interns: await store.listPeople("intern") });
    if (req.method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const name = String(body.name || "").trim();
      const role = String(body.role || "Intern").trim();
      const jobType = String(body.jobType || "Internship").trim();
      const gender = String(body.gender || "").trim().slice(0, 60);
      const password = String(body.password || "");
      if (!validEmail(email) || !name || name.length > 120 || !role || role.length > 80 || !jobType || jobType.length > 80 || password.length < 8)
        return send(res, 400, { error: "Enter a valid name, email, program, and password of at least 8 characters." });
      try {
        const credentials = await passwordRecord(password);
        await store.createIntern({ id: randomUUID(), email, name, role, jobType, gender, ...credentials, actor: current.account });
        return send(res, 201, { ok: true });
      } catch (error) {
        if (error.code === "23505") return send(res, 409, { error: "An account already exists for this email." });
        throw error;
      }
    }
  }

  const internRecordMatch = url.pathname.match(/^\/api\/admin\/interns\/([^/]+)$/);
  if (internRecordMatch && ["PUT", "DELETE"].includes(req.method)) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const id = decodeURIComponent(internRecordMatch[1]);
    if (req.method === "DELETE") {
      if (!await store.setPersonActive(id, "intern", false, current.account)) return send(res, 404, { error: "Intern account not found." });
      return send(res, 200, { ok: true });
    }
    const body = await readBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const role = String(body.role || "").trim();
    const jobType = String(body.jobType || "Internship").trim();
    const gender = String(body.gender || "").trim().slice(0, 60);
    if (!validEmail(email) || !name || name.length > 120 || !role || role.length > 80 || !jobType || jobType.length > 80)
      return send(res, 400, { error: "Enter a valid name, email, and program." });
    try {
      const intern = await store.updateIntern({ id, email, name, role, jobType, gender, actor: current.account });
      return intern ? send(res, 200, { intern }) : send(res, 404, { error: "Intern account not found." });
    } catch (error) {
      if (error.code === "23505") return send(res, 409, { error: "An account already exists for this email." });
      throw error;
    }
  }

  if (url.pathname === "/api/admin/users" && req.method === "GET") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    return send(res, 200, { users: await store.listRoleAssignableUsers() });
  }

  const assignUserRoleMatch = url.pathname.match(/^\/api\/admin\/users\/([^/]+)\/role$/);
  if (req.method === "PUT" && assignUserRoleMatch) {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    let id;
    try { id = decodeURIComponent(assignUserRoleMatch[1]); }
    catch { return send(res, 400, { error: "Invalid user ID." }); }
    const body = await readBody(req);
    const accountType = String(body.accountType || "").trim();
    if (!["admin", "staff", "intern", "marketing_lead", "marketer"].includes(accountType))
      return send(res, 400, { error: "Choose a valid workspace role." });
    const result = await store.assignAccountRole({ id, accountType, actor: current.account });
    if (result.status === "NOT_FOUND") return send(res, 404, { error: "User account not found." });
    if (result.status === "MASTER_ADMIN_PROTECTED") return send(res, 400, { error: "The master administrator role cannot be reassigned." });
    if (result.status === "LAST_ADMIN") return send(res, 400, { error: "The last administrator must keep administrator access." });
    return send(res, 200, { ok: true, unchanged: result.status === "NO_CHANGE", user: result.user });
  }

  if (url.pathname === "/api/admin/admins") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    if (req.method === "GET")
      return send(res, 200, { admins: await store.listAdmins(current.account.id) });
    if (req.method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const name = String(body.name || "").trim();
      const gender = String(body.gender || "").trim().slice(0, 60);
      const password = String(body.password || "");
      if (!validEmail(email) || !name || name.length > 120 || password.length < 8)
        return send(res, 400, { error: "Enter a valid name and email, and a password of at least 8 characters." });
      const credentials = await passwordRecord(password);
      try {
        const promoted = await store.promoteStaffAccountByEmail({ email, ...credentials, actor: current.account });
        if (promoted) return send(res, 200, { ok: true, promoted: true, email: promoted.email });
        await store.createAdmin({ id: randomUUID(), email, name, gender, ...credentials });
      } catch (error) {
        if (error.code === "23505") return send(res, 409, { error: "An account already exists for this email." });
        throw error;
      }
      return send(res, 201, { ok: true });
    }
  }

  const removeAdminMatch = url.pathname.match(/^\/api\/admin\/admins\/([^/]+)$/);
  if (req.method === "DELETE" && removeAdminMatch) {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    let id;
    try { id = decodeURIComponent(removeAdminMatch[1]); }
    catch { return send(res, 400, { error: "Invalid administrator ID." }); }
    const result = await store.removeAdmin(id, current.account.id);
    if (result === "CURRENT_ACCOUNT") return send(res, 400, { error: "You cannot remove your own administrator account." });
    if (result === "LAST_ADMIN") return send(res, 400, { error: "The last administrator account cannot be removed." });
    if (result === "NOT_FOUND") return send(res, 404, { error: "Administrator account not found." });
    return send(res, 200, { ok: true });
  }

  if (req.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await readBody(req);
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");
    const account = validEmail(email) ? await store.findAccountByEmail(email) : null;
    if (!account)
      return send(res, 401, { error: "Email or password is incorrect." });
    const actual = await passwordRecord(
      password,
      Buffer.from(account.salt, "hex"),
    );
    const expectedHash = Buffer.from(account.hash, "hex");
    const actualHash = Buffer.from(actual.hash, "hex");
    if (
      expectedHash.length !== actualHash.length ||
      !timingSafeEqual(expectedHash, actualHash)
    )
      return send(res, 401, { error: "Email or password is incorrect." });
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + sessionTtl);
    await store.createSession(account.id, createHash("sha256").update(token).digest("hex"), expiresAt.toISOString());
    if (account.accountType === "staff") await store.recordStaffSignin(account.id);
    return send(
      res,
      200,
      { account: publicAccount(account) },
      {
        "set-cookie": `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${sessionTtl / 1000}${cookieSecure}`,
      },
    );
  }

  if (req.method === "GET" && url.pathname === "/api/auth/session") {
    const current = await currentSession(req);
    if (!current)
      return send(res, 401, { error: "Not signed in." });
    return send(res, 200, { account: publicAccount(current.account) });
  }

  if (req.method === "POST" && url.pathname === "/api/auth/password") {
    const current = await currentSession(req);
    if (!current) return send(res, 401, { error: "Not signed in." });
    const body = await readBody(req);
    const oldPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    if (newPassword.length < 8) return send(res, 400, { error: "Use a password with at least 8 characters." });
    const account = await store.findAccountByEmail(current.account.email);
    const actual = await passwordRecord(oldPassword, Buffer.from(account.salt, "hex"));
    if (!timingSafeEqual(Buffer.from(actual.hash, "hex"), Buffer.from(account.hash, "hex")))
      return send(res, 401, { error: "Current password is incorrect." });
    const credentials = await passwordRecord(newPassword);
    await store.updatePassword(account.id, credentials.salt, credentials.hash);
    await store.deleteOtherSessions(account.id, current.tokenHash);
    return send(res, 200, { ok: true });
  }

  if (req.method === "POST" && url.pathname === "/api/auth/logout") {
    const current = await currentSession(req);
    if (current) await store.deleteSession(current.tokenHash);
    return send(
      res,
      200,
      { ok: true },
      {
        "set-cookie": `${cookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${cookieSecure}`,
      },
    );
  }

  if (req.method === "POST" && url.pathname === "/api/staff/presence") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "staff")
      return send(res, 403, { error: "An active staff session is required." });
    await store.recordStaffPresence(current.account.id, current.tokenHash);
    return send(res, 200, { ok: true });
  }

  if (req.method === "GET" && url.pathname === "/api/admin/staff/online") {
    const current = await currentSession(req);
    if (!current || current.account.accountType !== "master_admin")
      return send(res, 403, { error: "Master administrator access is required." });
    const staff = await store.listOnlineStaff(reportDateInZone());
    return send(res, 200, { staff, count: staff.length, activeWindowSeconds: 360 });
  }

  const staffAttendanceMatch = url.pathname.match(/^\/api\/admin\/staff\/([^/]+)\/attendance$/);
  if (req.method === "GET" && staffAttendanceMatch) {
    const current = await currentSession(req);
    if (!current || !isAdministrator(current.account))
      return send(res, 403, { error: "Administrator access is required." });
    const accountId = decodeURIComponent(staffAttendanceMatch[1]);
    return send(res, 200, { history: await store.getAttendanceHistory(accountId, 180) }, { "cache-control": "no-store" });
  }

  return send(res, 404, { error: "Not found." });
}

const server = createServer((req, res) => {
  handler(req, res).catch((error) => {
    console.error(error);
    const bodyTooLarge = error.message === "Request body is too large";
    const clientError = bodyTooLarge || error.message === "Invalid JSON body";
    send(res, bodyTooLarge ? 413 : clientError ? 400 : 500, { error: clientError ? error.message : "Request failed." });
  });
});

try {
  await migrate(pool);
  await pool.query("SELECT 1");
  server.listen(port, () =>
    console.log(`webloxel API connected to PostgreSQL and listening on http://localhost:${port}`),
  );
} catch (error) {
  const errorCode = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  const internalRenderHost = databaseHost.startsWith("dpg-") && !databaseHost.endsWith(".render.com");
  const connectionHint = errorCode === "ENOTFOUND" && internalRenderHost
    ? " Local development cannot resolve a Render internal database hostname; use the database's external connection URL."
    : "";
  console.error(`Could not initialize PostgreSQL: ${error instanceof Error ? error.message : String(error)}.${connectionHint}`);
  await pool.end();
  process.exitCode = 1;
}

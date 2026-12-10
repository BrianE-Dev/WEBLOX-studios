import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { migrate } from "./db/migrate.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const scrypt = promisify(scryptCallback);
const email = String(process.env.ADMIN_EMAIL || process.argv[2] || "").trim().toLowerCase();
const name = String(process.env.ADMIN_NAME || process.argv[3] || "").trim();
const configuredPassword = process.env.ADMIN_PASSWORD || "";
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required in backend/.env or the repository root .env.");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || name.length > 120) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_NAME in backend/.env, or pass "admin@example.com" "Admin name".');
}
if (configuredPassword && configuredPassword.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters long.");

const password = configuredPassword || randomBytes(30).toString("base64url");
const salt = randomBytes(16);
const hash = await scrypt(password, salt, 64) as Buffer;
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ...(process.env.DATABASE_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : {}),
});
try {
  await migrate(pool);
  const existingTarget = await pool.query(
    "SELECT id, account_type AS \"accountType\" FROM accounts WHERE lower(email) = $1 LIMIT 1",
    [email],
  );
  if (existingTarget.rowCount) {
    if (existingTarget.rows[0].accountType !== "master_admin")
      throw new Error("The configured email belongs to a non-master administrator account; refusing to change it.");
    await pool.query(
      `UPDATE accounts SET name = $2, role = 'Master Administrator', salt = $3, hash = $4 WHERE id = $1`,
      [existingTarget.rows[0].id, name, salt.toString("hex"), Buffer.from(hash).toString("hex")],
    );
    console.log(`Master administrator credentials updated for ${email}.`);
  } else {
    const existingAdministrator = await pool.query("SELECT 1 FROM accounts WHERE account_type IN ('admin', 'master_admin') LIMIT 1");
    if (existingAdministrator.rowCount) throw new Error("An administrator account already exists; bootstrap is disabled for a different email.");
    await pool.query(
      `INSERT INTO accounts (id, email, name, role, account_type, salt, hash)
       VALUES ($1, $2, $3, 'Master Administrator', 'master_admin', $4, $5)`,
      [randomUUID(), email, name, salt.toString("hex"), Buffer.from(hash).toString("hex")],
    );
    console.log(`Master administrator account created for ${email}.`);
  }
  if (!configuredPassword) {
    console.log(`Master administrator account created for ${email}. Save this one-time password now:`);
    console.log(password);
  }
} finally {
  await pool.end();
}

# WEBLOX Studios Project Documentation

## 1. Project overview

WEBLOX Studios is a public company website with staff and intern workspaces. The public site handles service enquiries and internship applications. The private workspace supports account access, attendance, check-ins, messaging, staff portfolios, certificates, and administration.

The repository is being migrated to a Next.js App Router frontend with TypeScript and Tailwind CSS, alongside a separate TypeScript API and PostgreSQL database. Existing React screens have been moved to `frontend/src/legacy/` as a temporary compatibility layer while routes, components, and styling are ported. That directory still contains the old CSS and React Router application; it is migration input, not the target structure.

## 2. Technology stack

- **Frontend:** Next.js App Router, React, TypeScript, and Tailwind CSS.
- **Backend:** Node.js HTTP API written in TypeScript.
- **Database:** PostgreSQL using `pg`; numbered SQL migrations are preserved.
- **Authentication:** Password hashes use Node `scrypt`; opaque session tokens are stored as SHA-256 hashes in PostgreSQL and delivered in an HttpOnly cookie.
- **Hosting:** The frontend is configured for a Next.js deployment on Vercel; the API remains a separate Node service.

## 3. Repository layout

| Path | Purpose |
| --- | --- |
| `frontend/src/app/` | Next.js layouts, route entry points, and global Tailwind entry. |
| `frontend/src/legacy/` | Existing screens and styles being migrated into native Next routes and Tailwind. |
| `frontend/public/` | Public logos, illustrations, and other static assets. |
| `backend/src/index.ts` | HTTP API routes, authentication, input checks, and scheduled report trigger. |
| `backend/src/db/store.ts` | PostgreSQL data access. |
| `backend/src/db/migrate.ts` | Applies ordered, versioned SQL migrations. |
| `backend/migrations/*.sql` | Database schema and incremental changes. |
| `frontend/package.json` | Next.js frontend workspace dependencies and commands. |
| `backend/package.json` | TypeScript API workspace dependencies and commands. |
| `backend/src/certificates.ts` | Branded internship credential image and PDF generation. |
| `backend/src/bootstrap-admin.ts` | One-time first master administrator setup. |
| `frontend/next.config.ts` | Next.js configuration. |
| `frontend/vercel.json` | API proxy to the separately deployed API service. |
| `.env.example` | Example local environment variables. |
## 4. Prerequisites

- Node.js 20.9 or newer with npm.
- PostgreSQL, either local or hosted.
- A database and database login owned/authorized to create and update the app schema.
- For production, a Next.js host and a Node-compatible API host.

Install packages from the repository root:

```sh
npm install
```

Useful npm scripts:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server at `http://localhost:3000`. |
| `npm run server` | Start the Node API; it migrates the database before listening. |
| `npm run admin:bootstrap -- "email" "Name"` | Create the first master administrator if none exists. |
| `npm run build` | Build the Next.js application. |
| `npm run typecheck` | Check the frontend and backend TypeScript projects. |
| `npm run start` | Start the production Next.js server. |

## 5. Local development setup

1. Create a PostgreSQL database and application login. Grant the login ownership or the privileges needed to create and update the schema.
2. Copy `.env.example` to `.env` and set the local connection string:

   ```env
   DATABASE_URL=postgresql://weblox_app:your_password@localhost:5432/weblox_studios
   API_PORT=3001
   APP_ORIGIN=http://localhost:3000
   ```

3. Keep `.env` private and do not commit credentials.
   If your database is hosted on Render and you are running the API locally, use the database's **External Database URL** from its Connect menu. Render's internal hostname only resolves from services inside Render. External Render URLs use TLS; the API enables it automatically for `*.render.com` hosts.
4. Start the API in one terminal:

   ```sh
   npm run server
   ```

   The API applies pending migrations and listens on `PORT`, `API_PORT`, or port `3001` in that precedence order.

5. Start the frontend in another terminal:

   ```sh
   npm run dev
   ```

6. Open the Next.js URL printed in the terminal, normally `http://localhost:3000`.
7. Create the initial master administrator once:

   ```sh
   npm run admin:bootstrap -- "admin@example.com" "Administrator Name"
   ```

   Save the generated one-time password immediately. It is only printed at creation time and is stored in the database as a salted password hash. Sign in to `/master-admin` and change it.

## 6. Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `PORT` | No | Hosting platform port; takes precedence over `API_PORT`. |
| `API_PORT` | No | Local API port; defaults to `3001`. |
| `APP_ORIGIN` | No | Exact allowed frontend origin for API CORS; defaults to `http://localhost:3000`. |
| `DATABASE_SSL` | No | Set to `true` to enable TLS with certificate validation for PostgreSQL. |
| `DB_POOL_MAX` | No | Maximum PostgreSQL pool size; defaults to `10`. |
| `NODE_ENV` | No | In production, adds the `Secure` attribute to session cookies. |
| `REPORT_TIME_ZONE` | No | IANA timezone used for weekly report scheduling; defaults to `Africa/Lagos`. |
| `EMAIL_PROVIDER` | No | Set to `brevo` to use Brevo transactional email. |
| `BREVO_ENABLED` | No | Set to `true` to send invitation emails; defaults to disabled when missing. |
| `BREVO_API_KEY` | For email | Brevo API key. Keep it in the backend environment only. |
| `BREVO_API_BASE_URL` | No | Brevo API base URL; defaults to `https://api.brevo.com/v3`. |
| `BREVO_SENDER_EMAIL` | For email | Verified sender address in Brevo. |
| `BREVO_SENDER_NAME` | No | Sender display name; defaults to `WEBLOX Studios`. |
| `BREVO_REPLY_TO_EMAIL` | No | Optional reply-to address. |

## 7. Product workflows

### 7.1 Public website and routes

Next.js App Router route entry points live under `frontend/src/app/`. During the migration, a catch-all compatibility route mounts the existing React Router application from `frontend/src/legacy/` so the current URLs and workflows remain available while each screen is ported. The Vercel config only proxies `/api/*` requests to the separate API; Next.js handles frontend routes. Visitors can submit service enquiries or internship applications, which the API validates and stores in PostgreSQL.

### 7.2 Staff and intern access

- Admins invite staff through the staff admin console. With Brevo configured, the API emails a single-use setup link that expires after 48 hours. If delivery is disabled or fails, the admin can copy the same secure link and share it privately.
- Invitees open the link, confirm the invited email, and choose their own password. Passwords must meet the minimum length enforced by the API.
- Admins can onboard interns with a temporary password and share it privately.
- Staff and interns authenticate at `/staff-sign-in`; the account type determines the destination and available portal. The `/staff-sign-in.html` alias also works.
- Sessions last seven days. Signing out deletes the active server session and clears the cookie.

### 7.3 Attendance and intern check-ins

- Staff, staff administrators, and master administrators can record clock-in and clock-out events through the staff attendance endpoint and dashboard controls.
- Interns submit morning and evening check-ins and can update their entries. Their portal shows the check-in history.
- Admin dashboards show staff activity and intern check-in records.

### 7.4 Announcements and weekly reports

- Staff administrators and master administrators can compose announcements or weekly reports, preview the automatic weekly summary, select recipients individually, and send messages to selected active staff and interns.
- Staff and interns read messages in their workspace inbox; unread messages can be marked as read.
- Admin dashboards are split into pages such as overview, people/applicants, message history, image library, and settings rather than placing every tool on one screen.
- A timer in the API checks once per minute. At or after Friday 6:30 PM in `REPORT_TIME_ZONE`, it creates the scheduled weekly team report if one has not already been recorded for that date.
- The report summarizes staff clock-ins/clock-outs and intern morning/evening check-ins. It is delivered through the app inbox; the current implementation does not send email.
- Scheduled reports run only while the API process is running. Production should keep at least one API instance continuously available. The database's unique scheduled date prevents duplicate scheduled reports across restarts/instances.

### 7.5 Portfolio builder and published portfolio

- Staff and the master administrator can build portfolios with profile photo, title, location, availability, CV/resume link, biography, skills, career highlights, categorized projects, work experience and technologies, education, contact details, and social links. Optional sections include repository/tool cards and colleague recommendations.
- Draft changes are autosaved through the authenticated portfolio API.
- Publishing creates a public slug and published snapshot at `/portfolio?slug=<slug>`. Only that published snapshot is exposed by the public portfolio route. Unpublishing stops public access while preserving the stored draft.
- The public portfolio page and staff builder's live preview use the same responsive presentation component, including project category filters and optional content sections. The page follows the dashboard light/dark theme.
- The master admin can create and publish their own portfolio from the master admin console, and admin tools can publish or unpublish staff portfolios.
- Portfolio links and images accept HTTP(S) URLs; the backend sanitizes and limits submitted fields and arrays.

### 7.6 Image library and dashboard themes

- Staff, interns, staff administrators, and the master administrator have an account-scoped image library in their dashboard navigation.
- Upload JPEG, PNG, WebP, GIF, or PDF files up to 5 MB each. The library limits each account to 200 files and 50 MB total. Files are stored in PostgreSQL and served through `/api/media/:id`.
- Copy an image's or resume PDF's generated URL into a portfolio profile or project field, or reuse it elsewhere. Deleting a library file also makes its URL unavailable.
- Each dashboard's Settings page offers light and dark theme controls. The selection is stored in browser local storage and shared by dashboard and portfolio presentation styling.
- The public `/internship` page includes a clearly labeled sample certificate preview with WEBLOX logo watermarking; it does not claim accreditation.
- Master administrators can issue internship certificates to onboarded interns at any time. Each certificate is stored with its data, branded PDF, shareable SVG image URL, and unique credential ID. The admin certificate library and intern dashboard both show those details; the intern can download the PDF.

### 7.7 Administration

- Staff administrators manage staff invitations, active staff, intern accounts, attendance/activity records, and announcements/reports.
- Master administrators can manage administrator accounts and organization-wide staff/intern records, in addition to portfolio and reporting tools.
- Authorized admins can review internship applicant records and manage dashboard image libraries. Admin dashboards include a portfolio builder for the master administrator.
- Removal/deactivation and restore actions are audited where supported by the data store. The last master/admin account cannot be removed, and an admin cannot remove their own administrator account.

## 8. API reference

All API routes are under `/api`. Authenticated routes use the `weblox_session` HttpOnly cookie. The API applies origin checks against `APP_ORIGIN` and allows credentialed requests from that configured origin.

### Public and authentication routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check. |
| `POST` | `/api/enquiries` | Submit a service enquiry. |
| `POST` | `/api/internship-applications` | Submit a public internship application. |
| `GET` | `/api/portfolios/public/:slug` | Fetch a published staff portfolio. |
| `GET` | `/api/media/:id` | Fetch a stored image from an account image library. |
| `GET` | `/api/certificates/:id/image` | Fetch a shareable SVG image of an issued certificate. |
| `GET` | `/api/certificates/:id/pdf` | Download a certificate PDF as its owner or an administrator. |
| `POST` | `/api/auth/activate` | Activate a staff invitation and set credentials. |
| `POST` | `/api/auth/login` | Authenticate and create a session cookie. |
| `GET` | `/api/auth/session` | Return the current authenticated account. |
| `POST` | `/api/auth/password` | Change the current password. |
| `POST` | `/api/auth/logout` | Delete the current session and clear its cookie. |

### Staff and intern routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET`, `PUT` | `/api/portfolios/me` | Read or save the signed-in staff member's portfolio draft. |
| `POST` | `/api/portfolios/me/publish` | Publish the current draft. |
| `POST` | `/api/portfolios/me/unpublish` | Unpublish the portfolio. |
| `GET`, `POST` | `/api/media/library` | List the current account's images or upload an image. |
| `DELETE` | `/api/media/library/:id` | Delete an image owned by the current account. |
| `GET` | `/api/intern/me/certificates` | List the signed-in intern's issued certificates. |
| `GET`, `POST` | `/api/staff/attendance` | Read today's attendance or clock in/out. |
| `GET`, `POST` | `/api/intern/me/checkins` | Read or submit an intern check-in. |
| `GET` | `/api/workspace/inbox` | Read the current account's announcements/reports. |
| `POST` | `/api/workspace/inbox/:id/read` | Mark a message as read. |

### Administrator routes

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/admin/staff/invitations` | Create a staff invitation. |
| `GET` | `/api/admin/staff` | List staff and invitation records. |
| `GET`, `POST` | `/api/admin/interns` | List interns or onboard one. |
| `GET`, `POST` | `/api/admin/certificates` | Master admin lists issued certificates or issues one to an intern. |
| `GET` | `/api/admin/activity` | Read staff activity and intern check-ins. |
| `GET` | `/api/admin/workspace/recipients` | List selectable recipients; master admin also gets sent-message history. |
| `GET` | `/api/admin/workspace/report-preview` | Generate the current weekly report preview. |
| `POST` | `/api/admin/workspace/messages` | Send an announcement/report to selected recipients. |
| `GET`, `POST` | `/api/admin/admins` | Master admin list/create administrator accounts. |
| `DELETE` | `/api/admin/admins/:id` | Master admin remove an administrator, subject to safeguards. |
| `GET`, `PUT`, `DELETE` | `/api/admin/staff/:id` | Read/update/remove a staff account. |
| `GET`, `PUT`, `DELETE` | `/api/admin/interns/:id` | Read/update/remove an intern account. |
| `POST` | `/api/admin/staff/:id/portfolio/publish` | Admin publish a staff portfolio. |
| `POST` | `/api/admin/staff/:id/portfolio/unpublish` | Admin unpublish a staff portfolio. |

Some restore and pending-invitation routes use additional `/restore` or `/api/admin/staff-directory/:email` paths; refer to `backend/src/index.ts` for exact authorization and request schemas.

## 9. Database and migrations

`backend/src/db/migrate.ts` reads SQL files in `backend/migrations/` in filename order. It records applied migration IDs in `schema_migrations`; migrations are run before the API begins listening and by the bootstrap command.

The migration set covers:

- Accounts, enquiries, internship applications, staff directory, and portfolios.
- Account types, invitations, and PostgreSQL-backed sessions.
- Activity and audit events; gender and job details.
- Staff attendance and intern check-ins.
- Workspace announcements, report recipients/read state, and scheduled report deduplication.
- Account-owned image library metadata and stored image data.
- Internship certificate records, generated PDFs, and shareable certificate images.

Data access and transaction logic live in `backend/src/db/store.ts`. Back up PostgreSQL before production schema maintenance. Existing browser-local staff entries from older versions are not automatically imported; use the admin onboarding flow to create server-backed records.

## 10. Build and deployment

### Frontend

Run `npm run build` to build the Next.js frontend. Deploy the `frontend/` workspace on Vercel by setting its Root Directory to `frontend`; Next.js serves its App Router routes. The Vercel configuration at `frontend/vercel.json` proxies `/api/:path*` to `https://weblox-api.onrender.com/api/:path*` and disables rewrite response caching for API requests. Update the API target if its service URL changes.

### API

Deploy the repository's Node workspace with the repository root as the service directory:

- Build/install command: `npm install`
- Start command: `npm run server`
- `DATABASE_URL`: hosted PostgreSQL connection string
- `APP_ORIGIN`: exact production frontend origin, including scheme
- `EMAIL_PROVIDER=brevo`, `BREVO_ENABLED=true`, `BREVO_API_KEY`, and `BREVO_SENDER_EMAIL` to send invitation emails; use a sender verified in Brevo
- `NODE_ENV=production`
- Optional `DATABASE_SSL=true` if required by the database provider
- `REPORT_TIME_ZONE=Africa/Lagos` unless the organization chooses another timezone

The API process runs migrations on startup. For production, use a managed PostgreSQL backup policy, keep the API service continuously running for scheduled reports, and monitor its logs for migration, database, or scheduled-report errors.

## 11. Security and operational notes

- Never commit `.env`, database credentials, generated bootstrap passwords, or user invitation links.
- Share staff invitation URLs and intern temporary passwords through private channels.
- Passwords are stored as salted `scrypt` hashes; raw session tokens are not stored in the database.
- Session cookies are HttpOnly and SameSite=Lax; `Secure` is enabled when `NODE_ENV=production`.
- The API validates request origins, requires sessions on protected routes, checks account types, and applies bounds/sanitization to portfolio fields and message inputs.
- Use HTTPS for the deployed frontend/API and secure PostgreSQL connections in production.
- Maintain backups and restrict database/network access to the application service and trusted operators.
- Keep Brevo API credentials in the backend environment only. If delivery is not configured or the provider is unavailable, the invite remains valid and the admin can share its fallback link privately.

## 12. Troubleshooting

| Symptom | Checks |
| --- | --- |
| API exits before listening | Check `DATABASE_URL`, PostgreSQL availability/permissions, and migration output. |
| Browser reports failed API requests | Confirm API is running and `APP_ORIGIN` exactly matches the browser origin. |
| Production API requests fail | Check `frontend/vercel.json`, the Render service status, `APP_ORIGIN`, HTTPS, and database connectivity. |
| Login fails after bootstrap | Use the one-time password printed by bootstrap; if lost, use a controlled database/admin recovery procedure. Bootstrap cannot create a second initial admin. |
| Staff invitation cannot activate | Check expiry (48 hours), exact invited email, and whether it has already been activated. Create a fresh invitation if needed. |
| Weekly report did not arrive | Check that the API was running at Friday 6:30 PM or afterward, the configured timezone, active recipient accounts, database logs, and `scheduled_report_runs`. |
| Public portfolio is unavailable | Confirm the account has published a portfolio, verify the URL slug, and check that the snapshot is still published. |

## 13. Change and extension guidance

- Add API behavior in `backend/src/index.ts`, persistent operations in `backend/src/db/store.ts`, and schema changes as a new numbered SQL migration.
- Add frontend routes under `frontend/src/app/`, shared UI under `frontend/src/components/`, and feature-specific modules under `frontend/src/features/` as migration progresses.
- Move remaining screens out of `frontend/src/legacy/`, replace their CSS with Tailwind utilities, and remove the compatibility route after all routes have native Next.js implementations.
- Keep authentication and role checks on the API; hiding a frontend control is not authorization.
- Keep `frontend/vercel.json` and the frontend origin settings aligned when domains change.

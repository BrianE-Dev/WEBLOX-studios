# WEBLOX Studios

WEBLOX Studios is a public technology studio website with staff and intern workspaces. The repository is being migrated to a TypeScript and Tailwind frontend with a separate TypeScript API.

## Repository layout

```text
frontend/
  package.json            Next.js frontend dependencies and commands
  public/                 Static assets
  src/app/                Next.js App Router entry points
  src/legacy/             Existing React screens being migrated
backend/
  package.json            Backend workspace dependencies and commands
  src/                    TypeScript HTTP API and data access
  migrations/             Versioned PostgreSQL migrations
package.json              npm workspace commands
```

The Next.js entry currently hosts the existing screens through a compatibility route while they are moved to native App Router pages and Tailwind. The files in `frontend/src/legacy` and their CSS are transitional and are not the desired final styling structure.

## Local development

Requirements: Node.js 20.9 or newer and PostgreSQL.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`.
3. Start the API with `npm run server`. It applies pending migrations and listens on port 3001 by default.
4. In another terminal, run `npm run dev` and open the URL printed by Next.js.
5. Create the first administrator once with `npm run admin:bootstrap -- "admin@example.com" "Admin name"`.

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js frontend. |
| `npm run build` | Build the frontend for production. |
| `npm run typecheck` | Check the frontend and backend TypeScript projects. |
| `npm run start` | Start the production Next.js server. |
| `npm run server` | Start the PostgreSQL-backed API. |
| `npm run admin:bootstrap -- "email" "Name"` | Create the initial master administrator. |

The API stores password hashes and session token hashes in PostgreSQL. Keep `.env` private. See [DOCUMENTATION.md](DOCUMENTATION.md) for API behavior, workflows, and deployment notes.

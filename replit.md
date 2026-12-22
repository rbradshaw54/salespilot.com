# EveryStone (everystone.com)

Internal B2B sales workspace and lightweight CRM for Autonomous Systems (Xense sensors & Now! monitoring software), featuring an Admin monthly roll-up dashboard, individual Sales Professional portals, shared competitor intelligence, and NDA-gated sales collateral.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm --filter @workspace/everystone run dev` — run the EveryStone web app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI
- `pnpm --filter @workspace/db run push` — push DB schema changes to the Replit development database
- Required env: `DATABASE_URL` (Replit development PostgreSQL only — no production database provisioned), `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, Recharts, wouter, React Query (`@workspace/api-client-react`)
- API: Express 5, cookie-based HMAC session auth
- DB: Replit Development PostgreSQL + Drizzle ORM (`@workspace/db`)
- Validation: Zod (`zod/v4`) + Orval OpenAPI codegen

## Where things live

- `Master_Requirements_List.md` & `Master_Requirements_List.html` — Master Requirements List, Roadmap, and Replit's recommendations
- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/everystone.ts` — Drizzle PostgreSQL schema
- `artifacts/api-server/src/lib/seed.ts` — Idempotent development test data seeder (Admin + 3 Sales Reps, sample wireless/5G accounts — no confidential real customer data)
- `artifacts/api-server/src/routes/` — Express routes (`auth.ts`, `admin.ts`, `workspace.ts`)
- `artifacts/everystone/src/` — React frontend (Login, Today, Admin Roll-Up, Notes, Customers, Contacts, Deals, Documents, Compare, Watch list, Profile)

## Architecture decisions

- **Development DB only**: Per user instructions, only the Replit development database is used for testing; no production database is provisioned.
- **No probability or weighted pipeline**: Pipeline totals use real dollar amounts and Forecast Categories (`Commit`, `Best Case`, `Pipeline`, `Omitted`). Stage progress reflects process completion only and is never multiplied by dollars.
- **1-rep-per-account + Enterprise Co-Owner**: Customer accounts have one primary `ownerId` and an optional `coOwnerId` (`isEnterpriseShared`) for large accounts. Competitor intelligence, Watch List, and Documents are shared across all users.
- **Append-only notes & server-enforced document rules**: Saved notes cannot be edited or deleted (only follow-up Done toggles). Document sends enforce internal-only, agreement approval, and active NDA checks on the server.
- **Confidential handoff data excluded**: Sample wireless/5G demo records are seeded for testing; real confidential customer records from the zip archive are not committed to the repo.

# SalesPilot Project Information

## Purpose

SalesPilot is an internal sales workspace for Autonomous Systems, supporting sales of
Xense sensors and Now! monitoring software. It combines lightweight CRM workflows,
team visibility, and shared sales intelligence.

## Current capabilities

- Admin monthly roll-up for pipeline, sales activity, account ownership, and follow-ups.
- Admin user management: view the roster, add users, edit names, login emails,
  passwords, titles, territories, and phone numbers, and activate or deactivate
  accounts. Deactivation preserves sales history; permanent deletion is not available.
- Sales workflows for customer accounts, contacts, deals, notes, and follow-ups.
- Shared competitor comparisons, news, watch lists, and NDA-gated sales collateral.

## Product rules

- Forecast totals use real dollar amounts and forecast categories: `Commit`,
  `Best Case`, `Pipeline`, and `Omitted`. The app does not calculate probability-
  weighted pipeline.
- Each account has one primary owner, with an optional enterprise co-owner.
- Saved notes are append-only. Their historical authorship is retained when a user
  account is deactivated.
- The development database uses sample data. Do not treat seeded accounts or sample
  records as production customer data.

## Technology and project layout

- Workspace: pnpm monorepo with TypeScript.
- Web app: React, Vite, Tailwind CSS, React Query, and wouter in
  `artifacts/everystone/`.
- API: Express in `artifacts/api-server/`.
- API contract: `lib/api-spec/openapi.yaml`; generated client and validation types
  are in `lib/api-client-react/` and `lib/api-zod/`.
- Database schema: Drizzle definitions in `lib/db/src/schema/`.

## Development commands

Run the API server:

```sh
pnpm --filter @workspace/api-server run dev
```

Run the web app:

```sh
pnpm --filter @workspace/everystone run dev
```

Check TypeScript across the workspace:

```sh
pnpm run typecheck
```

Regenerate API clients and validation schemas after changing the OpenAPI contract:

```sh
pnpm --filter @workspace/api-spec run codegen
```

## Configuration and security

- Configure `DATABASE_URL` and `SESSION_SECRET` through Replit Secrets.
- Never put secret values, passwords, or tokens in this file or commit them to GitHub.
- Seeded accounts and credentials are for development only. Use separate, secure
  credentials for any production deployment.
- The GitHub repository is currently public. Review repository visibility before
  committing anything confidential.

## Requirements and operating notes

- `SETUP_GUIDE.md` explains Replit setup, admin access, publishing, and GitHub sync.
- `Master_Requirements_List.md` is the detailed requirements and roadmap source.
- `replit.md` contains Replit-specific run instructions and architecture notes.
- The database setup is documented as development-only; confirm the target database
  before any production rollout or data migration.

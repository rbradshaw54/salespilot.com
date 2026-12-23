# SalesPilot Setup Guide

This guide walks the project owner through setting up, testing, and publishing
SalesPilot in Replit, then syncing the source to GitHub. It is an operator guide,
not a guide for sales reps using the CRM.

## Important: production security

The current app includes development test accounts. The login page and its public
demo-account endpoint expose those test profiles, and the development seed uses a
shared password stored in the source code. The GitHub repository and published app
are public.

**Do not use the current published app for real customer data or invite real users
until the demo login path and development credentials have been removed or replaced
with production-safe authentication.** A production `SESSION_SECRET` alone does
not fix the public demo login.

## 1. Open the correct Replit project

1. Open the remixed SalesPilot project, not another older project or copy.
2. Open **Tools → Git**.
3. Confirm the selected branch is `salespilot-remix`.
4. Confirm the remote repository is the intended `salespilot.com` repository.
5. The repository is public. Change its visibility to private before storing
   confidential information in the repository.

Keep working on `salespilot-remix` while preparing this project. Do not push to
`main` unless you intend to replace or merge into that branch.

## 2. Configure development secrets

1. Open **Tools → Secrets** in the remixed project.
2. Confirm a secret named exactly `SESSION_SECRET` exists.
3. If it is missing, add it using a password manager's random generator. Use a
   long, unique value; do not use a name or memorable phrase.
4. Never paste the value into chat, a Markdown file, source code, or GitHub.
5. Keep the development value in Replit Secrets. Remixes do not copy secret values.

The project uses Replit's managed PostgreSQL development database through
`DATABASE_URL`. Do not paste a database connection string into source files.

## 3. Confirm the development database

1. Open the **Database** pane and confirm the development database is available.
2. The API seeds sample accounts and records when the users table is empty.
3. Do not reset or clear the database just to rerun setup; that can remove user and
   CRM data.
4. Treat the seeded accounts as development-only test accounts, not real users.

Replit-managed databases may show a schema update for review during publishing.
Read the proposed changes in the Publish pane before approving them. Stop if the
review shows an unexpected destructive change.

## 4. Start and check the development app

1. Start the configured **API Server** and **EveryStone web** workflows from Replit.
2. Open the app preview and confirm the SalesPilot login page loads.
3. Use test profiles only in development.
4. Sign in as an account whose role is **Admin**. The Admin navigation link is
   hidden for Sales Professional accounts.
5. Open **Admin Roll-Up** and scroll down past **Account Status** to **Team**.
6. Confirm the roster appears and that **Add rep**, **Edit**, and
   **Deactivate/Reactivate** controls are visible.
7. Test account changes only with development sample users. Permanent account
   deletion is not supported; deactivation preserves sales history and attribution.

The Team section allows up to 10 active sales professionals. New or reset
passwords must be at least 8 characters. Leaving the password blank while editing
keeps the existing password.

## 5. Check the code before publishing

1. Confirm the Git pane still shows `salespilot-remix`.
2. Run the workspace type check:

   ```sh
   pnpm run typecheck
   ```

3. Review the files listed as changed in Git.
4. Confirm no `.env` file, password, token, or secret value is being committed.
5. Make sure the latest changes are saved before opening Publishing.

## 6. Prepare production configuration

1. Open **Publishing → Adjust settings**.
2. In **Production app secrets**, confirm `SESSION_SECRET` is present. If it is
   missing, add a separate, unique random production value there.
3. Do not use the development `SESSION_SECRET` as the production value.
4. Confirm the production database is managed and configured for this app.
5. Review any database schema changes shown during publishing; approve only changes
   you understand and expect.
6. Keep the app private while production authentication is still using demo
   accounts or development credentials.

Production secrets are separate from source code. Verify them in the Publishing
settings rather than assuming the development Secrets pane is sufficient.

## 7. Publish and verify

Only publish for real users after the production security warning at the top of
this guide has been addressed.

1. In the Publishing pane, confirm the correct SalesPilot project is selected.
2. Review the app's visibility and production settings.
3. Review and approve the database changes, if Replit presents them.
4. Select **Publish** and wait for the build to complete successfully.
5. Open the published URL and sign in with a secured production Admin account.
6. Confirm the **Admin Roll-Up** link appears.
7. Open **Admin Roll-Up**, scroll to **Team**, and verify the production account
   controls.
8. Do not use development seed profiles or development passwords in production.

## 8. Sync changes to GitHub

1. Open **Tools → Git**.
2. Confirm the current branch is `salespilot-remix`.
3. Review and stage the files you intend to share, including this guide and
   `PROJECT_INFO.md`.
4. Enter a clear commit message and commit the changes.
5. Before pushing, confirm the destination says `origin/salespilot-remix`, not
   `origin/main`.
6. Push the branch. Do not force-push.
7. Keep all secret values in Replit's Secrets or Publishing settings; GitHub stores
   code and documentation, not credentials.

## Quick troubleshooting

- **No Admin link:** Sign in with an Admin-role account, not a Sales Professional
  account.
- **Can't find Team:** In Admin Roll-Up, scroll below Account Status.
- **Edit password left blank:** The existing password remains unchanged.
- **New account rejected:** Check the email address, password length, and 10-active-
  rep limit.
- **Changes missing from the published app:** Confirm the latest publish succeeded
  and that you opened the URL for this remixed project.
- **Secrets missing in production:** Open Publishing → Adjust settings →
  Production app secrets and verify the required values there.

## Related documents

- `PROJECT_INFO.md` — product overview and technical reference.
- `Master_Requirements_List.md` — requirements and roadmap.
- `replit.md` — Replit workspace run commands and architecture notes.

# SalesPilot — Master Requirements List & Roadmap

**Domain:** salespilot.com  
**Prepared for:** Autonomous Systems (Randy Bradshaw & Sales Team)  
**Date:** December 22, 2026  
**Environment:** Replit Development Database (Testing Only — No Production Database Provisioned)

---

## 1. Executive Summary

SalesPilot (`salespilot.com`) is a fast, light-mode, internal B2B sales workspace built for Autonomous Systems (Xense sensors & Now! monitoring software for private 5G, CBRS, DAS, and Wi-Fi). It combines the simplicity of OnlyCRM with automated public news monitoring, verified competitor intelligence, NDA-gated collateral sharing, individual Sales Professional portals, and an Admin monthly roll-up dashboard.

### Non-Negotiable Product Principles
1. **No probability, no weighted pipeline, no "likelihood to buy" scores.** Pipeline is reported in honest dollar totals using Forecast Categories (`Commit`, `Best Case`, `Pipeline`, `Omitted`) and process completion stages.
2. **One account per salesperson by default**, with explicit optional **Enterprise Co-Ownership** when a major account requires two reps.
3. **Shared market intelligence, private account execution.** Competitor comparisons, watch lists, industry news, and sales collateral are shared across all reps; accounts, contacts, deals, and follow-ups are scoped to each rep's portal (with full Admin visibility).
4. **No source, no fact.** Every news item, company profile, and competitor claim carries a verified source link and check date. Suggestions and readings are always clearly labeled apart from facts.
5. **Append-only history & private notes.** Saved notes cannot be overwritten or deleted (correct with a new note). Note text is never sent to external web search — only the company's `search_query` leaves the server.
6. **Human-in-the-loop outreach.** SalesPilot drafts follow-up emails for the salesperson to review, copy, and send themselves.

---

## 2. Status Legend

| Status | Meaning |
|---|---|
| **Live in Dev** | Built and working today in the Replit development app and dev PostgreSQL database |
| **Launch** | Required before full team rollout to production |
| **Roadmap** | Planned enhancements after initial team adoption |
| **Replit Idea** | Recommended by Replit to improve ease of use, ease of management, or sales efficiency |

---

## 3. Core Requirements Matrix

### A. Admin Portal, Monthly Roll-Up & Multi-Rep Access (New + U1–U8)

| ID | Requirement | Status | Owner / Source |
|---|---|---|---|
| A1 | Dedicated Admin login and profile (`admin@salespilot.com`) with full cross-rep visibility | **Live in Dev** | Randy |
| A2 | Individual Sales Professional login and profile portal (own accounts, contacts, deals, notes, follow-ups) | **Live in Dev** | Randy |
| A3 | Enforce 1 Admin + up to 10 active Sales Professionals (11th active rep refused with clear message) | **Live in Dev** | Randy (U1) |
| A4 | Admin can view the user roster; add users; edit names, login emails, passwords, titles, territories, and phone numbers; and activate or deactivate accounts. Deactivation preserves sales history and user attribution; permanent deletion is not available. | **Live in Dev** | Randy (U2, U3) |
| A5 | 1-rep-per-account ownership model with optional Enterprise Co-Owner flag for huge accounts | **Live in Dev** | Randy |
| A6 | Admin Monthly Roll-Up Dashboard: won, new open, and lost sales per month, active accounts per month, deal stage breakdown, Forecast Category totals (Commit / Best Case / Pipeline), per-rep performance, and account staleness/NDA roll-up | **Live in Dev** | Randy |
| A7 | Admin filter across all reps or drill down to a single rep's portfolio | **Live in Dev** | Randy |
| A8 | Admin role transfer flow (hand off admin seat to another active user safely) | **Launch** | U4 |
| A9 | Production authentication hardening (SSO / Clerk or password reset + invite emails, no public sign-up) | **Launch** | U2, U5 |
| A10 | Multi-tenant SaaS packaging (self-serve sign-up, billing, larger seat tiers if sold to other small companies) | **Roadmap** | U7, U8 |

### B. Notes & Follow-Ups (N1–N11)

| ID | Requirement | Status | Owner / Source |
|---|---|---|---|
| N1 | One plain-English sentence note entry after a customer conversation | **Live in Dev** | Randy |
| N2 | Automatic date and time stamping | **Live in Dev** | Randy |
| N3 | Automatic extraction of company, contact, next step, due date, and competitor mentions with "Looks right" confirmation before saving | **Live in Dev** | S |
| N4 | Understands relative dates ("yesterday", "tomorrow", "next week", "in March") | **Live in Dev** | S |
| N5 | Today page lists overdue and upcoming (7-day) follow-ups with one-click Done | **Live in Dev** | Randy |
| N6 | Draft follow-up email from the note + recent customer news (<60 days) + suggested collateral, ready to copy | **Live in Dev** | Randy |
| N7 | Automatically offer to add a newly mentioned person to contacts when saving a note | **Live in Dev** | S |
| N8 | Append-only immutable notes: past notes cannot be edited or deleted (only follow-up Done toggles) | **Live in Dev** | Randy (N9) |
| N9 | LLM-assisted parsing & email drafting (using only stored facts; note text never sent to web search) | **Launch** | N8, N10 |
| N10 | Voice-to-note dictation on mobile ("Speak a note after walking out of a meeting") | **Roadmap** | N11 |

### C. News, Research & Shared Market Intelligence (W1–W17, C1–C10)

| ID | Requirement | Status | Owner / Source |
|---|---|---|---|
| W1 | Recent news first (last 30 days on Today), "New this week" label, searchable archive for older/read items | **Live in Dev** | Randy (W3, W4) |
| W2 | Every news item and company About summary shows a date and verified source link | **Live in Dev** | S (W5, W8) |
| W3 | Plain "nothing new found" messaging rather than guessing | **Live in Dev** | S (W6) |
| W4 | Suggested move and opening line for each item, clearly labeled as suggestions | **Live in Dev** | S (W7) |
| W5 | Warm prospects ("New companies to consider") tied to existing customers with Add / Not for us actions | **Live in Dev** | Randy (W10) |
| W6 | Shared Watch List across all reps with signal tags (News, Product, Patent, Leaders, Hiring, Website changes, Events) and dated "What we've shown them" log | **Live in Dev** | Randy (C1–C4) |
| W7 | Shared Competitor & Industry News panel on Today + Side-by-side Compare battlecard with verified sources, strengths/weaknesses, and Admin inline fact editor | **Live in Dev** | Randy (C5, C6, C8) |
| W8 | On-demand "Check now" button per company using only `search_query` (never note text) | **Live in Dev** | S (W12) |
| W9 | Automated overnight scheduled news scouting job with daily search-budget cap & morning status timestamp | **Launch** | Randy (W1, W2, W11, W13, W14, G8) |
| W10 | Public work bios for contacts (work info only, with source links) | **Launch** | Randy (W9) |
| W11 | Daily watch-list scanning across patent filings, careers pages, and website diffs | **Launch** | Randy (C7) |
| W12 | Competitive win/loss tag log by competitor & real-time launch alerts | **Roadmap** | C9, C10 |
| W13 | **Morning Report (CTA)**: Daily morning Call-to-Action briefing ranking the highest-priority actions for each rep (overdue follow-ups, responsive 4–5 star accounts needing outreach, fresh news triggers, and collateral follow-ups due) | **Launch / Roadmap** | Randy |

### D. CRM: Accounts, Contacts & Deals (D1–D18)

| ID | Requirement | Status | Owner / Source |
|---|---|---|---|
| D1 | Contacts directory with Lead / Contact / Customer / Lost filters, search, and full CRUD | **Live in Dev** | Randy (D1, D2) |
| D2 | Last-contact freshness badges: green (<=30d), yellow (31–90d), red (>90d) | **Live in Dev** | Randy (D3) |
| D3 | Deals pipeline with Stage filter, Forecast Category (`Commit`, `Best Case`, `Pipeline`, `Omitted`), open/won totals, closing date, description, and reason for loss | **Live in Dev** | Randy (D4, D5, D11, D12) |
| D4 | Stage process completion bar (never multiplied by dollar amount) | **Live in Dev** | Randy (D15) |
| D5 | Saving a note automatically updates contact last-contacted date and deal/account activity | **Live in Dev** | S (D7) |
| D6 | Account detail hub: contacts, deals, notes, news, NDAs, shown log, and sent documents | **Live in Dev** | S (D8) |
| D7 | CSV contact import (upsert without duplicates + imports Notes column as dated notes) and CSV / Google Contacts / Deals export | **Live in Dev** | Randy (D9, D10) |
| D8 | **Sales Funnel Activity & Responsiveness Score (1 to 5 Stars)**: Score every customer account 1–5 based on customer activity and message responsiveness (1 = non-responsive, 5 = highly responsive) so reps prioritize responsive customers (activity score only — never a deal probability or weighted pipeline multiplier) | **Launch / Roadmap** | Randy |
| D9 | **Evidence-Gated Forecast Categories (Commit Checklist)**: Require concrete, verifiable buyer milestones before a deal qualifies as `Commit` for the month/quarter (budget & decision maker confirmed, technical eval/Xense demo completed, formal quote reviewed, buyer-confirmed PO timeline); visually flag missing gates instead of asking for a guessed percentage | **Launch / Roadmap** | Randy & Replit |
| D10 | **Automatic Close-Date Slip Counter & Stage Dwell Time**: Automatically log every time a deal's closing date is pushed (e.g., `3 slips · +60 days`) and display days in current stage vs. team won-deal average so executives see objective momentum rather than gut feelings | **Launch / Roadmap** | Randy & Replit |
| D11 | **Side-by-Side Close Readiness & 3-Band Monthly/Quarterly Roll-Up**: Display three verifiable facts per closing deal on the Admin Roll-Up (Rep's Call, 1–5 Buyer Responsiveness + Days Since Reply, and Slips/Commit Gates Met) and summarize each month/quarter into three honest bands: **Closed Won**, **Verified Commit**, and **Best Case Upside** (with named blockers) — zero weighted-pipeline math | **Launch / Roadmap** | Randy & Replit |
| D12 | Admin stage configuration editor (rename stages and edit exit criteria) | **Roadmap** | Randy (D14) |
| D13 | "Parked" deals with a scheduled resurface date | **Roadmap** | D16 |
| D14 | Automatic Google Contacts two-way sync | **Roadmap** | D17 |
| G12 | **Global Devices Deployed Counter (Landing Page)**: Display the total number of Xense devices deployed worldwide prominently on the landing/login page (Admin-configurable or synced from Now! platform telemetry) to show real-world scale at a glance | **Launch / Roadmap** | Randy |

### E. Documents, Collateral & NDA Governance (F1–F13)

| ID | Requirement | Status | Owner / Source |
|---|---|---|---|
| F1 | Centralized shared library for Sales Collateral and Agreements with "Use it when" guidance | **Live in Dev** | Randy (F1, F4) |
| F2 | Automatic 6-month staleness warning flag based on content `file_date` | **Live in Dev** | Randy (F5) |
| F3 | Server-enforced send rules: blocks Internal-Only docs, blocks unapproved Agreements, blocks Confidential docs without an active signed NDA on file | **Live in Dev** | S (F6, F7, F8) |
| F4 | "Send to customer" records who got which version & when, drafts the email to copy, and auto-creates a 3-day follow-up note | **Live in Dev** | Randy (F2, F3) |
| F5 | Admin-only document creation and agreement approval workflow | **Live in Dev** | S (F11) |
| F6 | Private object storage (App Storage) for actual PDF/DOCX binaries with version history & expiring tracked download links | **Launch** | Randy (F9, F10) |
| F7 | Demo Device Loaner Tracker (serial/seal number, assigned account, ship date, return due date) | **Roadmap** | F13 |
| F8 | E-signature integration for NDAs and Demo Device Loan Agreements | **Roadmap** | F12 |

### F. Category-of-One Differentiators (X1–X6)

| ID | Requirement | Status | Owner / Source |
|---|---|---|---|
| X1 | **The "Deal Proof Strip" (Zero-Opinion Pipeline)**: Compact 4-part proof strip on every deal combining Buyer Pulse (1–5 responsiveness + days since reply), Hardware Proof (live Xense demo unit status), Commit Gates & Close-Date Slips, and NDA Shield (active/missing) — replacing rep opinion with observable reality | **Launch / Roadmap** | Randy & Replit |
| X2 | **"One Sentence Does Everything" (Zero-Form CRM)**: One plain-English typed or dictated sentence automatically updates contact freshness, adjusts the 1–5 responsiveness score, logs competitor field sightings, checks NDA status, drafts the collateral email, and schedules the Morning Report CTA in a single confirmation click | **Launch / Roadmap** | Randy & Replit |
| X3 | **Hardware-to-PO Velocity Tracker**: Tie physical Xense evaluation/demo kits (serial number, site, days deployed, return due date) directly to the deal timeline and trigger Morning Report CTAs when hardware sits live without a proposal or approaches return due | **Roadmap** | Randy & Replit |
| X4 | **Living Battlecard (Public Proof + Team Field Sightings)**: One-click promotion of rep note competitor sightings (pricing, feature gaps, buyer complaints) onto the shared Compare page alongside dated public web signals so every rep sees what competitors did *this week in the field* | **Launch / Roadmap** | Randy & Replit |
| X5 | **"Customer Win → Warm Venue Intro" Engine**: Monitor existing customers and integrators for public contract wins (airports, hospitals, stadiums, campuses) and surface a Warm Intro Card with the verified source, known partner contact, and 2-sentence intro opener | **Roadmap** | Randy & Replit |
| X6 | **Live Telemetry Credibility on the Front Door**: Pair the live Global Xense Devices Deployed counter on the landing/login page with crisp operator-first positioning ("Verified facts. Responsive buyers. Honest forecasts.") | **Launch** | Randy & Replit |

---

## 4. Replit's Ideas to Elevate salespilot.com

### Idea Track 1: Make SalesPilot Effortless to Use (Ease of Use)
1. **Universal Quick-Capture Bar (`/` or `Cmd+K`)**: Let any rep press a single shortcut from anywhere in the app to drop a one-sentence note or jump straight to an account, contact, or competitor battlecard without clicking through menus.
2. **One-Click "Copy & Open Mail App"**: Alongside copying the drafted follow-up email, offer an optional `mailto:` button that pre-fills To, Subject, and Body in Outlook/Gmail while still keeping the human 100% in control of hitting Send.
3. **Mobile Home-Screen PWA + Voice-to-Note**: Install SalesPilot on iPhone/Android home screens with a 1-tap microphone button so reps leaving a venue or airport site walk can dictate their sentence in 10 seconds before driving away.
4. **Smart Competitor Pop-Up on Note Save**: Whenever a rep types a competitor name (e.g., "VIAVI" or "Infovista") in a note, surface a direct link to that competitor's Compare battlecard and "Say First" talking points right inside the confirmation card.
5. **Zero-Friction Dev/Demo Role Switcher**: Keep a clean test-account switcher in development so Randy and stakeholders can immediately inspect the Admin Roll-Up view alongside each rep's portal without re-entering credentials.

### Idea Track 2: Make SalesPilot Easy to Manage (Ease of Management)
1. **Admin Monthly Roll-Up & Executive Snapshot Export**: Give Randy a 1-click monthly PDF/CSV executive summary from the Admin Roll-Up page (Accounts, Open vs. Won Sales by Month, Commit vs. Best Case, Rep Activity, Stale Accounts) for board or CEO updates with Steve.
2. **Visual Account Ownership & Enterprise Co-Owner Matrix**: Display a single Admin table where Randy can reassign any account to a new rep or toggle an Enterprise Co-Owner in two clicks, ensuring clean territory boundaries while supporting mega-deals.
3. **Automated Collateral & Battlecard Freshness Alerts**: Flag any sales collateral or competitor fact older than 180 days on the Admin dashboard so Randy never has to manually audit whether reps are quoting outdated specs or pricing.
4. **Seat Utilization & Offboarding Guardrail**: Show `X / 10 Active Sales Reps` clearly in Admin Team Management; when deactivating a departing rep, automatically prompt the Admin to bulk-reassign their active accounts and open deals to another rep while preserving all historical notes under the original author's name.
5. **Change Audit Trail & Slip Counter**: Track how many times a deal's closing date has slipped or its amount changed (surfaced quietly on the Admin Roll-Up) — giving leadership honest deal-health visibility without ever resorting to fake probability percentages.

### Idea Track 3: Ideas to Increase Sales Efficiencies
1. **Morning Report (CTA) + Automated 1–5 Sales Funnel Activity Score**: Combine the daily Morning Report (CTA) with an automated 1–5 customer activity score so reps work top-down — responsive 4–5 star customers with active engagement get first-hour attention, while 1–2 star silent accounts drop to low-effort nurture.
   - **How Replit Recommends Automating the 1–5 Score (Zero Manual Data Entry):**
     - **Outbound vs. Reply Tracking**: Add a 1-click "Customer Replied" vs. "Outbound / Waiting" flag on notes (and optional BCC-to-SalesPilot or Gmail/Outlook read-only thread sync at Launch). Consecutive unanswered touches automatically step the score down (3 → 2 → 1); a customer reply immediately restores momentum (4–5).
     - **Response-Time Velocity**: Weight quick replies (under 48 hours) higher than multi-week lags so active buyers surface above slow movers.
     - **Collateral & Link Engagement**: When reps send tracked private document links (datasheets, quotes, loan agreements), opens/downloads automatically count as verified customer activity and nudge the score up.
     - **Meeting & Demo Anchoring + Time Decay**: Logged live demos (`shown_log`) or active Xense loaner evaluations anchor the account at 4–5 stars, then automatically decay by 1 star after 14, 30, and 60 days of silence unless new customer activity occurs.
     - **Nightly Auto-Score with Audit Trail**: Recompute scores nightly from real database events (notes, replies, document opens, meetings) with an optional rep override note when offline context matters.
2. **Global Devices Deployed Counter on Landing Page**: Show a verified live counter of Xense sensors deployed worldwide (either updated by Admin or pulled automatically from the Now! monitoring API, with optional region counts) right on the landing page to establish immediate scale and trust.
3. **Evidence-Based Close Readiness (Answering "Will This Order Close This Month/Quarter?" Without Fake Probabilities)**:
   - **Why it matters:** Leadership always asks whether an order will land by month-end or quarter-end, while traditional CRM probability percentages are subjective gut feelings that distort forecasts.
   - **Four Observable Facts Replace Gut Feelings:**
     - **Evidence-Gated Commit Checklist:** A deal only qualifies as verified `Commit` when concrete buyer milestones are checked off (budget & decision maker confirmed, technical eval/Xense demo completed, formal quote delivered & reviewed, buyer-confirmed PO timeline). Unchecked gates are flagged clearly instead of asking for a percentage.
     - **Close-Date Slip Counter & Stage Dwell Time:** Automatically record every closing-date push (e.g., `0 slips · 12 days in Negotiation` vs. `3 slips (+60d) · 48 days in Proposal`) so rolling month-to-month deals stand out immediately.
     - **Rep Call + Buyer Behavior + Deal Discipline Side by Side:** On every closing deal in the Admin Roll-Up, pair the rep's Forecast Category with the automated 1–5 Customer Responsiveness Score, days since last customer reply, and Commit gates met.
     - **Monthly / Quarterly 3-Band Range Roll-Up:** Report three honest numbers for the period — **Closed Won** (signed POs), **Verified Commit** (gates met + active buyer responsiveness), and **Best Case Upside** (deals listed with the specific blocker that must clear) — never a fake weighted total.
4. **Automatic 3-Day Collateral Follow-Up Loop**: Already wired in Dev — every time a rep sends a datasheet or proposal from Documents, SalesPilot schedules a 3-day follow-up on their Today page automatically so warm momentum never dies.
5. **Stale-Account & Silent-Contact Radar**: Highlight high-value open accounts with zero notes in 30+ days (amber) or 60+ days (red) directly at the top of both the rep's Customers list and the Admin Roll-Up, turning neglected pipeline into immediate call lists.
6. **Warm-Prospect Chaining**: When a customer wins a major contract (like Verizon Business winning a 24-building Navy Federal deployment), automatically surface the end-venue as a warm prospect with a pre-written "Connection" and "First Question" so reps call with context instead of cold-calling.
7. **Pre-Call 60-Second Brief**: Add a compact "Pre-Call View" button on every Account page that condenses the last 3 notes, open deals, active NDA status, latest verified news headline, and relevant competitor talking points onto one phone-friendly screen before dialing.
8. **Win/Loss Competitor Feedback Loop**: When a deal moves to Closed Won or Closed Lost, capture an optional competitor tag and 1-sentence reason; roll those insights directly into the shared Compare battlecard so every rep learns from the whole team's wins and losses.
9. **Demo Kit / Loaner Velocity Tracker**: Because Xense hardware evaluations drive conversions, tracking who has each loaner sensor and alerting the rep 5 days before return due turns hardware trials directly into Proposal and Negotiation milestones.

---

## 5. Phased Implementation Roadmap

### Phase 1 — Development & Testing on Replit (Current — Complete in Dev)
- Development PostgreSQL database only (no production database provisioned).
- Full-stack `salespilot.com` web app: Login, Admin Roll-Up Dashboard (monthly sales, account statuses, rep breakdown, team & ownership management), Sales Professional Portals, Today morning briefing, append-only quick notes with parser & email drafter, Customers, Contacts (CSV import/export), Deals (Forecast Categories, no probabilities), NDA-gated Documents, Shared Compare Battlecards, and Watch List.

### Phase 2 — Pilot & Production Readiness (2-Week Team Trial)
- Provision production database & custom domain (`salespilot.com`) when Randy is ready to go live.
- Enable real overnight news scouting job with daily search-budget cap and Claude web search (using only `accounts.search_query`).
- Connect App Storage for actual PDF/DOCX sales collateral and expiring private links.
- Load verified production customer/deal data and validate totals against the master spreadsheet.
- Finalize legal approval on Standard NDA and Demo Device Loan Agreement.

### Phase 3 — Sales Acceleration & Scale
- Mobile PWA home-screen install + Voice-to-Note capture.
- Demo Device Loaner Tracker + e-signature integration.
- Competitor Win/Loss analytics + Pre-Call 60-Second Brief.
- Optional multi-company SaaS packaging if SalesPilot is later commercialized.

---

## 6. Explicitly Ruled Out
- Probability percentages, weighted pipeline totals, or "likelihood to buy" scores.
- Automated LinkedIn scraping (violates LinkedIn terms; use manual link + paste).
- Automated email sending without human review.
- Signing into competitor products or misrepresenting identity.
- Storing personal/non-work information about contacts.

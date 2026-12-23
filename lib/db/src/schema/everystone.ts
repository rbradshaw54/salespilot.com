import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  numeric,
  date,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull().default("member"), // 'admin' | 'member'
  title: text("title"),
  territory: text("territory"),
  phone: text("phone"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const stagesTable = pgTable("stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  position: integer("position").notNull(),
  progressPct: integer("progress_pct").notNull(), // process completion only, NEVER multiplied by amount
  outcome: text("outcome"), // 'won' | 'lost' | null (open)
  exitCriteria: text("exit_criteria"),
});

export const accountsTable = pgTable("accounts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("customer"), // 'customer' | 'prospect' | 'competitor' | 'other'
  marketSegment: text("market_segment"),
  ownerId: integer("owner_id").references(() => usersTable.id, { onDelete: "set null" }),
  coOwnerId: integer("co_owner_id").references(() => usersTable.id, { onDelete: "set null" }),
  isEnterpriseShared: boolean("is_enterprise_shared").notNull().default(false),
  aliases: text("aliases").array().notNull().default([]),
  searchQuery: text("search_query"),
  about: text("about"),
  aboutSourceName: text("about_source_name"),
  aboutSourceUrl: text("about_source_url"),
  aboutCheckedOn: date("about_checked_on"),
  watched: boolean("watched").notNull().default(false),
  responsivenessScore: integer("responsiveness_score").notNull().default(3), // 1-5 customer activity & responsiveness score (NEVER a deal probability)
  lastCustomerReplyAt: date("last_customer_reply_at"),
  unansweredTouches: integer("unanswered_touches").notNull().default(0),
  suggestedBecause: text("suggested_because"),
  dismissedAt: timestamp("dismissed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contactsTable = pgTable("contacts", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  ownerId: integer("owner_id").references(() => usersTable.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  title: text("title"),
  email: text("email"),
  phone: text("phone"),
  status: text("status").notNull().default("Lead"), // 'Lead' | 'Contact' | 'Customer' | 'Lost'
  bio: text("bio"),
  bioSourceUrl: text("bio_source_url"),
  bioCheckedOn: date("bio_checked_on"),
  googleExport: boolean("google_export").notNull().default(true),
  lastContactedAt: date("last_contacted_at"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dealsTable = pgTable("deals", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  contactId: integer("contact_id").references(() => contactsTable.id, { onDelete: "set null" }),
  ownerId: integer("owner_id").references(() => usersTable.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  description: text("description"),
  stageId: integer("stage_id")
    .notNull()
    .references(() => stagesTable.id),
  stageEnteredAt: timestamp("stage_entered_at", { withTimezone: true }).notNull().defaultNow(),
  forecastCategory: text("forecast_category").notNull().default("Pipeline"), // 'Commit' | 'Best Case' | 'Pipeline' | 'Omitted'
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0"),
  closingDate: date("closing_date"),
  closedAt: date("closed_at"),
  reasonForLoss: text("reason_for_loss"),
  hardwareStatus: text("hardware_status").notNull().default("None"), // 'None' | 'Scheduled' | 'Live on Site' | 'Returned'
  hardwareNote: text("hardware_note"),
  budgetConfirmed: boolean("budget_confirmed").notNull().default(false),
  demoCompleted: boolean("demo_completed").notNull().default(false),
  quoteReviewed: boolean("quote_reviewed").notNull().default(false),
  poTimelineConfirmed: boolean("po_timeline_confirmed").notNull().default(false),
  closeDateSlipCount: integer("close_date_slip_count").notNull().default(0),
  closeDateSlipDays: integer("close_date_slip_days").notNull().default(0),
  blockerNote: text("blocker_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notesTable = pgTable("notes", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  dealId: integer("deal_id").references(() => dealsTable.id, { onDelete: "set null" }),
  contactId: integer("contact_id").references(() => contactsTable.id, { onDelete: "set null" }),
  authorId: integer("author_id").references(() => usersTable.id, { onDelete: "set null" }),
  rawText: text("raw_text").notNull(),
  interactionType: text("interaction_type").notNull().default("customer_replied"), // 'customer_replied' | 'outbound_waiting' | 'meeting_demo'
  happenedOn: date("happened_on").notNull(),
  nextStep: text("next_step"),
  nextStepDue: date("next_step_due"),
  followupDone: boolean("followup_done").notNull().default(false),
  followupDoneAt: timestamp("followup_done_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const newsRunsTable = pgTable("news_runs", {
  id: serial("id").primaryKey(),
  startedBy: text("started_by").notNull().default("schedule"), // 'schedule' | 'note' | 'check_now'
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").notNull().default("ok"), // 'running' | 'ok' | 'partly' | 'failed'
  searches: integer("searches").notNull().default(0),
  itemsAdded: integer("items_added").notNull().default(0),
  error: text("error"),
});

export const newsItemsTable = pgTable("news_items", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  signal: text("signal").notNull().default("News"), // 'News' | 'Product' | 'Patent' | 'Leaders' | 'Hiring' | 'Website changes' | 'Events'
  publishedOn: date("published_on").notNull(),
  headline: text("headline").notNull(),
  summary: text("summary"),
  sourceName: text("source_name").notNull(),
  sourceUrl: text("source_url").notNull(),
  suggestedMove: text("suggested_move"),
  openingLine: text("opening_line"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const newsReadsTable = pgTable(
  "news_reads",
  {
    id: serial("id").primaryKey(),
    newsItemId: integer("news_item_id")
      .notNull()
      .references(() => newsItemsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("news_reads_item_user_uq").on(t.newsItemId, t.userId)],
);

export const ndasTable = pgTable("ndas", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  signedOn: date("signed_on").notNull(),
  expiresOn: date("expires_on"),
  markedById: integer("marked_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shownLogsTable = pgTable("shown_logs", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  shownOn: date("shown_on").notNull(),
  what: text("what").notNull(),
  attendees: text("attendees"),
  ndaStatus: text("nda_status").notNull().default("Not sure"), // 'Not sure' | 'NDA signed' | 'No NDA'
  loggedById: integer("logged_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documentsTable = pgTable("documents", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  category: text("category").notNull().default("Sales collateral"), // 'Sales collateral' | 'Agreements'
  useWhen: text("use_when"),
  emailText: text("email_text"),
  internalOnly: boolean("internal_only").notNull().default(false),
  ndaRequired: boolean("nda_required").notNull().default(false),
  versionLabel: text("version_label").notNull().default("v1.0"),
  fileDate: date("file_date").notNull(),
  approvedById: integer("approved_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documentSendsTable = pgTable("document_sends", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id")
    .notNull()
    .references(() => documentsTable.id, { onDelete: "cascade" }),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  contactId: integer("contact_id").references(() => contactsTable.id, { onDelete: "set null" }),
  sentById: integer("sent_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

export const comparisonFactsTable = pgTable("comparison_facts", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").references(() => accountsTable.id, { onDelete: "cascade" }), // null = Autonomous Systems / Xense
  attribute: text("attribute").notNull(),
  position: integer("position").notNull().default(0),
  value: text("value").notNull(),
  sourceUrl: text("source_url"),
  confidential: boolean("confidential").notNull().default(false),
  placeholder: boolean("placeholder").notNull().default(false),
  checkedOn: date("checked_on").notNull(),
});

export const comparisonPointsTable = pgTable("comparison_points", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  side: text("side").notNull(), // 'say_first' | 'ask' | 'our_strength' | 'their_strength'
  point: text("point").notNull(),
  whatToSay: text("what_to_say"),
  confirmFirst: boolean("confirm_first").notNull().default(false),
  position: integer("position").notNull().default(0),
});

export const systemSettingsTable = pgTable("system_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique().default("default"),
  globalDevicesDeployed: integer("global_devices_deployed").notNull().default(14820),
  globalDevicesLabel: text("global_devices_label").notNull().default("Xense sensors deployed worldwide"),
  globalDevicesRegions: text("global_devices_regions").notNull().default("North America · EMEA · APAC"),
  dailySearchBudget: integer("daily_search_budget").notNull().default(40),
  overnightScoutEnabled: boolean("overnight_scout_enabled").notNull().default(true),
  overnightScoutHourUtc: integer("overnight_scout_hour_utc").notNull().default(11),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

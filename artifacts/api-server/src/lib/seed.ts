import { count, eq } from "drizzle-orm";
import {
  db,
  usersTable,
  stagesTable,
  accountsTable,
  contactsTable,
  dealsTable,
  notesTable,
  newsRunsTable,
  newsItemsTable,
  ndasTable,
  shownLogsTable,
  documentsTable,
  documentSendsTable,
  comparisonFactsTable,
  comparisonPointsTable,
} from "@workspace/db";
import { hashPassword } from "./auth";
import { addDaysYmd, todayYmd } from "./helpers";
import { logger } from "./logger";

export const DEV_DEFAULT_PASSWORD = "salespilot-dev";

async function migrateLegacyEverystoneAccounts(): Promise<void> {
  const legacyMap = [
    {
      oldEmail: "admin@everystone.com",
      email: "admin@salespilot.com",
      displayName: "SalesPilot Admin",
      role: "admin",
      title: "System Administrator",
      territory: "Company-Wide",
    },
    {
      oldEmail: "sarah@everystone.com",
      email: "steve@salespilot.com",
      displayName: "Steve Urvik",
      role: "member",
      title: "Sales Team",
      territory: "West Coast & Venues",
    },
    {
      oldEmail: "marcus@everystone.com",
      email: "randy@salespilot.com",
      displayName: "Randy Bradshaw",
      role: "member",
      title: "Sales Team",
      territory: "East Coast & Neutral Host",
    },
    {
      oldEmail: "elena@everystone.com",
      email: "yoji@salespilot.com",
      displayName: "Yoji",
      role: "member",
      title: "Sales Team",
      territory: "Carriers & Federal",
    },
  ];

  const pw = hashPassword(DEV_DEFAULT_PASSWORD);
  for (const row of legacyMap) {
    const updated = await db
      .update(usersTable)
      .set({
        email: row.email,
        passwordHash: pw,
        displayName: row.displayName,
        role: row.role,
        title: row.title,
        territory: row.territory,
      })
      .where(eq(usersTable.email, row.oldEmail))
      .returning({ id: usersTable.id });
    if (updated.length > 0) {
      logger.info({ from: row.oldEmail, to: row.email }, "Migrated legacy test account to SalesPilot");
    }
  }
}

export async function seedDevelopmentDatabase(): Promise<void> {
  const [{ value: userCount }] = await db.select({ value: count() }).from(usersTable);
  if (Number(userCount) > 0) {
    await migrateLegacyEverystoneAccounts();
    return;
  }

  logger.info("Seeding SalesPilot development database with sample data...");
  const today = todayYmd();
  const pw = hashPassword(DEV_DEFAULT_PASSWORD);

  // 1. Users: 1 Admin + 3 Sales Professionals (out of 10 allowed active seats)
  const [adminUser, steve, randy, yoji] = await db
    .insert(usersTable)
    .values([
      {
        email: "admin@salespilot.com",
        passwordHash: pw,
        displayName: "SalesPilot Admin",
        role: "admin",
        title: "System Administrator",
        territory: "Company-Wide",
        phone: "(415) 555-0101",
        active: true,
      },
      {
        email: "steve@salespilot.com",
        passwordHash: pw,
        displayName: "Steve Urvik",
        role: "member",
        title: "Sales Team",
        territory: "West Coast & Venues",
        phone: "(415) 555-0142",
        active: true,
      },
      {
        email: "randy@salespilot.com",
        passwordHash: pw,
        displayName: "Randy Bradshaw",
        role: "member",
        title: "Sales Team",
        territory: "East Coast & Neutral Host",
        phone: "(617) 555-0188",
        active: true,
      },
      {
        email: "yoji@salespilot.com",
        passwordHash: pw,
        displayName: "Yoji",
        role: "member",
        title: "Sales Team",
        territory: "Carriers & Federal",
        phone: "(703) 555-0194",
        active: true,
      },
    ])
    .returning();

  // 2. Stages (process completion %, NEVER multiplied by dollars)
  const stages = await db
    .insert(stagesTable)
    .values([
      { name: "Discovery", position: 1, progressPct: 15, outcome: null, exitCriteria: "Confirmed wireless testing or monitoring pain and key stakeholder" },
      { name: "Qualified", position: 2, progressPct: 30, outcome: null, exitCriteria: "Budget range, site count, and technical environment documented" },
      { name: "Technical Eval / Demo", position: 3, progressPct: 55, outcome: null, exitCriteria: "Xense sensor demo or loaner evaluation underway" },
      { name: "Proposal", position: 4, progressPct: 75, outcome: null, exitCriteria: "Formal quote delivered with sensor count and Now! subscription" },
      { name: "Negotiation", position: 5, progressPct: 90, outcome: null, exitCriteria: "Legal, procurement, and delivery dates under final review" },
      { name: "Closed Won", position: 6, progressPct: 100, outcome: "won", exitCriteria: "Signed PO received" },
      { name: "Closed Lost", position: 7, progressPct: 0, outcome: "lost", exitCriteria: "Reason for loss documented" },
    ])
    .returning();

  const stageByName = Object.fromEntries(stages.map((s) => [s.name, s]));

  // 3. Accounts (Customers: 1 rep per account + 1 huge enterprise account co-owned; Prospects; Shared Competitors)
  const [
    boldyn,
    celona,
    verizon,
    insight,
    tmobile,
    att,
    navyFed,
    hughes,
    cts,
    viavi,
    infovista,
    keysight,
  ] = await db
    .insert(accountsTable)
    .values([
      {
        name: "Boldyn Networks",
        kind: "customer",
        marketSegment: "Neutral Host",
        ownerId: steve.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["Boldyn"],
        searchQuery: "Boldyn Networks private 5G DAS airport neutral host",
        about: "Global neutral host provider building shared 5G, DAS, and private wireless networks across airports, transit systems, stadiums, and campuses.",
        aboutSourceName: "Boldyn Networks",
        aboutSourceUrl: "https://www.boldyn.com/about",
        aboutCheckedOn: addDaysYmd(today, -5),
        watched: true,
      },
      {
        name: "Celona",
        kind: "customer",
        marketSegment: "Private 5G Partner",
        ownerId: randy.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["Celona Inc"],
        searchQuery: "Celona private 5G CBRS enterprise wireless",
        about: "Enterprise private 5G and CBRS platform vendor delivering turnkey cellular networks for manufacturing, logistics, and large campuses.",
        aboutSourceName: "Celona",
        aboutSourceUrl: "https://www.celona.io/company",
        aboutCheckedOn: addDaysYmd(today, -7),
        watched: false,
      },
      {
        name: "Verizon Business",
        kind: "customer",
        marketSegment: "Carrier / Enterprise",
        ownerId: yoji.id,
        coOwnerId: steve.id,
        isEnterpriseShared: true,
        aliases: ["Verizon", "VZW"],
        searchQuery: "Verizon Business private 5G indoor wireless DAS",
        about: "Enterprise carrier division deploying nationwide private 5G, neutral-host DAS, and managed campus wireless across federal and Fortune 500 sites.",
        aboutSourceName: "Verizon Business",
        aboutSourceUrl: "https://www.verizon.com/business/",
        aboutCheckedOn: addDaysYmd(today, -4),
        watched: false,
      },
      {
        name: "Insight Enterprises",
        kind: "customer",
        marketSegment: "Systems Integrator",
        ownerId: steve.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["Insight"],
        searchQuery: "Insight Enterprises wireless networking leadership",
        about: "Fortune 500 solutions integrator delivering enterprise networking, edge wireless, and managed infrastructure across North America.",
        aboutSourceName: "SEC Filing",
        aboutSourceUrl: "https://www.sec.gov/",
        aboutCheckedOn: addDaysYmd(today, -2),
        watched: false,
      },
      {
        name: "T-Mobile for Business",
        kind: "customer",
        marketSegment: "Carrier",
        ownerId: yoji.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["T-Mobile", "TMO"],
        searchQuery: "T-Mobile for Business 5G private network AI-RAN",
        about: "Major US mobile operator expanding standalone 5G, hybrid private networks, and federal wireless contracts.",
        aboutSourceName: "T-Mobile Newsroom",
        aboutSourceUrl: "https://www.t-mobile.com/news",
        aboutCheckedOn: addDaysYmd(today, -10),
        watched: false,
      },
      {
        name: "AT&T Enterprise Wireless",
        kind: "customer",
        marketSegment: "Carrier",
        ownerId: randy.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["AT&T", "ATT"],
        searchQuery: "AT&T Open RAN enterprise 5G indoor coverage",
        about: "Tier-1 carrier accelerating Open RAN deployments and indoor enterprise coverage verification programs.",
        aboutSourceName: "AT&T Newsroom",
        aboutSourceUrl: "https://about.att.com/newsroom.html",
        aboutCheckedOn: addDaysYmd(today, -6),
        watched: false,
      },
      // Prospects
      {
        name: "Navy Federal Credit Union",
        kind: "prospect",
        marketSegment: "Enterprise Venue",
        ownerId: yoji.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["Navy Federal"],
        searchQuery: "Navy Federal Credit Union indoor wireless DAS",
        about: "Replacing indoor wireless systems across 24 buildings in Virginia and Florida with Verizon Business; potential add-on for private 5G acceptance monitoring.",
        aboutSourceName: "PrivateLTEand5G.com",
        aboutSourceUrl: "https://www.privatelteand5g.com/",
        aboutCheckedOn: addDaysYmd(today, -8),
        watched: false,
        suggestedBecause: "Buying indoor wireless from Verizon Business, your customer.",
      },
      {
        name: "Hughes Network Systems",
        kind: "prospect",
        marketSegment: "Federal / Defense",
        ownerId: yoji.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["Hughes"],
        searchQuery: "Hughes Network Systems 5G naval air station",
        about: "Awarded a 5G private network deployment at Naval Air Station Whidbey Island running over T-Mobile's 5G network.",
        aboutSourceName: "ExecutiveBiz",
        aboutSourceUrl: "https://www.executivebiz.com/",
        aboutCheckedOn: addDaysYmd(today, -11),
        watched: false,
        suggestedBecause: "Works with T-Mobile for Business, your customer.",
      },
      {
        name: "CTS (Communication Technology Services)",
        kind: "prospect",
        marketSegment: "Systems Integrator",
        ownerId: randy.id,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["CTS"],
        searchQuery: "Communication Technology Services in-building wireless DAS CBRS",
        about: "In-building wireless integrator commissioning and monitoring DAS and private cellular systems across commercial campuses.",
        aboutSourceName: "PR Newswire",
        aboutSourceUrl: "https://www.prnewswire.com/",
        aboutCheckedOn: addDaysYmd(today, -14),
        watched: false,
        suggestedBecause: "Installs and commissions multi-building private wireless networks.",
      },
      // Shared Competitors
      {
        name: "VIAVI Solutions",
        kind: "competitor",
        marketSegment: "Competitor",
        ownerId: null,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["VIAVI", "Viavi XEdge"],
        searchQuery: "VIAVI Solutions XEdge Open RAN 5G testing",
        about: "Publicly traded network test, monitoring, and assurance vendor offering handheld RF instruments and carrier-scale RAN automation.",
        aboutSourceName: "VIAVI Newsroom",
        aboutSourceUrl: "https://www.viavisolutions.com/en-us/news-releases",
        aboutCheckedOn: addDaysYmd(today, -3),
        watched: true,
      },
      {
        name: "Infovista",
        kind: "competitor",
        marketSegment: "Competitor",
        ownerId: null,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["TEMS"],
        searchQuery: "Infovista TEMS private 5G testing monitoring",
        about: "Global network lifecycle automation vendor best known for TEMS drive-test and carrier RF optimization software.",
        aboutSourceName: "Infovista",
        aboutSourceUrl: "https://www.infovista.com/news",
        aboutCheckedOn: addDaysYmd(today, -9),
        watched: true,
      },
      {
        name: "Keysight Technologies",
        kind: "competitor",
        marketSegment: "Competitor",
        ownerId: null,
        coOwnerId: null,
        isEnterpriseShared: false,
        aliases: ["Keysight", "Nemo"],
        searchQuery: "Keysight Nemo 5G wireless test monitoring",
        about: "Electronic design and test leader offering Nemo field measurement tools and lab RF analyzers for carriers and equipment makers.",
        aboutSourceName: "Keysight Newsroom",
        aboutSourceUrl: "https://www.keysight.com/us/en/about/newsroom.html",
        aboutCheckedOn: addDaysYmd(today, -12),
        watched: true,
      },
    ])
    .returning();

  // 4. Contacts
  const [dana, chris, sam, priya, derek, jordan] = await db
    .insert(contactsTable)
    .values([
      {
        accountId: boldyn.id,
        ownerId: steve.id,
        name: "Dana Morales",
        title: "VP, Network Operations",
        email: "dana.morales@boldyn-demo.example",
        phone: "(415) 555-0211",
        status: "Customer",
        bio: "Leads 24/7 airport and transit wireless performance assurance programs across North America.",
        bioSourceUrl: "https://www.boldyn.com/about",
        lastContactedAt: addDaysYmd(today, -3),
      },
      {
        accountId: celona.id,
        ownerId: randy.id,
        name: "Chris Patel",
        title: "Director of Partner Engineering",
        email: "chris.patel@celona-demo.example",
        phone: "(408) 555-0299",
        status: "Lead",
        bio: "Manages technical ecosystem integrations for enterprise CBRS and private 5G deployments.",
        bioSourceUrl: "https://www.celona.io/company",
        lastContactedAt: addDaysYmd(today, -5),
      },
      {
        accountId: verizon.id,
        ownerId: yoji.id,
        name: "Sam Holloway",
        title: "Principal Architect, Private Wireless",
        email: "sam.holloway@verizon-demo.example",
        phone: "(703) 555-0341",
        status: "Customer",
        bio: "Oversees multi-building indoor wireless acceptance testing for federal and enterprise accounts.",
        bioSourceUrl: "https://www.verizon.com/business/",
        lastContactedAt: addDaysYmd(today, -12),
      },
      {
        accountId: insight.id,
        ownerId: steve.id,
        name: "Priya Nair",
        title: "Practice Lead, Connected Infrastructure",
        email: "priya.nair@insight-demo.example",
        phone: "(480) 555-0418",
        status: "Contact",
        lastContactedAt: addDaysYmd(today, -45), // yellow freshness
      },
      {
        accountId: tmobile.id,
        ownerId: yoji.id,
        name: "Derek Kowalski",
        title: "Senior Manager, Federal 5G Programs",
        email: "derek.kowalski@tmobile-demo.example",
        phone: "(206) 555-0477",
        status: "Customer",
        lastContactedAt: addDaysYmd(today, -18),
      },
      {
        accountId: att.id,
        ownerId: randy.id,
        name: "Jordan Blake",
        title: "Director, Indoor Coverage Engineering",
        email: "jordan.blake@att-demo.example",
        phone: "(214) 555-0520",
        status: "Contact",
        lastContactedAt: addDaysYmd(today, -98), // red freshness
      },
    ])
    .returning();

  // 5. Deals spanning multiple months (so Admin Monthly Roll-Up has rich real monthly figures!)
  const [dealBoldyn, dealCelona, dealVerizon, dealInsight, dealTmobile, dealAtt] = await db
    .insert(dealsTable)
    .values([
      {
        accountId: boldyn.id,
        contactId: dana.id,
        ownerId: steve.id,
        name: "Airport Terminal 24/7 Xense Monitoring",
        description: "36 Xense sensors + Now! software annual subscription across 3 airport concourses.",
        stageId: stageByName["Negotiation"].id,
        forecastCategory: "Commit",
        amount: "145000.00",
        closingDate: addDaysYmd(today, 18),
      },
      {
        accountId: celona.id,
        contactId: chris.id,
        ownerId: randy.id,
        name: "Partner Lab & Field Validation Kit",
        description: "12 Xense units for partner validation lab and joint customer site turn-up.",
        stageId: stageByName["Technical Eval / Demo"].id,
        forecastCategory: "Best Case",
        amount: "68000.00",
        closingDate: addDaysYmd(today, 42),
      },
      {
        accountId: verizon.id,
        contactId: sam.id,
        ownerId: yoji.id,
        name: "Federal Campus 24-Building Acceptance Suite",
        description: "Enterprise co-owned deployment covering before/after indoor wireless verification.",
        stageId: stageByName["Proposal"].id,
        forecastCategory: "Commit",
        amount: "220000.00",
        closingDate: addDaysYmd(today, 25),
      },
      {
        accountId: insight.id,
        contactId: priya.id,
        ownerId: steve.id,
        name: "Integrator Field Testing Starter Pack",
        description: "8 portable Xense kits for regional wireless commissioning teams.",
        stageId: stageByName["Qualified"].id,
        forecastCategory: "Pipeline",
        amount: "54000.00",
        closingDate: addDaysYmd(today, 65),
      },
      {
        accountId: tmobile.id,
        contactId: derek.id,
        ownerId: yoji.id,
        name: "West Coast Private 5G Monitoring Expansion",
        description: "Closed won Q4 expansion of 24 sensors for military base private 5G SLA monitoring.",
        stageId: stageByName["Closed Won"].id,
        forecastCategory: "Commit",
        amount: "118000.00",
        closingDate: addDaysYmd(today, -6),
        closedAt: addDaysYmd(today, -6),
      },
      {
        accountId: att.id,
        contactId: jordan.id,
        ownerId: randy.id,
        name: "Open RAN Indoor Benchmark Pilot",
        description: "Regional indoor radio verification pilot.",
        stageId: stageByName["Discovery"].id,
        forecastCategory: "Pipeline",
        amount: "82000.00",
        closingDate: addDaysYmd(today, 80),
      },
      // Historical won & lost deals across prior months for Admin Monthly Roll-Up chart & tables
      {
        accountId: boldyn.id,
        contactId: dana.id,
        ownerId: steve.id,
        name: "Transit Tunnel Pilot (Phase 1)",
        description: "Initial 10-sensor tunnel verification order.",
        stageId: stageByName["Closed Won"].id,
        forecastCategory: "Commit",
        amount: "64000.00",
        closingDate: addDaysYmd(today, -38),
        closedAt: addDaysYmd(today, -38),
      },
      {
        accountId: verizon.id,
        contactId: sam.id,
        ownerId: yoji.id,
        name: "Northeast Stadium DAS Verification",
        description: "Closed won multi-venue monitoring license.",
        stageId: stageByName["Closed Won"].id,
        forecastCategory: "Commit",
        amount: "96000.00",
        closingDate: addDaysYmd(today, -68),
        closedAt: addDaysYmd(today, -68),
      },
      {
        accountId: celona.id,
        contactId: chris.id,
        ownerId: randy.id,
        name: "Midwest Logistics Warehouse Trial",
        description: "Closed won 6-sensor warehouse monitoring deployment.",
        stageId: stageByName["Closed Won"].id,
        forecastCategory: "Commit",
        amount: "42000.00",
        closingDate: addDaysYmd(today, -95),
        closedAt: addDaysYmd(today, -95),
      },
      {
        accountId: insight.id,
        contactId: priya.id,
        ownerId: steve.id,
        name: "Retail Chain Wi-Fi Audit",
        description: "Customer deferred project to next fiscal year.",
        stageId: stageByName["Closed Lost"].id,
        forecastCategory: "Omitted",
        amount: "35000.00",
        closingDate: addDaysYmd(today, -40),
        closedAt: addDaysYmd(today, -40),
        reasonForLoss: "Budget frozen until Q2; chose manual spot-checks for now.",
      },
    ])
    .returning();

  // 6. Append-Only Notes (with due/overdue follow-ups for Today page)
  await db.insert(notesTable).values([
    {
      accountId: boldyn.id,
      dealId: dealBoldyn.id,
      contactId: dana.id,
      authorId: steve.id,
      rawText: "Dana at Boldyn wants to talk about 24/7 airport monitoring and asked how Xense compares to VIAVI. I said I would follow up today.",
      happenedOn: addDaysYmd(today, -3),
      nextStep: "Follow up on airport monitoring and VIAVI comparison",
      nextStepDue: today,
      followupDone: false,
    },
    {
      accountId: celona.id,
      dealId: dealCelona.id,
      contactId: chris.id,
      authorId: randy.id,
      rawText: "Chris at Celona wants to hear how we could partner on CBRS turn-up validation. Send product overview tomorrow.",
      happenedOn: addDaysYmd(today, -1),
      nextStep: "Send partner overview and schedule lab call",
      nextStepDue: addDaysYmd(today, 1),
      followupDone: false,
    },
    {
      accountId: verizon.id,
      dealId: dealVerizon.id,
      contactId: sam.id,
      authorId: yoji.id,
      rawText: "Talked to Sam at Verizon Business. The lab is finished and he wants a live Xense demo for the 24-building federal rollout.",
      happenedOn: addDaysYmd(today, -4),
      nextStep: "Confirm demo dates with Sam and Steve",
      nextStepDue: addDaysYmd(today, -1), // overdue!
      followupDone: false,
    },
    {
      accountId: tmobile.id,
      dealId: dealTmobile.id,
      contactId: derek.id,
      authorId: yoji.id,
      rawText: "Derek confirmed PO signed for the 24-sensor expansion. Kickoff call scheduled for next week.",
      happenedOn: addDaysYmd(today, -6),
      nextStep: "Send onboarding welcome pack",
      nextStepDue: addDaysYmd(today, -2),
      followupDone: true,
      followupDoneAt: new Date(),
    },
  ]);

  // 7. News Run + Verified News Items
  await db.insert(newsRunsTable).values({
    startedBy: "schedule",
    startedAt: new Date(Date.now() - 1000 * 60 * 60 * 3),
    finishedAt: new Date(Date.now() - 1000 * 60 * 60 * 3 + 42000),
    status: "ok",
    searches: 24,
    itemsAdded: 7,
  });

  await db.insert(newsItemsTable).values([
    {
      accountId: insight.id,
      signal: "Leaders",
      publishedOn: addDaysYmd(today, -1),
      headline: "Named a new president for North America",
      summary: "Insight Enterprises announced a leadership change overseeing North American enterprise infrastructure and networking services.",
      sourceName: "SEC Filing",
      sourceUrl: "https://www.sec.gov/",
      suggestedMove: "New leaders often review technology partners in their first 90 days. Ask Priya what priorities shift after January 1.",
      openingLine: "Saw the leadership announcement for North America — curious how it affects your connected infrastructure priorities next quarter.",
    },
    {
      accountId: boldyn.id,
      signal: "News",
      publishedOn: addDaysYmd(today, -5),
      headline: "Will build and run a 5G network at Heathrow",
      summary: "Boldyn Networks was selected to deploy and operate next-generation shared wireless infrastructure across major airport terminals.",
      sourceName: "Data Center Dynamics",
      sourceUrl: "https://www.datacenterdynamics.com/",
      suggestedMove: "This is another major airport Boldyn will operate. Ask Dana who handles continuous SLA monitoring across all airport sites.",
      openingLine: "Congrats on the Heathrow 5G win — are you standardizing continuous performance monitoring across your airport deployments?",
    },
    {
      accountId: att.id,
      signal: "Product",
      publishedOn: addDaysYmd(today, -6),
      headline: "Reached its Open RAN traffic milestone",
      summary: "AT&T announced its Open RAN deployment crossed its 2026 commercial traffic target across multiple regional markets.",
      sourceName: "AT&T Newsroom",
      sourceUrl: "https://about.att.com/newsroom.html",
      suggestedMove: "New Open RAN radios are a natural trigger to ask whether legacy indoor verification tools still fit.",
      openingLine: "Noticed your Open RAN milestone — how is your indoor team verifying multi-vendor radio handoffs today?",
    },
    {
      accountId: verizon.id,
      signal: "News",
      publishedOn: addDaysYmd(today, -6),
      headline: "Replacing indoor antenna systems at Navy Federal across 24 buildings",
      summary: "Verizon Business is modernizing indoor wireless infrastructure across three Navy Federal campuses in Virginia and Florida.",
      sourceName: "PrivateLTEand5G.com",
      sourceUrl: "https://www.privatelteand5g.com/",
      suggestedMove: "Offer before-and-after automated coverage verification for each of the 24 buildings.",
      openingLine: "Saw the 24-building Navy Federal rollout — Xense can automate your before-and-after acceptance testing on every floor.",
    },
    {
      accountId: tmobile.id,
      signal: "Product",
      publishedOn: addDaysYmd(today, -18),
      headline: "Brought AI-RAN optimization to its live commercial network",
      summary: "T-Mobile expanded live AI-RAN software features aimed at dynamic spectrum efficiency and enterprise performance.",
      sourceName: "T-Mobile Newsroom",
      sourceUrl: "https://www.t-mobile.com/news",
      suggestedMove: "Ask Derek how they independently validate real-world end-user performance as AI-RAN tunes live cells.",
      openingLine: "Following your AI-RAN rollout — how are federal customers independently validating SLA compliance on-site?",
    },
    // Shared Competitor & Watch List signals
    {
      accountId: viavi.id,
      signal: "Product",
      publishedOn: addDaysYmd(today, -14),
      headline: "Showed its Open RAN automation working with Samsung",
      summary: "VIAVI demonstrated its network automation software integrated with Samsung's Open RAN controller for Tier-1 carrier labs.",
      sourceName: "VIAVI Newsroom",
      sourceUrl: "https://www.viavisolutions.com/en-us/news-releases",
      suggestedMove: "If a customer brings up VIAVI, ask whether they need carrier-scale RAN automation or simple, continuous monitoring of one site.",
      openingLine: "VIAVI builds great carrier lab automation — for on-site private 5G and DAS teams, Xense deploys in minutes without a carrier NOC.",
    },
    {
      accountId: viavi.id,
      signal: "Hiring",
      publishedOn: addDaysYmd(today, -20),
      headline: "Posted 4 enterprise private-wireless sales engineer roles in US",
      summary: "Career listings indicate VIAVI is expanding dedicated enterprise private cellular field engineering headcount.",
      sourceName: "VIAVI Careers",
      sourceUrl: "https://www.viavisolutions.com/en-us/careers",
      suggestedMove: "Expect VIAVI to show up more frequently in integrator and venue deals. Keep the Compare battlecard handy.",
      openingLine: null,
    },
    {
      accountId: infovista.id,
      signal: "Events",
      publishedOn: addDaysYmd(today, -45), // older -> archived
      headline: "Presented TEMS 5G indoor walk-test updates at Mobile World Congress",
      summary: "Infovista showcased updated handheld walk-testing workflows for carrier engineering teams.",
      sourceName: "Infovista News",
      sourceUrl: "https://www.infovista.com/news",
      suggestedMove: "Highlight that walk-testing is a point-in-time snapshot whereas Xense + Now! monitors 24/7 continuously.",
      openingLine: null,
    },
  ]);

  // 8. NDAs & Shown Logs
  await db.insert(ndasTable).values([
    { accountId: boldyn.id, signedOn: addDaysYmd(today, -120), expiresOn: addDaysYmd(today, 245), markedById: steve.id },
    { accountId: celona.id, signedOn: addDaysYmd(today, -60), expiresOn: addDaysYmd(today, 305), markedById: randy.id },
    { accountId: verizon.id, signedOn: addDaysYmd(today, -200), expiresOn: addDaysYmd(today, 165), markedById: yoji.id },
    { accountId: tmobile.id, signedOn: addDaysYmd(today, -90), expiresOn: addDaysYmd(today, 275), markedById: yoji.id },
  ]);

  await db.insert(shownLogsTable).values([
    {
      accountId: boldyn.id,
      shownOn: addDaysYmd(today, -15),
      what: "Live Now! dashboard + Xense sensor hardware walkthrough",
      attendees: "Dana Morales, Lead RF Engineer",
      ndaStatus: "NDA signed",
      loggedById: steve.id,
    },
    {
      accountId: verizon.id,
      shownOn: addDaysYmd(today, -12),
      what: "Multi-building CBRS + DAS automated acceptance report",
      attendees: "Sam Holloway, Federal Engineering Team",
      ndaStatus: "NDA signed",
      loggedById: yoji.id,
    },
  ]);

  // 9. Documents (Sales Collateral & Agreements with NDA/Approval/Internal/Stale rules)
  const [docOverview, docDatasheet, docLoan, docNda, docInternal] = await db
    .insert(documentsTable)
    .values([
      {
        name: "Xense + Now! Product Overview",
        category: "Sales collateral",
        useWhen: "First touch after a discovery call or partner inquiry",
        emailText: "Here is a short overview of how Xense sensors and Now! software provide continuous 24/7 visibility for private 5G, CBRS, DAS, and Wi-Fi.",
        internalOnly: false,
        ndaRequired: false,
        versionLabel: "v2.4",
        fileDate: addDaysYmd(today, -40),
        approvedById: adminUser.id,
        approvedAt: new Date(),
      },
      {
        name: "Autonomous Systems Technical Datasheet (Confidential)",
        category: "Sales collateral",
        useWhen: "Technical evaluation after an NDA is signed on file",
        emailText: "Since our mutual NDA is on file, I am sharing our full Xense hardware specifications and RF measurement datasheet.",
        internalOnly: false,
        ndaRequired: true,
        versionLabel: "v3.1",
        fileDate: addDaysYmd(today, -25),
        approvedById: adminUser.id,
        approvedAt: new Date(),
      },
      {
        name: "Demo Device Loan Agreement (DRAFT)",
        category: "Agreements",
        useWhen: "Before shipping a loaner Xense evaluation kit to a customer",
        emailText: "Attached is our standard Demo Device Loan Agreement so we can ship your evaluation Xense kit right away.",
        internalOnly: false,
        ndaRequired: false,
        versionLabel: "v0.9-draft",
        fileDate: addDaysYmd(today, -10),
        approvedById: null, // Unapproved -> blocked until Admin approves!
        approvedAt: null,
      },
      {
        name: "Mutual Standard NDA",
        category: "Agreements",
        useWhen: "Before sharing confidential datasheets or pricing",
        emailText: "Attached is our standard two-way NDA so we can share detailed Xense technical specs and evaluation pricing.",
        internalOnly: false,
        ndaRequired: false,
        versionLabel: "v1.2",
        fileDate: addDaysYmd(today, -210), // > 6 months old -> triggers staleness warning!
        approvedById: adminUser.id,
        approvedAt: new Date(),
      },
      {
        name: "Internal Pricing & Margin Guardrails",
        category: "Sales collateral",
        useWhen: "Internal sales reference only — never send to customers",
        emailText: null,
        internalOnly: true,
        ndaRequired: false,
        versionLabel: "v2.0",
        fileDate: addDaysYmd(today, -30),
        approvedById: adminUser.id,
        approvedAt: new Date(),
      },
    ])
    .returning();

  await db.insert(documentSendsTable).values([
    { documentId: docOverview.id, accountId: celona.id, contactId: chris.id, sentById: randy.id },
    { documentId: docDatasheet.id, accountId: boldyn.id, contactId: dana.id, sentById: steve.id },
  ]);

  // 10. Shared Competitor Comparison Facts & Talking Points
  await db.insert(comparisonFactsTable).values([
    // Our own product (accountId: null)
    { accountId: null, attribute: "Primary Use Case", position: 1, value: "24/7 continuous autonomous monitoring + fast turn-up testing for private 5G, CBRS, DAS, and Wi-Fi", sourceUrl: null, confidential: false, placeholder: false, checkedOn: today },
    { accountId: null, attribute: "Deployment Effort", position: 2, value: "Plug-and-play Xense sensor; online in under 15 minutes with zero carrier NOC required", sourceUrl: null, confidential: false, placeholder: false, checkedOn: today },
    { accountId: null, attribute: "Technologies Covered", position: 3, value: "Private 5G, CBRS, LTE, DAS, and Wi-Fi in one compact sensor", sourceUrl: null, confidential: true, placeholder: false, checkedOn: today },
    { accountId: null, attribute: "Pricing Model", position: 4, value: "Hardware sensor + simple monthly Now! subscription (confirm current tier with Randy)", sourceUrl: null, confidential: false, placeholder: true, checkedOn: today },
    // VIAVI
    { accountId: viavi.id, attribute: "Primary Use Case", position: 1, value: "Carrier-grade RF test instruments, handheld analyzers, and large-scale RAN automation", sourceUrl: "https://www.viavisolutions.com/en-us/products", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -5) },
    { accountId: viavi.id, attribute: "Deployment Effort", position: 2, value: "Requires trained RF engineers and complex server/controller integration", sourceUrl: "https://www.viavisolutions.com/en-us/products", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -5) },
    { accountId: viavi.id, attribute: "Technologies Covered", position: 3, value: "Broad telecom portfolio across fiber, 5G RAN, and core network test", sourceUrl: "https://www.viavisolutions.com/en-us/products", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -5) },
    { accountId: viavi.id, attribute: "Pricing Model", position: 4, value: "Enterprise CapEx hardware + carrier support contracts", sourceUrl: "https://www.viavisolutions.com/en-us/products", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -5) },
    // Infovista
    { accountId: infovista.id, attribute: "Primary Use Case", position: 1, value: "TEMS drive-test, indoor walk-test, and carrier RF planning software", sourceUrl: "https://www.infovista.com/tems", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -9) },
    { accountId: infovista.id, attribute: "Deployment Effort", position: 2, value: "Manual walk-testing kits requiring on-site technicians per visit", sourceUrl: "https://www.infovista.com/tems", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -9) },
    { accountId: infovista.id, attribute: "Technologies Covered", position: 3, value: "Cellular (4G/5G) focus; limited continuous Wi-Fi + CBRS monitoring", sourceUrl: "https://www.infovista.com/tems", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -9) },
    { accountId: infovista.id, attribute: "Pricing Model", position: 4, value: "Per-seat software licenses + specialized test handsets", sourceUrl: "https://www.infovista.com/tems", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -9) },
    // Keysight
    { accountId: keysight.id, attribute: "Primary Use Case", position: 1, value: "Lab RF instrumentation and Nemo field measurement suites", sourceUrl: "https://www.keysight.com/us/en/products/software/pathwave-test-software/nemo-wireless-network-solutions.html", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -12) },
    { accountId: keysight.id, attribute: "Deployment Effort", position: 2, value: "Specialist RF bench/field workflows designed for telecom engineers", sourceUrl: "https://www.keysight.com/us/en/products/software/pathwave-test-software/nemo-wireless-network-solutions.html", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -12) },
    { accountId: keysight.id, attribute: "Technologies Covered", position: 3, value: "Deep 5G/6G RF layer analysis and carrier conformance testing", sourceUrl: "https://www.keysight.com/us/en/products/software/pathwave-test-software/nemo-wireless-network-solutions.html", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -12) },
    { accountId: keysight.id, attribute: "Pricing Model", position: 4, value: "High-tier lab & enterprise instrumentation pricing", sourceUrl: "https://www.keysight.com/us/en/products/software/pathwave-test-software/nemo-wireless-network-solutions.html", confidential: false, placeholder: false, checkedOn: addDaysYmd(today, -12) },
  ]);

  await db.insert(comparisonPointsTable).values([
    {
      accountId: viavi.id,
      side: "say_first",
      point: "VIAVI excels in Tier-1 carrier labs, while Autonomous Systems is built for fast, continuous 24/7 monitoring at real customer venues.",
      whatToSay: "Ask whether their team wants to manage a carrier test suite or drop a Xense sensor on site and see live SLA health in 15 minutes.",
      confirmFirst: false,
      position: 1,
    },
    {
      accountId: viavi.id,
      side: "ask",
      point: "How many RF engineers do you have available to travel on-site when a tenant reports a dead zone?",
      whatToSay: "Continuous autonomous monitoring eliminates repeat truck rolls.",
      confirmFirst: false,
      position: 2,
    },
    {
      accountId: viavi.id,
      side: "our_strength",
      point: "Single compact sensor covers Private 5G, CBRS, DAS, and Wi-Fi continuously without human walk-tests.",
      whatToSay: "Lower total cost of ownership per building with automated alerting.",
      confirmFirst: false,
      position: 3,
    },
    {
      accountId: viavi.id,
      side: "their_strength",
      point: "Deep carrier relationships and broad fiber + core lab test catalog.",
      whatToSay: "Acknowledge their lab depth, then focus the conversation on operational day-2 monitoring.",
      confirmFirst: false,
      position: 4,
    },
    {
      accountId: infovista.id,
      side: "say_first",
      point: "TEMS tells you how a building performed on the Tuesday an engineer walked it; Xense tells you how it performs every hour of the year.",
      whatToSay: "Position Xense as continuous day-2 assurance rather than a one-time walk-test.",
      confirmFirst: false,
      position: 1,
    },
    {
      accountId: keysight.id,
      side: "say_first",
      point: "Keysight Nemo is built for deep RF protocol debugging; Xense + Now! is built for practical operational visibility at scale.",
      whatToSay: "Highlight speed of deployment and cost per monitored venue.",
      confirmFirst: false,
      position: 1,
    },
  ]);

  logger.info("EveryStone development database seeded successfully.");
}

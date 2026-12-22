import { Router, type IRouter } from "express";
import { asc } from "drizzle-orm";
import {
  db,
  usersTable,
  accountsTable,
  stagesTable,
  dealsTable,
  notesTable,
  ndasTable,
} from "@workspace/db";
import { requireAuth, requireAdmin } from "../lib/auth";
import { computeStaleness, todayYmd } from "../lib/helpers";

const router: IRouter = Router();

function getLastSixMonths(): { month: string; monthLabel: string }[] {
  const result: { month: string; monthLabel: string }[] = [];
  const now = new Date();
  const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    result.push({
      month: `${y}-${String(m + 1).padStart(2, "0")}`,
      monthLabel: `${labels[m]} ${y}`,
    });
  }
  return result;
}

router.get("/admin/rollup", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const repIdParam = req.query.repId ? Number(req.query.repId) : null;
    const today = todayYmd();
    const currentMonth = today.slice(0, 7);
    const currentYear = today.slice(0, 4);

    const [users, accounts, stages, deals, notes, ndas] = await Promise.all([
      db.select().from(usersTable).orderBy(asc(usersTable.id)),
      db.select().from(accountsTable).orderBy(asc(accountsTable.name)),
      db.select().from(stagesTable).orderBy(asc(stagesTable.position)),
      db.select().from(dealsTable),
      db.select().from(notesTable),
      db.select().from(ndasTable),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const stageMap = new Map(stages.map((s) => [s.id, s]));

    const customerAccounts = accounts.filter((a) => a.kind === "customer");
    const filteredAccounts = repIdParam
      ? customerAccounts.filter((a) => a.ownerId === repIdParam || a.coOwnerId === repIdParam)
      : customerAccounts;
    const filteredAccountIds = new Set(filteredAccounts.map((a) => a.id));

    const filteredDeals = repIdParam
      ? deals.filter((d) => d.ownerId === repIdParam || filteredAccountIds.has(d.accountId))
      : deals;

    const filteredNotes = repIdParam
      ? notes.filter((n) => n.authorId === repIdParam || filteredAccountIds.has(n.accountId))
      : notes;

    // Active NDA map
    const activeNdaAccountIds = new Set<number>();
    for (const nda of ndas) {
      if (nda.signedOn <= today && (!nda.expiresOn || nda.expiresOn >= today)) {
        activeNdaAccountIds.add(nda.accountId);
      }
    }

    // Summary totals (STRICT: NO probability, NO weighted pipeline!)
    let openDealsCount = 0;
    let openPipelineAmount = 0;
    let commitAmount = 0;
    let bestCaseAmount = 0;
    let pipelineAmount = 0;
    let wonThisMonthAmount = 0;
    let wonYtdAmount = 0;

    for (const d of filteredDeals) {
      const st = stageMap.get(d.stageId);
      const amt = Number(d.amount) || 0;
      if (!st?.outcome) {
        openDealsCount++;
        openPipelineAmount += amt;
        if (d.forecastCategory === "Commit") commitAmount += amt;
        else if (d.forecastCategory === "Best Case") bestCaseAmount += amt;
        else if (d.forecastCategory === "Pipeline") pipelineAmount += amt;
      } else if (st.outcome === "won") {
        const closeRef = d.closedAt || d.closingDate || d.updatedAt.toISOString().slice(0, 10);
        if (closeRef.startsWith(currentMonth)) wonThisMonthAmount += amt;
        if (closeRef.startsWith(currentYear)) wonYtdAmount += amt;
      }
    }

    const overdueFollowupsCount = filteredNotes.filter(
      (n) => !n.followupDone && n.nextStepDue && n.nextStepDue < today,
    ).length;

    // Account status roll-up
    const accountStatusRollup = filteredAccounts.map((acc) => {
      const accDeals = deals.filter((d) => d.accountId === acc.id);
      const accNotes = notes.filter((n) => n.accountId === acc.id);
      let openCount = 0;
      let openAmt = 0;
      let commitAmt = 0;
      let wonAmt = 0;
      for (const d of accDeals) {
        const st = stageMap.get(d.stageId);
        const amt = Number(d.amount) || 0;
        if (!st?.outcome) {
          openCount++;
          openAmt += amt;
          if (d.forecastCategory === "Commit") commitAmt += amt;
        } else if (st.outcome === "won") {
          wonAmt += amt;
        }
      }
      const lastActivityDate = accNotes.reduce<string | null>(
        (max, n) => (!max || n.happenedOn > max ? n.happenedOn : max),
        null,
      );
      const staleness = computeStaleness(lastActivityDate, false);
      return {
        id: acc.id,
        name: acc.name,
        marketSegment: acc.marketSegment,
        ownerId: acc.ownerId,
        ownerName: acc.ownerId ? userMap.get(acc.ownerId)?.displayName ?? null : null,
        coOwnerId: acc.coOwnerId,
        coOwnerName: acc.coOwnerId ? userMap.get(acc.coOwnerId)?.displayName ?? null : null,
        isEnterpriseShared: acc.isEnterpriseShared,
        openDealsCount: openCount,
        openAmount: openAmt,
        commitAmount: commitAmt,
        wonAmount: wonAmt,
        staleness,
        lastActivityDate,
        hasNda: activeNdaAccountIds.has(acc.id),
      };
    });

    const staleAccountsCount = accountStatusRollup.filter(
      (a) => a.staleness === "red" || a.staleness === "amber",
    ).length;

    // Monthly sales & account roll-up (last 6 months)
    const months = getLastSixMonths();
    const monthlySales = months.map(({ month, monthLabel }) => {
      let wonAmount = 0;
      let wonCount = 0;
      let newOpenAmount = 0;
      let newOpenCount = 0;
      let lostAmount = 0;
      let lostCount = 0;
      const activeAccountSet = new Set<number>();

      for (const d of filteredDeals) {
        const st = stageMap.get(d.stageId);
        const amt = Number(d.amount) || 0;
        const createdMonth = d.createdAt.toISOString().slice(0, 7);
        const closeMonth = (d.closedAt || d.closingDate || "").slice(0, 7);

        if (st?.outcome === "won" && closeMonth === month) {
          wonAmount += amt;
          wonCount++;
          activeAccountSet.add(d.accountId);
        } else if (st?.outcome === "lost" && closeMonth === month) {
          lostAmount += amt;
          lostCount++;
          activeAccountSet.add(d.accountId);
        } else if (!st?.outcome && (createdMonth === month || (d.closingDate && d.closingDate.slice(0, 7) === month))) {
          newOpenAmount += amt;
          newOpenCount++;
          activeAccountSet.add(d.accountId);
        }
      }

      for (const n of filteredNotes) {
        if (n.happenedOn.startsWith(month)) {
          activeAccountSet.add(n.accountId);
        }
      }

      return {
        month,
        monthLabel,
        wonAmount,
        wonCount,
        newOpenAmount,
        newOpenCount,
        lostAmount,
        lostCount,
        activeAccountsCount: activeAccountSet.size,
      };
    });

    // Stage breakdown
    const byStage = stages.map((s) => {
      const stageDeals = filteredDeals.filter((d) => d.stageId === s.id);
      const totalAmount = stageDeals.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      return {
        stageId: s.id,
        stageName: s.name,
        progressPct: s.progressPct,
        outcome: s.outcome,
        dealCount: stageDeals.length,
        totalAmount,
      };
    });

    // Per-rep breakdown (all active sales reps)
    const reps = users.filter((u) => u.role === "member");
    const byRep = reps.map((rep) => {
      const primaryAccs = customerAccounts.filter((a) => a.ownerId === rep.id);
      const sharedAccs = customerAccounts.filter((a) => a.coOwnerId === rep.id);
      const repAccIds = new Set([...primaryAccs, ...sharedAccs].map((a) => a.id));
      const repDeals = deals.filter((d) => d.ownerId === rep.id || repAccIds.has(d.accountId));
      const repNotes = notes.filter((n) => n.authorId === rep.id);

      let repOpenDeals = 0;
      let repOpenAmt = 0;
      let repCommitAmt = 0;
      let repWonAmt = 0;

      for (const d of repDeals) {
        const st = stageMap.get(d.stageId);
        const amt = Number(d.amount) || 0;
        if (!st?.outcome) {
          repOpenDeals++;
          repOpenAmt += amt;
          if (d.forecastCategory === "Commit") repCommitAmt += amt;
        } else if (st.outcome === "won") {
          repWonAmt += amt;
        }
      }

      const repOverdue = repNotes.filter(
        (n) => !n.followupDone && n.nextStepDue && n.nextStepDue < today,
      ).length;

      const lastNoteAt = repNotes.reduce<string | null>(
        (max, n) => (!max || n.happenedOn > max ? n.happenedOn : max),
        null,
      );

      return {
        userId: rep.id,
        displayName: rep.displayName,
        territory: rep.territory,
        accountsCount: primaryAccs.length,
        sharedAccountsCount: sharedAccs.length,
        openDealsCount: repOpenDeals,
        openAmount: repOpenAmt,
        commitAmount: repCommitAmt,
        wonAmount: repWonAmt,
        overdueFollowupsCount: repOverdue,
        lastNoteAt,
      };
    });

    res.json({
      summary: {
        totalAccounts: filteredAccounts.length,
        enterpriseSharedAccounts: filteredAccounts.filter((a) => a.isEnterpriseShared).length,
        openDealsCount,
        openPipelineAmount,
        commitAmount,
        bestCaseAmount,
        pipelineAmount,
        wonThisMonthAmount,
        wonYtdAmount,
        overdueFollowupsCount,
        staleAccountsCount,
        activeRepsCount: reps.filter((r) => r.active).length,
        repSeatLimit: 10,
      },
      monthlySales,
      byStage,
      byRep,
      accountStatusRollup,
    });
  } catch (err) {
    next(err);
  }
});

export default router;

import { useMemo } from "react";
import { MAP_MINES } from "./coalgov-mines";
import { CONTRACTORS, crossSiteLoophole, isOverdue, type Violation } from "./coalgov-data";
import { useCoalGovLive } from "./coalgov-live";
import { daysBetween, pendingAgeDays, slaRemainingMs, useGovernance } from "./coalgov-governance";

function pct(n: number, d: number) {
  return d === 0 ? 100 : Math.round((n / d) * 100);
}

export function quarterStart(now = new Date()): Date {
  return new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
}

export function quarterLabel(now = new Date()): string {
  const q = Math.floor(now.getMonth() / 3) + 1;
  return `Q${q} ${now.getFullYear()}`;
}

/**
 * Single read-only view over the same live Supabase data every feature screen
 * uses. No screen-specific logic lives here — only aggregation for overviews.
 */
export function useOrgOverview() {
  const {
    violationsForMine,
    actionsForMine,
    liveViolations,
    alerts,
    auditTrail,
    scores,
    priorityFor,
    loading: liveLoading,
  } = useCoalGovLive();
  const { grievances, approvals, loading: govLoading } = useGovernance();

  return useMemo(() => {
    /* ---------- violations ---------- */
    const perMine = MAP_MINES.map((m) => {
      const violations = violationsForMine(m.id);
      const open = violations.filter((v) => v.status === "open");
      return {
        mine: m,
        violations,
        open,
        overdue: actionsForMine(m.id).filter(isOverdue),
        score: scores[m.id] ?? 0,
      };
    });
    const allViolations: Violation[] = perMine.flatMap((p) => p.violations);
    const resolved = allViolations.filter((v) => v.status === "resolved").length;
    const complianceIndex = pct(resolved, allViolations.length);
    const openHighSeverity = perMine.reduce(
      (n, p) => n + p.open.filter((v) => v.severity === "High" || v.severity === "Critical").length,
      0,
    );

    const topMine = [...perMine].sort((a, b) => b.score - a.score)[0]!;
    const topBreakdown = priorityFor(topMine.mine.id);

    /* ---------- contractors ---------- */
    const contractorCounts = {
      Active: CONTRACTORS.filter((c) => c.status === "Active").length,
      Restricted: CONTRACTORS.filter((c) => c.status === "Restricted").length,
      Blacklisted: CONTRACTORS.filter((c) => c.status === "Blacklisted").length,
    };
    const loopholes = CONTRACTORS.filter((c) => {
      const l = crossSiteLoophole(c);
      return l.blacklistedAt.length > 0 && l.activeAt.length > 0;
    });

    /* ---------- alerts ---------- */
    const openAlerts = alerts.filter((a) => a.status === "open");
    const alertCounts = {
      critical: openAlerts.filter((a) => a.level === "Critical").length,
      warning: openAlerts.filter((a) => a.level !== "Critical").length,
    };

    /* ---------- field reports ---------- */
    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    const fieldToday = liveViolations.filter((v) => v.date === today).length;
    const fieldWeek = liveViolations.filter((v) => v.date >= weekAgo).length;

    /* ---------- reports generated (ledger-backed) ---------- */
    const qStart = quarterStart().getTime();
    const reportsThisQuarter = auditTrail.filter(
      (e) =>
        e.action.startsWith("Statutory return generated") &&
        new Date(e.createdAt).getTime() >= qStart,
    ).length;

    /* ---------- grievances ---------- */
    const grievanceCounts = {
      open: grievances.filter((g) => g.status === "Open").length,
      inProgress: grievances.filter((g) => g.status === "In Progress").length,
      escalated: grievances.filter((g) => g.status === "Escalated").length,
      resolved: grievances.filter((g) => g.status === "Resolved").length,
      withinSla: grievances.filter((g) => g.status !== "Resolved" && slaRemainingMs(g) >= 0).length,
      pastSla: grievances.filter((g) => g.status !== "Resolved" && slaRemainingMs(g) < 0).length,
    };
    const slaAdherence = grievances.length
      ? pct(
          grievances.filter((g) => g.status === "Resolved" || slaRemainingMs(g) >= 0).length,
          grievances.length,
        )
      : 100;

    /* ---------- approvals ---------- */
    const pendingApprovals = approvals.filter((a) => a.status === "Pending");
    const approvalCounts = {
      pending: pendingApprovals.length,
      amber: pendingApprovals.filter((a) => {
        const d = pendingAgeDays(a);
        return d >= 3 && d < 5;
      }).length,
      red: pendingApprovals.filter((a) => pendingAgeDays(a) >= 5).length,
      approved: approvals.filter((a) => a.status === "Approved").length,
      rejected: approvals.filter((a) => a.status === "Rejected").length,
    };
    const closed = approvals.filter((a) => a.status !== "Pending");
    const avgCycleDays = closed.length
      ? closed.reduce((sum, r) => {
          const last = r.steps
            .filter((s) => s.actionedAt)
            .map((s) => s.actionedAt!)
            .sort()
            .pop();
          return sum + (last ? Math.max(0, daysBetween(r.createdAt, new Date(last))) : 0);
        }, 0) / closed.length
      : 0;

    return {
      loading: liveLoading || govLoading,
      perMine,
      allViolations,
      resolvedViolations: resolved,
      complianceIndex,
      openHighSeverity,
      topMine,
      topBreakdown,
      contractorCounts,
      loopholes,
      openAlerts,
      alertCounts,
      latestAlert: openAlerts[0] ?? alerts[0] ?? null,
      fieldToday,
      fieldWeek,
      reportsThisQuarter,
      grievanceCounts,
      slaAdherence,
      approvalCounts,
      avgCycleDays,
    };
  }, [
    violationsForMine,
    actionsForMine,
    liveViolations,
    alerts,
    auditTrail,
    scores,
    priorityFor,
    grievances,
    approvals,
    liveLoading,
    govLoading,
  ]);
}

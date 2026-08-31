import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { MAP_MINES } from "./coalgov-mines";
import {
  MINE_RECORDS,
  OVERDUE_GRACE_DAYS,
  categoryStatusFor,
  computePriorityFor,
  correctiveActionsFor,
  daysAgo,
  isOverdue,
  ledgerHash,
  type Category,
  type CategoryStatus,
  type CorrectiveAction,
  type PriorityBreakdown,
  type Severity,
  type Violation,
} from "./coalgov-data";

export type FieldReportDraft = {
  mineId: string;
  category: Category;
  severity: Severity;
  description: string;
  coords: string | null;
  photo: boolean;
};

export type AlertLevel = Severity;
export type AlertKind = "severity" | "overdue";

export type AlertRow = {
  id: string;
  mineId: string;
  violationId: string | null;
  message: string;
  level: AlertLevel;
  kind: AlertKind;
  status: "open" | "escalated" | "resolved";
  createdAt: string;
};

export type AuditEntry = {
  id: string;
  mineId: string;
  action: string;
  hash: string;
  actor: string;
  createdAt: string;
};

type LiveValue = {
  loading: boolean;
  /** Field-submitted violations, newest first. */
  liveViolations: Violation[];
  violationsForMine: (mineId: string) => Violation[];
  actionsForMine: (mineId: string) => CorrectiveAction[];
  overdueForMine: (mineId: string) => CorrectiveAction[];
  priorityFor: (mineId: string) => PriorityBreakdown;
  categoriesFor: (mineId: string) => CategoryStatus[];
  scores: Record<string, number>;
  alerts: AlertRow[];
  openAlertCount: number;
  auditTrail: AuditEntry[];
  auditForMine: (mineId: string) => AuditEntry[];
  submitReports: (drafts: FieldReportDraft[]) => Promise<void>;
  /** Append a ledger entry from any screen (e.g. a generated statutory return). */
  logAction: (mineId: string, action: string) => Promise<void>;
  escalateAlert: (alert: AlertRow) => Promise<void>;
  resolveAlert: (alert: AlertRow) => Promise<void>;
};

const LiveContext = createContext<LiveValue | null>(null);

const MINE_IDS = new Set(MAP_MINES.map((m) => m.id));
const MINE_NAME = Object.fromEntries(MAP_MINES.map((m) => [m.id, m.name]));

type ViolationRow = {
  id: string;
  mine_id: string;
  contractor_id: string | null;
  category: string;
  severity: string;
  description: string;
  status: string;
  geotag: string | null;
  created_at: string;
};

function rowToViolation(row: ViolationRow): Violation {
  return {
    id: row.id,
    mineId: row.mine_id,
    category: row.category as Category,
    severity: row.severity as Severity,
    description: row.description || "Field-reported observation",
    date: row.created_at.slice(0, 10),
    status: row.status === "resolved" ? "resolved" : "open",
    contractorId: row.contractor_id,
  };
}

export function CoalGovLiveProvider({ children }: { children: ReactNode }) {
  const [rows, setRows] = useState<Violation[]>([]);
  const [dbActions, setDbActions] = useState<CorrectiveAction[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [auditTrail, setAuditTrail] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const seedingRef = useRef(false);

  const load = useCallback(async () => {
    const [v, ca, al, au] = await Promise.all([
      supabase
        .from("violations")
        .select("id, mine_id, contractor_id, category, severity, description, status, geotag, created_at")
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("corrective_actions")
        .select("id, violation_id, description, due_date, status")
        .limit(500),
      supabase
        .from("alerts")
        .select("id, mine_id, violation_id, message, level, kind, status, created_at")
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("audit_log")
        .select("id, mine_id, action, hash, actor, created_at")
        .order("created_at", { ascending: false })
        .limit(300),
    ]);

    const violationRows = ((v.data ?? []) as ViolationRow[]).filter((r) =>
      MINE_IDS.has(r.mine_id),
    );
    setRows(violationRows.map(rowToViolation));

    const mineByViolation = new Map(violationRows.map((r) => [r.id, r.mine_id]));
    const severityByViolation = new Map(
      violationRows.map((r) => [r.id, r.severity as Severity]),
    );
    setDbActions(
      (ca.data ?? [])
        .filter((a) => mineByViolation.has(a.violation_id))
        .map((a) => ({
          id: a.id,
          violationId: a.violation_id,
          mineId: mineByViolation.get(a.violation_id)!,
          description: a.description,
          severity: severityByViolation.get(a.violation_id) ?? "Medium",
          dueDate: a.due_date,
          status: a.status === "closed" ? ("closed" as const) : ("pending" as const),
          overdueBy: daysAgo(a.due_date),
        })),
    );

    setAlerts(
      (al.data ?? [])
        .filter((a) => MINE_IDS.has(a.mine_id))
        .map((a) => ({
          id: a.id,
          mineId: a.mine_id,
          violationId: a.violation_id,
          message: a.message,
          level: a.level as AlertLevel,
          kind: a.kind as AlertKind,
          status: a.status as AlertRow["status"],
          createdAt: a.created_at,
        })),
    );

    setAuditTrail(
      (au.data ?? []).map((a) => ({
        id: a.id,
        mineId: a.mine_id,
        action: a.action,
        hash: a.hash,
        actor: a.actor,
        createdAt: a.created_at,
      })),
    );

    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const channel = supabase
      .channel("coalgov-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "violations" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "alerts" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_log" }, () => void load())
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "corrective_actions" },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  /* -------------------- derived state -------------------- */
  const byMine = useMemo(() => {
    const map: Record<string, Violation[]> = {};
    for (const mine of MAP_MINES) {
      const live = rows.filter((r) => r.mineId === mine.id);
      map[mine.id] = [...live, ...MINE_RECORDS[mine.id]!.violations];
    }
    return map;
  }, [rows]);

  /** Actions persisted for field reports + deterministic ones for baseline history. */
  const actionsByMine = useMemo(() => {
    const map: Record<string, CorrectiveAction[]> = {};
    for (const mine of MAP_MINES) {
      const baseline = correctiveActionsFor(MINE_RECORDS[mine.id]!.violations);
      const live = dbActions.filter((a) => a.mineId === mine.id);
      map[mine.id] = [...live, ...baseline].sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
    }
    return map;
  }, [dbActions]);

  const priorities = useMemo(() => {
    const map: Record<string, PriorityBreakdown> = {};
    for (const mine of MAP_MINES) {
      map[mine.id] = computePriorityFor(
        mine.id,
        byMine[mine.id]!,
        MINE_RECORDS[mine.id]!.daysSinceInspection,
      );
    }
    return map;
  }, [byMine]);

  const scores = useMemo(
    () => Object.fromEntries(Object.entries(priorities).map(([k, v]) => [k, v.score])),
    [priorities],
  );

  /* -------------------- alert auto-generation -------------------- */
  useEffect(() => {
    if (loading || seedingRef.current) return;

    const existing = new Set(
      alerts.map((a) => `${a.kind}:${a.violationId ?? ""}:${a.message}`),
    );
    const pending: {
      mine_id: string;
      violation_id: string | null;
      message: string;
      level: string;
      kind: string;
      dedupe_key: string;
    }[] = [];

    // 1. High / Critical severity field reports
    for (const v of rows) {
      if (v.severity !== "High" && v.severity !== "Critical") continue;
      const message = `${v.severity} ${v.category.toLowerCase()} observation at ${MINE_NAME[v.mineId]} — ${v.description}`;
      if (existing.has(`severity:${v.id}:${message}`)) continue;
      pending.push({
        mine_id: v.mineId,
        violation_id: v.id,
        message,
        level: v.severity,
        kind: "severity",
        dedupe_key: `severity:${v.id}`,
      });
    }

    // 2. Corrective actions overdue by more than 7 days
    for (const list of Object.values(actionsByMine)) {
      for (const a of list) {
        // Only serious overdue items page a regulator.
        if (!isOverdue(a) || (a.severity !== "High" && a.severity !== "Critical")) continue;
        const message = `Corrective action overdue by ${a.overdueBy - OVERDUE_GRACE_DAYS} day${a.overdueBy - OVERDUE_GRACE_DAYS === 1 ? "" : "s"} past grace at ${MINE_NAME[a.mineId]} — ${a.description.replace(/^Close out: /, "")}`;
        const key = `overdue:${a.id}`;
        if (alerts.some((al) => al.kind === "overdue" && al.message === message)) continue;
        if (pending.some((p) => p.dedupe_key === key)) continue;
        pending.push({
          mine_id: a.mineId,
          violation_id: null,
          message,
          level: a.overdueBy > 45 ? "Critical" : "High",
          kind: "overdue",
          dedupe_key: key,
        });
      }
    }

    if (pending.length === 0) return;
    seedingRef.current = true;
    void supabase
      .from("alerts")
      .upsert(pending, { onConflict: "dedupe_key", ignoreDuplicates: true })
      .then(async () => {
        await load();
        seedingRef.current = false;
      });
  }, [loading, rows, actionsByMine, alerts, load]);

  /* -------------------- mutations -------------------- */
  const submitReports = useCallback(
    async (drafts: FieldReportDraft[]) => {
      if (drafts.length === 0) return;
      const { data, error } = await supabase
        .from("violations")
        .insert(
          drafts.map((d) => ({
            mine_id: d.mineId,
            category: d.category,
            severity: d.severity,
            description: d.description,
            geotag: d.coords,
            photo: d.photo,
            status: "open",
          })),
        )
        .select("id, severity, created_at");
      if (error) throw error;

      const window: Record<Severity, number> = { Critical: 15, High: 30, Medium: 45, Low: 60 };
      const actions = (data ?? []).map((r) => {
        const due = new Date(r.created_at);
        due.setUTCDate(due.getUTCDate() + window[r.severity as Severity]);
        return {
          violation_id: r.id,
          description: "Close out field-reported observation",
          due_date: due.toISOString().slice(0, 10),
          status: "pending",
        };
      });
      if (actions.length > 0) await supabase.from("corrective_actions").insert(actions);
      await load();
    },
    [load],
  );

  const appendAudit = useCallback(async (mineId: string, action: string) => {
    const stamp = new Date().toISOString();
    const hash = ledgerHash(`${mineId}|${action}|${stamp}`);
    await supabase.from("audit_log").insert({
      mine_id: mineId,
      action,
      hash,
      actor: "Regulator",
    });
  }, []);

  const logAction = useCallback(
    async (mineId: string, action: string) => {
      await appendAudit(mineId, action);
      await load();
    },
    [appendAudit, load],
  );

  const escalateAlert = useCallback(
    async (alert: AlertRow) => {
      const { error } = await supabase
        .from("alerts")
        .update({ status: "escalated" })
        .eq("id", alert.id);
      if (error) throw error;
      await appendAudit(
        alert.mineId,
        `Alert escalated to DGMS regional office — ${alert.level} · ${alert.message.slice(0, 90)}`,
      );
      await load();
    },
    [appendAudit, load],
  );

  const resolveAlert = useCallback(
    async (alert: AlertRow) => {
      const { error } = await supabase
        .from("alerts")
        .update({ status: "resolved" })
        .eq("id", alert.id);
      if (error) throw error;
      await appendAudit(alert.mineId, `Alert closed with compliance evidence — ${alert.level}`);
      await load();
    },
    [appendAudit, load],
  );

  const value: LiveValue = {
    loading,
    liveViolations: rows,
    violationsForMine: (mineId) => byMine[mineId] ?? [],
    actionsForMine: (mineId) => actionsByMine[mineId] ?? [],
    overdueForMine: (mineId) => (actionsByMine[mineId] ?? []).filter(isOverdue),
    priorityFor: (mineId) => priorities[mineId]!,
    categoriesFor: (mineId) => categoryStatusFor(byMine[mineId] ?? []),
    scores,
    alerts,
    openAlertCount: alerts.filter((a) => a.status === "open").length,
    auditTrail,
    auditForMine: (mineId) => auditTrail.filter((a) => a.mineId === mineId),
    submitReports,
    logAction,
    escalateAlert,
    resolveAlert,
  };

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useCoalGovLive(): LiveValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useCoalGovLive must be used inside CoalGovLiveProvider");
  return ctx;
}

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
import { ledgerHash, isOverdue, type CorrectiveAction } from "./coalgov-data";
import { useCoalGovLive } from "./coalgov-live";

export const GRIEVANCE_CATEGORIES = [
  "Safety Concern",
  "Wage Dispute",
  "Land/Environmental Complaint",
  "Harassment",
  "Other",
] as const;
export type GrievanceCategory = (typeof GRIEVANCE_CATEGORIES)[number];

export const GRIEVANCE_STATUSES = ["Open", "In Progress", "Escalated", "Resolved"] as const;
export type GrievanceStatus = (typeof GRIEVANCE_STATUSES)[number];

export const SLA_DAYS = 7;

export type Grievance = {
  id: string;
  mineId: string;
  category: GrievanceCategory;
  description: string;
  isAnonymous: boolean;
  status: GrievanceStatus;
  slaDeadline: string;
  resolutionNote: string | null;
  createdAt: string;
};

export const APPROVER_CHAIN = ["Mine Manager", "Subsidiary GM", "Corporate Office"] as const;
export type ApproverRole = (typeof APPROVER_CHAIN)[number];
export type StepStatus = "Pending" | "Approved" | "Rejected";

export type ApprovalStep = {
  id: string;
  stepOrder: number;
  approverRole: string;
  status: StepStatus;
  comment: string | null;
  actionedAt: string | null;
  createdAt: string;
};

export type ApprovalRequest = {
  id: string;
  relatedType: "corrective_action" | "grievance";
  relatedId: string;
  mineId: string | null;
  title: string;
  currentStep: number;
  status: StepStatus;
  createdAt: string;
  steps: ApprovalStep[];
};

export type DmfFund = {
  id: string;
  subsidiaryName: string;
  allocated: number;
  utilized: number;
  period: string;
};

export type GovernanceValue = {
  loading: boolean;
  grievances: Grievance[];
  approvals: ApprovalRequest[];
  funds: DmfFund[];
  submitGrievance: (draft: {
    mineId: string;
    category: GrievanceCategory;
    description: string;
    isAnonymous: boolean;
  }) => Promise<void>;
  markInProgress: (g: Grievance) => Promise<void>;
  resolveGrievance: (g: Grievance, note: string) => Promise<void>;
  actionStep: (
    request: ApprovalRequest,
    step: ApprovalStep,
    decision: "Approved" | "Rejected",
    comment: string,
  ) => Promise<void>;
  requestApproval: (input: {
    relatedType: ApprovalRequest["relatedType"];
    relatedId: string;
    mineId: string;
    title: string;
  }) => Promise<void>;
};

const Ctx = createContext<GovernanceValue | null>(null);

const MINE_NAME = Object.fromEntries(MAP_MINES.map((m) => [m.id, m.name]));

export function daysBetween(from: string, to: Date = new Date()): number {
  return Math.floor((to.getTime() - new Date(from).getTime()) / 86_400_000);
}

/** Days the currently pending step has been waiting. */
export function pendingAgeDays(request: ApprovalRequest): number {
  const step = request.steps.find((s) => s.stepOrder === request.currentStep);
  if (!step || step.status !== "Pending") return 0;
  const prior = request.steps
    .filter((s) => s.stepOrder < request.currentStep && s.actionedAt)
    .map((s) => s.actionedAt!)
    .sort()
    .pop();
  return Math.max(0, daysBetween(prior ?? request.createdAt));
}

export function slaRemainingMs(g: Grievance, now = Date.now()): number {
  return new Date(g.slaDeadline).getTime() - now;
}

export function formatCountdown(ms: number): string {
  const past = ms < 0;
  const abs = Math.abs(ms);
  const d = Math.floor(abs / 86_400_000);
  const h = Math.floor((abs % 86_400_000) / 3_600_000);
  const m = Math.floor((abs % 3_600_000) / 60_000);
  const core = d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
  return past ? `${core} overdue` : `${core} left`;
}

export function GovernanceProvider({ children }: { children: ReactNode }) {
  const { auditTrail, loading: liveLoading, actionsForMine } = useCoalGovLive();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [funds, setFunds] = useState<DmfFund[]>([]);
  const [loading, setLoading] = useState(true);
  const busy = useRef(false);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    const [g, ar, st, f] = await Promise.all([
      supabase
        .from("grievances")
        .select(
          "id, mine_id, category, description, is_anonymous, status, sla_deadline, resolution_note, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("approval_requests")
        .select("id, related_type, related_id, mine_id, title, current_step, status, created_at")
        .order("created_at", { ascending: true })
        .limit(200),
      supabase
        .from("approval_steps")
        .select("id, approval_request_id, step_order, approver_role, status, comment, actioned_at, created_at")
        .order("step_order", { ascending: true })
        .limit(600),
      supabase.from("dmf_funds").select("id, subsidiary_name, allocated_amount, utilized_amount, period"),
    ]);

    setGrievances(
      (g.data ?? []).map((r) => ({
        id: r.id,
        mineId: r.mine_id,
        category: r.category as GrievanceCategory,
        description: r.description,
        isAnonymous: r.is_anonymous,
        status: r.status as GrievanceStatus,
        slaDeadline: r.sla_deadline,
        resolutionNote: r.resolution_note,
        createdAt: r.created_at,
      })),
    );

    const stepsByRequest = new Map<string, ApprovalStep[]>();
    for (const s of st.data ?? []) {
      const list = stepsByRequest.get(s.approval_request_id) ?? [];
      list.push({
        id: s.id,
        stepOrder: s.step_order,
        approverRole: s.approver_role,
        status: s.status as StepStatus,
        comment: s.comment,
        actionedAt: s.actioned_at,
        createdAt: s.created_at,
      });
      stepsByRequest.set(s.approval_request_id, list);
    }

    setApprovals(
      (ar.data ?? []).map((r) => ({
        id: r.id,
        relatedType: r.related_type as ApprovalRequest["relatedType"],
        relatedId: r.related_id,
        mineId: r.mine_id,
        title: r.title,
        currentStep: r.current_step,
        status: r.status as StepStatus,
        createdAt: r.created_at,
        steps: (stepsByRequest.get(r.id) ?? []).sort((a, b) => a.stepOrder - b.stepOrder),
      })),
    );

    setFunds(
      (f.data ?? []).map((r) => ({
        id: r.id,
        subsidiaryName: r.subsidiary_name,
        allocated: Number(r.allocated_amount),
        utilized: Number(r.utilized_amount),
        period: r.period,
      })),
    );

    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const channel = supabase
      .channel("coalgov-governance")
      .on("postgres_changes", { event: "*", schema: "public", table: "grievances" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "approval_requests" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "approval_steps" }, () => void load())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  // Live SLA countdown ticker.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const appendAudit = useCallback(async (mineId: string, action: string) => {
    await supabase.from("audit_log").insert({
      mine_id: mineId,
      action,
      hash: ledgerHash(`${mineId}|${action}|${new Date().toISOString()}`),
      actor: "Governance Engine",
    });
  }, []);

  /* ---------------- SLA breach auto-escalation ---------------- */
  useEffect(() => {
    if (loading || busy.current) return;
    const breached = grievances.filter(
      (g) => (g.status === "Open" || g.status === "In Progress") && slaRemainingMs(g) < 0,
    );
    if (breached.length === 0) return;
    busy.current = true;
    void (async () => {
      for (const g of breached) {
        await supabase.from("grievances").update({ status: "Escalated" }).eq("id", g.id);
        await supabase.from("alerts").upsert(
          {
            mine_id: g.mineId,
            message: `Grievance SLA breached at ${MINE_NAME[g.mineId]} — ${g.category}: ${g.description.slice(0, 90)}`,
            level: "High",
            kind: "severity",
            dedupe_key: `grievance-sla:${g.id}`,
          },
          { onConflict: "dedupe_key", ignoreDuplicates: true },
        );
        await appendAudit(
          g.mineId,
          `Grievance auto-escalated on 7-day SLA breach — ${g.category} · ref ${g.id.slice(0, 8)}`,
        );
      }
      await load();
      busy.current = false;
    })();
  }, [loading, grievances, tick, appendAudit, load]);

  /* ---------------- approval chains for overdue corrective actions ---------------- */
  const seedTargets = useMemo<CorrectiveAction[]>(() => {
    if (liveLoading) return [];
    const all: CorrectiveAction[] = [];
    for (const m of MAP_MINES) {
      for (const a of actionsForMine(m.id)) {
        if (isOverdue(a) && (a.severity === "High" || a.severity === "Critical")) all.push(a);
      }
    }
    return all.sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1)).slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveLoading, actionsForMine]);

  const seeding = useRef(false);
  useEffect(() => {
    if (loading || seeding.current || seedTargets.length === 0) return;
    const existing = new Set(approvals.map((a) => `${a.relatedType}:${a.relatedId}`));
    const missing = seedTargets.filter((a) => !existing.has(`corrective_action:${a.id}`));
    if (missing.length === 0) return;
    seeding.current = true;
    void (async () => {
      for (const a of missing) {
        const opened = new Date(`${a.dueDate}T00:00:00Z`).toISOString();
        const { data, error } = await supabase
          .from("approval_requests")
          .upsert(
            {
            related_type: "corrective_action",
            related_id: a.id,
            mine_id: a.mineId,
            title: `Remediation authorisation — ${a.description.replace(/^Close out: /, "")}`,
            current_step: 1,
            status: "Pending",
            created_at: opened,
            },
            { onConflict: "related_type,related_id", ignoreDuplicates: true },
          )
          .select("id")
          .maybeSingle();
        if (error || !data) continue;
        await supabase.from("approval_steps").upsert(
          APPROVER_CHAIN.map((role, i) => ({
            approval_request_id: data.id,
            step_order: i + 1,
            approver_role: role,
            status: "Pending",
          })),
          { onConflict: "approval_request_id,step_order", ignoreDuplicates: true },
        );
      }
      await load();
      seeding.current = false;
    })();
  }, [loading, seedTargets, approvals, load]);

  /* ---------------- aging audit entries ---------------- */
  const agingLogged = useRef(false);
  useEffect(() => {
    if (loading || agingLogged.current) return;
    const stale = approvals.filter((r) => r.status === "Pending" && pendingAgeDays(r) > 5);
    if (stale.length === 0) return;
    agingLogged.current = true;
    void (async () => {
      for (const r of stale) {
        const step = r.steps.find((s) => s.stepOrder === r.currentStep);
        const action = `Approval delay flagged — ${step?.approverRole ?? "approver"} pending ${pendingAgeDays(r)} days on ${r.title.slice(0, 70)}`;
        if (auditTrail.some((e) => e.action === action)) continue;
        if (r.mineId) await appendAudit(r.mineId, action);
      }
    })();
  }, [loading, approvals, auditTrail, appendAudit]);

  /* ---------------- mutations ---------------- */
  const submitGrievance = useCallback<GovernanceValue["submitGrievance"]>(
    async (draft) => {
      const deadline = new Date(Date.now() + SLA_DAYS * 86_400_000).toISOString();
      const { error } = await supabase.from("grievances").insert({
        mine_id: draft.mineId,
        category: draft.category,
        description: draft.description,
        is_anonymous: draft.isAnonymous,
        status: "Open",
        sla_deadline: deadline,
      });
      if (error) throw error;
      await appendAudit(
        draft.mineId,
        `Grievance registered (${draft.category}${draft.isAnonymous ? ", anonymous" : ""}) with 7-day SLA`,
      );
      await load();
    },
    [appendAudit, load],
  );

  const markInProgress = useCallback(
    async (g: Grievance) => {
      const { error } = await supabase
        .from("grievances")
        .update({ status: "In Progress" })
        .eq("id", g.id);
      if (error) throw error;
      await appendAudit(g.mineId, `Grievance taken up for redressal — ref ${g.id.slice(0, 8)}`);
      await load();
    },
    [appendAudit, load],
  );

  const resolveGrievance = useCallback(
    async (g: Grievance, note: string) => {
      const { error } = await supabase
        .from("grievances")
        .update({ status: "Resolved", resolution_note: note })
        .eq("id", g.id);
      if (error) throw error;
      await supabase.from("alerts").update({ status: "resolved" }).eq("dedupe_key", `grievance-sla:${g.id}`);
      await appendAudit(
        g.mineId,
        `Grievance resolved — ref ${g.id.slice(0, 8)} · ${note.slice(0, 80)}`,
      );
      await load();
    },
    [appendAudit, load],
  );

  const requestApproval = useCallback<GovernanceValue["requestApproval"]>(
    async ({ relatedType, relatedId, mineId, title }) => {
      const { data, error } = await supabase
        .from("approval_requests")
        .insert({
          related_type: relatedType,
          related_id: relatedId,
          mine_id: mineId,
          title,
          current_step: 1,
          status: "Pending",
        })
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (data) {
        await supabase.from("approval_steps").insert(
          APPROVER_CHAIN.map((role, i) => ({
            approval_request_id: data.id,
            step_order: i + 1,
            approver_role: role,
            status: "Pending",
          })),
        );
        await appendAudit(mineId, `Approval chain opened — ${title.slice(0, 80)}`);
      }
      await load();
    },
    [appendAudit, load],
  );

  const actionStep = useCallback<GovernanceValue["actionStep"]>(
    async (request, step, decision, comment) => {
      await supabase
        .from("approval_steps")
        .update({
          status: decision,
          comment: comment || null,
          actioned_at: new Date().toISOString(),
        })
        .eq("id", step.id);

      const isFinal = step.stepOrder >= request.steps.length;
      if (decision === "Rejected") {
        await supabase.from("approval_requests").update({ status: "Rejected" }).eq("id", request.id);
      } else if (isFinal) {
        await supabase.from("approval_requests").update({ status: "Approved" }).eq("id", request.id);
        if (request.relatedType === "grievance") {
          await supabase
            .from("grievances")
            .update({
              status: "Resolved",
              resolution_note: "Budget-linked resolution authorised through the full approval chain.",
            })
            .eq("id", request.relatedId);
        }
      } else {
        await supabase
          .from("approval_requests")
          .update({ current_step: step.stepOrder + 1 })
          .eq("id", request.id);
      }

      if (request.mineId) {
        await appendAudit(
          request.mineId,
          `${step.approverRole} ${decision.toLowerCase()} step ${step.stepOrder}/${request.steps.length} — ${request.title.slice(0, 70)}`,
        );
      }
      await load();
    },
    [appendAudit, load],
  );

  const value: GovernanceValue = {
    loading,
    grievances,
    approvals,
    funds,
    submitGrievance,
    markInProgress,
    resolveGrievance,
    actionStep,
    requestApproval,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGovernance(): GovernanceValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useGovernance must be used inside GovernanceProvider");
  return ctx;
}

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ClipboardCheck, Clock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAP_MINES } from "@/lib/coalgov-mines";
import {
  APPROVER_CHAIN,
  daysBetween,
  pendingAgeDays,
  useGovernance,
  type ApprovalRequest,
  type ApprovalStep,
} from "@/lib/coalgov-governance";
import { LedgerNote } from "./LedgerNote";

const MINE_NAME = Object.fromEntries(MAP_MINES.map((m) => [m.id, m.name]));

function agingTone(days: number) {
  if (days >= 5) return "border-danger/50 bg-danger/10 text-danger";
  if (days >= 3) return "border-amber/50 bg-amber/10 text-amber";
  return "border-border bg-surface-raised text-muted-foreground";
}

export function ApprovalsScreen() {
  const { approvals, loading, actionStep } = useGovernance();
  const [filter, setFilter] = useState<"Pending" | "Approved" | "Rejected" | "all">("Pending");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [comment, setComment] = useState("");

  const list = useMemo(
    () => approvals.filter((a) => filter === "all" || a.status === filter),
    [approvals, filter],
  );
  const selected = list.find((a) => a.id === selectedId) ?? list[0] ?? null;

  const stalled = approvals.filter((a) => a.status === "Pending" && pendingAgeDays(a) >= 5).length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 lg:flex-row">
      <section className="rounded-lg border border-border bg-surface lg:w-[22rem] lg:shrink-0">
        <header className="border-b border-border px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Accountability queue
          </p>
          <h3 className="font-display text-base uppercase tracking-[0.1em]">Approval chains</h3>
          <div className="mt-3 flex flex-wrap gap-1">
            {(["Pending", "Approved", "Rejected", "all"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded border px-2 py-1 font-mono text-[10px] uppercase tracking-widest transition-colors",
                  filter === f
                    ? "border-teal/50 bg-teal/10 text-teal"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {f === "all" ? "All" : f}
              </button>
            ))}
          </div>
          {stalled > 0 && (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-danger">
              {stalled} chain{stalled === 1 ? "" : "s"} stalled 5+ days
            </p>
          )}
        </header>

        <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto lg:max-h-[calc(100vh-16rem)]">
          {loading ? (
            [0, 1, 2].map((i) => (
              <li key={i} className="animate-pulse px-4 py-4">
                <div className="h-3 w-32 rounded bg-surface-raised" />
                <div className="mt-2 h-3 w-2/3 rounded bg-surface-raised" />
              </li>
            ))
          ) : list.length === 0 ? (
            <li className="px-4 py-14 text-center text-sm text-muted-foreground">
              Nothing awaiting approval here.
            </li>
          ) : (
            list.map((r) => {
              const age = pendingAgeDays(r);
              const isActive = selected?.id === r.id;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => {
                      setSelectedId(r.id);
                      setComment("");
                    }}
                    className={cn(
                      "w-full border-l-2 px-4 py-3 text-left transition-colors",
                      isActive
                        ? "border-teal bg-surface-raised"
                        : "border-transparent hover:bg-surface-raised/60",
                    )}
                  >
                    <p className="line-clamp-2 text-sm text-foreground">{r.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {r.mineId ? MINE_NAME[r.mineId] : "Corporate"}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        step {Math.min(r.currentStep, r.steps.length)}/{r.steps.length}
                      </span>
                      {r.status === "Pending" ? (
                        <span
                          className={cn(
                            "ml-auto rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                            agingTone(age),
                          )}
                        >
                          {age}d waiting
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "ml-auto rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                            r.status === "Approved"
                              ? "border-success/40 bg-success/10 text-success"
                              : "border-danger/50 bg-danger/10 text-danger",
                          )}
                        >
                          {r.status}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </section>

      <section className="min-w-0 flex-1 rounded-lg border border-border bg-surface">
        {!selected ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-2 p-10 text-center">
            <ClipboardCheck className="h-9 w-9 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Select a request to review its approval chain.
            </p>
          </div>
        ) : (
          <ChainDetail
            request={selected}
            comment={comment}
            onComment={setComment}
            onAction={async (step, decision) => {
              try {
                await actionStep(selected, step, decision, comment.trim());
                setComment("");
                toast.success(
                  decision === "Approved"
                    ? `${step.approverRole} approval recorded.`
                    : "Request rejected and logged.",
                );
              } catch {
                toast.error("Could not record the decision.");
              }
            }}
          />
        )}
      </section>
    </div>
  );
}

function ChainDetail({
  request,
  comment,
  onComment,
  onAction,
}: {
  request: ApprovalRequest;
  comment: string;
  onComment: (v: string) => void;
  onAction: (step: ApprovalStep, decision: "Approved" | "Rejected") => void;
}) {
  const current = request.steps.find((s) => s.stepOrder === request.currentStep);
  const age = pendingAgeDays(request);

  return (
    <div className="flex flex-col">
      <header className="border-b border-border px-4 py-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {request.relatedType === "grievance"
            ? "Budget-linked grievance"
            : "Corrective action"}{" "}
          · ref {request.relatedId.slice(0, 8)}
        </p>
        <h3 className="mt-1 font-display text-lg uppercase tracking-[0.08em]">{request.title}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[11px] text-muted-foreground">
          <span>{request.mineId ? MINE_NAME[request.mineId] : "Corporate"}</span>
          <span>opened {daysBetween(request.createdAt)}d ago</span>
          {request.status === "Pending" && (
            <span
              className={cn(
                "rounded border px-1.5 py-0.5 uppercase tracking-widest",
                agingTone(age),
              )}
            >
              <Clock className="mr-1 inline h-3 w-3" />
              {age}d at {current?.approverRole}
            </span>
          )}
        </div>
        {age >= 5 && request.status === "Pending" && (
          <p className="mt-2 rounded border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
            Escalation threshold crossed — the delay has been written to the tamper-evident audit
            trail against this mine.
          </p>
        )}
      </header>

      {/* Vertical stepper */}
      <ol className="px-4 py-5">
        {request.steps.map((step, i) => {
          const isCurrent = request.status === "Pending" && step.stepOrder === request.currentStep;
          const tone =
            step.status === "Approved"
              ? "border-success bg-success/15 text-success"
              : step.status === "Rejected"
                ? "border-danger bg-danger/15 text-danger"
                : isCurrent
                  ? "border-amber bg-amber/15 text-amber"
                  : "border-border bg-surface-raised text-muted-foreground";
          return (
            <li key={step.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]",
                    tone,
                  )}
                >
                  {step.status === "Approved" ? (
                    <Check className="h-4 w-4" />
                  ) : step.status === "Rejected" ? (
                    <X className="h-4 w-4" />
                  ) : (
                    step.stepOrder
                  )}
                </span>
                {i < request.steps.length - 1 && (
                  <span
                    className={cn(
                      "my-1 w-px flex-1",
                      step.status === "Approved" ? "bg-success/50" : "bg-border",
                    )}
                  />
                )}
              </div>

              <div className={cn("min-w-0 flex-1", i < request.steps.length - 1 && "pb-5")}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm uppercase tracking-[0.08em]">
                    {step.approverRole}
                  </p>
                  <span
                    className={cn(
                      "rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                      tone,
                    )}
                  >
                    {isCurrent ? "Awaiting decision" : step.status}
                  </span>
                  {step.actionedAt && (
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {new Date(step.actionedAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  )}
                </div>
                {step.comment && (
                  <p className="mt-1 text-xs text-muted-foreground">“{step.comment}”</p>
                )}

                {isCurrent && (
                  <div className="mt-3 rounded-md border border-border bg-surface-raised p-3">
                    <textarea
                      rows={2}
                      value={comment}
                      onChange={(e) => onComment(e.target.value)}
                      placeholder="Decision note (optional) — conditions, budget sanctioned, reason for rejection…"
                      className="w-full resize-none rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-teal"
                    />
                    <div className="mt-2 flex flex-wrap justify-end gap-2">
                      <button
                        onClick={() => onAction(step, "Rejected")}
                        className="rounded border border-danger/50 bg-danger/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-danger hover:bg-danger/20"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => onAction(step, "Approved")}
                        className="rounded bg-success px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-background"
                      >
                        Approve as {step.approverRole}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-border px-4 py-3">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Chain: {APPROVER_CHAIN.join(" → ")}
        </p>
        <LedgerNote className="mt-2" />
      </div>
    </div>
  );
}

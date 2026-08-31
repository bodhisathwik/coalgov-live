import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BellOff,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MINE_BY_ID, SEVERITY_HEX, formatDate } from "@/lib/coalgov-data";
import { useCoalGovLive, type AlertRow } from "@/lib/coalgov-live";
import { LedgerNote } from "./LedgerNote";

const FILTERS = [
  { key: "open", label: "Open" },
  { key: "escalated", label: "Escalated" },
  { key: "resolved", label: "Resolved" },
  { key: "all", label: "All" },
] as const;

const STATUS_STYLE: Record<AlertRow["status"], string> = {
  open: "border-danger text-danger",
  escalated: "border-amber text-amber",
  resolved: "border-success text-success",
};

export function AlertsScreen({ onOpenMine }: { onOpenMine?: (mineId: string) => void }) {
  const { alerts, loading, escalateAlert, resolveAlert, auditTrail } = useCoalGovLive();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("open");
  const [busyId, setBusyId] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === "all" ? alerts : alerts.filter((a) => a.status === filter)),
    [alerts, filter],
  );

  const counts = useMemo(
    () => ({
      open: alerts.filter((a) => a.status === "open").length,
      escalated: alerts.filter((a) => a.status === "escalated").length,
      resolved: alerts.filter((a) => a.status === "resolved").length,
      all: alerts.length,
    }),
    [alerts],
  );

  async function act(alert: AlertRow, kind: "escalate" | "resolve") {
    setBusyId(alert.id);
    try {
      if (kind === "escalate") {
        await escalateAlert(alert);
        toast.success("Escalated to DGMS regional office", {
          description: "Entry written to the tamper-evident audit trail.",
        });
      } else {
        await resolveAlert(alert);
        toast.success("Alert resolved");
      }
    } catch (e) {
      toast.error("Action failed", {
        description: e instanceof Error ? e.message : "Unknown error",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* Header / rules */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-display text-sm uppercase tracking-[0.12em]">Alert stream</h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Auto-raised · no manual triage needed
          </span>
          <div className="ml-auto flex flex-wrap gap-1 rounded-md border border-border bg-surface-raised p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className={cn(
                  "rounded px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors",
                  filter === f.key
                    ? "bg-amber text-amber-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label} {counts[f.key]}
              </button>
            ))}
          </div>
        </div>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          <li className="flex items-start gap-2 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
            Any High or Critical severity report filed from the field raises an alert instantly.
          </li>
          <li className="flex items-start gap-2 text-xs text-muted-foreground">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" />
            A serious corrective action still pending more than 7 days past its due date raises one too.
          </li>
        </ul>
      </section>

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-lg border border-border bg-surface"
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-raised/40 px-6 py-14 text-center">
          {filter === "open" ? (
            <ShieldCheck className="mb-3 h-9 w-9 text-success/60" />
          ) : (
            <BellOff className="mb-3 h-9 w-9 text-muted-foreground/40" />
          )}
          <p className="font-display text-sm uppercase tracking-[0.14em] text-muted-foreground">
            {filter === "open" ? "No open alerts" : `No ${filter} alerts`}
          </p>
          <p className="mt-2 max-w-sm text-xs text-muted-foreground/70">
            {filter === "open"
              ? "Nothing needs a regulator right now. File a High or Critical report from the Field App to see one appear here live."
              : "Alerts you act on will collect here."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((a) => {
            const mine = MINE_BY_ID[a.mineId];
            const hex = SEVERITY_HEX[a.level] ?? "#F2A93B";
            const busy = busyId === a.id;
            return (
              <li
                key={a.id}
                className="rounded-lg border border-border bg-surface p-4"
                style={{ borderLeft: `3px solid ${hex}` }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest"
                    style={{ color: hex, borderColor: hex }}
                  >
                    {a.level}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {a.kind === "overdue" ? (
                      <Clock className="h-3 w-3" />
                    ) : (
                      <AlertTriangle className="h-3 w-3" />
                    )}
                    {a.kind === "overdue" ? "Overdue action" : "Severity trigger"}
                  </span>
                  <span
                    className={cn(
                      "rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                      STATUS_STYLE[a.status],
                    )}
                  >
                    {a.status}
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    {new Date(a.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-snug text-foreground">{a.message}</p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onOpenMine?.(a.mineId)}
                    className="font-mono text-[10px] uppercase tracking-wider text-teal underline-offset-2 hover:underline"
                  >
                    {mine ? `${mine.name} · ${mine.id}` : a.mineId}
                  </button>

                  <div className="ml-auto flex gap-2">
                    <button
                      onClick={() => void act(a, "escalate")}
                      disabled={busy || a.status === "escalated"}
                      className="flex items-center gap-1.5 rounded-md border border-amber/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber transition-colors hover:bg-amber/10 disabled:border-border disabled:text-muted-foreground disabled:hover:bg-transparent"
                    >
                      {busy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <ArrowUpRight className="h-3 w-3" />
                      )}
                      Escalate
                    </button>
                    <button
                      onClick={() => void act(a, "resolve")}
                      disabled={busy || a.status === "resolved"}
                      className="flex items-center gap-1.5 rounded-md border border-success/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-success transition-colors hover:bg-success/10 disabled:border-border disabled:text-muted-foreground disabled:hover:bg-transparent"
                    >
                      {busy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      Resolve
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Ledger */}
      <section className="rounded-lg border border-border bg-surface">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <h3 className="font-display text-sm uppercase tracking-[0.12em]">
            Tamper-evident audit trail
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {auditTrail.length} entr{auditTrail.length === 1 ? "y" : "ies"} · append-only
          </span>
        </header>
        {auditTrail.length === 0 ? (
          <p className="px-4 py-6 text-xs text-muted-foreground">
            No ledger entries yet. Escalating or resolving an alert writes one here and onto the
            mine's detail drawer.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {auditTrail.slice(0, 12).map((e) => (
              <li key={e.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-2.5">
                <span className="font-mono text-[10px] text-teal">{e.hash}</span>
                <span className="min-w-0 flex-1 text-xs text-foreground">{e.action}</span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {MINE_BY_ID[e.mineId]?.id ?? e.mineId} ·{" "}
                  {formatDate(e.createdAt.slice(0, 10))}
                </span>
              </li>
            ))}
          </ul>
        )}
        <LedgerNote className="border-t border-border px-4 py-3" />
      </section>
    </div>
  );
}

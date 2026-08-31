import { X, ChevronRight, CloudRain, ShieldAlert, Clock, FileCheck2 } from "lucide-react";
import { LedgerNote } from "./LedgerNote";
import { cn } from "@/lib/utils";
import { PRIORITY_HEX, PRIORITY_LABEL, priorityLevel, type MapMine } from "@/lib/coalgov-mines";
import {
  MINE_RECORDS,
  SEVERITY_HEX,
  contractorsAtMine,
  formatDate,
} from "@/lib/coalgov-data";
import { useCoalGovLive } from "@/lib/coalgov-live";

const LEVEL_HEX = {
  clear: "#4CAF6D",
  watch: "#F2A93B",
  breach: "#FF7B63",
} as const;

type Props = {
  mine: MapMine | null;
  onClose: () => void;
  onOpenContractor: (contractorId: string) => void;
};

export function MineDrawer({ mine, onClose, onOpenContractor }: Props) {
  return (
    <div
      className={cn(
        "absolute inset-y-0 right-0 z-[600] w-full max-w-md border-l border-border bg-surface shadow-2xl transition-transform duration-300 ease-out",
        mine ? "translate-x-0" : "translate-x-full",
      )}
      role="dialog"
      aria-hidden={!mine}
      aria-label="Mine detail"
    >
      {mine && <MineDrawerBody mine={mine} onClose={onClose} onOpenContractor={onOpenContractor} />}
    </div>
  );
}

function MineDrawerBody({
  mine,
  onClose,
  onOpenContractor,
}: {
  mine: MapMine;
  onClose: () => void;
  onOpenContractor: (contractorId: string) => void;
}) {
  const { priorityFor, categoriesFor, violationsForMine, overdueForMine, auditForMine } =
    useCoalGovLive();
  const record = MINE_RECORDS[mine.id]!;
  const violations = violationsForMine(mine.id);
  const p = priorityFor(mine.id);
  const hex = PRIORITY_HEX[priorityLevel(p.score)];
  const roster = contractorsAtMine(mine.id);
  const overdue = overdueForMine(mine.id);
  const ledger = auditForMine(mine.id);

  const factors = [
    { label: "Inspection lag", value: p.inspectionContribution, max: 30, color: "#4FB3BF" },
    { label: "Violation severity", value: p.violationContribution, max: 40, color: "#F2A93B" },
    { label: "Seasonal risk", value: p.seasonalContribution, max: 30, color: "#FF7B63" },
  ];

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-border px-4 py-4">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {mine.id}
          </p>
          <h3 className="mt-1 font-display text-base uppercase tracking-[0.08em] leading-tight">
            {mine.name}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {mine.district}, {mine.state} · {mine.operator}
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close detail"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Score + factor breakdown */}
        <section className="border-b border-border px-4 py-4">
          <div className="flex items-end justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Dispatch priority
              </p>
              <p className="font-display text-4xl leading-none" style={{ color: hex }}>
                {p.score}
              </p>
            </div>
            <span
              className="rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest"
              style={{ color: hex, borderColor: hex }}
            >
              {PRIORITY_LABEL[priorityLevel(p.score)]}
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {factors.map((f) => (
              <div key={f.label}>
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] text-muted-foreground">{f.label}</span>
                  <span className="font-mono text-[11px]" style={{ color: f.color }}>
                    {f.value.toFixed(1)} / {f.max}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-sm bg-background">
                  <div
                    className="h-full rounded-sm transition-all"
                    style={{ width: `${(f.value / 100) * 100}%`, backgroundColor: f.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>
              Last inspection: <span className="text-foreground">{formatDate(record.lastInspection)}</span>{" "}
              ({p.daysSinceInspection}d)
            </span>
            {p.monsoon && (
              <span className="flex items-center gap-1 text-teal">
                <CloudRain className="h-3 w-3" /> Monsoon weighting active
              </span>
            )}
          </div>
        </section>

        {/* Compliance status pills */}
        <section className="border-b border-border px-4 py-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Compliance status
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {categoriesFor(mine.id).map((c) => (
              <span
                key={c.category}
                className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]"
                style={{ borderColor: LEVEL_HEX[c.level], color: LEVEL_HEX[c.level] }}
              >
                {c.category}
                <span className="font-mono text-[10px] opacity-80">
                  {c.level === "clear" ? "clear" : `${c.open} open`}
                </span>
              </span>
            ))}
          </div>
        </section>

        {/* Violation timeline */}
        <section className="border-b border-border px-4 py-4">
          <div className="flex items-baseline justify-between">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Violation history
            </p>
            <span className="font-mono text-[10px] text-muted-foreground">
              {p.openViolations} open / {violations.length} total
            </span>
          </div>
          {violations.length === 0 && (
            <div className="mt-3 rounded-md border border-dashed border-border bg-surface-raised/40 px-3 py-6 text-center">
              <FileCheck2 className="mx-auto mb-2 h-6 w-6 text-success/60" />
              <p className="text-xs text-muted-foreground">
                No violations on record for this mine.
              </p>
            </div>
          )}
          <ol className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-1">
            {violations.map((v) => (
              <li key={v.id} className="relative border-l border-border pl-3">
                <span
                  className="absolute -left-[3.5px] top-1.5 h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: SEVERITY_HEX[v.severity] }}
                />
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {formatDate(v.date)}
                  </span>
                  <span className="text-[11px] text-foreground">{v.category}</span>
                  <span
                    className="rounded px-1.5 font-mono text-[10px] uppercase tracking-wider"
                    style={{ color: SEVERITY_HEX[v.severity], border: `1px solid ${SEVERITY_HEX[v.severity]}` }}
                  >
                    {v.severity}
                  </span>
                  <span
                    className={cn(
                      "ml-auto font-mono text-[10px] uppercase tracking-wider",
                      v.status === "open" ? "text-danger" : "text-success",
                    )}
                  >
                    {v.status}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">{v.description}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Overdue corrective actions */}
        <section className="border-b border-border px-4 py-4">
          <div className="flex items-baseline justify-between">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Overdue corrective actions
            </p>
            <span className="font-mono text-[10px] text-muted-foreground">
              {overdue.length} past 7-day grace
            </span>
          </div>
          {overdue.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              All remedial work is within its closure window.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-1.5">
              {overdue.slice(0, 6).map((a) => (
                <li
                  key={a.id}
                  className="flex items-start gap-2 rounded-md border border-border bg-surface-raised px-3 py-2"
                >
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs leading-snug text-foreground">
                      {a.description.replace(/^Close out: /, "")}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Due {formatDate(a.dueDate)} · {a.overdueBy}d overdue · {a.severity}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tamper-evident audit trail */}
        <section className="border-b border-border px-4 py-4">
          <div className="flex items-baseline justify-between">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Tamper-evident audit trail
            </p>
            <span className="font-mono text-[10px] text-muted-foreground">
              {ledger.length} entr{ledger.length === 1 ? "y" : "ies"}
            </span>
          </div>
          {ledger.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              No ledger entries for this mine yet — escalating an alert writes one here.
            </p>
          ) : (
            <ol className="mt-2.5 max-h-52 space-y-2 overflow-y-auto pr-1">
              {ledger.map((e) => (
                <li key={e.id} className="border-l border-teal/40 pl-3">
                  <p className="font-mono text-[10px] text-teal">{e.hash}</p>
                  <p className="mt-0.5 text-xs leading-snug text-foreground">{e.action}</p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {e.actor} · {new Date(e.createdAt).toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ol>
          )}
          <LedgerNote className="mt-3" />
        </section>

        {/* Contractors on site */}
        <section className="px-4 py-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Contractors active on site
          </p>
          <ul className="mt-2.5 space-y-1.5">
            {roster.length === 0 && (
              <li className="text-xs text-muted-foreground">No active work orders on record.</li>
            )}
            {roster.map((c) => {
              const flagged = c.blacklistedMineIds.length > 0;
              return (
                <li key={c.id}>
                  <button
                    onClick={() => onOpenContractor(c.id)}
                    className="flex w-full items-center gap-2 rounded-md border border-border bg-surface-raised px-3 py-2 text-left transition-colors hover:border-teal"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs text-foreground">{c.name}</span>
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {c.id} · {c.trade}
                      </span>
                    </span>
                    {flagged && (
                      <ShieldAlert className="h-4 w-4 shrink-0 text-danger" aria-label="Blacklisted elsewhere" />
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

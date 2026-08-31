import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAP_MINES, PRIORITY_HEX, priorityLevel } from "@/lib/coalgov-mines";
import { CATEGORIES, SEVERITIES, SEVERITY_HEX, formatDate } from "@/lib/coalgov-data";
import { useCoalGovLive } from "@/lib/coalgov-live";
import {
  buildReportData,
  downloadStatutoryPdf,
  managementSummary,
  recentQuarters,
} from "@/lib/coalgov-report";

/** Ledger prefix so generated returns can be counted anywhere in the app. */
export const REPORT_LEDGER_PREFIX = "Statutory return generated";

export function ReportsScreen() {
  const { violationsForMine, priorityFor, logAction } = useCoalGovLive();
  const quarters = useMemo(() => recentQuarters(6), []);
  const [mineId, setMineId] = useState(MAP_MINES[0]!.id);
  const [quarterKey, setQuarterKey] = useState(quarters[0]!.key);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const quarter = quarters.find((q) => q.key === quarterKey)!;
  const data = useMemo(
    () =>
      buildReportData(mineId, quarter, violationsForMine(mineId), priorityFor(mineId).score),
    [mineId, quarter, violationsForMine, priorityFor],
  );
  const summary = useMemo(() => managementSummary(data), [data]);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* Selectors */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Generate statutory return
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Mine
            </span>
            <select
              value={mineId}
              onChange={(e) => setMineId(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface-raised px-3 py-2 text-sm text-foreground focus:border-teal focus:outline-none"
            >
              {MAP_MINES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.id}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Quarter
            </span>
            <select
              value={quarterKey}
              onChange={(e) => setQuarterKey(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface-raised px-3 py-2 text-sm text-foreground focus:border-teal focus:outline-none"
            >
              {quarters.map((q) => (
                <option key={q.key} value={q.key}>
                  {q.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={async () => {
              setDownloading(true);
              try {
                await downloadStatutoryPdf(data);
                await logAction(
                  mineId,
                  `${REPORT_LEDGER_PREFIX} — ${quarter.label} DGMS return (${data.total} observations)`,
                );
              } finally {
                setDownloading(false);
              }
            }}
            disabled={downloading}
            className="flex items-center gap-2 rounded-md bg-amber px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-amber-foreground disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? "Rendering…" : "Download DGMS return (PDF)"}
          </button>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Built from {data.total} logged observation{data.total === 1 ? "" : "s"} in period
          </span>
        </div>
      </section>

      {/* Data preview */}
      <section className="rounded-lg border border-border bg-surface">
        <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border px-4 py-3">
          <FileSpreadsheet className="h-4 w-4 text-teal" />
          <h3 className="font-display text-sm uppercase tracking-[0.12em]">
            {data.mine.name}
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {data.mine.id} · {quarter.key} · {formatDate(quarter.start)} – {formatDate(quarter.end)}
          </span>
          <span
            className="ml-auto rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest"
            style={{
              color: PRIORITY_HEX[priorityLevel(data.priorityScore)],
              borderColor: PRIORITY_HEX[priorityLevel(data.priorityScore)],
            }}
          >
            Priority {data.priorityScore}
          </span>
        </header>

        <div className="grid gap-4 p-4 md:grid-cols-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Observations by category
            </p>
            <ul className="mt-2 space-y-1.5">
              {CATEGORIES.map((c) => (
                <li key={c} className="flex items-center gap-2 text-xs">
                  <span className="w-24 text-muted-foreground">{c}</span>
                  <span className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-background">
                    <span
                      className="h-full bg-teal"
                      style={{
                        width: `${Math.min(100, data.byCategory[c].weighted * 4)}%`,
                      }}
                    />
                  </span>
                  <span className="font-mono text-[11px] text-foreground">
                    {data.byCategory[c].open}/{data.byCategory[c].total}
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-4 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Severity mix
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SEVERITIES.map((s) => (
                <span
                  key={s}
                  className="rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider"
                  style={{ color: SEVERITY_HEX[s], borderColor: SEVERITY_HEX[s] }}
                >
                  {s} {data.bySeverity[s]}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Production figures
            </p>
            <dl className="grid grid-cols-2 gap-2">
              {[
                ["Planned", `${data.production.plannedMt} Mt`],
                ["Actual", `${data.production.actualMt} Mt`],
                ["Despatched", `${data.production.despatchMt} Mt`],
                ["Manshifts", data.production.manshifts.toLocaleString("en-IN")],
              ].map(([k, v]) => (
                <div key={k} className="rounded-md border border-border bg-surface-raised px-3 py-2">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {k}
                  </dt>
                  <dd className="mt-0.5 font-mono text-sm text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="pt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Last inspection {formatDate(data.lastInspection)} · {data.daysSinceInspection}d ago
            </p>
          </div>
        </div>
      </section>

      {/* Management summary */}
      <section className="rounded-lg border border-border bg-surface">
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          <h3 className="font-display text-sm uppercase tracking-[0.12em]">
            Management brief
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Plain English · same data, no form
          </span>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(summary);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
            className={cn(
              "ml-auto flex items-center gap-1.5 rounded-md border border-border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors",
              copied ? "border-success text-success" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </header>
        <p className="px-4 py-4 text-sm leading-relaxed text-foreground/90">{summary}</p>
      </section>
    </div>
  );
}

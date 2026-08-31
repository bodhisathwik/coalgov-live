import { useMemo, useState } from "react";
import { Search, ShieldAlert, ShieldCheck, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CONTRACTORS,
  MINE_BY_ID,
  SEVERITY_HEX,
  crossSiteLoophole,
  formatDate,
  violationsForContractor,
  type Contractor,
  type ContractorStatus,
} from "@/lib/coalgov-data";

const STATUS_HEX: Record<ContractorStatus, string> = {
  Active: "#4CAF6D",
  Restricted: "#F2A93B",
  Blacklisted: "#FF7B63",
};

function initials(name: string) {
  return name
    .replace(/(Pvt|Ltd|Co\.|Works|Agency|Syndicate|Services|Engineers)/gi, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function ContractorPassport({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CONTRACTORS;
    return CONTRACTORS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.trade.toLowerCase().includes(q),
    );
  }, [query]);

  const selected = CONTRACTORS.find((c) => c.id === selectedId) ?? CONTRACTORS[0]!;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      {/* Left: searchable list */}
      <aside className="rounded-lg border border-border bg-surface lg:w-[20rem] lg:shrink-0">
        <div className="border-b border-border p-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Contractor registry · {CONTRACTORS.length}
          </p>
          <div className="mt-2 flex items-center gap-2 rounded-md border border-border bg-surface-raised px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, ID or trade"
              aria-label="Search contractors"
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>
        </div>
        <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
          {list.map((c) => {
            const flagged = c.blacklistedMineIds.length > 0;
            return (
              <li key={c.id}>
                <button
                  onClick={() => onSelect(c.id)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                    c.id === selected.id ? "bg-surface-raised" : "hover:bg-surface-raised/60",
                  )}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border font-mono text-[11px]"
                    style={{ borderColor: STATUS_HEX[c.status], color: STATUS_HEX[c.status] }}
                  >
                    {initials(c.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs text-foreground">{c.name}</span>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {c.id} · {c.activeMineIds.length} site
                      {c.activeMineIds.length === 1 ? "" : "s"}
                    </span>
                  </span>
                  {flagged && <ShieldAlert className="h-4 w-4 shrink-0 text-danger" />}
                </button>
              </li>
            );
          })}
          {list.length === 0 && (
            <li className="px-3 py-6 text-center text-xs text-muted-foreground">
              No contractor matches that search.
            </li>
          )}
        </ul>
      </aside>

      <div className="min-w-0 flex-1">
        <ContractorDetail contractor={selected} />
      </div>
    </div>
  );
}

function ContractorDetail({ contractor }: { contractor: Contractor }) {
  const violations = violationsForContractor(contractor.id);
  const { blacklistedAt, activeAt } = crossSiteLoophole(contractor);
  const loophole = blacklistedAt.length > 0 && activeAt.length > 0;

  const last12 = violations.filter((v) => {
    const cutoff = new Date();
    cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
    return new Date(`${v.date}T00:00:00Z`) >= cutoff;
  });
  const sitesLast12 = new Set(last12.map((v) => v.mineId)).size;

  return (
    <div className="space-y-4">
      {/* Loophole warning */}
      {loophole && (
        <div className="rounded-lg border-2 border-danger bg-danger/10 p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-danger" />
            <div className="min-w-0">
              <h3 className="font-display text-sm uppercase tracking-[0.12em] text-danger">
                Cross-site compliance breach
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-foreground">
                This contractor is <strong>blacklisted at {blacklistedAt.map((m) => m.name).join(", ")}</strong>{" "}
                yet still holds active work orders at{" "}
                <strong>{activeAt.map((m) => m.name).join(", ")}</strong>. Local debarment has not
                propagated across sites — recommend immediate suspension pending DGMS review.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {activeAt.map((m) => (
                  <span
                    key={m.id}
                    className="flex items-center gap-1 rounded border border-danger/60 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-danger"
                  >
                    <MapPin className="h-3 w-3" /> {m.id}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Identity */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-start gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border-2 font-display text-xl"
            style={{
              borderColor: STATUS_HEX[contractor.status],
              color: STATUS_HEX[contractor.status],
            }}
          >
            {initials(contractor.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Compliance passport · {contractor.id}
            </p>
            <h2 className="mt-1 font-display text-lg uppercase tracking-[0.08em] leading-tight">
              {contractor.name}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {contractor.trade} · registered {formatDate(contractor.since)}
            </p>
          </div>
          <span
            className="rounded border px-2.5 py-1 font-mono text-[11px] uppercase tracking-widest"
            style={{
              color: STATUS_HEX[contractor.status],
              borderColor: STATUS_HEX[contractor.status],
            }}
          >
            {contractor.status}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Violations (12 mo)" value={String(last12.length)} />
          <Stat label="Mine sites involved" value={String(sitesLast12)} />
          <Stat label="Active work orders" value={String(contractor.activeMineIds.length)} />
          <Stat
            label="Local debarments"
            value={String(contractor.blacklistedMineIds.length)}
            danger={contractor.blacklistedMineIds.length > 0}
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {last12.length} violation{last12.length === 1 ? "" : "s"} across {sitesLast12} mine site
          {sitesLast12 === 1 ? "" : "s"} in the last 12 months.
        </p>
      </section>

      {/* Cross-site violation timeline */}
      <section className="rounded-lg border border-border bg-surface">
        <div className="flex items-baseline justify-between border-b border-border px-4 py-3">
          <h3 className="font-display text-sm uppercase tracking-[0.12em]">
            Cross-site violation history
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            All mines · {violations.length} entries
          </span>
        </div>
        <ol className="max-h-[45vh] divide-y divide-border overflow-y-auto">
          {violations.map((v) => {
            const mine = MINE_BY_ID[v.mineId];
            const debarredHere = contractor.blacklistedMineIds.includes(v.mineId);
            return (
              <li key={v.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {formatDate(v.date)}
                  </span>
                  <span
                    className="rounded border border-teal/50 px-1.5 font-mono text-[10px] uppercase tracking-wider text-teal"
                    title="Mine site"
                  >
                    {mine?.name ?? v.mineId}
                  </span>
                  {debarredHere && (
                    <span className="rounded bg-danger/20 px-1.5 font-mono text-[10px] uppercase tracking-wider text-danger">
                      debarred here
                    </span>
                  )}
                  <span
                    className="ml-auto rounded px-1.5 font-mono text-[10px] uppercase tracking-wider"
                    style={{
                      color: SEVERITY_HEX[v.severity],
                      border: `1px solid ${SEVERITY_HEX[v.severity]}`,
                    }}
                  >
                    {v.severity}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[10px] uppercase tracking-wider",
                      v.status === "open" ? "text-danger" : "text-success",
                    )}
                  >
                    {v.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-foreground">
                  <span className="text-muted-foreground">{v.category} · </span>
                  {v.description}
                </p>
              </li>
            );
          })}
          {violations.length === 0 && (
            <li className="px-4 py-10 text-center">
              <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-success/60" />
              <p className="font-display text-xs uppercase tracking-[0.14em] text-muted-foreground">
                Clean record
              </p>
              <p className="mx-auto mt-1.5 max-w-xs text-xs text-muted-foreground/70">
                No violations recorded against this contractor at any mine site in the registry.
              </p>
            </li>
          )}
        </ol>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-md border border-border bg-surface-raised px-3 py-2">
      <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-display text-xl leading-none",
          danger ? "text-danger" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}

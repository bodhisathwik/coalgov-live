import { useMemo } from "react";
import { ArrowDownWideNarrow, CalendarClock, CloudRain } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAP_MINES, PRIORITY_HEX, priorityLevel } from "@/lib/coalgov-mines";
import { useCoalGovLive } from "@/lib/coalgov-live";

export type PrioritySort = "score" | "days";

type Props = {
  sort: PrioritySort;
  onSortChange: (sort: PrioritySort) => void;
  selectedId: string | null;
  onSelect: (mineId: string) => void;
};

export function PriorityList({ sort, onSortChange, selectedId, onSelect }: Props) {
  const { priorityFor, loading } = useCoalGovLive();
  const rows = useMemo(() => {
    const list = MAP_MINES.map((mine) => ({ mine, p: priorityFor(mine.id) }));
    return list.sort((a, b) =>
      sort === "score"
        ? b.p.score - a.p.score
        : b.p.daysSinceInspection - a.p.daysSinceInspection,
    );
  }, [sort, priorityFor]);

  const monsoon = rows[0]?.p.monsoon ?? false;

  return (
    <section className="flex h-full min-h-0 flex-col rounded-lg border border-border bg-surface">
      <header className="border-b border-border px-4 py-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm uppercase tracking-[0.12em] leading-tight">
              Inspection Priority — Next 30 Days
            </h3>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Inspection lag 30% · Violation severity 40% · Seasonal 30%
            </p>
          </div>
          {monsoon && (
            <span className="flex shrink-0 items-center gap-1 rounded border border-teal/50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-teal">
              <CloudRain className="h-3 w-3" /> Monsoon
            </span>
          )}
        </div>

        <div className="mt-3 flex rounded-md border border-border bg-surface-raised p-0.5">
          {(
            [
              { key: "score" as const, label: "Score", icon: ArrowDownWideNarrow },
              { key: "days" as const, label: "Days since inspection", icon: CalendarClock },
            ]
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => onSortChange(key)}
              aria-pressed={sort === key}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors",
                sort === key
                  ? "bg-amber text-amber-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3 w-3" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <ol className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
        {loading &&
          Array.from({ length: 6 }).map((_, i) => (
            <li key={`skeleton-${i}`} className="animate-pulse px-4 py-3">
              <div className="h-3 w-2/3 rounded bg-surface-raised" />
              <div className="mt-2 h-2 w-1/3 rounded bg-surface-raised/70" />
              <div className="mt-2.5 h-1 w-full rounded-full bg-surface-raised/50" />
            </li>
          ))}
        {!loading && rows.map(({ mine, p }, i) => {
          const hex = PRIORITY_HEX[priorityLevel(p.score)];
          const isActive = mine.id === selectedId;
          return (
            <li key={mine.id}>
              <button
                onClick={() => onSelect(mine.id)}
                className={cn(
                  "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors",
                  isActive ? "bg-surface-raised" : "hover:bg-surface-raised/60",
                )}
              >
                <span className="mt-0.5 w-4 shrink-0 font-mono text-[11px] text-muted-foreground">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {mine.name}
                    </span>
                    <span
                      className="ml-auto shrink-0 font-mono text-sm font-semibold"
                      style={{ color: hex }}
                    >
                      {p.score}
                    </span>
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {mine.id} · {mine.state}
                  </span>
                  <span className="mt-1.5 block text-xs leading-snug text-muted-foreground">
                    {p.reason}
                  </span>
                  <span className="mt-2 flex h-1 w-full overflow-hidden rounded-full bg-background">
                    <span
                      className="h-full"
                      style={{ width: `${p.score}%`, backgroundColor: hex }}
                    />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {!loading && rows.length === 0 && (
          <li className="px-4 py-10 text-center text-xs text-muted-foreground">
            No mines in the monitoring register yet.
          </li>
        )}
      </ol>
    </section>
  );
}

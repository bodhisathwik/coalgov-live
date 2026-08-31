import { lazy, Suspense, useEffect, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import {
  MAP_MINES,
  PRIORITY_HEX,
  PRIORITY_LABEL,
  priorityLevel,
} from "@/lib/coalgov-mines";
import { useCoalGovLive } from "@/lib/coalgov-live";
import { MineDrawer } from "./MineDrawer";
import { PriorityList, type PrioritySort } from "./PriorityList";

const IndiaMap = lazy(() => import("./IndiaMap"));

function MapFallback() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0d1014]">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-teal/30 border-t-teal" />
      <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        Loading terrain &amp; mine telemetry…
      </p>
    </div>
  );
}

export function CommandMap({
  onOpenContractor,
  focusMineId,
  onFocusHandled,
}: {
  onOpenContractor: (contractorId: string) => void;
  focusMineId?: string | null;
  onFocusHandled?: () => void;
}) {
  const { scores, loading } = useCoalGovLive();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sort, setSort] = useState<PrioritySort>("score");

  // Deep-link from the alert stream: pan to and open that mine.
  useEffect(() => {
    if (!focusMineId) return;
    setSelectedId(focusMineId);
    onFocusHandled?.();
  }, [focusMineId, onFocusHandled]);

  const selected = MAP_MINES.find((m) => m.id === selectedId) ?? null;

  const counts = {
    critical: MAP_MINES.filter((m) => priorityLevel(scores[m.id] ?? 0) === "critical").length,
    watch: MAP_MINES.filter((m) => priorityLevel(scores[m.id] ?? 0) === "watch").length,
    low: MAP_MINES.filter((m) => priorityLevel(scores[m.id] ?? 0) === "low").length,
  };

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100vh-8.5rem)] lg:min-h-[520px] lg:flex-row">
      <div className="relative h-[60vh] min-h-[360px] overflow-hidden rounded-lg border border-border bg-surface lg:h-full lg:min-w-0 lg:flex-1">
        {loading ? (
          <MapFallback />
        ) : (
          <ClientOnly fallback={<MapFallback />}>
            <Suspense fallback={<MapFallback />}>
              <IndiaMap selectedId={selectedId} onSelect={(m) => setSelectedId(m.id)} />
            </Suspense>
          </ClientOnly>
        )}

        {/* Legend / triage summary */}
        <div className="pointer-events-none absolute left-3 top-3 z-[500] hidden sm:block rounded-md border border-border bg-surface/90 p-3 backdrop-blur">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Dispatch priority
          </p>
          <ul className="mt-2 space-y-1.5">
            {(["critical", "watch", "low"] as const).map((lvl) => (
              <li key={lvl} className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: PRIORITY_HEX[lvl] }}
                />
                <span className="text-xs text-foreground">{PRIORITY_LABEL[lvl]}</span>
                <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                  {lvl === "critical" ? ">65" : lvl === "watch" ? "30–65" : "<30"}
                </span>
                <span className="font-mono text-[11px] text-foreground">{counts[lvl]}</span>
              </li>
            ))}
          </ul>
        </div>

        <MineDrawer
          mine={selected}
          onClose={() => setSelectedId(null)}
          onOpenContractor={onOpenContractor}
        />
      </div>

      <div className="h-[70vh] min-h-0 lg:h-full lg:w-[24rem] lg:shrink-0">
        <PriorityList
          sort={sort}
          onSortChange={setSort}
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
        />
      </div>
    </div>
  );
}

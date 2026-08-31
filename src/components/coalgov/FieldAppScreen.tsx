import { useState } from "react";
import {
  Camera,
  CloudOff,
  Cloud,
  Crosshair,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MAP_MINES } from "@/lib/coalgov-mines";
import { CATEGORIES, SEVERITIES, SEVERITY_HEX, type Category, type Severity } from "@/lib/coalgov-data";
import { useCoalGovLive, type FieldReportDraft } from "@/lib/coalgov-live";

export type Queued = FieldReportDraft & { queuedAt: string; key: string };

export function FieldAppScreen({
  queue,
  setQueue,
}: {
  queue: Queued[];
  setQueue: (updater: (q: Queued[]) => Queued[]) => void;
}) {
  const { submitReports } = useCoalGovLive();
  const [online, setOnline] = useState(true);
  const [mineId, setMineId] = useState(MAP_MINES[0]!.id);
  const [category, setCategory] = useState<Category>("Safety");
  const [severity, setSeverity] = useState<Severity>("Medium");
  const [description, setDescription] = useState("");
  const [coords, setCoords] = useState<string | null>(null);
  const [photo, setPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const mine = MAP_MINES.find((m) => m.id === mineId)!;

  function captureGps() {
    const jitter = () => (Math.random() - 0.5) * 0.03;
    const lat = mine.lat + jitter();
    const lng = mine.lng + jitter();
    setCoords(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    toast.success("GPS fix acquired", { description: `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
  }

  function reset() {
    setDescription("");
    setCoords(null);
    setPhoto(false);
  }

  function currentDraft(): FieldReportDraft {
    return {
      mineId,
      category,
      severity,
      description: description.trim() || `${category} observation logged from field`,
      coords,
      photo,
    };
  }

  async function submit() {
    const draft = currentDraft();
    if (!online) {
      setQueue((q) => [
        ...q,
        { ...draft, queuedAt: new Date().toISOString(), key: crypto.randomUUID() },
      ]);
      toast.info("Offline — report held in sync queue", {
        description: "It will be pushed when connectivity returns.",
      });
      reset();
      return;
    }
    setBusy(true);
    try {
      await submitReports([draft]);
      toast.success("Report filed", { description: `${mine.name} · ${severity} ${category}` });
      reset();
    } catch (e) {
      toast.error("Could not file report", {
        description: e instanceof Error ? e.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function syncNow() {
    if (!online || queue.length === 0) return;
    setSyncing(true);
    try {
      await submitReports(queue.map(({ key: _k, queuedAt: _q, ...d }) => d));
      toast.success(`${queue.length} queued report${queue.length === 1 ? "" : "s"} synced`);
      setQueue(() => []);
    } catch (e) {
      toast.error("Sync failed", {
        description: e instanceof Error ? e.message : "Unknown error",
      });
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col items-start gap-6 lg:flex-row">
      {/* Phone frame */}
      <div className="mx-auto w-[320px] shrink-0 rounded-[2.25rem] border-2 border-[#323A44] bg-[#0d1014] p-2.5 shadow-2xl">
        <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-[#323A44]" />
        <div className="overflow-hidden rounded-[1.75rem] border border-border bg-surface">
          {/* Status bar */}
          <div className="flex items-center justify-between border-b border-border bg-surface-raised px-3 py-2">
            <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
              CoalGov Field
            </span>
            <button
              onClick={() => setOnline((v) => !v)}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider transition-colors",
                online
                  ? "border-success text-success"
                  : "border-danger text-danger",
              )}
              aria-pressed={online}
            >
              {online ? <Cloud className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
              {online ? "Online" : "Offline"}
            </button>
          </div>

          <div className="space-y-3 px-3 py-3">
            <div>
              <p className="font-display text-xs uppercase tracking-[0.14em] text-foreground">
                Inspection report
              </p>
              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                {online ? "Live submission" : "Queued locally"}
              </p>
            </div>

            <Field label="Mine">
              <select
                value={mineId}
                onChange={(e) => setMineId(e.target.value)}
                className="w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-xs text-foreground focus:border-teal focus:outline-none"
              >
                {MAP_MINES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-2">
              <Field label="Category">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className="w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-xs text-foreground focus:border-teal focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Severity">
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                  className="w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-xs focus:border-teal focus:outline-none"
                  style={{ color: SEVERITY_HEX[severity] }}
                >
                  {SEVERITIES.map((s) => (
                    <option key={s} value={s} className="text-foreground">
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Description">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="What did you observe at the face?"
                className="w-full resize-none rounded-md border border-border bg-surface-raised px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-teal focus:outline-none"
              />
            </Field>

            <button
              onClick={captureGps}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-teal/60 px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider text-teal transition-colors hover:bg-teal/10"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {coords ? "Re-capture GPS" : "Capture GPS"}
            </button>
            <p className="font-mono text-[10px] text-muted-foreground">
              {coords ? `📍 ${coords}` : "No fix yet"}
            </p>

            <button
              onClick={() => setPhoto((v) => !v)}
              aria-pressed={photo}
              className={cn(
                "flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-xs transition-colors",
                photo
                  ? "border-amber bg-amber/10 text-amber"
                  : "border-border text-muted-foreground",
              )}
            >
              <Camera className="h-3.5 w-3.5" />
              Photo evidence attached
              <span
                className={cn(
                  "ml-auto flex h-4 w-7 items-center rounded-full p-0.5 transition-colors",
                  photo ? "bg-amber" : "bg-[#323A44]",
                )}
              >
                <span
                  className={cn(
                    "h-3 w-3 rounded-full bg-surface transition-transform",
                    photo && "translate-x-3",
                  )}
                />
              </span>
            </button>

            <button
              onClick={() => void submit()}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-amber px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-amber-foreground disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {online ? "Submit report" : "Add to queue"}
            </button>
          </div>
        </div>
      </div>

      {/* Sync queue */}
      <section className="w-full min-w-0 flex-1 rounded-lg border border-border bg-surface">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <h3 className="font-display text-sm uppercase tracking-[0.12em]">Sync queue</h3>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {queue.length} pending
          </span>
          <button
            onClick={() => void syncNow()}
            disabled={!online || queue.length === 0 || syncing}
            className="ml-auto flex items-center gap-1.5 rounded-md border border-teal/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-teal transition-colors hover:bg-teal/10 disabled:border-border disabled:text-muted-foreground disabled:hover:bg-transparent"
          >
            {syncing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            Sync now
          </button>
        </header>

        {queue.length === 0 ? (
          <p className="px-4 py-6 text-xs text-muted-foreground">
            Nothing queued. Flip the phone to <span className="text-danger">Offline</span> and
            submit a report to see reports buffer here until connectivity returns.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {queue.map((q) => {
              const m = MAP_MINES.find((x) => x.id === q.mineId);
              return (
                <li key={q.key} className="flex items-start gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-foreground">{m?.name ?? q.mineId}</span>
                      <span
                        className="rounded border px-1.5 font-mono text-[10px] uppercase tracking-wider"
                        style={{ color: SEVERITY_HEX[q.severity], borderColor: SEVERITY_HEX[q.severity] }}
                      >
                        {q.severity}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {q.category}
                      </span>
                      {q.photo && <Camera className="h-3 w-3 text-amber" />}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{q.description}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/70">
                      {q.coords ?? "no GPS"} · queued{" "}
                      {new Date(q.queuedAt).toLocaleTimeString("en-IN")}
                    </p>
                  </div>
                  <button
                    onClick={() => setQueue((list) => list.filter((x) => x.key !== q.key))}
                    aria-label="Discard queued report"
                    className="text-muted-foreground transition-colors hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <p className="border-t border-border px-4 py-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
          Filed reports raise the mine's dispatch priority score and appear in its violation
          history on the Command Map, in the copilot's live site data and in generated returns.
        </p>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      {children}
    </div>
  );
}

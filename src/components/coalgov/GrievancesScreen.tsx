import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, EyeOff, ShieldQuestion } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAP_MINES } from "@/lib/coalgov-mines";
import {
  GRIEVANCE_CATEGORIES,
  GRIEVANCE_STATUSES,
  formatCountdown,
  slaRemainingMs,
  useGovernance,
  type Grievance,
  type GrievanceCategory,
  type GrievanceStatus,
} from "@/lib/coalgov-governance";
import { LedgerNote } from "./LedgerNote";

const MINE_NAME = Object.fromEntries(MAP_MINES.map((m) => [m.id, m.name]));

const STATUS_STYLE: Record<GrievanceStatus, string> = {
  Open: "border-teal/40 bg-teal/10 text-teal",
  "In Progress": "border-amber/40 bg-amber/10 text-amber",
  Escalated: "border-danger/50 bg-danger/10 text-danger",
  Resolved: "border-success/40 bg-success/10 text-success",
};

const CATEGORY_DOT: Record<GrievanceCategory, string> = {
  "Safety Concern": "bg-danger",
  "Wage Dispute": "bg-amber",
  "Land/Environmental Complaint": "bg-success",
  Harassment: "bg-danger",
  Other: "bg-teal",
};

const selectClass =
  "w-full rounded-md border border-border bg-surface-raised px-3 py-2 text-sm text-foreground outline-none focus:border-teal";

export function GrievancesScreen() {
  const { grievances, loading, submitGrievance, markInProgress, resolveGrievance } =
    useGovernance();

  const [mineId, setMineId] = useState(MAP_MINES[0]!.id);
  const [category, setCategory] = useState<GrievanceCategory>("Safety Concern");
  const [description, setDescription] = useState("");
  const [anonymous, setAnonymous] = useState(true);
  const [sending, setSending] = useState(false);

  const [statusFilter, setStatusFilter] = useState<"all" | GrievanceStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | GrievanceCategory>("all");
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const filtered = useMemo(
    () =>
      grievances.filter(
        (g) =>
          (statusFilter === "all" || g.status === statusFilter) &&
          (categoryFilter === "all" || g.category === categoryFilter),
      ),
    [grievances, statusFilter, categoryFilter],
  );

  const breaching = grievances.filter(
    (g) => g.status !== "Resolved" && slaRemainingMs(g) < 0,
  ).length;

  const submit = async () => {
    if (description.trim().length < 10) {
      toast.error("Add a few more details so the grievance can be actioned.");
      return;
    }
    setSending(true);
    try {
      await submitGrievance({ mineId, category, description: description.trim(), isAnonymous: anonymous });
      setDescription("");
      toast.success("Grievance registered — 7-day redressal SLA started.");
    } catch {
      toast.error("Could not register the grievance.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 lg:flex-row">
      {/* Submission form */}
      <section className="rounded-lg border border-border bg-surface lg:w-[22rem] lg:shrink-0">
        <header className="border-b border-border px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Worker / community channel
          </p>
          <h3 className="font-display text-base uppercase tracking-[0.1em]">File a grievance</h3>
        </header>
        <div className="flex flex-col gap-3 p-4">
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Mine
            </span>
            <select className={cn(selectClass, "mt-1")} value={mineId} onChange={(e) => setMineId(e.target.value)}>
              {MAP_MINES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Category
            </span>
            <select
              className={cn(selectClass, "mt-1")}
              value={category}
              onChange={(e) => setCategory(e.target.value as GrievanceCategory)}
            >
              {GRIEVANCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              What happened
            </span>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the concern, location and shift…"
              className={cn(selectClass, "mt-1 resize-none")}
            />
          </label>

          <button
            type="button"
            onClick={() => setAnonymous((v) => !v)}
            className={cn(
              "flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors",
              anonymous
                ? "border-teal/50 bg-teal/10 text-teal"
                : "border-border bg-surface-raised text-muted-foreground",
            )}
          >
            <span className="flex items-center gap-2">
              <EyeOff className="h-4 w-4" />
              File anonymously
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest">
              {anonymous ? "On" : "Off"}
            </span>
          </button>

          <button
            onClick={submit}
            disabled={sending}
            className="rounded-md bg-amber px-4 py-2.5 font-display text-sm uppercase tracking-[0.1em] text-amber-foreground disabled:opacity-50"
          >
            {sending ? "Registering…" : "Submit grievance"}
          </button>
          <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
            Redressal SLA: 7 days. On breach the grievance auto-escalates, raises an alert and
            writes to the tamper-evident audit trail.
          </p>
        </div>
      </section>

      {/* Management list */}
      <section className="min-w-0 flex-1 rounded-lg border border-border bg-surface">
        <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Redressal register
            </p>
            <h3 className="font-display text-base uppercase tracking-[0.1em]">
              Grievance tracking
            </h3>
          </div>
          {breaching > 0 && (
            <span className="flex items-center gap-1.5 rounded border border-danger/50 bg-danger/10 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-danger">
              <AlertTriangle className="h-3.5 w-3.5" />
              {breaching} SLA breach{breaching === 1 ? "" : "es"}
            </span>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            <select
              className="rounded-md border border-border bg-surface-raised px-2 py-1.5 font-mono text-[11px] text-foreground"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            >
              <option value="all">All statuses</option>
              {GRIEVANCE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              className="rounded-md border border-border bg-surface-raised px-2 py-1.5 font-mono text-[11px] text-foreground"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
            >
              <option value="all">All categories</option>
              {GRIEVANCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </header>

        <div className="divide-y divide-border">
          {loading ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="animate-pulse px-4 py-5">
                <div className="h-3 w-40 rounded bg-surface-raised" />
                <div className="mt-3 h-3 w-2/3 rounded bg-surface-raised" />
              </div>
            ))
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center">
              <ShieldQuestion className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No grievances match this filter.</p>
            </div>
          ) : (
            filtered.map((g) => (
              <GrievanceRow
                key={g.id}
                g={g}
                onProgress={() => void markInProgress(g)}
                noteOpen={noteFor === g.id}
                note={note}
                onNote={setNote}
                onOpenNote={() => {
                  setNoteFor(g.id);
                  setNote("");
                }}
                onCancelNote={() => setNoteFor(null)}
                onResolve={async () => {
                  if (note.trim().length < 5) {
                    toast.error("A resolution note is required to close a grievance.");
                    return;
                  }
                  await resolveGrievance(g, note.trim());
                  setNoteFor(null);
                  toast.success("Grievance resolved and logged to the ledger.");
                }}
              />
            ))
          )}
        </div>
        <div className="border-t border-border px-4 py-3">
          <LedgerNote />
        </div>
      </section>
    </div>
  );
}

function GrievanceRow({
  g,
  onProgress,
  onOpenNote,
  onCancelNote,
  onResolve,
  noteOpen,
  note,
  onNote,
}: {
  g: Grievance;
  onProgress: () => void;
  onOpenNote: () => void;
  onCancelNote: () => void;
  onResolve: () => void;
  noteOpen: boolean;
  note: string;
  onNote: (v: string) => void;
}) {
  const remaining = slaRemainingMs(g);
  const breached = remaining < 0 && g.status !== "Resolved";

  return (
    <article className="px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("h-2 w-2 rounded-full", CATEGORY_DOT[g.category])} />
        <span className="font-display text-sm uppercase tracking-[0.08em]">{g.category}</span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {MINE_NAME[g.mineId] ?? g.mineId}
        </span>
        {g.isAnonymous && (
          <span className="rounded border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Anonymous
          </span>
        )}
        <span
          className={cn(
            "ml-auto rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest",
            STATUS_STYLE[g.status],
          )}
        >
          {g.status}
        </span>
      </div>

      <p className="mt-2 text-sm text-foreground/90">{g.description}</p>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span className="font-mono text-[11px] text-muted-foreground">
          ref {g.id.slice(0, 8)}
        </span>
        <span
          className={cn(
            "font-mono text-[11px]",
            g.status === "Resolved"
              ? "text-success"
              : breached
                ? "text-danger"
                : remaining < 2 * 86_400_000
                  ? "text-amber"
                  : "text-muted-foreground",
          )}
        >
          SLA {g.status === "Resolved" ? "closed" : formatCountdown(remaining)}
        </span>

        {g.status !== "Resolved" && (
          <div className="ml-auto flex gap-2">
            {g.status !== "In Progress" && (
              <button
                onClick={onProgress}
                className="rounded border border-amber/50 bg-amber/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-amber hover:bg-amber/20"
              >
                Mark in progress
              </button>
            )}
            <button
              onClick={onOpenNote}
              className="rounded border border-success/50 bg-success/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-success hover:bg-success/20"
            >
              Resolve
            </button>
          </div>
        )}
      </div>

      {g.resolutionNote && (
        <p className="mt-2 rounded border border-success/30 bg-success/5 px-3 py-2 text-xs text-muted-foreground">
          <span className="font-mono text-[10px] uppercase tracking-widest text-success">
            Resolution ·{" "}
          </span>
          {g.resolutionNote}
        </p>
      )}

      {noteOpen && (
        <div className="mt-3 rounded-md border border-border bg-surface-raised p-3">
          <textarea
            rows={3}
            value={note}
            onChange={(e) => onNote(e.target.value)}
            placeholder="Resolution note (required) — what was done, verified by whom…"
            className="w-full resize-none rounded border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-success"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              onClick={onCancelNote}
              className="rounded border border-border px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
            >
              Cancel
            </button>
            <button
              onClick={onResolve}
              className="rounded bg-success px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-background"
            >
              Confirm resolve
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

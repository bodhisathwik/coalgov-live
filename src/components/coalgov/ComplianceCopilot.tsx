import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Send, Sparkles, FileText, Loader2, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { askCopilot } from "@/lib/copilot.functions";
import { MAP_MINES } from "@/lib/coalgov-mines";
import { MINE_RECORDS, formatDate } from "@/lib/coalgov-data";
import { useCoalGovLive } from "@/lib/coalgov-live";

type Citation = { code: string; title: string; category: string; issuedOn: string };

type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; citations: Citation[] }
  | { role: "error"; text: string };

const SUGGESTIONS = [
  "Are we compliant with ventilation requirements at Jharia?",
  "What are the monsoon precautions for overburden dumps?",
  "What records must we keep for contractor workers?",
  "When is the quarterly statutory return due?",
];

export function ComplianceCopilot({
  initialQuestion,
  onInitialQuestionHandled,
}: {
  /** Question handed over from the Dashboard quick-ask card. */
  initialQuestion?: string | null;
  onInitialQuestionHandled?: () => void;
} = {}) {
  const { violationsForMine, priorityFor } = useCoalGovLive();
  const ask = useServerFn(askCopilot);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  /** Resolve a mine named in the question and describe its live compliance state. */
  const buildMineContext = useMemo(
    () =>
      (question: string): string => {
        const q = question.toLowerCase();
        const mine = MAP_MINES.find((m) => {
          const words = [
            m.name.toLowerCase(),
            m.district.toLowerCase(),
            m.id.toLowerCase(),
            ...m.name.toLowerCase().split(/\s+/).filter((w) => w.length > 4),
          ];
          return words.some((w) => q.includes(w));
        });
        if (!mine) return "";

        const violations = violationsForMine(mine.id);
        const open = violations.filter((v) => v.status === "open");
        const p = priorityFor(mine.id);
        const lines = open
          .slice(0, 8)
          .map(
            (v) =>
              `- ${formatDate(v.date)} · ${v.category} · ${v.severity} · ${v.description}`,
          )
          .join("\n");

        return [
          `Mine: ${mine.name} (${mine.id}), ${mine.district}, ${mine.state}. Operator: ${mine.operator}.`,
          `Last statutory inspection: ${formatDate(MINE_RECORDS[mine.id]!.lastInspection)} (${p.daysSinceInspection} days ago).`,
          `Dispatch priority score: ${p.score}/100. Open violations: ${open.length} of ${violations.length} logged.`,
          `Open violations by severity: Critical ${p.openBySeverity.Critical}, High ${p.openBySeverity.High}, Medium ${p.openBySeverity.Medium}, Low ${p.openBySeverity.Low}.`,
          open.length ? `Open violation log:\n${lines}` : "No open violations on record.",
        ].join("\n");
      },
    [violationsForMine, priorityFor],
  );

  const sendRef = useRef<((q: string) => void) | null>(null);

  // Auto-ask a question handed over from the Dashboard quick-ask card.
  useEffect(() => {
    if (!initialQuestion) return;
    sendRef.current?.(initialQuestion);
    onInitialQuestionHandled?.();
  }, [initialQuestion, onInitialQuestionHandled]);

  async function send(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    setBusy(true);
    try {
      const res = await ask({
        data: { question: text, mineContext: buildMineContext(text) },
      });
      setMessages((m) => [
        ...m,
        { role: "assistant", text: res.answer, citations: res.citations },
      ]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          role: "error",
          text: e instanceof Error ? e.message : "The copilot could not answer just now.",
        },
      ]);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  }

  sendRef.current = (q: string) => void send(q);

  return (
    <div className="mx-auto flex h-[calc(100vh-9rem)] min-h-[420px] max-w-4xl flex-col rounded-lg border border-border bg-surface">
      <header className="flex items-start gap-3 border-b border-border px-4 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber/60 text-amber">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm uppercase tracking-[0.12em]">
            Compliance Copilot
          </h2>
          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Grounded in the DGMS circular library · answers cite their source
          </p>
        </div>
      </header>

      <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Ask a compliance question. Answers are drawn only from the seeded DGMS
              regulation summaries, and where a mine is named the copilot also reads that
              site's live violation log.
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => void send(s)}
                  className="rounded-full border border-border bg-surface-raised px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-teal hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className="flex gap-3">
            <div
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                m.role === "user"
                  ? "border-border text-muted-foreground"
                  : m.role === "error"
                    ? "border-danger/60 text-danger"
                    : "border-amber/60 text-amber",
              )}
            >
              {m.role === "user" ? (
                <User className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "whitespace-pre-wrap text-sm leading-relaxed",
                  m.role === "user"
                    ? "text-foreground"
                    : m.role === "error"
                      ? "text-danger"
                      : "text-foreground/90",
                )}
              >
                {m.text}
              </p>
              {m.role === "assistant" && m.citations.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {m.citations.map((c) => (
                    <span
                      key={c.code}
                      title={`${c.title} · ${c.category} · ${formatDate(c.issuedOn)}`}
                      className="flex items-center gap-1 rounded-full border border-teal/50 bg-teal/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-teal"
                    >
                      <FileText className="h-3 w-3" />
                      {c.code}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex gap-3">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-amber/60 text-amber">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Retrieving circulars &amp; live violation log…
              </p>
              <div className="mt-2 space-y-2" aria-hidden>
                <div className="h-2.5 w-11/12 animate-pulse rounded bg-surface-raised" />
                <div className="h-2.5 w-9/12 animate-pulse rounded bg-surface-raised/80" />
                <div className="h-2.5 w-7/12 animate-pulse rounded bg-surface-raised/60" />
              </div>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="flex items-center gap-2 border-t border-border px-3 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Are we compliant with ventilation requirements at Jharia?"
          aria-label="Ask the compliance copilot"
          className="flex-1 rounded-md border border-border bg-surface-raised px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-teal focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || input.trim().length < 3}
          className="flex items-center gap-1.5 rounded-md bg-amber px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-amber-foreground transition-opacity disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </div>
  );
}

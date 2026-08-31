import { lazy, Suspense, useState, type ReactNode } from "react";
import { ClientOnly } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  ClipboardCheck,
  FileText,
  IdCard,
  Map as MapIcon,
  MessageSquareWarning,
  Pickaxe,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PRIORITY_HEX, priorityLevel } from "@/lib/coalgov-mines";
import { formatDate } from "@/lib/coalgov-data";
import { quarterLabel, useOrgOverview } from "@/lib/coalgov-overview";
import { RiskGauge } from "./RiskGauge";
import type { Queued } from "./FieldAppScreen";

const IndiaMap = lazy(() => import("./IndiaMap"));

export type DashboardTarget =
  | "map"
  | "contractor"
  | "copilot"
  | "reports"
  | "field"
  | "alerts"
  | "grievances"
  | "approvals";

type Props = {
  onOpen: (target: DashboardTarget) => void;
  onAskCopilot: (question: string) => void;
  syncQueue: Queued[];
};

export function DashboardScreen({ onOpen, onAskCopilot, syncQueue }: Props) {
  const o = useOrgOverview();
  const [question, setQuestion] = useState("");

  if (o.loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-lg border border-border bg-surface" />
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-lg border border-border bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  const topLevel = priorityLevel(o.topMine.score);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* Org-wide instrument row */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GaugeTile
          label="Compliance Index"
          value={o.complianceIndex}
          higherIsWorse={false}
          suffix="%"
          caption={`${o.resolvedViolations}/${o.allViolations.length} violations closed`}
        />
        <GaugeTile
          label="Open High-Severity"
          value={Math.min(100, Math.round((o.openHighSeverity / 40) * 100))}
          readout={String(o.openHighSeverity)}
          caption="High + Critical, unresolved"
        />
        <GaugeTile
          label="Approval Cycle Time"
          value={Math.min(100, Math.round((o.avgCycleDays / 14) * 100))}
          readout={o.avgCycleDays.toFixed(1)}
          suffix="d"
          caption={`${o.approvalCounts.pending} chains in flight`}
        />
        <GaugeTile
          label="Grievance SLA Adherence"
          value={o.slaAdherence}
          higherIsWorse={false}
          suffix="%"
          caption={`${o.grievanceCounts.pastSla} past 7-day SLA`}
        />
      </section>

      {/* Feature snapshots */}
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {/* Command Map */}
        <FeatureCard
          title="Command Map"
          kicker="Where to send inspectors"
          icon={MapIcon}
          accent="teal"
          onOpen={() => onOpen("map")}
          className="md:col-span-2"
        >
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="relative h-40 overflow-hidden rounded-md border border-border bg-[#0d1014]">
              <div className="pointer-events-none h-full w-full">
                <ClientOnly fallback={<MiniMapFallback />}>
                  <Suspense fallback={<MiniMapFallback />}>
                    <IndiaMap selectedId={null} onSelect={() => {}} />
                  </Suspense>
                </ClientOnly>
              </div>
            </div>
            <div className="flex flex-col justify-center">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Top priority right now
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className="font-mono text-2xl leading-none"
                  style={{ color: PRIORITY_HEX[topLevel] }}
                >
                  {o.topMine.score}
                </span>
                <span className="truncate font-display text-sm uppercase tracking-[0.08em]">
                  {o.topMine.mine.name}
                </span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                {o.topMine.mine.district}, {o.topMine.mine.state}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {o.topBreakdown.reason}
              </p>
            </div>
          </div>
        </FeatureCard>

        {/* Contractor Passport */}
        <FeatureCard
          title="Contractor Passport"
          kicker="Cross-site compliance record"
          icon={IdCard}
          accent="teal"
          onOpen={() => onOpen("contractor")}
        >
          <div className="grid grid-cols-3 gap-2">
            <Stat value={o.contractorCounts.Active} label="Active" tone="success" />
            <Stat value={o.contractorCounts.Restricted} label="Restricted" tone="amber" />
            <Stat value={o.contractorCounts.Blacklisted} label="Blacklisted" tone="danger" />
          </div>
          {o.loopholes.length > 0 ? (
            <p className="mt-3 flex items-start gap-2 rounded border border-danger/50 bg-danger/10 px-2.5 py-2 text-xs text-danger">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {o.loopholes.length} blacklisted contractor
                {o.loopholes.length === 1 ? "" : "s"} still active at another mine —{" "}
                {o.loopholes[0]!.name}
              </span>
            </p>
          ) : (
            <p className="mt-3 rounded border border-success/40 bg-success/5 px-2.5 py-2 text-xs text-success">
              No blacklisted contractor is active elsewhere.
            </p>
          )}
        </FeatureCard>

        {/* Compliance Copilot */}
        <FeatureCard
          title="Compliance Copilot"
          kicker="Answers cited from DGMS circulars"
          icon={Sparkles}
          accent="amber"
          onOpen={() => onOpen("copilot")}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const q = question.trim();
              if (!q) return;
              setQuestion("");
              onAskCopilot(q);
            }}
            className="flex items-center gap-2 rounded-md border border-border bg-surface-raised px-2 py-1.5 focus-within:border-amber"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask: ventilation rules at Jharia?"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
            />
            <button
              type="submit"
              aria-label="Ask the copilot"
              className="rounded bg-amber p-1.5 text-amber-foreground"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
          <p className="mt-2 font-mono text-[10px] leading-relaxed text-muted-foreground">
            Enter opens the full copilot with your question already asked, using this mine's live
            violation log as context.
          </p>
        </FeatureCard>

        {/* Reports */}
        <FeatureCard
          title="Reports"
          kicker="Statutory returns, generated"
          icon={FileText}
          accent="teal"
          onOpen={() => onOpen("reports")}
        >
          <div className="flex items-end gap-3">
            <span className="font-mono text-3xl leading-none text-teal">
              {o.reportsThisQuarter}
            </span>
            <span className="pb-1 font-mono text-[10px] uppercase leading-tight tracking-widest text-muted-foreground">
              returns generated
              <br />
              in {quarterLabel()}
            </span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpen("reports");
            }}
            className="mt-3 w-full rounded-md border border-teal/50 bg-teal/10 px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-teal hover:bg-teal/20"
          >
            Generate a report
          </button>
        </FeatureCard>

        {/* Field App */}
        <FeatureCard
          title="Field App"
          kicker="Site capture & offline sync"
          icon={Pickaxe}
          accent="amber"
          onOpen={() => onOpen("field")}
        >
          <div className="grid grid-cols-3 gap-2">
            <Stat value={o.fieldToday} label="Today" tone="amber" />
            <Stat value={o.fieldWeek} label="This week" tone="teal" />
            <Stat
              value={syncQueue.length}
              label="In sync queue"
              tone={syncQueue.length > 0 ? "danger" : "muted"}
            />
          </div>
          <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
            {syncQueue.length > 0
              ? `${syncQueue.length} report${syncQueue.length === 1 ? "" : "s"} held offline — push them from the Field App.`
              : "All field observations are synced to the central record."}
          </p>
        </FeatureCard>

        {/* Alerts */}
        <FeatureCard
          title="Alerts"
          kicker="Severity & overdue escalations"
          icon={Bell}
          accent="danger"
          onOpen={() => onOpen("alerts")}
        >
          <div className="grid grid-cols-2 gap-2">
            <Stat value={o.alertCounts.critical} label="Critical" tone="danger" />
            <Stat value={o.alertCounts.warning} label="Warning" tone="amber" />
          </div>
          {o.latestAlert ? (
            <div className="mt-3 rounded border border-border bg-surface-raised px-2.5 py-2">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Most recent · {formatDate(o.latestAlert.createdAt.slice(0, 10))}
              </p>
              <p className="mt-1 line-clamp-2 text-xs text-foreground/90">
                {o.latestAlert.message}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">No alerts raised yet.</p>
          )}
        </FeatureCard>

        {/* Grievances */}
        <FeatureCard
          title="Grievances"
          kicker="7-day redressal SLA"
          icon={MessageSquareWarning}
          accent="amber"
          onOpen={() => onOpen("grievances")}
        >
          <div className="grid grid-cols-2 gap-2">
            <Stat value={o.grievanceCounts.open} label="Open" tone="teal" />
            <Stat value={o.grievanceCounts.escalated} label="Escalated" tone="danger" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded border border-success/40 bg-success/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-success">
              {o.grievanceCounts.withinSla} within SLA
            </span>
            <span
              className={cn(
                "rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                o.grievanceCounts.pastSla > 0
                  ? "border-danger/50 bg-danger/10 text-danger"
                  : "border-border bg-surface-raised text-muted-foreground",
              )}
            >
              {o.grievanceCounts.pastSla} past SLA
            </span>
          </div>
        </FeatureCard>

        {/* Approvals */}
        <FeatureCard
          title="Approvals"
          kicker="Mine Manager → GM → Corporate"
          icon={ClipboardCheck}
          accent="teal"
          onOpen={() => onOpen("approvals")}
        >
          <div className="grid grid-cols-3 gap-2">
            <Stat value={o.approvalCounts.pending} label="Pending" tone="teal" />
            <Stat value={o.approvalCounts.amber} label="Aging 3d+" tone="amber" />
            <Stat value={o.approvalCounts.red} label="Stalled 5d+" tone="danger" />
          </div>
          <p className="mt-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {o.approvalCounts.red > 0 && (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-danger" />
            )}
            {o.approvalCounts.approved} approved · {o.approvalCounts.rejected} rejected to date
          </p>
        </FeatureCard>
      </section>
    </div>
  );
}

function MiniMapFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#0d1014]">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal/30 border-t-teal" />
    </div>
  );
}

const ACCENT_TEXT = {
  amber: "text-amber",
  teal: "text-teal",
  danger: "text-danger",
  success: "text-success",
} as const;

function FeatureCard({
  title,
  kicker,
  icon: Icon,
  accent,
  onOpen,
  className,
  children,
}: {
  title: string;
  kicker: string;
  icon: typeof MapIcon;
  accent: keyof typeof ACCENT_TEXT;
  onOpen: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "group cursor-pointer rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-muted-foreground/40 focus:outline-none focus-visible:border-teal",
        className,
      )}
    >
      <header className="mb-3 flex items-start gap-2">
        <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", ACCENT_TEXT[accent])} />
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {kicker}
          </p>
          <h3 className="font-display text-base uppercase tracking-[0.1em]">{title}</h3>
        </div>
        <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
      </header>
      {children}
    </section>
  );
}

function Stat({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "amber" | "teal" | "danger" | "success" | "muted";
}) {
  const color =
    tone === "amber"
      ? "text-amber"
      : tone === "teal"
        ? "text-teal"
        : tone === "danger"
          ? "text-danger"
          : tone === "success"
            ? "text-success"
            : "text-muted-foreground";
  return (
    <div className="rounded-md border border-border bg-surface-raised px-2 py-2 text-center">
      <p className={cn("font-mono text-xl leading-none", color)}>{value}</p>
      <p className="mt-1 font-mono text-[10px] uppercase leading-tight tracking-widest text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

function GaugeTile({
  label,
  value,
  readout,
  suffix,
  caption,
  higherIsWorse = true,
}: {
  label: string;
  value: number;
  readout?: string;
  suffix?: string;
  caption?: string;
  higherIsWorse?: boolean;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-border bg-surface px-3 py-3">
      <p className="text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <RiskGauge
        className="mt-1"
        size={118}
        value={value}
        higherIsWorse={higherIsWorse}
        readout={readout}
        suffix={suffix}
        caption={caption}
        srLabel={label}
      />
    </div>
  );
}

import { useState, type ComponentType } from "react";
import {
  Map as MapIcon,
  IdCard,
  Sparkles,
  FileText,
  Pickaxe,
  Bell,
  MessageSquareWarning,
  Stamp,
  LayoutDashboard,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CommandMap } from "./CommandMap";
import { ContractorPassport } from "./ContractorPassport";
import { ComplianceCopilot } from "./ComplianceCopilot";
import { ReportsScreen } from "./ReportsScreen";
import { FieldAppScreen } from "./FieldAppScreen";
import { AlertsScreen } from "./AlertsScreen";
import { GrievancesScreen } from "./GrievancesScreen";
import { ApprovalsScreen } from "./ApprovalsScreen";
import { DashboardScreen } from "./DashboardScreen";
import type { Queued } from "./FieldAppScreen";
import { CoalGovLiveProvider, useCoalGovLive } from "@/lib/coalgov-live";
import { GovernanceProvider, pendingAgeDays, slaRemainingMs, useGovernance } from "@/lib/coalgov-governance";

type SectionKey =
  | "dashboard"
  | "map"
  | "contractor"
  | "copilot"
  | "reports"
  | "field"
  | "alerts"
  | "grievances"
  | "approvals";

type Role = "Mine Official" | "Corporate" | "Regulator";

type Section = {
  key: SectionKey;
  label: string;
  icon: LucideIcon;
  accent: "amber" | "teal" | "danger" | "success";
  description: string;
};

const SECTIONS: Section[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    accent: "success",
    description:
      "Snapshot of every section — live gauges plus one card per feature, each opening the full screen.",
  },
  {
    key: "map",
    label: "Command Map",
    icon: MapIcon,
    accent: "teal",
    description:
      "Live map of India with mine locations — tells you where to focus limited inspector attention.",
  },
  {
    key: "contractor",
    label: "Contractor Passport",
    icon: IdCard,
    accent: "teal",
    description:
      "Compliance record for each contractor across all mines they operate in — not siloed per site.",
  },
  {
    key: "copilot",
    label: "Compliance Copilot",
    icon: Sparkles,
    accent: "amber",
    description:
      "Ask questions against actual DGMS regulations and get cited, traceable answers.",
  },
  {
    key: "reports",
    label: "Reports",
    icon: FileText,
    accent: "teal",
    description:
      "Auto-generate statutory paperwork and inspection records nobody wants to do by hand.",
  },
  {
    key: "field",
    label: "Field App",
    icon: Pickaxe,
    accent: "amber",
    description:
      "Mine-site capture surface for supervisors: shift logs, hazard reports, photo evidence, offline sync.",
  },
  {
    key: "alerts",
    label: "Alerts",
    icon: Bell,
    accent: "danger",
    description:
      "Prioritised incident and threshold-breach stream with acknowledgement and escalation trails.",
  },
  {
    key: "grievances",
    label: "Grievances",
    icon: MessageSquareWarning,
    accent: "amber",
    description:
      "Worker and community redressal channel with a 7-day SLA, auto-escalation and ledger entries.",
  },
  {
    key: "approvals",
    label: "Approvals",
    icon: Stamp,
    accent: "teal",
    description:
      "Sequential Mine Manager → Subsidiary GM → Corporate Office chain with aging accountability.",
  },
];

/** Roles emphasise different parts of the same live data. */
const ROLE_EMPHASIS: Record<Role, SectionKey[]> = {
  "Mine Official": ["field", "grievances", "alerts"],
  Corporate: ["approvals", "contractor", "reports"],
  Regulator: ["map", "copilot", "reports"],
};

const ACCENT_TEXT: Record<Section["accent"], string> = {
  amber: "text-amber",
  teal: "text-teal",
  danger: "text-danger",
  success: "text-success",
};

const ACCENT_BAR: Record<Section["accent"], string> = {
  amber: "border-amber",
  teal: "border-teal",
  danger: "border-danger",
  success: "border-success",
};

const ROLES: Role[] = ["Mine Official", "Corporate", "Regulator"];

export function AppShell() {
  return (
    <CoalGovLiveProvider>
      <GovernanceProvider>
        <AppShellInner />
      </GovernanceProvider>
    </CoalGovLiveProvider>
  );
}

function AppShellInner() {
  const [active, setActive] = useState<SectionKey>("dashboard");
  const [role, setRole] = useState<Role>("Regulator");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [contractorId, setContractorId] = useState<string | null>(null);
  const [focusMineId, setFocusMineId] = useState<string | null>(null);
  const [copilotQuestion, setCopilotQuestion] = useState<string | null>(null);
  // Offline field queue lives here so it survives navigation and can be counted on the Dashboard.
  const [syncQueue, setSyncQueue] = useState<Queued[]>([]);
  const { openAlertCount } = useCoalGovLive();
  const { grievances, approvals } = useGovernance();

  const grievanceBadge = grievances.filter(
    (g) => g.status !== "Resolved" && slaRemainingMs(g) < 2 * 86_400_000,
  ).length;
  const approvalBadge = approvals.filter(
    (a) => a.status === "Pending" && pendingAgeDays(a) >= 3,
  ).length;
  const emphasised = ROLE_EMPHASIS[role];
  // Dashboard is always the home item; the rest are lightly reordered by role emphasis.
  const ordered = [
    SECTIONS[0]!,
    ...SECTIONS.slice(1).sort(
      (a, b) =>
        (emphasised.includes(a.key) ? 0 : 1) - (emphasised.includes(b.key) ? 0 : 1),
    ),
  ];

  const openContractor = (id: string) => {
    setContractorId(id);
    setActive("contractor");
  };

  const openMine = (mineId: string) => {
    setFocusMineId(mineId);
    setActive("map");
  };

  const section = SECTIONS.find((s) => s.key === active)!;
  const ActiveIcon = section.icon;

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar — desktop static, mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-surface transition-transform duration-200 md:static md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Wordmark */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-amber text-amber-foreground">
            <Pickaxe className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-base font-semibold uppercase tracking-[0.16em] leading-none">
              CoalGov AI
            </h1>
            <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Smart Governance · Coal Mines
            </p>
          </div>
          <button
            className="ml-auto text-muted-foreground hover:text-foreground md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <p className="px-3 pb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Sections
          </p>
          <ul className="flex flex-col gap-0.5">
            {ordered.map((s) => {
              const Icon = s.icon;
              const isActive = s.key === active;
              return (
                <li key={s.key}>
                  <button
                    onClick={() => {
                      setActive(s.key);
                      setMobileOpen(false);
                    }}
                    className={cn(
                      "group flex w-full items-center gap-3 border-l-2 border-transparent px-3 py-2.5 text-left text-sm transition-colors",
                      isActive
                        ? cn("bg-surface-raised", ACCENT_TEXT[s.accent])
                        : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0",
                        isActive
                          ? ACCENT_TEXT[s.accent]
                          : "text-muted-foreground group-hover:text-foreground",
                      )}
                    />
                    <span className="font-medium">{s.label}</span>
                    {s.key === "alerts" && openAlertCount > 0 && (
                      <span className="ml-auto rounded-full bg-danger px-1.5 font-mono text-[10px] font-semibold text-background">
                        {openAlertCount}
                      </span>
                    )}
                    {s.key === "grievances" && grievanceBadge > 0 && (
                      <span className="ml-auto rounded-full bg-amber px-1.5 font-mono text-[10px] font-semibold text-amber-foreground">
                        {grievanceBadge}
                      </span>
                    )}
                    {s.key === "approvals" && approvalBadge > 0 && (
                      <span className="ml-auto rounded-full bg-teal px-1.5 font-mono text-[10px] font-semibold text-teal-foreground">
                        {approvalBadge}
                      </span>
                    )}
                    {isActive && (
                      <span
                        className={cn(
                          "ml-auto h-1.5 w-1.5 rounded-full",
                          s.accent === "amber" && "bg-amber",
                          s.accent === "teal" && "bg-teal",
                          s.accent === "danger" && "bg-danger",
                          s.accent === "success" && "bg-success",
                        )}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Status footer */}
        <div className="border-t border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-success" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              System Online
            </span>
          </div>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground/70">
            v0.1 · Prototype
          </p>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur">
          <button
            className="text-muted-foreground hover:text-foreground md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Section
            </p>
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.1em]">
              {section.label}
            </h2>
          </div>

          {/* Role switcher */}
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden font-mono text-[10px] uppercase tracking-widest text-muted-foreground sm:inline">
              View as
            </span>
            <div
              role="tablist"
              aria-label="Active role"
              className="flex rounded-md border border-border bg-surface-raised p-0.5"
            >
              {ROLES.map((r) => {
                const isActive = r === role;
                return (
                  <button
                    key={r}
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setRole(r)}
                    className={cn(
                      "rounded px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors",
                      isActive
                        ? "bg-amber text-amber-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {r === "Mine Official" ? "Mine" : r === "Corporate" ? "Corp" : "Reg"}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Section content */}
        <main className={cn("flex-1", active === "map" ? "p-3 md:p-4" : "px-4 py-6 md:px-6")}>
          {active === "dashboard" ? (
            <DashboardScreen
              onOpen={setActive}
              onAskCopilot={(q) => {
                setCopilotQuestion(q);
                setActive("copilot");
              }}
              syncQueue={syncQueue}
            />
          ) : active === "map" ? (
            <CommandMap
              onOpenContractor={openContractor}
              focusMineId={focusMineId}
              onFocusHandled={() => setFocusMineId(null)}
            />
          ) : active === "contractor" ? (
            <ContractorPassport selectedId={contractorId} onSelect={setContractorId} />
          ) : active === "copilot" ? (
            <ComplianceCopilot
              initialQuestion={copilotQuestion}
              onInitialQuestionHandled={() => setCopilotQuestion(null)}
            />
          ) : active === "reports" ? (
            <ReportsScreen />
          ) : active === "field" ? (
            <FieldAppScreen queue={syncQueue} setQueue={setSyncQueue} />
          ) : active === "alerts" ? (
            <AlertsScreen onOpenMine={openMine} />
          ) : active === "grievances" ? (
            <GrievancesScreen />
          ) : active === "approvals" ? (
            <ApprovalsScreen />
          ) : (
            <SectionPlaceholder section={section} icon={ActiveIcon} role={role} />
          )}
        </main>
      </div>
    </div>
  );
}

function SectionPlaceholder({
  section,
  icon: Icon,
  role,
}: {
  section: Section;
  icon: ComponentType<{ className?: string }>;
  role: Role;
}) {
  const accent = section.accent;
  return (
    <section className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-start gap-4 rounded-lg border border-border bg-surface p-6">
        <div
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-md border",
            ACCENT_BAR[accent],
            ACCENT_TEXT[accent],
            "bg-surface-raised",
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-lg uppercase tracking-[0.1em]">
              {section.label}
            </h3>
            <span
              className={cn(
                "rounded border border-border bg-surface-raised px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                ACCENT_TEXT[accent],
              )}
            >
              {accent === "amber"
                ? "Priority"
                : accent === "danger"
                  ? "Live"
                  : accent === "teal"
                    ? "Data"
                    : "Status"}
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {section.description}
          </p>
        </div>
        <div className="ml-auto shrink-0 rounded-md border border-border bg-surface-raised px-3 py-1.5 text-right">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Active role
          </p>
          <p className="font-mono text-xs text-foreground">{role}</p>
        </div>
      </div>

      <div className="mt-4 flex min-h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-raised/40 p-10 text-center">
        <Icon className={cn("mb-4 h-10 w-10 opacity-30", ACCENT_TEXT[accent])} />
        <p className="font-display text-sm uppercase tracking-[0.16em] text-muted-foreground">
          {section.label} · scaffolded
        </p>
        <p className="mt-2 max-w-md text-xs text-muted-foreground/70">
          This section will be built in an upcoming stage. The shell, navigation,
          role switcher and design system are wired up and ready.
        </p>
      </div>
    </section>
  );
}

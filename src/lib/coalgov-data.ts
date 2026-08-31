import { MAP_MINES, type MapMine } from "./coalgov-mines";

export const CATEGORIES = ["Safety", "Environment", "Labour", "Production"] as const;
export const SEVERITIES = ["Low", "Medium", "High", "Critical"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Severity = (typeof SEVERITIES)[number];
export type ViolationStatus = "open" | "resolved";

export const SEVERITY_WEIGHT: Record<Severity, number> = {
  Low: 2,
  Medium: 5,
  High: 9,
  Critical: 15,
};

export const SEVERITY_HEX: Record<Severity, string> = {
  Low: "#4CAF6D",
  Medium: "#4FB3BF",
  High: "#F2A93B",
  Critical: "#FF7B63",
};

export type ContractorStatus = "Active" | "Restricted" | "Blacklisted";

export type Violation = {
  id: string;
  mineId: string;
  category: Category;
  severity: Severity;
  description: string;
  date: string; // ISO date
  status: ViolationStatus;
  contractorId: string | null;
};

export type Contractor = {
  id: string;
  name: string;
  trade: string;
  status: ContractorStatus;
  since: string;
  /** Mines where the contractor currently holds an active work order. */
  activeMineIds: string[];
  /** Mines that have locally blacklisted this contractor. */
  blacklistedMineIds: string[];
};

/* ------------------------------------------------------------------ *
 * Deterministic pseudo-random generator so the prototype dataset is
 * stable between server render and client hydration.
 * ------------------------------------------------------------------ */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const pick = <T,>(rng: () => number, arr: readonly T[]): T =>
  arr[Math.floor(rng() * arr.length)] as T;

/* ------------------------------------------------------------------ *
 * Contractors — compliance history follows the firm across sites.
 * ------------------------------------------------------------------ */
export const CONTRACTORS: Contractor[] = [
  {
    id: "CTR-4417",
    name: "Mahaveer Earthmovers Pvt Ltd",
    trade: "Overburden removal & haulage",
    status: "Blacklisted",
    since: "2019-04-11",
    activeMineIds: ["CG-KOR-07", "MP-SIN-10", "OD-TAL-04"],
    blacklistedMineIds: ["MP-SIN-10"],
  },
  {
    id: "CTR-2093",
    name: "Sundar Drilling & Blasting Co.",
    trade: "Drilling, blasting, explosives handling",
    status: "Restricted",
    since: "2016-08-02",
    activeMineIds: ["JH-JHR-01", "JH-RAM-03"],
    blacklistedMineIds: [],
  },
  {
    id: "CTR-7756",
    name: "Konark Mine Services",
    trade: "Conveyor maintenance & electricals",
    status: "Active",
    since: "2021-01-19",
    activeMineIds: ["OD-IB-05", "OD-SUN-06", "OD-TAL-04"],
    blacklistedMineIds: [],
  },
  {
    id: "CTR-1188",
    name: "Bharat Rock Excavations",
    trade: "Opencast excavation",
    status: "Blacklisted",
    since: "2014-06-30",
    activeMineIds: ["CG-RAI-08", "WB-RAN-12"],
    blacklistedMineIds: ["CG-RAI-08"],
  },
  {
    id: "CTR-5321",
    name: "Deccan Labour Supply Agency",
    trade: "Contract workforce deployment",
    status: "Restricted",
    since: "2018-11-05",
    activeMineIds: ["MP-CHH-11", "MP-SIN-10", "CG-SUR-09"],
    blacklistedMineIds: [],
  },
  {
    id: "CTR-3670",
    name: "Ganga Transport Syndicate",
    trade: "Coal despatch & road transport",
    status: "Active",
    since: "2020-02-14",
    activeMineIds: ["JH-BOK-02", "WB-RAN-12"],
    blacklistedMineIds: [],
  },
  {
    id: "CTR-9042",
    name: "Vindhya Slope Stability Engineers",
    trade: "Highwall & dump slope monitoring",
    status: "Active",
    since: "2022-07-08",
    activeMineIds: ["MP-SIN-10", "CG-KOR-07", "JH-RAM-03"],
    blacklistedMineIds: [],
  },
  {
    id: "CTR-6614",
    name: "Ashok Ventilation Works",
    trade: "Underground ventilation & gas monitoring",
    status: "Active",
    since: "2017-03-22",
    activeMineIds: ["JH-JHR-01", "MP-CHH-11"],
    blacklistedMineIds: [],
  },
];

export function contractorsAtMine(mineId: string): Contractor[] {
  return CONTRACTORS.filter((c) => c.activeMineIds.includes(mineId));
}

/** Blacklisted somewhere, yet still holding active work orders elsewhere. */
export function crossSiteLoophole(c: Contractor): { blacklistedAt: MapMine[]; activeAt: MapMine[] } {
  const blacklistedAt = c.blacklistedMineIds
    .map((id) => MINE_BY_ID[id])
    .filter(Boolean) as MapMine[];
  const activeAt = c.activeMineIds
    .filter((id) => !c.blacklistedMineIds.includes(id))
    .map((id) => MINE_BY_ID[id])
    .filter(Boolean) as MapMine[];
  return { blacklistedAt, activeAt };
}

export const MINE_BY_ID: Record<string, MapMine> = Object.fromEntries(
  MAP_MINES.map((m) => [m.id, m]),
);

/* ------------------------------------------------------------------ *
 * Violation history + inspection records
 * ------------------------------------------------------------------ */
const DESCRIPTIONS: Record<Category, string[]> = {
  Safety: [
    "Support props missing over 12 m of the development gallery",
    "Haul road berm height below statutory minimum",
    "Workers found without self-rescuers in the return airway",
    "Blast shelter door jammed during evening shift drill",
    "Highwall slope showing tension cracks, no monitoring log",
  ],
  Environment: [
    "Dust suppression sprinklers non-functional on the despatch route",
    "Mine water discharge pH above consent limit at outfall 2",
    "Overburden dump encroaching notified nala buffer",
    "Ambient PM10 exceedance recorded at the village boundary",
    "Plantation shortfall against approved reclamation plan",
  ],
  Labour: [
    "Contract workers engaged beyond 9-hour shift without records",
    "Wage register for contract crew not maintained on site",
    "First-aid trained personnel below prescribed ratio per shift",
    "Rest shelter and drinking water absent at the working face",
    "Vocational training certificates unavailable for 14 workers",
  ],
  Production: [
    "Production reported beyond approved mining plan capacity",
    "Weighbridge calibration certificate lapsed",
    "Deviation from approved bench height in the north pit",
    "Coal stock reconciliation mismatch across two months",
    "Despatch without loading-point CCTV coverage",
  ],
};

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function daysAgo(iso: string): number {
  const then = new Date(`${iso}T00:00:00Z`).getTime();
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);
  return Math.max(0, Math.round((now.getTime() - then) / 86_400_000));
}

export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

type MineRecord = {
  mine: MapMine;
  lastInspection: string;
  daysSinceInspection: number;
  violations: Violation[];
};

function buildRecords(): Record<string, MineRecord> {
  const out: Record<string, MineRecord> = {};

  for (const mine of MAP_MINES) {
    const rng = mulberry32(seedFrom(mine.id));
    const sinceInspection = 12 + Math.floor(rng() * 165);
    const count = 4 + Math.floor(rng() * 5);
    const roster = contractorsAtMine(mine.id);
    const violations: Violation[] = [];

    for (let i = 0; i < count; i++) {
      const category = pick(rng, CATEGORIES);
      const r = rng();
      const severity: Severity =
        r > 0.86 ? "Critical" : r > 0.58 ? "High" : r > 0.28 ? "Medium" : "Low";
      const age = 8 + Math.floor(rng() * 330);
      const status: ViolationStatus = rng() > 0.42 ? "open" : "resolved";
      const contractor = roster.length && rng() > 0.25 ? pick(rng, roster) : null;
      violations.push({
        id: `${mine.id}-V${String(i + 1).padStart(2, "0")}`,
        mineId: mine.id,
        category,
        severity,
        description: pick(rng, DESCRIPTIONS[category]),
        date: isoDaysAgo(age),
        status,
        contractorId: contractor?.id ?? null,
      });
    }

    violations.sort((a, b) => (a.date < b.date ? 1 : -1));

    out[mine.id] = {
      mine,
      lastInspection: isoDaysAgo(sinceInspection),
      daysSinceInspection: sinceInspection,
      violations,
    };
  }
  return out;
}

export const MINE_RECORDS: Record<string, MineRecord> = buildRecords();

export const ALL_VIOLATIONS: Violation[] = Object.values(MINE_RECORDS).flatMap(
  (r) => r.violations,
);

export function violationsForContractor(contractorId: string): Violation[] {
  return ALL_VIOLATIONS.filter((v) => v.contractorId === contractorId).sort((a, b) =>
    a.date < b.date ? 1 : -1,
  );
}

/* ------------------------------------------------------------------ *
 * Dispatch priority score
 * ------------------------------------------------------------------ */
export type PriorityBreakdown = {
  mineId: string;
  score: number;
  /** 0-30 */
  inspectionContribution: number;
  /** 0-40 */
  violationContribution: number;
  /** 0-30 */
  seasonalContribution: number;
  daysSinceInspection: number;
  openViolations: number;
  openBySeverity: Record<Severity, number>;
  monsoon: boolean;
  reason: string;
};

/** Monsoon season in the Indian coal belt: June–September. */
export function isMonsoon(date = new Date()): boolean {
  const m = date.getUTCMonth(); // 0-indexed
  return m >= 5 && m <= 8;
}

const INSPECTION_CAP_DAYS = 180;
const VIOLATION_WEIGHT_CAP = 45;

export function computePriority(mineId: string, now = new Date()): PriorityBreakdown {
  const rec = MINE_RECORDS[mineId]!;
  return computePriorityFor(mineId, rec.violations, rec.daysSinceInspection, now);
}

/** Pure scorer — works on any violation set so live field reports can be folded in. */
export function computePriorityFor(
  mineId: string,
  violations: Violation[],
  daysSinceInspection: number,
  now = new Date(),
): PriorityBreakdown {
  const open = violations.filter((v) => v.status === "open");

  const openBySeverity: Record<Severity, number> = {
    Low: 0,
    Medium: 0,
    High: 0,
    Critical: 0,
  };
  for (const v of open) openBySeverity[v.severity]++;

  // 1. Days since last inspection — 30%
  const inspectionRatio = Math.min(daysSinceInspection / INSPECTION_CAP_DAYS, 1);
  const inspectionContribution = inspectionRatio * 30;

  // 2. Unresolved violations weighted by severity — 40%
  const weighted = open.reduce((sum, v) => sum + SEVERITY_WEIGHT[v.severity], 0);
  const violationContribution = Math.min(weighted / VIOLATION_WEIGHT_CAP, 1) * 40;

  // 3. Seasonal multiplier — 30%, driven by monsoon-sensitive
  //    Safety + Environment exposure during June–September.
  const monsoon = isMonsoon(now);
  const sensitive = open.filter(
    (v) => v.category === "Safety" || v.category === "Environment",
  );
  const sensitiveWeighted = sensitive.reduce((s, v) => s + SEVERITY_WEIGHT[v.severity], 0);
  const sensitiveRatio = Math.min(sensitiveWeighted / 30, 1);
  const seasonalContribution = sensitiveRatio * 30 * (monsoon ? 1 : 0.4);

  const score = Math.round(
    inspectionContribution + violationContribution + seasonalContribution,
  );

  const parts: string[] = [`${daysSinceInspection} days since last inspection`];
  const worst: Severity | null =
    openBySeverity.Critical > 0
      ? "Critical"
      : openBySeverity.High > 0
        ? "High"
        : openBySeverity.Medium > 0
          ? "Medium"
          : openBySeverity.Low > 0
            ? "Low"
            : null;
  if (worst) {
    const n = openBySeverity[worst];
    parts.push(
      `${n} unresolved ${worst.toLowerCase()}-severity violation${n === 1 ? "" : "s"}`,
    );
  } else {
    parts.push("no unresolved violations on record");
  }
  if (monsoon && sensitive.length > 0) {
    parts.push("monsoon risk multiplier applied");
  } else if (sensitive.length > 0) {
    parts.push(`${sensitive.length} open safety/environment item${sensitive.length === 1 ? "" : "s"}`);
  }

  return {
    mineId,
    score: Math.min(100, score),
    inspectionContribution,
    violationContribution,
    seasonalContribution,
    daysSinceInspection,
    openViolations: open.length,
    openBySeverity,
    monsoon,
    reason: `${parts.join(", ")}.`,
  };
}

export const PRIORITIES: Record<string, PriorityBreakdown> = Object.fromEntries(
  MAP_MINES.map((m) => [m.id, computePriority(m.id)]),
);

export function priorityScore(mineId: string): number {
  return PRIORITIES[mineId]?.score ?? 0;
}

/** Latest status per compliance category for a mine. */
export type CategoryStatus = {
  category: Category;
  open: number;
  level: "clear" | "watch" | "breach";
};

export function categoryStatus(mineId: string): CategoryStatus[] {
  return categoryStatusFor(MINE_RECORDS[mineId]!.violations);
}

export function categoryStatusFor(violations: Violation[]): CategoryStatus[] {
  return CATEGORIES.map((category) => {
    const open = violations.filter(
      (v) => v.category === category && v.status === "open",
    );
    const worst = open.reduce((m, v) => Math.max(m, SEVERITY_WEIGHT[v.severity]), 0);
    const level = open.length === 0 ? "clear" : worst >= 9 ? "breach" : "watch";
    return { category, open: open.length, level } as const;
  });
}

/* ------------------------------------------------------------------ *
 * Corrective actions — remedial work raised against a violation.
 * A pending action more than 7 days past its due date is "overdue"
 * and raises an alert.
 * ------------------------------------------------------------------ */
export const OVERDUE_GRACE_DAYS = 7;

export type CorrectiveAction = {
  id: string;
  violationId: string;
  mineId: string;
  description: string;
  severity: Severity;
  dueDate: string;
  status: "pending" | "closed";
  overdueBy: number;
};

/** Statutory closure window by severity, in days from the observation date. */
const CLOSURE_WINDOW: Record<Severity, number> = {
  Critical: 15,
  High: 30,
  Medium: 45,
  Low: 60,
};

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Deterministic corrective action for every open violation. */
export function correctiveActionsFor(violations: Violation[]): CorrectiveAction[] {
  return violations
    .filter((v) => v.status === "open")
    .map((v) => {
      const dueDate = addDays(v.date, CLOSURE_WINDOW[v.severity]);
      const overdueBy = daysAgo(dueDate);
      return {
        id: `${v.id}-CA`,
        violationId: v.id,
        mineId: v.mineId,
        description: `Close out: ${v.description}`,
        severity: v.severity,
        dueDate,
        status: "pending" as const,
        overdueBy,
      };
    });
}

export function isOverdue(a: CorrectiveAction): boolean {
  return a.status === "pending" && a.overdueBy > OVERDUE_GRACE_DAYS;
}

/** Short, stable, hash-like ledger ID for an audit entry. */
export function ledgerHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < input.length; i++) {
    h1 = Math.imul(h1 ^ input.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + input.charCodeAt(i) * (i + 1), 0x85ebca6b) >>> 0;
  }
  return `0x${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

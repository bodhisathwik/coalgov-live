import { MAP_MINES, type MapMine } from "./coalgov-mines";
import {
  CATEGORIES,
  MINE_RECORDS,
  SEVERITY_WEIGHT,
  SEVERITIES,
  contractorsAtMine,
  formatDate,
  type Category,
  type Severity,
  type Violation,
} from "./coalgov-data";

export type Quarter = { key: string; label: string; start: string; end: string };

/** Indian statutory quarters (financial-year style labels), most recent first. */
export function recentQuarters(count = 6, now = new Date()): Quarter[] {
  const out: Quarter[] = [];
  let y = now.getUTCFullYear();
  let q = Math.floor(now.getUTCMonth() / 3); // 0..3
  for (let i = 0; i < count; i++) {
    const startMonth = q * 3;
    const start = new Date(Date.UTC(y, startMonth, 1));
    const end = new Date(Date.UTC(y, startMonth + 3, 0));
    out.push({
      key: `${y}-Q${q + 1}`,
      label: `Q${q + 1} ${y} · ${start.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}–${end.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}`,
      start: start.toISOString().slice(0, 10),
      end: end.toISOString().slice(0, 10),
    });
    q -= 1;
    if (q < 0) {
      q = 3;
      y -= 1;
    }
  }
  return out;
}

export type ReportData = {
  mine: MapMine;
  quarter: Quarter;
  lastInspection: string;
  daysSinceInspection: number;
  priorityScore: number;
  total: number;
  open: number;
  resolved: number;
  bySeverity: Record<Severity, number>;
  byCategory: Record<Category, { total: number; open: number; weighted: number }>;
  violations: Violation[];
  contractors: { id: string; name: string; flagged: boolean }[];
  /** Simulated production figures derived deterministically from logged data. */
  production: { plannedMt: number; actualMt: number; despatchMt: number; manshifts: number };
};

export function buildReportData(
  mineId: string,
  quarter: Quarter,
  allViolations: Violation[],
  priorityScore: number,
): ReportData {
  const mine = MAP_MINES.find((m) => m.id === mineId)!;
  const rec = MINE_RECORDS[mineId]!;
  const violations = allViolations
    .filter((v) => v.mineId === mineId && v.date >= quarter.start && v.date <= quarter.end)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const bySeverity = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<
    Severity,
    number
  >;
  const byCategory = Object.fromEntries(
    CATEGORIES.map((c) => [c, { total: 0, open: 0, weighted: 0 }]),
  ) as ReportData["byCategory"];

  for (const v of violations) {
    bySeverity[v.severity]++;
    const bucket = byCategory[v.category];
    bucket.total++;
    bucket.weighted += SEVERITY_WEIGHT[v.severity];
    if (v.status === "open") bucket.open++;
  }

  const open = violations.filter((v) => v.status === "open").length;

  // Production figures scaled off the mine's coordinates + logged activity so the
  // numbers are stable and consistent with the rest of the app.
  const base = 0.9 + ((Math.round(mine.lat * 100) % 40) / 40) * 2.4;
  const plannedMt = Math.round(base * 100) / 100;
  const actualMt =
    Math.round((plannedMt * (1 - Math.min(open, 6) * 0.018) + 0.06) * 100) / 100;
  const despatchMt = Math.round(actualMt * 0.964 * 100) / 100;
  const manshifts = 41_000 + ((Math.round(mine.lng * 100) % 37) * 640);

  return {
    mine,
    quarter,
    lastInspection: rec.lastInspection,
    daysSinceInspection: rec.daysSinceInspection,
    priorityScore,
    total: violations.length,
    open,
    resolved: violations.length - open,
    bySeverity,
    byCategory,
    violations,
    contractors: contractorsAtMine(mineId).map((c) => ({
      id: c.id,
      name: c.name,
      flagged: c.blacklistedMineIds.length > 0,
    })),
    production: { plannedMt, actualMt, despatchMt, manshifts },
  };
}

/** Plain-English brief for corporate management. */
export function managementSummary(d: ReportData): string {
  const { mine, quarter } = d;
  const worst = (["Critical", "High", "Medium", "Low"] as Severity[]).find(
    (s) => d.bySeverity[s] > 0,
  );
  const hottest = CATEGORIES.reduce((a, b) =>
    d.byCategory[b].weighted > d.byCategory[a].weighted ? b : a,
  );
  const risk =
    d.priorityScore > 65 ? "high" : d.priorityScore >= 30 ? "moderate" : "low";

  const sentences: string[] = [];
  sentences.push(
    `${mine.name} (${mine.id}), operated by ${mine.operator} in ${mine.district}, ${mine.state}, logged ${d.total} compliance observation${d.total === 1 ? "" : "s"} in ${quarter.key.replace("-", " ")}, of which ${d.open} remain${d.open === 1 ? "s" : ""} open and ${d.resolved} ${d.resolved === 1 ? "has" : "have"} been closed out.`,
  );
  if (d.total > 0) {
    sentences.push(
      `The heaviest exposure this quarter was in ${hottest.toLowerCase()}, and the most serious item on record was ${worst?.toLowerCase()} severity.`,
    );
  } else {
    sentences.push("No new observations were recorded against the site this quarter.");
  }
  sentences.push(
    `Output was ${d.production.actualMt} Mt against a planned ${d.production.plannedMt} Mt, with ${d.production.despatchMt} Mt despatched over roughly ${d.production.manshifts.toLocaleString("en-IN")} manshifts.`,
  );
  sentences.push(
    `The site was last inspected on ${formatDate(d.lastInspection)}, ${d.daysSinceInspection} days ago, and currently carries a ${risk} dispatch priority of ${d.priorityScore} out of 100.`,
  );
  const flagged = d.contractors.filter((c) => c.flagged);
  if (flagged.length > 0) {
    sentences.push(
      `Note for management: ${flagged.map((c) => c.name).join(" and ")} ${flagged.length === 1 ? "is" : "are"} debarred at another site in the group yet still engaged here, which should be reviewed before the next return is filed.`,
    );
  } else if (d.open > 0) {
    sentences.push(
      `The practical ask is closure evidence for the ${d.open} open item${d.open === 1 ? "" : "s"} before the quarterly return is filed.`,
    );
  }
  return sentences.join(" ");
}

/** Renders the statutory-style return as a PDF and triggers a download. */
export async function downloadStatutoryPdf(d: ReportData): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 48;
  let y = M;

  const line = (thickness = 0.8) => {
    doc.setLineWidth(thickness);
    doc.line(M, y, W - M, y);
    y += 14;
  };
  const page = () => {
    if (y > doc.internal.pageSize.getHeight() - 70) {
      doc.addPage();
      y = M;
    }
  };
  const heading = (text: string) => {
    page();
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text(text.toUpperCase(), M, y);
    y += 8;
    line(0.6);
  };
  const row = (label: string, value: string) => {
    page();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.text(label, M, y);
    doc.setFont("helvetica", "bold");
    doc.text(value, M + 250, y);
    y += 15;
  };
  const para = (text: string) => {
    page();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    for (const l of doc.splitTextToSize(text, W - M * 2) as string[]) {
      page();
      doc.text(l, M, y);
      y += 13;
    }
    y += 4;
  };

  // Masthead
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("QUARTERLY STATUTORY COMPLIANCE RETURN", W / 2, y, { align: "center" });
  y += 16;
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(
    "Directorate General of Mines Safety · Ministry of Coal, Government of India",
    W / 2,
    y,
    { align: "center" },
  );
  y += 12;
  doc.text("Form generated by CoalGov AI · prototype return, not a filed document", W / 2, y, {
    align: "center",
  });
  y += 14;
  line(1.2);

  heading("Part I — Identification of mine");
  row("Name of mine", d.mine.name);
  row("Mine registration code", d.mine.id);
  row("Owner / agent", d.mine.operator);
  row("District and State", `${d.mine.district}, ${d.mine.state}`);
  row("Return period", `${d.quarter.key} (${formatDate(d.quarter.start)} to ${formatDate(d.quarter.end)})`);
  row("Date of last inspection", `${formatDate(d.lastInspection)} (${d.daysSinceInspection} days)`);
  row("Dispatch priority index", `${d.priorityScore} / 100`);

  heading("Part II — Safety incidents and contraventions");
  row("Total observations recorded", String(d.total));
  row("Open / pending compliance", String(d.open));
  row("Complied and closed", String(d.resolved));
  SEVERITIES.forEach((s) => row(`Severity — ${s}`, String(d.bySeverity[s])));
  row(
    "Safety category items (open / total)",
    `${d.byCategory.Safety.open} / ${d.byCategory.Safety.total}`,
  );

  heading("Part III — Environmental compliance");
  row(
    "Environmental observations (open / total)",
    `${d.byCategory.Environment.open} / ${d.byCategory.Environment.total}`,
  );
  row("Weighted environmental severity index", String(d.byCategory.Environment.weighted));
  para(
    d.byCategory.Environment.open > 0
      ? "Pending environmental items relate to dust suppression, ambient air quality or discharge parameters recorded during the period. Corrective action and closure evidence are to be enclosed with this return."
      : "No environmental contravention remained pending at the close of the period.",
  );

  heading("Part IV — Labour and contractor compliance");
  row(
    "Labour observations (open / total)",
    `${d.byCategory.Labour.open} / ${d.byCategory.Labour.total}`,
  );
  row("Contractors engaged during period", String(d.contractors.length));
  d.contractors.forEach((c) =>
    row(`  ${c.id}`, `${c.name}${c.flagged ? "  [debarred elsewhere]" : ""}`),
  );

  heading("Part V — Production and despatch figures");
  row("Approved / planned output", `${d.production.plannedMt} Mt`);
  row("Actual production", `${d.production.actualMt} Mt`);
  row("Coal despatched", `${d.production.despatchMt} Mt`);
  row("Manshifts worked", d.production.manshifts.toLocaleString("en-IN"));
  row(
    "Production category observations (open / total)",
    `${d.byCategory.Production.open} / ${d.byCategory.Production.total}`,
  );

  heading("Part VI — Schedule of observations during the period");
  if (d.violations.length === 0) {
    para("Nil.");
  } else {
    d.violations.forEach((v, i) => {
      para(
        `${i + 1}. ${formatDate(v.date)} · ${v.category} · ${v.severity} · ${v.status.toUpperCase()} — ${v.description}`,
      );
    });
  }

  heading("Part VII — Certification");
  para(
    "Certified that the particulars furnished above are true to the best of my knowledge and belief, and that pending contraventions listed in Part VI are under compliance.",
  );
  y += 18;
  row("Manager", "________________________");
  row("Agent (countersigned)", "________________________");

  doc.save(`DGMS-return-${d.mine.id}-${d.quarter.key}.pdf`);
}

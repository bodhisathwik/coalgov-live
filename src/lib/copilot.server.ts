import { createClient } from "@supabase/supabase-js";

export type DocRow = {
  code: string;
  title: string;
  issuer: string;
  category: string;
  issued_on: string;
  summary: string;
  keywords: string[];
};

const STOP = new Set([
  "are","we","is","the","a","an","at","in","of","for","to","and","or","do","does",
  "with","on","our","my","what","which","how","any","be","have","has","this","that",
  "compliant","compliance","mine","mines","there","it","if","was","were","should",
]);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

/** Simple keyword retrieval over the seeded regulation library. */
export function retrieveDocs(question: string, docs: DocRow[], k = 3): DocRow[] {
  const qs = tokens(question);
  const scored = docs.map((doc) => {
    const keywords = doc.keywords.map((w) => w.toLowerCase());
    const title = doc.title.toLowerCase();
    const summary = doc.summary.toLowerCase();
    let score = 0;
    for (const t of qs) {
      if (keywords.some((w) => w.includes(t) || t.includes(w))) score += 6;
      if (title.includes(t)) score += 4;
      if (summary.includes(t)) score += 1;
    }
    return { doc, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const hits = scored.filter((s) => s.score > 0).slice(0, k);
  return (hits.length ? hits : scored.slice(0, 2)).map((s) => s.doc);
}

export async function fetchDocs(): Promise<DocRow[]> {
  const client = createClient(
    process.env["SUPABASE_URL"]!,
    process.env["SUPABASE_PUBLISHABLE_KEY"]!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await client
    .from("documents")
    .select("code, title, issuer, category, issued_on, summary, keywords");
  if (error) throw new Error(error.message);
  return (data ?? []) as DocRow[];
}

export async function answerFromDocs(
  question: string,
  docs: DocRow[],
  mineContext: string,
): Promise<string> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI gateway key unavailable");

  const context = docs
    .map(
      (d, i) =>
        `[${i + 1}] ${d.code} — ${d.title} (${d.issuer}, ${d.issued_on}, ${d.category})\n${d.summary}`,
    )
    .join("\n\n");

  const system = [
    "You are CoalGov Compliance Copilot, assisting DGMS regulators and Indian coal mine officials.",
    "Answer ONLY from the RETRIEVED REGULATIONS and the LIVE SITE DATA provided. Never invent regulation numbers, clauses or figures.",
    "If the retrieved material does not cover the question, say so plainly.",
    "Cite the circular/regulation code inline in brackets, e.g. [DGMS Circular (Tech) 03 of 2019], whenever you state a requirement.",
    "When live site data is provided, give a compliance verdict for that mine: state the requirement, then what the logged violations show, then the recommended action.",
    "Be concise: 120-180 words, plain professional English, no markdown headings, no bullet symbols other than short dashes.",
  ].join(" ");

  const user = `QUESTION: ${question}\n\nRETRIEVED REGULATIONS:\n${context}\n\nLIVE SITE DATA:\n${
    mineContext || "No specific mine identified in the question."
  }`;

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (res.status === 429) throw new Error("Rate limit reached — try again in a moment.");
  if (res.status === 402) throw new Error("AI credits exhausted for this workspace.");
  if (!res.ok) throw new Error(`AI gateway error ${res.status}`);

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return json.choices?.[0]?.message?.content?.trim() ?? "No answer returned.";
}

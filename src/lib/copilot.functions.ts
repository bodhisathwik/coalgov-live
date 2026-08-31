import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({
  question: z.string().min(3).max(600),
  mineContext: z.string().max(4000).optional(),
});

export const askCopilot = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => {
    const { fetchDocs, retrieveDocs, answerFromDocs } = await import("./copilot.server");
    const docs = await fetchDocs();
    const retrieved = retrieveDocs(data.question, docs);
    const answer = await answerFromDocs(
      data.question,
      retrieved,
      data.mineContext ?? "",
    );
    return {
      answer,
      citations: retrieved.map((d) => ({
        code: d.code,
        title: d.title,
        category: d.category,
        issuedOn: d.issued_on,
      })),
    };
  });

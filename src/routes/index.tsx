import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/coalgov/AppShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CoalGov AI — Smart Governance & Compliance · Coal Mines" },
      {
        name: "description",
        content:
          "CoalGov AI: decision-support platform for Indian coal mine governance. Live mine map, contractor compliance, regulation copilot, field reporting and alerts.",
      },
      { property: "og:title", content: "CoalGov AI — Smart Governance · Coal Mines" },
      {
        property: "og:description",
        content:
          "Decision-support platform for Indian coal mine governance: live mine map, contractor compliance, regulation copilot, field reporting and alerts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <AppShell />;
}

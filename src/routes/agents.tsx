import { createFileRoute } from "@tanstack/react-router";
import { AgentsPage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/agents")({
  head: () => ({
    meta: [
      { title: "LNIMC | Multi-Agent Control Center" },
      {
        name: "description",
        content:
          "Inspect six independent TypeScript analysis agents, deterministic risk outputs and an auditable orchestration pipeline.",
      },
      { property: "og:title", content: "LNIMC | Multi-Agent Control Center" },
      {
        property: "og:description",
        content:
          "Inspect six independent TypeScript analysis agents, deterministic risk outputs and an auditable orchestration pipeline.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <AgentsPage />;
}

import { createFileRoute } from "@tanstack/react-router";
import { IncidentsPage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/incidents")({
  head: () => ({
    meta: [
      { title: "LNIMC | Threats & Incidents" },
      {
        name: "description",
        content:
          "Filter Libya events, inspect source confidence and approve recommendations for human review.",
      },
      { property: "og:title", content: "LNIMC | Threats & Incidents" },
      {
        property: "og:description",
        content:
          "Filter Libya events, inspect source confidence and approve recommendations for human review.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <IncidentsPage />;
}

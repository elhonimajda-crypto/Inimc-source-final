import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "LNIMC | Reports & Analytics" },
      {
        name: "description",
        content:
          "Export source-labeled situation reports, agent decision audits and human review records.",
      },
      { property: "og:title", content: "LNIMC | Reports & Analytics" },
      {
        property: "og:description",
        content:
          "Export source-labeled situation reports, agent decision audits and human review records.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <ReportsPage />;
}

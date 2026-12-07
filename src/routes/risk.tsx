import { createFileRoute } from "@tanstack/react-router";
import { RiskPage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/risk")({
  head: () => ({
    meta: [
      { title: "LNIMC | Risk Assessment" },
      {
        name: "description",
        content:
          "Review transparent event scores and regional risk assessments with explicit confidence and verification status.",
      },
      { property: "og:title", content: "LNIMC | Risk Assessment" },
      {
        property: "og:description",
        content:
          "Review transparent event scores and regional risk assessments with explicit confidence and verification status.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <RiskPage />;
}

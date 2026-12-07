import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/lnimc/Dashboard";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LNIMC | National Overview" },
      {
        name: "description",
        content:
          "Libya-focused operational overview with labeled demonstration events, regional risks and six deterministic agents.",
      },
      { property: "og:title", content: "LNIMC | National Overview" },
      {
        property: "og:description",
        content:
          "Libya-focused operational overview with labeled demonstration events, regional risks and six deterministic agents.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <Dashboard />;
}

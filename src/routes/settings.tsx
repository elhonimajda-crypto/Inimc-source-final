import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "LNIMC | Settings & Data Sources" },
      {
        name: "description",
        content:
          "Manage bilingual workspace preferences and import authorized Libya security logs in CSV or JSON format.",
      },
      { property: "og:title", content: "LNIMC | Settings & Data Sources" },
      {
        property: "og:description",
        content:
          "Manage bilingual workspace preferences and import authorized Libya security logs in CSV or JSON format.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <SettingsPage />;
}

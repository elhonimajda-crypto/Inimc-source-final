import { createFileRoute } from "@tanstack/react-router";
import { IntelligencePage } from "@/components/lnimc/IntelligencePage";
export const Route = createFileRoute("/intelligence")({
  head: () => ({
    meta: [
      { title: "LNIMC | Open-Source Intelligence" },
      {
        name: "description",
        content:
          "Security, political, air, maritime, land and weather news from Libyan public sources, with risk assessment, recommendations and reports.",
      },
      { property: "og:title", content: "LNIMC | Open-Source Intelligence" },
      {
        property: "og:description",
        content:
          "Security, political, air, maritime, land and weather news from Libyan public sources, with risk assessment, recommendations and reports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <IntelligencePage />;
}

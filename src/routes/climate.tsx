import { createFileRoute } from "@tanstack/react-router";
import { ClimatePage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/climate")({
  head: () => ({
    meta: [
      { title: "LNIMC | Climate & Weather" },
      {
        name: "description",
        content:
          "Monitor Libya weather through Open-Meteo and clearly distinguish unavailable wildfire and disaster sources.",
      },
      { property: "og:title", content: "LNIMC | Climate & Weather" },
      {
        property: "og:description",
        content:
          "Monitor Libya weather through Open-Meteo and clearly distinguish unavailable wildfire and disaster sources.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <ClimatePage />;
}

import { createFileRoute } from "@tanstack/react-router";
import { IncidentsPage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/cybersecurity")({
  head: () => ({
    meta: [
      { title: "LNIMC | Cybersecurity Monitoring" },
      {
        name: "description",
        content:
          "Review authorized cybersecurity evidence and clearly labeled simulated scenarios without claiming nationwide live coverage.",
      },
      { property: "og:title", content: "LNIMC | Cybersecurity Monitoring" },
      {
        property: "og:description",
        content:
          "Review authorized cybersecurity evidence and clearly labeled simulated scenarios without claiming nationwide live coverage.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <IncidentsPage cyber />;
}

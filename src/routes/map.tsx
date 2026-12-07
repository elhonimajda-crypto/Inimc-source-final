import { createFileRoute } from "@tanstack/react-router";
import { MapPage } from "@/components/lnimc/Pages";
export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "LNIMC | Interactive Libya Map" },
      {
        name: "description",
        content:
          "Explore geographically validated Libya events across Eastern, Western and Southern operational regions.",
      },
      { property: "og:title", content: "LNIMC | Interactive Libya Map" },
      {
        property: "og:description",
        content:
          "Explore geographically validated Libya events across Eastern, Western and Southern operational regions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <MapPage />;
}

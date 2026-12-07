import { useEffect, useRef } from "react";
import L from "leaflet";
import boundary from "@/assets/libya.geo.json";
import type { GeoJsonObject } from "geojson";
import { useMonitoring } from "./store";
import { categoryArabic, type Category } from "@/lib/monitoring";
export default function LibyaMap({
  region = "All",
  category = "All",
}: {
  region?: string;
  category?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { events, select, language } = useMonitoring();
  useEffect(() => {
    if (!ref.current) return;
    const styles = getComputedStyle(document.documentElement);
    const color = (token: string) => styles.getPropertyValue(token).trim();
    const map = L.map(ref.current, {
      zoomControl: false,
      minZoom: 4,
      maxZoom: 12,
      maxBounds: [
        [18, 6],
        [37, 28],
      ],
      maxBoundsViscosity: 1,
      scrollWheelZoom: false,
    }).setView([28.3, 17.7], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    }).addTo(map);
    L.geoJSON(boundary as GeoJsonObject, {
      style: {
        color: color("--map-line"),
        weight: 1.4,
        fillColor: color("--map-land"),
        fillOpacity: 0.58,
      },
    }).addTo(map);
    const country = L.geoJSON(boundary as GeoJsonObject);
    map.fitBounds(country.getBounds(), { padding: [20, 14] });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    const categoryToken: Record<Category, string> = {
      Cybersecurity: "--primary",
      Weather: "--cyan",
      Wildfire: "--warning",
      Disaster: "--destructive",
    };
    events
      .filter(
        (e) =>
          (region === "All" || e.region === region) &&
          (category === "All" || e.category === category),
      )
      .forEach((e) => {
        const marker = L.circleMarker([e.lat, e.lng], {
          radius: e.severity === "High" ? 7 : 5,
          color: color(categoryToken[e.category]),
          weight: 2,
          fillColor: color(categoryToken[e.category]),
          fillOpacity: 0.8,
        }).addTo(map);
        marker.bindTooltip(
          language === "en"
            ? `${e.location} · ${e.category}`
            : `${e.locationAr} · ${categoryArabic[e.category]}`,
          { direction: "top", className: "map-label" },
        );
        marker.on("click", () => select(e));
      });
    [
      { lat: 30, lng: 11.5, en: "WESTERN LIBYA", ar: "غرب ليبيا" },
      { lat: 29.8, lng: 21, en: "EASTERN LIBYA", ar: "شرق ليبيا" },
      { lat: 25.5, lng: 16.5, en: "SOUTHERN LIBYA", ar: "جنوب ليبيا" },
    ].forEach((r) =>
      L.marker([r.lat, r.lng], {
        interactive: false,
        icon: L.divIcon({
          className: "map-region-label",
          html: language === "en" ? r.en : r.ar,
          iconSize: [140, 15],
          iconAnchor: [70, 7],
        }),
      }).addTo(map),
    );
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(ref.current);
    return () => {
      resize.disconnect();
      map.remove();
    };
  }, [events, region, category, language, select]);
  return (
    <div
      ref={ref}
      className="map-canvas"
      aria-label={language === "en" ? "Interactive Libya monitoring map" : "خريطة ليبيا التفاعلية"}
    />
  );
}

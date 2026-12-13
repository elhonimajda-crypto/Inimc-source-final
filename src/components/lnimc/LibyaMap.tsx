// Real OpenStreetMap map of the world, focused on Libya: separate layers for fires, floods,
// weather, threats and risk zones; GPS location (after permission), place search, live
// coordinates and detail popups. The map is built once; layers update in place on each refresh.
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import boundary from "@/assets/libya.geo.json";
import type { GeoJsonObject } from "geojson";
import { useMonitoring } from "./store";
import {
  categoryArabic,
  eventKind,
  kindLabel,
  severityArabic,
  type Category,
  type MonitoringEvent,
} from "@/lib/monitoring";
import { filterEvents, noFilters, type EventFilters } from "@/lib/filters";
import { levelArabic, type CityForecast, type WarningLevel } from "@/lib/sources/forecast";

type LayerKey = "fires" | "floods" | "weather" | "threats" | "intel" | "zones" | "me";
const layerNames: Record<LayerKey, [string, string]> = {
  fires: ["Fires & forests", "الحرائق والغابات"],
  floods: ["Floods & disasters", "الفيضانات والكوارث"],
  weather: ["Weather", "الطقس"],
  threats: ["Cyber threats", "التهديدات السيبرانية"],
  intel: ["Open-source news", "أخبار المصادر المفتوحة"],
  zones: ["Risk zones (forecast & warnings)", "مناطق الخطر (توقعات وتحذيرات)"],
  me: ["My location", "موقعي"],
};
const categoryLayer: Record<Category, LayerKey> = {
  Wildfire: "fires",
  Disaster: "floods",
  Weather: "weather",
  Cybersecurity: "threats",
  Intelligence: "intel",
};
const levelColor: Record<WarningLevel, string> = {
  low: "#22c55e",
  medium: "#eab308",
  high: "#f97316",
  critical: "#dc2626",
};
const severityColor = { High: "#dc2626", Medium: "#f97316", Low: "#eab308" };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const when = (iso?: string) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "—");

function eventPopup(e: MonitoringEvent, ar: boolean) {
  const k = eventKind(e);
  const row = (en: string, a: string, v: string) => `<tr><th>${ar ? a : en}</th><td>${v}</td></tr>`;
  return `<div class="map-popup" dir="${ar ? "rtl" : "ltr"}">
    <strong>${esc(ar ? e.titleAr : e.title)}</strong>
    <div class="map-popup-kind kind-${k}">${esc(kindLabel[k][ar ? 1 : 0])}</div>
    <table>
      ${row("Location", "الموقع", `${esc(ar ? e.locationAr : e.location)}<br><span class="mono">${e.lat.toFixed(4)}, ${e.lng.toFixed(4)}</span>`)}
      ${row("Severity", "الخطورة", esc(ar ? severityArabic[e.severity] : e.severity))}
      ${row("Source", "المصدر", e.providerUrl ? `<a href="${esc(e.providerUrl)}" target="_blank" rel="noopener noreferrer">${esc(e.provider ?? e.source)}</a>` : esc(e.provider ?? e.source))}
      ${e.confidence ? row("Confidence", "الثقة", esc(e.confidence)) : ""}
      ${row("Detected", "وقت الرصد", when(e.observedAt ?? e.timestamp))}
      ${e.importedAt ? row("Imported", "وقت الاستيراد", when(e.importedAt)) : ""}
      ${row("Last update", "آخر تحديث", when(e.updatedAt ?? e.importedAt ?? e.timestamp))}
      ${e.validUntil ? row("Valid until", "صالح حتى", when(e.validUntil)) : ""}
    </table>
    <p>${esc(ar ? e.detailAr : e.detail)}</p>
    <button type="button" class="map-popup-details">${ar ? "التفاصيل والتحليل ←" : "Details & analysis →"}</button>
  </div>`;
}

function forecastPopup(f: CityForecast, ar: boolean) {
  const days = f.daily
    .map(
      (d) =>
        `<tr><td class="mono">${d.date.slice(5)}</td><td>${d.precipitationMm} mm</td><td>${d.precipitationProbability ?? "–"}%</td><td>${Math.round(d.tempMin)}–${Math.round(d.tempMax)}°</td><td>${Math.round(d.windMaxKmh)}</td></tr>`,
    )
    .join("");
  return `<div class="map-popup" dir="${ar ? "rtl" : "ltr"}">
    <strong>${esc(ar ? f.place.ar : f.place.name)}</strong>
    <div class="map-popup-kind kind-forecast">${ar ? "توقع نموذجي · Open-Meteo" : "Model forecast · Open-Meteo"}</div>
    <p>${f.current.temperature}°C · ${ar ? "رطوبة" : "humidity"} ${f.current.humidity}% · ${ar ? "رياح" : "wind"} ${f.current.windKmh} km/h · ${f.current.pressureHpa} hPa</p>
    <p>${ar ? "مستوى التحذير" : "Warning level"}: <b style="color:${levelColor[f.level]}">${ar ? levelArabic[f.level] : f.level}</b></p>
    <table class="mini"><tr><th>${ar ? "اليوم" : "Day"}</th><th>${ar ? "مطر" : "Rain"}</th><th>%</th><th>°C</th><th>km/h</th></tr>${days}</table>
    <p class="mono">${ar ? "صدر" : "Issued"} ${when(f.issuedAt)} · ${ar ? "صالح حتى" : "valid to"} ${when(f.validUntil)}</p>
  </div>`;
}

export default function LibyaMap({
  filters = noFilters,
  region,
  category,
  interactive = false,
}: {
  filters?: EventFilters;
  /** @deprecated use filters */
  region?: string;
  /** @deprecated use filters */
  category?: string;
  /** Full map page: scroll-wheel zoom, search and coordinates. */
  interactive?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<Record<LayerKey, L.LayerGroup> | null>(null);
  const { events, forecasts, select, language } = useMonitoring();
  const [coords, setCoords] = useState<string>("");
  const [gps, setGps] = useState<string>("");
  const [query, setQuery] = useState("");
  const [searchMsg, setSearchMsg] = useState("");
  const ar = language === "ar";
  const f: EventFilters = {
    ...filters,
    ...(region ? { region } : {}),
    ...(category ? { category } : {}),
  };

  // Build the map once.
  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, {
      zoomControl: false,
      minZoom: 2,
      maxZoom: 18,
      worldCopyJump: true,
      scrollWheelZoom: interactive,
    }).setView([28.3, 17.7], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    }).addTo(map);
    const styles = getComputedStyle(document.documentElement);
    L.geoJSON(boundary as GeoJsonObject, {
      interactive: false,
      style: {
        color: styles.getPropertyValue("--map-line").trim() || "#3b82f6",
        weight: 1.4,
        fillColor: styles.getPropertyValue("--map-land").trim() || "#1e293b",
        fillOpacity: 0.25,
      },
    }).addTo(map);
    map.fitBounds(L.geoJSON(boundary as GeoJsonObject).getBounds(), { padding: [20, 14] });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);
    const groups = Object.fromEntries(
      (Object.keys(layerNames) as LayerKey[]).map((k) => [k, L.layerGroup().addTo(map)]),
    ) as Record<LayerKey, L.LayerGroup>;
    layersRef.current = groups;
    mapRef.current = map;
    map.on("mousemove", (e: L.LeafletMouseEvent) =>
      setCoords(`${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`),
    );
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(ref.current);
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, [interactive]);

  // Layer switcher, rebuilt when the language changes.
  useEffect(() => {
    const map = mapRef.current;
    const groups = layersRef.current;
    if (!map || !groups) return;
    const control = L.control
      .layers(
        undefined,
        Object.fromEntries(
          (Object.keys(layerNames) as LayerKey[]).map((k) => [
            layerNames[k][ar ? 1 : 0],
            groups[k],
          ]),
        ),
        { position: "topright", collapsed: !interactive },
      )
      .addTo(map);
    return () => {
      control.remove();
    };
  }, [ar, interactive]);

  // Redraw data in place on every refresh — no page reload, no map rebuild.
  const visible = filterEvents(events, f);
  const dataKey = `${visible.map((e) => `${e.id}:${e.severity}`).join("|")}#${forecasts.map((x) => x.issuedAt + x.level).join("|")}#${language}`;
  useEffect(() => {
    const groups = layersRef.current;
    if (!groups) return;
    (["fires", "floods", "weather", "threats", "intel", "zones"] as LayerKey[]).forEach((k) =>
      groups[k].clearLayers(),
    );
    for (const e of visible) {
      const k = eventKind(e);
      const color = severityColor[e.severity];
      // Risk zones: shaded areas for warnings and forecasts — what may be affected, not what was seen.
      if ((k === "forecast" || k === "official-warning") && e.radiusKm) {
        L.circle([e.lat, e.lng], {
          radius: e.radiusKm * 1000,
          color,
          weight: 1,
          dashArray: k === "forecast" ? "6 6" : undefined,
          fillColor: color,
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(groups.zones);
      }
      const marker =
        k === "forecast"
          ? L.marker([e.lat, e.lng], {
              icon: L.divIcon({
                className: "",
                html: `<span class="map-pin pin-forecast" style="--pin:${color}">!</span>`,
                iconSize: [22, 22],
                iconAnchor: [11, 11],
              }),
            })
          : L.circleMarker([e.lat, e.lng], {
              radius: e.severity === "High" ? 8 : e.severity === "Medium" ? 6 : 5,
              color: k === "official-warning" ? "#ffffff" : color,
              weight: k === "official-warning" ? 3 : 1.5,
              fillColor: color,
              fillOpacity: k === "simulated" ? 0.35 : 0.85,
              dashArray: k === "simulated" ? "3 3" : undefined,
            });
      marker
        .bindPopup(eventPopup(e, ar), { maxWidth: 320 })
        .bindTooltip(
          ar ? `${e.locationAr} · ${categoryArabic[e.category]}` : `${e.location} · ${e.category}`,
          { direction: "top", className: "map-label" },
        )
        .on("popupopen", (ev: L.PopupEvent) => {
          ev.popup
            .getElement()
            ?.querySelector(".map-popup-details")
            ?.addEventListener("click", () => select(e), { once: true });
        })
        .addTo(groups[categoryLayer[e.category]]);
    }
    if (f.category === "All" || f.category === "Weather") {
      for (const fc of forecasts) {
        if (f.city !== "All" && fc.place.name !== f.city) continue;
        L.marker([fc.place.lat, fc.place.lng], {
          icon: L.divIcon({
            className: "",
            html: `<span class="map-temp" style="--lvl:${levelColor[fc.level]}">${Math.round(fc.current.temperature)}°</span>`,
            iconSize: [34, 18],
            iconAnchor: [17, 26],
          }),
        })
          .bindPopup(forecastPopup(fc, ar), { maxWidth: 340 })
          .addTo(groups.weather);
      }
    }
  }, [dataKey]);

  function locate() {
    const map = mapRef.current;
    const groups = layersRef.current;
    if (!map || !groups) return;
    if (!("geolocation" in navigator)) {
      setGps(ar ? "المتصفح لا يدعم تحديد الموقع." : "This browser has no location service.");
      return;
    }
    setGps(ar ? "جارٍ تحديد موقعك…" : "Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { latitude: lat, longitude: lng, accuracy } = p.coords;
        groups.me.clearLayers();
        L.circle([lat, lng], {
          radius: accuracy,
          color: "#3b82f6",
          weight: 1,
          fillOpacity: 0.1,
        }).addTo(groups.me);
        L.marker([lat, lng], {
          icon: L.divIcon({
            className: "",
            html: '<span class="map-me"></span>',
            iconSize: [18, 18],
            iconAnchor: [9, 9],
          }),
        })
          .bindPopup(
            `<div class="map-popup"><strong>${ar ? "موقعك الحالي (GPS)" : "Your location (GPS)"}</strong><p class="mono">${lat.toFixed(5)}, ${lng.toFixed(5)}<br>± ${Math.round(accuracy)} m</p></div>`,
          )
          .addTo(groups.me)
          .openPopup();
        map.flyTo([lat, lng], Math.max(map.getZoom(), 12));
        setGps(
          `${ar ? "موقعك" : "You"}: ${lat.toFixed(5)}, ${lng.toFixed(5)} (± ${Math.round(accuracy)} m)`,
        );
      },
      (err) =>
        setGps(
          err.code === err.PERMISSION_DENIED
            ? ar
              ? "رُفض إذن الموقع. اسمح به من أيقونة القفل بجانب رابط الموقع."
              : "Location permission was refused. Allow it from the lock icon next to the address."
            : ar
              ? "تعذر تحديد الموقع."
              : "Could not get your location.",
        ),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000 },
    );
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const map = mapRef.current;
    if (!map || !query.trim()) return;
    setSearchMsg(ar ? "جارٍ البحث…" : "Searching…");
    try {
      // OpenStreetMap Nominatim: one request per search, as its usage policy asks.
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=${language}&q=${encodeURIComponent(query.trim())}`,
      );
      const [hit] = (await res.json()) as { lat: string; lon: string; display_name: string }[];
      if (!hit) {
        setSearchMsg(ar ? "لم يُعثر على المكان." : "Place not found.");
        return;
      }
      map.flyTo([Number(hit.lat), Number(hit.lon)], 11);
      L.popup()
        .setLatLng([Number(hit.lat), Number(hit.lon)])
        .setContent(esc(hit.display_name))
        .openOn(map);
      setSearchMsg("");
    } catch {
      setSearchMsg(ar ? "خدمة البحث غير متاحة الآن." : "Search is unavailable right now.");
    }
  }

  return (
    <div className="map-wrap">
      <div
        ref={ref}
        className="map-canvas"
        aria-label={ar ? "خريطة تفاعلية" : "Interactive monitoring map"}
      />
      <div className={`map-tools ${interactive ? "" : "compact"}`}>
        {interactive && (
          <form onSubmit={(e) => void search(e)} className="map-search">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ar ? "ابحث عن مكان…" : "Search a place…"}
              aria-label={ar ? "ابحث عن مكان" : "Search a place"}
            />
          </form>
        )}
        <button
          type="button"
          className="map-gps"
          onClick={locate}
          title={ar ? "حدد موقعي" : "Locate me"}
        >
          ◎ {ar ? "موقعي" : "GPS"}
        </button>
      </div>
      {(gps || searchMsg || (interactive && coords)) && (
        <div className="map-readout mono">
          {searchMsg || gps || `${ar ? "المؤشر" : "Cursor"}: ${coords}`}
          {(gps || searchMsg) && interactive && coords ? ` · ${coords}` : ""}
        </div>
      )}
    </div>
  );
}

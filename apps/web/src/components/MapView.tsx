import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  /** Couleur du point selon l'état métier. */
  tone?: "success" | "info" | "warning" | "danger" | "neutral";
  label?: string;
  /** HTML affiché dans la popup au clic. */
  popup?: string;
};

export type MapLine = { from: [number, number]; to: [number, number]; color?: string };

const TONE_COLOR: Record<string, string> = {
  success: "#0b8d65",
  info: "#2563eb",
  warning: "#d97706",
  danger: "#dc2626",
  neutral: "#64748b",
};

const ABIDJAN: [number, number] = [5.336, -4.027];

const dot = (tone: string, label?: string) =>
  L.divIcon({
    className: "w2c-marker",
    html: `<span class="w2c-dot" style="--c:${TONE_COLOR[tone] ?? TONE_COLOR.neutral}"></span>${label ? `<span class="w2c-label">${label}</span>` : ""}`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

export default function MapView({ markers, lines = [], height = 420, className = "" }: {
  markers: MapMarker[];
  lines?: MapLine[];
  height?: number;
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: true }).setView(ABIDJAN, 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const line of lines)
      L.polyline([line.from, line.to], { color: line.color ?? "#0b8d65", weight: 3, dashArray: "7 7", opacity: 0.75 }).addTo(g);
    for (const mk of markers) {
      const marker = L.marker([mk.lat, mk.lng], { icon: dot(mk.tone ?? "neutral", mk.label) }).addTo(g);
      if (mk.popup) marker.bindPopup(mk.popup);
    }
    const pts: [number, number][] = [
      ...markers.map((x) => [x.lat, x.lng] as [number, number]),
      ...lines.flatMap((l) => [l.from, l.to]),
    ];
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts).pad(0.25));
    else if (pts.length === 1) m.setView(pts[0]!, 13);
  }, [markers, lines]);

  return <div ref={el} className={`leaflet-box ${className}`} style={{ height }} />;
}

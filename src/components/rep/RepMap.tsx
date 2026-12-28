import { useEffect, useMemo } from "react";
import { divIcon, latLngBounds } from "leaflet";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import type { Experience } from "../../types/experience";
import type { RepPoint, RepStatus, RepVisits } from "../../engine/repVisits";
import "leaflet/dist/leaflet.css";

const MAGENTA = "#ff00c8";
const pin = (n: number, status: RepStatus, active: boolean) => divIcon({
  className: "", iconSize: [34, 34], iconAnchor: [17, 17], html: `<span class="rep-pin is-${status}${active ? " is-next" : ""}">${n}</span>`,
});

function Fit({ points }: { points: RepPoint[] }) {
  const map = useMap(), key = points.join("|");
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 18);
    else if (points.length) map.fitBounds(latLngBounds(points), { padding: [26, 26], maxZoom: 18 });
    // Solo reencuadra al cambiar de parada, no con cada lectura del GPS.
  }, [map, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** El mapa de I·GUIDE con la ruta planeada, lo caminado y las paradas numeradas. */
export default function RepMap({ stops, visits, nextId, me, track, focus, onOpen }: {
  stops: Experience[]; visits: RepVisits; nextId?: string; me: RepPoint | null; track: RepPoint[]; focus?: Experience; onOpen: (id: string) => void;
}) {
  const line = useMemo(() => stops.map((s): RepPoint => [s.latitude, s.longitude]), [stops]);
  const target: RepPoint | null = focus ? [focus.latitude, focus.longitude] : null;
  return <div className={"rep-map" + (focus ? " is-small" : "")}>
    <MapContainer center={target ?? line[0]} zoom={16} scrollWheelZoom={false} style={{ width: "100%", height: "100%" }}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxNativeZoom={19} maxZoom={20}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      <Fit points={target ? [target] : line} />
      {!focus && <Polyline positions={line} pathOptions={{ color: MAGENTA, weight: 5, opacity: .45 }} />}
      {track.length > 1 && <Polyline positions={track} pathOptions={{ color: MAGENTA, weight: 7 }} />}
      {target && me && <Polyline positions={[me, target]} pathOptions={{ color: MAGENTA, weight: 5 }} />}
      {stops.map((s, i) => (!focus || s === focus) && <Marker key={s.experienceId} position={[s.latitude, s.longitude]} title={s.title} alt={`${i + 1}. ${s.title}`}
        icon={pin(i + 1, visits[s.experienceId]?.status ?? "pending", s.experienceId === nextId)} eventHandlers={{ click: () => { if (!focus) onOpen(s.experienceId); } }} />)}
      {me && <CircleMarker center={me} radius={9} pathOptions={{ color: "#fff", weight: 3, fillColor: "#1677ff", fillOpacity: 1 }} />}
    </MapContainer>
  </div>;
}

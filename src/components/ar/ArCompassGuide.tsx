import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { getArCompassGuide } from "../../engine/arCompassGuide";
import { formatArDistance } from "../../engine/arGeoEngine";
import { tx } from "../../i18n";

type Guide = NonNullable<ReturnType<typeof getArCompassGuide>>;
const captions = {
  ahead: "", left: "Gira a la izquierda", right: "Gira a la derecha",
  up: "Levanta un poco la cámara.", down: "Baja un poco la cámara.",
  gps: "Esperando el rumbo del teléfono.", close: "La entrada está dentro del margen del GPS.",
};

export function ArCompassGuide({ guide, title, waiting }: { guide: Guide; title: string; waiting: boolean }) {
  const { direction, distance, x } = guide;
  const ahead = direction === "ahead";
  const Icon = { left: ChevronLeft, right: ChevronRight, up: ChevronUp, down: ChevronDown,
    ahead: MapPin, gps: MapPin, close: MapPin }[direction];
  return <div className={"ar-compass-guide" + (waiting ? " is-waiting" : "")} aria-label={tx("Orientación de la misión")}>
    {ahead && <span className="ar-compass-beam" aria-hidden="true" style={{ left: (x * 100) + "%" }} />}
    <div className="ar-compass-label" style={{ left: (direction === "left" ? 20 : direction === "right" ? 80 : ahead ? x * 100 : 50) + "%" }}>
      <span><Icon size={18} aria-hidden="true" />{title}</span>
      <strong>{formatArDistance(distance)}</strong>{captions[direction] && <small>{tx(captions[direction])}</small>}
      {(direction === "gps" || direction === "close") && <Link to="/mapa">{tx("Ver mapa")}</Link>}
    </div>
  </div>;
}

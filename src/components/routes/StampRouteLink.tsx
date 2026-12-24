import { Link } from "react-router-dom";
import { findStampRouteForExperience } from "../../data/stampRoutes";
import { loadStamps } from "../../engine/stampStorage";
import { tx } from "../../i18n";

/** Enlace a la ruta de sellos del lugar, si la tiene. */
export default function StampRouteLink({ slug, arrived = false }: { slug?: string; arrived?: boolean }) {
  const route = findStampRouteForExperience(slug);
  if (!route) return null;
  const won = route.missionXp ? route.stops.filter(s => loadStamps(route.id).includes(s.id)).length : 0;
  const left = route.stops.length - won;
  // Quien ya empezó (o llegó por AR) ve cuánto le falta; quien no, de qué trata.
  const text = !route.missionXp || (!won && !arrived) ? tx(route.teaser)
    : !left ? tx("¡Ya tienes todos los sellos!")
    : left === 1 ? tx("Te falta 1 sello") : tx("Te faltan {{n}} sellos", { n: left });
  return (
    <Link to={"/ruta/" + route.id} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, padding: "12px 14px", minHeight: 56, boxSizing: "border-box", borderRadius: 16, background: "linear-gradient(135deg, #2b3c9a, #141a4a)", color: "#fff", textDecoration: "none", textAlign: "left", border: "1px solid rgba(255,212,121,.45)" }}>
      <span aria-hidden="true" style={{ fontSize: 26 }}>⭐</span>
      <span style={{ display: "grid" }}>
        <strong>{tx("Ruta de sellos")}</strong>
        <small style={{ color: "#ffd479" }}>{text}</small>
      </span>
    </Link>
  );
}

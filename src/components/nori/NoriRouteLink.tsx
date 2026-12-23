import { Link } from "react-router-dom";
import { findNoriRouteForExperience } from "../../data/noriRoutes";
import { tx } from "../../i18n";

/** Enlace a la ruta de sellos del lugar, si la tiene. */
export default function NoriRouteLink({ slug }: { slug?: string }) {
  const route = findNoriRouteForExperience(slug);
  if (!route) return null;
  return (
    <Link to={"/ruta/" + route.id} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, padding: "12px 14px", minHeight: 56, boxSizing: "border-box", borderRadius: 16, background: "linear-gradient(135deg, #2b3c9a, #141a4a)", color: "#fff", textDecoration: "none", textAlign: "left", border: "1px solid rgba(255,212,121,.45)" }}>
      <span aria-hidden="true" style={{ fontSize: 26 }}>⭐</span>
      <span style={{ display: "grid" }}>
        <strong>{tx("Ruta de Nori")}</strong>
        <small style={{ color: "#ffd479" }}>{tx(route.teaser)}</small>
      </span>
    </Link>
  );
}

import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Binoculars, Map } from "lucide-react";
import NearbyIcon from "./NearbyIcon";
import { tx } from "../../i18n";
import "./ExploreTabs.css";

/** Una sola ventana para explorar: la misma búsqueda como lista, en el mapa o alrededor de ti. */
export default function ExploreTabs() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const current = pathname === "/explorer" ? "list" : params.get("nearby") === "all" ? "near" : "map";
  // Los filtros elegidos acompañan al pasar de la lista al mapa y de vuelta.
  const kept = new URLSearchParams();
  for (const key of ["q", "types", "huariques"]) {
    const value = params.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.size ? "?" + kept.toString() : "";
  const tabs = [
    { id: "list", to: "/explorer" + query, label: "Lista", icon: <Binoculars size={18} aria-hidden="true" /> },
    { id: "map", to: "/mapa" + query, label: "Mapa", icon: <Map size={18} aria-hidden="true" /> },
    { id: "near", to: "/mapa?nearby=all", label: "Cerca de ti", icon: <NearbyIcon /> },
  ];
  return <nav className="explore-tabs" aria-label={tx("Formas de explorar")}>
    {tabs.map(tab => <Link key={tab.id} to={tab.to} replace aria-current={current === tab.id ? "page" : undefined}>
      {tab.icon}<span>{tx(tab.label)}</span>
    </Link>)}
  </nav>;
}

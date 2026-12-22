import FeedbackButton from "./pilot/FeedbackButton";
import {
  Images, Users,
  Binoculars,
  Heart,
  House,
  Map,
  CalendarDays,
  UserRound,
  Sparkles,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  NavLink,
  useLocation,
} from "react-router-dom";

import "./Sidebar.css";
import NearbyIcon from "./ui/NearbyIcon";

import {
  tx,
} from "../i18n";

type NavigationItem = {
  to: string;
  icon: LucideIcon;
  label: string;
  end?: boolean;
  nearby?: boolean;
};

const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    to: "/",
    icon: House,
    label: "Inicio",
    end: true,
  },
  {
    to: "/explorer",
    icon: Binoculars,
    label: "Explorar",
  },
  {
    to: "/mapa",
    icon: Map,
    label: "Mapa",
  },
  {
    to: "/mapa?nearby=all",
    icon: Map,
    label: "Cerca de ti",
    nearby: true,
  },
  {
    to: "/favoritos",
    icon: Heart,
    label: "Favoritos",
  },
  {
    to: "/itinerario",
    icon: CalendarDays,
    label: "Itinerario",
  },
  {
    to: "/perfil",
    icon: UserRound,
    label: "Perfil",
  },
  {
    to: "/guardianes",
    icon: Sparkles,
    label: "Coleccionables",
  },
];

if (import.meta.env.MODE === "piloto") {
  NAVIGATION_ITEMS.push({to:"/memory-cards", label:"Memory Cards", icon:Images});
  if (import.meta.env.VITE_PILOT_WEB !== "1") {
    NAVIGATION_ITEMS.push({to:"/grupo/", label:"Grupos", icon:Users});
  }
}

function Sidebar({ inert = false }: { inert?: boolean }) {
  const location = useLocation();
  const nearby = new URLSearchParams(location.search).get("nearby") === "all";
  const activeFor = (item: NavigationItem, active: boolean) =>
    item.nearby ? active && nearby : item.to === "/mapa" ? active && !nearby : active;
  return (
    <aside className="guide-sidebar" inert={inert} aria-hidden={inert || undefined}
      aria-label={tx("Navegación principal")}
      style={{
        position: "fixed",
        top: 0,
        bottom: 0,
        left: 0,
        width: "64px",
        zIndex: 1000,
        boxSizing: "border-box",
        padding: location.pathname === "/" || location.pathname.startsWith("/desde/")
          ? "84px 0 calc(94px + max(18px, env(safe-area-inset-bottom)))"
          : "14px 0",
        background: "var(--sidebar-bg)",
        borderRight: "1px solid var(--sidebar-border)",
        boxShadow: "var(--sidebar-shadow)",
      }}
    >
      {import.meta.env.MODE==="piloto" && <FeedbackButton variant="side"/>}
      <nav className="sidebar-links">
        {NAVIGATION_ITEMS.map((item) => {
          const Icon = item.icon;
          const translatedLabel =
            tx(item.label);

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={translatedLabel}
              aria-label={translatedLabel}
              className={({ isActive }) => `sidebar-link sidebar-link--${["/", "/mapa", "/favoritos", "/perfil"].includes(item.to) ? "magenta" : "cyan"}${item.to === "/" ? " sidebar-link--home" : ""}${activeFor(item, isActive) ? " sidebar-link--active" : ""}`}
            >
              <span className="sidebar-link__icon" aria-hidden="true">
                {item.nearby ? <NearbyIcon /> : <Icon size={25} strokeWidth={1.55} />}
              </span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}

export default Sidebar;

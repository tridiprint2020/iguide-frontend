import FeedbackButton from "./pilot/FeedbackButton";
import { Binoculars, CalendarDays, House, UserRound, Users, type LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import "./Sidebar.css";
import { tx } from "../i18n";

type NavigationItem = {
  to: string;
  icon: LucideIcon;
  label: string;
  /** Pantallas que viven dentro de esta sección. */
  owns: string[];
  tone: "cyan" | "magenta";
};

// Pocas puertas y con nombre: lo demás vive dentro de Explorar o de Perfil.
const NAVIGATION_ITEMS: NavigationItem[] = [
  { to: "/", icon: House, label: "Inicio", owns: ["/desde"], tone: "magenta" },
  { to: "/mapa", icon: Binoculars, label: "Explorar", owns: ["/explorer"], tone: "cyan" },
  { to: "/itinerario", icon: CalendarDays, label: "Itinerario", owns: [], tone: "magenta" },
  { to: "/perfil", icon: UserRound, label: "Perfil", owns: ["/favoritos", "/guardianes", "/misiones", "/memory-cards", "/amigos"], tone: "cyan" },
];

if (import.meta.env.MODE === "piloto" && import.meta.env.VITE_PILOT_WEB !== "1") {
  NAVIGATION_ITEMS.push({ to: "/grupo/", icon: Users, label: "Grupos", owns: [], tone: "cyan" });
}

function Sidebar({ inert = false }: { inert?: boolean }) {
  const { pathname } = useLocation();
  const isHome = pathname === "/" || pathname.startsWith("/desde/");
  return (
    <aside className={"guide-sidebar" + (isHome ? " is-home" : "")} inert={inert} aria-hidden={inert || undefined}
      aria-label={tx("Navegación principal")}>
      {import.meta.env.MODE==="piloto" && <FeedbackButton variant="side"/>}
      <nav className="sidebar-links">
        {NAVIGATION_ITEMS.map(({ to, icon: Icon, label, owns, tone }) => {
          const inside = owns.some(path => pathname.startsWith(path));
          return (
            <NavLink key={to} to={to} end={to === "/"}
              className={({ isActive }) => `sidebar-link sidebar-link--${tone}${isActive || inside ? " sidebar-link--active" : ""}`}>
              <span className="sidebar-link__icon" aria-hidden="true"><Icon size={25} strokeWidth={1.55} /></span>
              <span className="sidebar-link__name">{tx(label)}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}

export default Sidebar;

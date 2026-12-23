import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import NoriStar from "../components/nori/NoriStar";
import { findNoriRoute, listenLinks, type NoriStop } from "../data/noriRoutes";
import { calculateArDistanceMeters } from "../engine/arGeoEngine";
import { sensoryFeedbackEngine } from "../engine/sensoryFeedbackEngine";
import { tx } from "../i18n";
import "./NoriRoute.css";

type Presence = "checking" | "inside" | "outside" | "unavailable";

function stampKey(routeId: string) {
  return "iguide.noriRoute." + routeId;
}

function loadStamps(routeId: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(stampKey(routeId)) ?? "[]");
    return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === "string") : [];
  } catch { return []; }
}

/**
 * «Ruta de Nori»: el GPS confirma que estás en el parque y la persona elige la estatua
 * que tiene delante. Cada historia escuchada en el parque da un sello.
 */
export default function NoriRoute() {
  const { id } = useParams();
  const route = findNoriRoute(id);
  const [presence, setPresence] = useState<Presence>("checking");
  const [distance, setDistance] = useState<number | null>(null);
  const [stamps, setStamps] = useState<string[]>(() => (route ? loadStamps(route.id) : []));
  const [stop, setStop] = useState<NoriStop | null>(null);
  const [bubble, setBubble] = useState(0);

  useEffect(() => {
    if (!route) return;
    if (!("geolocation" in navigator)) {
      const timer = window.setTimeout(() => setPresence("unavailable"), 0);
      return () => window.clearTimeout(timer);
    }
    const watch = navigator.geolocation.watchPosition(
      position => {
        const meters = calculateArDistanceMeters(
          { latitude: position.coords.latitude, longitude: position.coords.longitude },
          { latitude: route.latitude, longitude: route.longitude },
        );
        setDistance(meters);
        // El margen del GPS cuenta a favor, con tope para no regalar sellos desde lejos.
        const slack = Math.min(position.coords.accuracy ?? 0, 40);
        setPresence(meters <= route.radiusMeters + slack ? "inside" : "outside");
      },
      () => setPresence("unavailable"),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [route]);

  if (!route) {
    return <main className="nori-route is-missing">
      <NoriStar size={100} />
      <p>{tx("Esta ruta todavía no existe.")}</p>
      <Link to="/">{tx("Ir a I·GUIDE")}</Link>
    </main>;
  }

  const done = route.stops.every(s => stamps.includes(s.id));

  function open(next: NoriStop) {
    setStop(next);
    setBubble(0);
  }

  function advance() {
    if (!stop || !route) return;
    if (bubble < stop.bubbles.length - 1) { setBubble(bubble + 1); return; }
    if (presence === "inside" && !stamps.includes(stop.id)) {
      const next = [...stamps, stop.id];
      setStamps(next);
      try { localStorage.setItem(stampKey(route.id), JSON.stringify(next)); } catch { /* sin almacenamiento */ }
      sensoryFeedbackEngine.placeNearby(0);
    }
    setStop(null);
  }

  const presenceText =
    presence === "inside" ? tx("Estás en el parque: cada historia te da un sello.")
    : presence === "outside" ? tx("Estás a {{m}} m del parque. Puedes leer las historias, pero los sellos se ganan allí.", { m: Math.round(distance ?? 0) })
    : presence === "unavailable" ? tx("Activa tu ubicación para ganar sellos en el parque.")
    : tx("Buscando tu ubicación…");

  return (
    <main className="nori-route">
      <header className="nori-route-head">
        <Link to={"/expedition/" + route.experienceSlug} className="nori-route-back" aria-label={tx("Volver")}>‹</Link>
        <div>
          <strong>{tx(route.title)}</strong>
          <span>{stamps.length}/{route.stops.length} {tx("sellos")}</span>
        </div>
      </header>

      {stop ? (
        <section className="nori-route-story">
          <h2>{tx(stop.title)}</h2>
          <div className="nori-says">
            <NoriStar size={68} talking />
          <button type="button" className="nori-route-bubble" onClick={advance} aria-live="polite">
            <p>{tx(stop.bubbles[bubble])}</p>
            <small>{bubble < stop.bubbles.length - 1 ? tx("Toca para seguir") : tx("Toca para terminar")} · {bubble + 1}/{stop.bubbles.length}</small>
          </button>
          </div>
          {stop.listen && (
            <div className="nori-route-listen">
              <span>🎵 {tx("Escúchalo en")}</span>
              <a href={listenLinks(stop.listen).spotify} target="_blank" rel="noreferrer">Spotify</a>
              <a href={listenLinks(stop.listen).youtube} target="_blank" rel="noreferrer">YouTube</a>
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="nori-route-welcome nori-says">
            <NoriStar size={68} />
            <p>{tx(route.welcome)}</p>
          </section>
          <p className={"nori-route-presence is-" + presence} role="status">{presenceText}</p>
          <ul className="nori-route-stops">
            {route.stops.map(s => (
              <li key={s.id}>
                <button type="button" onClick={() => open(s)}>
                  <span className="nori-route-stamp" aria-hidden="true">{stamps.includes(s.id) ? "✓" : "★"}</span>
                  <span><strong>{tx(s.title)}</strong><small>{tx(s.subtitle)}</small></span>
                </button>
              </li>
            ))}
          </ul>
          {done ? (
            <section className="nori-route-done">
              <strong>{tx("¡Ruta completa! 🎉")}</strong>
              {route.guardianName && <p>{tx("Ahora tómate la foto con el guardián {{name}} del parque.", { name: tx(route.guardianName) })}</p>}
              <Link to="/guardianes">{tx("Ir a mis guardianes")}</Link>
            </section>
          ) : route.guardianName ? (
            <p className="nori-route-hint">{tx("Al final, foto con el guardián {{name}} de este parque.", { name: tx(route.guardianName) })}</p>
          ) : null}
        </>
      )}
    </main>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import HospesCompass from "../components/hospes/HospesCompass";
import { findStampRoute, listenLinks, stopSpot, type StampStop } from "../data/stampRoutes";
import { completeExpedition } from "../data/user";
import { catalog } from "../data/catalog";
import { loadStamps, stampKey } from "../engine/stampStorage";
import { calculateArDistanceMeters } from "../engine/arGeoEngine";
import { sensoryFeedbackEngine } from "../engine/sensoryFeedbackEngine";
import { tx } from "../i18n";
import "./StampRoute.css";

type Presence = "checking" | "inside" | "outside" | "unavailable";
type Fix = { latitude: number; longitude: number; accuracy: number };

/**
 * «Ruta de sellos»: el GPS confirma que estás en el lugar y la persona elige la parada
 * que tiene delante. Cada historia escuchada allí da un sello. En las rutas por la ciudad
 * cada parada tiene su propio punto y se puede empezar por cualquiera.
 */
export default function StampRoute() {
  const { id } = useParams();
  const route = findStampRoute(id);
  const [fix, setFix] = useState<Fix | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [stamps, setStamps] = useState<string[]>(() => (route ? loadStamps(route.id) : []));
  const [stop, setStop] = useState<StampStop | null>(null);
  const [bubble, setBubble] = useState(0);
  const [opened, setOpened] = useState(0);

  useEffect(() => {
    if (!route) return;
    if (!("geolocation" in navigator)) {
      const timer = window.setTimeout(() => setUnavailable(true), 0);
      return () => window.clearTimeout(timer);
    }
    const watch = navigator.geolocation.watchPosition(
      position => {
        const { latitude, longitude, accuracy } = position.coords;
        setUnavailable(false);
        setFix({ latitude, longitude, accuracy: accuracy ?? 0 });
      },
      () => setUnavailable(true),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [route]);

  if (!route) {
    return <main className="stamp-route is-missing">
      <HospesCompass size={88} label="Hospes" />
      <p>{tx("Esta ruta todavía no existe.")}</p>
      <Link to="/">{tx("Ir a I·GUIDE")}</Link>
    </main>;
  }

  const done = route.stops.every(s => stamps.includes(s.id));
  const isWalk = Boolean(route.missionXp);
  const metersTo = (s: StampStop) => fix ? calculateArDistanceMeters(fix, stopSpot(route, s)) : null;
  function presenceAt(s: StampStop): Presence {
    const meters = metersTo(s);
    if (unavailable) return "unavailable";
    if (meters === null || !fix || !route) return "checking";
    // El margen del GPS cuenta a favor, con tope para no regalar sellos desde lejos.
    return meters <= stopSpot(route, s).radiusMeters + Math.min(fix.accuracy, 40) ? "inside" : "outside";
  }
  // La parada pendiente más cercana manda el mensaje; en el parque todas comparten el mismo punto.
  const pending = route.stops.filter(s => !stamps.includes(s.id));
  const nearest = [...(pending.length ? pending : route.stops)].sort((a, b) => (metersTo(a) ?? 0) - (metersTo(b) ?? 0))[0];
  const presence = presenceAt(nearest);
  const distance = metersTo(nearest);

  function open(next: StampStop) {
    setStop(next);
    setBubble(0);
    setOpened(0);
  }

  function advance() {
    if (!stop || !route) return;
    if (bubble < stop.bubbles.length - 1) { setBubble(bubble + 1); return; }
    if (presenceAt(stop) === "inside" && !stamps.includes(stop.id)) {
      const next = [...stamps, stop.id];
      setStamps(next);
      setOpened(route.eras?.filter(era => era.stopId === stop.id).length ?? 0);
      try { localStorage.setItem(stampKey(route.id), JSON.stringify(next)); } catch { /* sin almacenamiento */ }
      sensoryFeedbackEngine.placeNearby(0);
      if (route.missionXp && route.stops.every(s => next.includes(s.id))) {
        const mission = catalog.find(e => e.slug === route.experienceSlug);
        // Suma la visita y el XP una sola vez, aunque la ruta se repita.
        if (mission) completeExpedition(mission.experienceId, route.missionXp);
      }
    }
    setStop(null);
  }

  const meters = Math.round(distance ?? 0);
  const walkText =
    done ? tx("Ya tienes todos los sellos. Puedes volver a leer las historias.")
    : presence === "inside" ? tx("Estás en «{{title}}». Toca la parada, escucha la historia y gana el sello.", { title: tx(nearest.title) })
    : presence === "outside" ? tx("Tu sello más cercano: «{{title}}», a {{m}} m.", { title: tx(nearest.title), m: meters })
    : presence === "unavailable" ? tx("Activa tu ubicación para ganar los sellos. Las historias se pueden leer igual.")
    : tx("Buscando tu ubicación…");
  const presenceText = isWalk ? walkText
    : presence === "inside" ? tx("Estás en el parque: cada historia te da un sello.")
    : presence === "outside" ? tx("Estás a {{m}} m del parque. Puedes leer las historias, pero los sellos se ganan allí.", { m: meters })
    : presence === "unavailable" ? tx("Activa tu ubicación para ganar sellos en el parque.")
    : tx("Buscando tu ubicación…");

  return (
    <main className="stamp-route">
      <header className="stamp-route-head">
        <Link to={"/expedition/" + route.experienceSlug} className="stamp-route-back" aria-label={tx("Volver")}>‹</Link>
        <div>
          <strong>{tx(route.title)}</strong>
          <span>{stamps.length}/{route.stops.length} {tx("sellos")}</span>
        </div>
      </header>

      {stop ? (
        <section className="stamp-route-story">
          <h2>{tx(stop.title)}</h2>
          <div className="hospes-says">
            <HospesCompass size={58} label="Hospes" />
          <button type="button" className="stamp-route-bubble" onClick={advance} aria-live="polite">
            <p>{tx(stop.bubbles[bubble])}</p>
            <small>{bubble < stop.bubbles.length - 1 ? tx("Toca para seguir") : tx("Toca para terminar")} · {bubble + 1}/{stop.bubbles.length}</small>
          </button>
          </div>
          {isWalk && !stamps.includes(stop.id) && presenceAt(stop) !== "inside" && (
            <p className="stamp-route-far">
              {tx("El sello se gana en el lugar.")}{" "}
              <a href={`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${stopSpot(route, stop).latitude},${stopSpot(route, stop).longitude}`} target="_blank" rel="noreferrer">{tx("Cómo llegar")}</a>
            </p>
          )}
          {stop.listen && (
            <div className="stamp-route-listen">
              <span>🎵 {tx("Escúchalo en")}</span>
              <a href={listenLinks(stop.listen).spotify} target="_blank" rel="noreferrer">Spotify</a>
              <a href={listenLinks(stop.listen).youtube} target="_blank" rel="noreferrer">YouTube</a>
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="stamp-route-welcome hospes-says">
            <HospesCompass size={58} label="Hospes" />
            <p>{tx(route.welcome)}</p>
          </section>
          <p className={"stamp-route-presence is-" + presence} role="status">{presenceText}</p>
          {opened > 0 && <p className="stamp-route-opened" role="status">
            {opened === 1 ? tx("✨ ¡Sello ganado! Abriste una etapa de la historia, más abajo.") : tx("✨ ¡Sello ganado! Abriste {{n}} etapas de la historia, más abajo.", { n: opened })}
          </p>}
          <ul className="stamp-route-stops">
            {route.stops.map(s => (
              <li key={s.id}>
                <button type="button" onClick={() => open(s)}>
                  <span className="stamp-route-stamp" aria-hidden="true">{stamps.includes(s.id) ? "✓" : "★"}</span>
                  <span><strong>{tx(s.title)}</strong><small>{tx(s.subtitle)}</small>
                    {isWalk && !stamps.includes(s.id) && metersTo(s) !== null && <small className="stamp-route-distance">{presenceAt(s) === "inside" ? tx("¡Estás aquí!") : tx("A {{m}} m", { m: Math.round(metersTo(s)!) })}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {done ? (
            <section className="stamp-route-done">
              <strong>{tx("¡Ruta completa! 🎉")}</strong>
              {route.guardianName && <p>{tx("Ahora tómate la foto con el guardián {{name}} del parque.", { name: tx(route.guardianName) })}</p>}
              {route.farewell && <p>{tx(route.farewell)}</p>}
              {route.missionXp && <p><strong>{tx("Misión cumplida · {{xp}} XP", { xp: route.missionXp })}</strong></p>}
              {route.guardianName ? <Link to="/guardianes">{tx("Ir a mis guardianes")}</Link> : <Link to="/perfil">{tx("Ver mi perfil")}</Link>}
            </section>
          ) : route.guardianName ? (
            <p className="stamp-route-hint">{tx("Al final, foto con el guardián {{name}} de este parque.", { name: tx(route.guardianName) })}</p>
          ) : null}
          {route.eras && (
            <section className="stamp-route-eras">
              <h2>{tx("El valle en {{n}} etapas", { n: route.eras.length })}</h2>
              <ol>
                {route.eras.map(era => {
                  const isOpen = stamps.includes(era.stopId);
                  const from = route.stops.find(s => s.id === era.stopId);
                  return <li key={era.id} className={isOpen ? "is-open" : undefined}>
                    <strong>{tx(era.title)}</strong>
                    <small>{tx(era.when)}</small>
                    <p>{isOpen ? tx(era.text) : "🔒 " + tx("Se abre con el sello de «{{title}}».", { title: tx(from?.title ?? "") })}</p>
                  </li>;
                })}
              </ol>
            </section>
          )}
        </>
      )}
    </main>
  );
}

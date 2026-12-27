import { useState } from "react";
import { Flag, IdCard, MapPin, Route as RouteIcon, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import MemoryCardModal from "../components/sharing/MemoryCardModal";
import { MemoryThumbnail } from "../components/sharing/MemoryThumbnail";
import { loadMissions, missionCard, type Mission } from "../engine/missionLog";
import { shareEngine } from "../engine/shareEngine";
import type { TimelineItem } from "../types/tracking/tracking";
import { getAppLanguage, tx } from "../i18n";
import "./MemoryCardsPage.css";
import "./MissionsPage.css";

const STATUS = { arrived: "Llegaste", active: "En curso", unfinished: "Sin terminar" } as const;

function duration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
function momentText(item: TimelineItem) {
  if (item.type === "start") return tx("Saliste");
  if (item.type === "finish") return tx("Llegaste al lugar");
  if (item.type === "abort") return tx("Terminaste antes de llegar");
  return tx(item.photo ? "Guardaste una foto" : "Guardaste un recuerdo");
}

export default function MissionsPage() {
  const [missions] = useState(() => loadMissions());
  const [open, setOpen] = useState<Mission | null>(null);
  const [sharing, setSharing] = useState<string>();
  const [feedback, setFeedback] = useState("");
  const locale = getAppLanguage() === "en" ? "en-US" : "es-PE";
  const day = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const hour = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });

  async function share(mission: Mission) {
    if (sharing) return;
    setSharing(mission.key); setFeedback("");
    try { await shareEngine.shareMemory(missionCard(mission)); }
    catch { setFeedback(tx("No se pudo preparar la imagen. Inténtalo nuevamente.")); }
    finally { setSharing(undefined); }
  }

  return <>
    <Sidebar />
    <main className="memory-album">
      <div className="album-content">
        <header><h1>{tx("Mis misiones")}</h1><p>{tx("Todo lo que recorriste, guardado en este celular.")}</p></header>
        {feedback && <p role="status">{feedback}</p>}
        {missions.length === 0 ? <section className="album-empty">
          <Flag aria-hidden="true" size={36} /><h2>{tx("Todavía no tienes misiones")}</h2>
          <p>{tx("Elige un lugar y acepta la misión. Al volver, aquí verás tu ruta, tus fotos y tu Memory Card.")}</p>
          <Link to="/mapa"><MapPin size={16} />{tx("Elegir mi primera misión")}</Link>
        </section> : <div className="mission-list">
          {missions.map(mission => {
            const { experience, stats, status, track } = mission;
            return <article className="album-tile mission" key={mission.key}>
              {stats.lastPhoto && <button className="album-cover" onClick={() => setOpen(mission)} aria-label={tx("Ver tarjeta de {{title}}", { title: experience.title })}>
                <MemoryThumbnail title={experience.title} photo={stats.lastPhoto} album />
              </button>}
              <div className="album-info">
                <span className={`mission-status mission-status--${status}`}>{tx(STATUS[status])}</span>
                <h2>{experience.title}</h2>
                <time dateTime={new Date(track.startedAt).toISOString()}>{day.format(track.startedAt)}</time>
                <ul className="mission-facts">
                  <li><strong>{stats.totalDistanceKm} km</strong> {tx("medidos")}</li>
                  <li><strong>{duration(stats.durationSeconds)}</strong></li>
                  <li><strong>{stats.totalPhotos}</strong> {tx("fotos")}</li>
                </ul>
                <details>
                  <summary><RouteIcon size={16} aria-hidden="true" />{tx("Ver el detalle")}</summary>
                  <ol>{mission.moments.map(item => <li key={item.id}>
                    <time dateTime={new Date(item.timestamp).toISOString()}>{hour.format(item.timestamp)}</time>
                    <span>{momentText(item)}{item.note && <q>{item.note}</q>}</span>
                  </li>)}</ol>
                  {mission.hasUnmeasuredPart && <p>{tx("Con el celular guardado, la ruta une en línea recta cada punto donde lo miraste.")}</p>}
                  <Link to={`/expedition/${experience.slug}`}>{tx("Ver el lugar")}</Link>
                </details>
                {status === "arrived" && <p className="mission-invite">{tx("Tu Memory Card está lista: enséñale a los tuyos dónde estuviste.")}</p>}
                <div className="album-tools">
                  <button className="album-primary" disabled={Boolean(sharing)} onClick={() => void share(mission)}><Share2 aria-hidden="true" />{tx("Compartir Memory Card")}</button>
                  <button onClick={() => setOpen(mission)}><IdCard aria-hidden="true" />{tx("Ver tarjeta")}</button>
                </div>
              </div>
            </article>;
          })}
        </div>}
      </div>
    </main>
    <MemoryCardModal open={Boolean(open)} data={open ? missionCard(open) : null} onClose={() => setOpen(null)} closeLabel={tx("Volver a mis misiones")} />
  </>;
}

import { useEffect, useState } from "react";
import { Images, MapPin, Pencil, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { MemoryThumbnail } from "../components/sharing/MemoryThumbnail";
import GuardianPhotoTile from "../components/sharing/GuardianPhotoTile";
import AlbumPhotoEditor from "../components/sharing/AlbumPhotoEditor";
import MemoryCardModal from "../components/sharing/MemoryCardModal";
import { loadGuardianPhotos, removeGuardianPhoto } from "../engine/guardianAlbum";
import { loadMemoryAlbum, type AlbumEntry } from "../engine/memoryAlbum";
import { MemoryCardEngine } from "../engine/memoryCardEngine";
import { shareEngine } from "../engine/shareEngine";
import { clearTrackingCache, MEMORY_PHOTO_CHANGED } from "../engine/trackingEngine";
import { getAppLanguage, tx } from "../i18n";
import "./MemoryCardsPage.css";

function buildCard({ experience, track, item }: AlbumEntry) {
  return MemoryCardEngine.buildFromTimelineItem(experience, track, item);
}

export default function MemoryCardsPage() {
  const [entries, setEntries] = useState(() => loadMemoryAlbum());
  const [guardianPhotos, setGuardianPhotos] = useState(loadGuardianPhotos);
  const [editing, setEditing] = useState<AlbumEntry | null>(null);
  const [openKey, setOpenKey] = useState<string>();
  const [sharing, setSharing] = useState<string>();
  const [feedback, setFeedback] = useState("");
  const active = entries.find(entry => entry.key === openKey);

  useEffect(() => {
    const reload = () => setEntries(loadMemoryAlbum());
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith("iguide_track_") || event.key.startsWith("iguide_sessions_")) {
        clearTrackingCache();
        reload();
      }
    };
    window.addEventListener(MEMORY_PHOTO_CHANGED, reload);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(MEMORY_PHOTO_CHANGED, reload);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  async function share(entry: AlbumEntry) {
    if (sharing) return;
    setSharing(entry.key);
    try {
      await shareEngine.shareMemory(buildCard(entry));
    } catch {
      setFeedback(tx("No se pudo preparar la imagen. Inténtalo nuevamente."));
    } finally {
      setSharing(undefined);
    }
  }

  const locale = getAppLanguage() === "en" ? "en-US" : "es-PE";
  const dateFormat = new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  return <>
    <Sidebar />
    <main className="memory-album">
      <div className="album-content">
        <header><h1>Memory Cards</h1><p>{tx("Tus recuerdos guardados en este navegador.")}</p></header>
        {feedback && <p role="status">{feedback}</p>}
        {entries.length + guardianPhotos.length === 0 ? <section className="album-empty">
          <Images aria-hidden="true" size={36} /><h2>{tx("Tu primer recuerdo")}</h2>
          <p>{tx("Durante una misión, usa Capturar AR o guarda una foto. Tu tarjeta aparecerá aquí.")}</p>
          <Link to="/mapa"><MapPin size={16} />{tx("Ver mapa")}</Link>
        </section> : <div className="album-grid">
          {guardianPhotos.map(entry => <GuardianPhotoTile key={entry.id} entry={entry} date={dateFormat.format(entry.timestamp)}
            onError={() => setFeedback(tx("No se pudo preparar la imagen. Inténtalo nuevamente."))}
            onRemove={() => { void removeGuardianPhoto(entry).then(() => setGuardianPhotos(loadGuardianPhotos()),
              () => setFeedback(tx("No se pudo borrar. Vuelve a intentarlo."))); }}/>)}
          {entries.map(entry => <article className="album-tile" key={entry.key}>
            <button className="album-cover" onClick={() => setOpenKey(entry.key)}
              aria-label={tx("Ver tarjeta de {{title}}", { title: entry.experience.title })}>
              <MemoryThumbnail title={entry.experience.title} photo={entry.item.photo} album />
            </button>
            <div className="album-info">
              <h2><button onClick={() => setOpenKey(entry.key)}>{entry.experience.title}</button></h2>
              <time dateTime={new Date(entry.item.timestamp).toISOString()}>{dateFormat.format(entry.item.timestamp)}</time>
              {entry.item.note && <p className="album-note">{entry.item.note}</p>}
              <div className="album-tools">
                <button onClick={() => { setFeedback(""); setEditing(entry); }}><Pencil />{tx(entry.item.photo ? "Editar foto" : "Añadir foto")}</button>
                <button disabled={Boolean(sharing)} onClick={() => void share(entry)}><Share2 />{tx("Compartir")}</button>
              </div>
            </div>
          </article>)}
        </div>}
      </div>
    </main>
    {editing && <AlbumPhotoEditor key={editing.key} entry={editing} onClose={() => setEditing(null)} onSaved={() => {
      setEditing(null); setFeedback(tx("Foto actualizada en tu tarjeta y en el mapa."));
    }} />}
    <MemoryCardModal open={Boolean(active)} data={active ? buildCard(active) : null} onClose={() => setOpenKey(undefined)} closeLabel={tx("Volver al álbum")} />
  </>;
}

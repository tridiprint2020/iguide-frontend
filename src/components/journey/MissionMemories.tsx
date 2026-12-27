import { useState } from "react";
import { Camera, PenLine, Plus } from "lucide-react";
import { useJourney } from "../../context/useJourney";
import { MemoryThumbnail } from "../sharing/MemoryThumbnail";
import { tx } from "../../i18n";
import "./MissionMemories.css";

const SLOTS = 5;

function invitation(count: number, backFromPocket: boolean) {
  if (backFromPocket) return tx("¡Avanzaste un buen tramo! ¿Qué viste en el camino?");
  if (count === 0) return tx("¿Algo te llamó la atención? Guárdalo: todo sale en una sola tarjeta.");
  if (count < 3) return tx("¡Buen comienzo! Con tres momentos tu tarjeta ya cuenta una historia.");
  return tx("Tu tarjeta ya cuenta una historia. Sigue sumando lo que quieras.");
}

/** A mitad de misión: la Memory Card se va llenando con cada foto o nota. */
export default function MissionMemories({ onShare }: { onShare: () => void }) {
  const { journey, openCamera, savePoint, resumeWalking } = useJourney();
  const [note, setNote] = useState<string | null>(null);
  const memories = journey.timeline.filter(item => item.type === "memory");
  const photos = [...new Set(memories.flatMap(item => item.photo ? [item.photo] : []))].slice(-SLOTS);
  const last = journey.timeline.at(-1);
  if (!last) return null;

  function saveNote() {
    const text = note?.trim();
    if (!text || !last) return;
    savePoint({ id: crypto.randomUUID(), type: "memory", lat: last.lat, lng: last.lng, timestamp: Date.now(), note: text });
    resumeWalking();
    setNote(null);
  }

  return <section className="mission-memories" aria-label={tx("Tu Memory Card")}>
    <h2>{tx("Tu Memory Card")} {memories.length > 0 && <span>{tx("{{count}} guardados", { count: memories.length })}</span>}</h2>
    <p>{invitation(memories.length, last.type === "resume")}</p>
    <div className="mission-memories__slots" aria-hidden="true">
      {Array.from({ length: SLOTS }, (_, index) => <span key={photos[index] ?? index}>
        {photos[index] ? <MemoryThumbnail photo={photos[index]} title={journey.experience?.title ?? ""} album /> : <Plus size={18} />}
      </span>)}
    </div>
    {note === null ? <div className="mission-memories__actions">
      <button type="button" className="is-main" onClick={openCamera}><Camera size={19} aria-hidden="true" />{tx("Tomar foto")}</button>
      <button type="button" onClick={() => setNote("")}><PenLine size={18} aria-hidden="true" />{tx("Anotar algo")}</button>
    </div> : <div className="mission-memories__note">
      <label>{tx("¿Qué quieres recordar?")}
        <textarea autoFocus rows={2} maxLength={80} value={note} onChange={event => setNote(event.target.value)} />
      </label>
      <div className="mission-memories__actions">
        <button type="button" className="is-main" disabled={!note.trim()} onClick={saveNote}>{tx("Guardar nota")}</button>
        <button type="button" onClick={() => setNote(null)}>{tx("Cancelar")}</button>
      </div>
    </div>}
    {memories.length > 0 && note === null && <button type="button" className="mission-memories__see" onClick={onShare}>{tx("Ver cómo va mi tarjeta")} →</button>}
  </section>;
}

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, MessageCircle, UsersRound, X } from "lucide-react";
import type { Experience } from "../../types/experience";
import { getAppLanguage } from "../../i18n";
import { DEFAULT_MEETING, dateValue, defaultMeeting, inviteText, meetingWarning, readMeeting } from "../../engine/missionInvite";

/** «Invitar amigos»: día, hora y punto de encuentro → WhatsApp con el mensaje escrito. */
export default function InviteFriends({ place }: { place: Experience }) {
  const en = getAppLanguage() === "en";
  const tr = (es: string, english: string) => (en ? english : es);
  const dialog = useRef<HTMLDialogElement>(null);
  const [now, setNow] = useState(() => new Date());
  const [{ date, time }, setMeeting] = useState(() => defaultMeeting(place, new Date()));
  const [point, setPoint] = useState(DEFAULT_MEETING);
  const [status, setStatus] = useState<"" | "copied" | "manual">("");
  const title = tr("Invitar amigos", "Invite friends");
  const when = readMeeting(date, time);
  const warning = when && meetingWarning(place, when, now);
  const ready = !!when && warning !== "past" && point.trim().length >= 3;
  const text = when ? inviteText(place, when, point, window.location.origin, en) : "";

  function open() {
    const today = new Date();
    setNow(today); setMeeting(defaultMeeting(place, today)); setStatus("");
    dialog.current?.showModal();
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text); setStatus("copied"); } catch { setStatus("manual"); }
  }

  return <>
    <button type="button" className="invite-friends" aria-haspopup="dialog" onClick={open}>
      <UsersRound size={19} aria-hidden />{title}</button>
    {typeof document !== "undefined" && document.body && createPortal(
      <dialog ref={dialog} className="pilot-dialog invite-dialog" aria-label={title}>
        <button type="button" className="pilot-x" aria-label={tr("Cerrar", "Close")} onClick={() => dialog.current?.close()}><X size={18} /></button>
        <h2>{title}</h2>
        <p className="pilot-hint">{tr("Cada uno hace la misión en su celular y gana sus propios puntos.", "Everyone plays on their own phone and earns their own points.")}</p>
        <div className="invite-when">
          <label>{tr("Día", "Day")}<input type="date" value={date} min={dateValue(now)} onChange={e => { setMeeting({ date: e.target.value, time }); setStatus(""); }} /></label>
          <label>{tr("Hora", "Time")}<input type="time" value={time} onChange={e => { setMeeting({ date, time: e.target.value }); setStatus(""); }} /></label>
        </div>
        <label>{tr("Punto de encuentro", "Meeting point")}
          <input type="text" value={point} maxLength={100} onChange={e => { setPoint(e.target.value); setStatus(""); }} /></label>
        {!when && <p role="alert">{tr("Elige el día y la hora.", "Pick a day and time.")}</p>}
        {warning === "past" && <p role="alert">{tr("Esa hora ya pasó. Elige otra.", "That time has passed. Pick another.")}</p>}
        {warning === "closed" && <p role="status">{tr("Ojo: a esa hora el lugar figura cerrado. Puedes invitar igual.", "Heads up: the place is listed as closed then. You can still invite.")}</p>}
        {warning === "plan" && <p role="status">{tr("Es alta montaña: compren el boleto del tour con anticipación y aclimátense antes.", "This is high mountain: buy tour tickets in advance and acclimatize first.")}</p>}
        {point.trim().length < 3 && <p role="alert">{tr("Escribe dónde se encuentran.", "Write where you will meet.")}</p>}
        {when && <pre className="invite-preview">{text}</pre>}
        {ready && <a className="pilot-shortcut report-whatsapp" target="_blank" rel="noopener noreferrer"
          href={"https://wa.me/?text=" + encodeURIComponent(text)}><MessageCircle size={20} aria-hidden />{tr("Enviar por WhatsApp", "Send on WhatsApp")}</a>}
        {ready && <button type="button" className="report-copy" onClick={() => void copy()}><Copy size={16} aria-hidden />{tr("Copiar mensaje", "Copy message")}</button>}
        {status && <p role="status">{status === "copied" ? tr("Copiado.", "Copied.") : tr("Mantén presionado el mensaje de arriba para copiarlo.", "Press and hold the message above to copy it.")}</p>}
      </dialog>, document.body)}
  </>;
}

import { useState } from "react";
import { Camera, CheckCircle2, Copy, Crosshair, Mail, MessageCircle, Share2 } from "lucide-react";
import { hasPrivateDetails } from "../../../server/privacy.mjs";
import { proposalCategories, proposalText, readPin, type Proposal, type ProposalCategory, type ProposalKind } from "../../engine/placeProposals";
import { validEmail } from "./reportScreen";

const version = "2.0-" + (import.meta.env.VITE_PILOT_REVISION || "local");
const phone = String(import.meta.env.PILOT_WHATSAPP || "");
const whatsapp = /^[1-9]\d{7,14}$/.test(phone);
const inbox = String(import.meta.env.PILOT_EMAIL || "");
const mail = validEmail(inbox);

/** Reduce la foto antes de compartirla: 1600 px como máximo, JPEG. */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob ? new File([blob], "lugar-iguide.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

/**
 * «Conozco un lugar increíble» y «Quiero presentar mi establecimiento».
 * Nada se publica: el texto (y la foto, si la eligen) llega al Fundador, que decide.
 */
export default function PlaceProposal({ kind, en, close, initialName = "" }: { kind: ProposalKind; en: boolean; close?: () => void; initialName?: string }) {
  const tr = (es: string, english: string) => (en ? english : es);
  const owner = kind === "local";
  const [code] = useState(() => crypto.randomUUID().slice(0, 8));
  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState<ProposalCategory>("comida");
  const [pinText, setPinText] = useState("");
  const [address, setAddress] = useState("");
  const [special, setSpecial] = useState("");
  const [order, setOrder] = useState("");
  const [visited, setVisited] = useState<boolean | undefined>(owner ? undefined : true);
  const [hours, setHours] = useState("");
  const [social, setSocial] = useState("");
  const [invites, setInvites] = useState(true);
  const [rights, setRights] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [status, setStatus] = useState<"draft" | "locating" | "sent" | "copied" | "manual">("draft");
  const [manual, setManual] = useState("");

  const pin = readPin(pinText);
  const free = [name, address, special, order, hours];
  const privateText = free.some(text => hasPrivateDetails(text));
  const socialOk = !social || /^[\p{L}\p{N} ._@/-]{2,60}$/u.test(social);
  const located = !!pin || address.trim().length >= 6;
  const ready = name.trim().length >= 2 && special.trim().length >= 10 && located && !privateText && socialOk &&
    (!photo || rights) && status !== "locating";

  const proposal = (): Proposal => ({
    code, kind, language: en ? "en" : "es", name, category,
    ...(pin && "latitude" in pin ? pin : {}), ...(pin && "mapLink" in pin ? { mapLink: pin.mapLink } : {}),
    ...(address.trim() ? { address } : {}), special, ...(order.trim() ? { order } : {}),
    ...(owner ? { ...(hours.trim() ? { hours } : {}), ...(social.trim() ? { social } : {}), invites } : { visited }),
    photo: !!photo,
  });
  const text = () => proposalText(proposal(), version);

  function locate() {
    if (!navigator.geolocation) return;
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      p => { setPinText(p.coords.latitude.toFixed(6) + ", " + p.coords.longitude.toFixed(6)); setStatus("draft"); },
      () => setStatus("draft"), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
  function send() {
    if (!ready) return;
    const body = text();
    const subject = "I·GUIDE · " + (owner ? tr("Mi establecimiento", "My business") : tr("Lugar propuesto", "Suggested place")) + " · " + name.trim() + " · #LP-" + code.toUpperCase();
    try {
      if (mail) window.location.href = "mailto:" + inbox + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
      else if (whatsapp) window.open("https://wa.me/" + phone + "?" + new URLSearchParams({ text: body }).toString().replaceAll("+", "%20"), "_blank", "noopener,noreferrer");
      else { setManual(body); setStatus("manual"); return; }
      setStatus("sent");
    } catch { setManual(body); setStatus("manual"); }
  }
  async function shareWithPhoto() {
    if (!ready || !photo) return;
    const file = await shrink(photo);
    try { await navigator.share({ text: text(), files: [file] }); setStatus("sent"); }
    catch (e) { if (!(e instanceof Error && e.name === "AbortError")) { setManual(text()); setStatus("manual"); } }
  }
  async function copy() {
    if (!ready) return;
    try { await navigator.clipboard.writeText(text()); setStatus("copied"); } catch { setManual(text()); setStatus("manual"); }
  }
  const canShareFiles = !!photo && typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([""], "x.jpg", { type: "image/jpeg" })] });

  if (status === "sent") return <div className="report-saved" role="status">
    <CheckCircle2 size={36} /><h3>{tr("¡Gracias, descubridor!", "Thanks, explorer!")}</h3>
    <p>{owner ? tr("Revisaremos tu establecimiento y te escribiremos para coordinar.", "We will review your business and contact you.")
      : tr("Si varios lo recomiendan o lo visitamos, entrará a la guía.", "If several people recommend it or we visit it, it will join the guide.")}</p>
    {photo && !canShareFiles && <p>{tr("Recuerda adjuntar la foto antes de enviar.", "Remember to attach the photo before sending.")}</p>}
    <strong>#LP-{code.toUpperCase()}</strong>
    {close && <button type="button" className="pilot-shortcut" onClick={close}>{tr("Listo", "Done")}</button>}
  </div>;

  return <div className="proposal-form">
    <p className="pilot-hint">{owner
      ? tr("Completa la ficha de tu local. Nada se publica sin la revisión de I·GUIDE.", "Fill in your business. Nothing is published without I·GUIDE’s review.")
      : tr("Cuéntanos de un lugar que recomiendas de verdad. Toma menos de un minuto.", "Tell us about a place you truly recommend. It takes under a minute.")}</p>
    <label>{tr("Nombre del lugar", "Place name")}
      <input value={name} maxLength={80} required onChange={e => setName(e.target.value)} /></label>
    <label>{tr("Categoría", "Category")}
      <select value={category} onChange={e => setCategory(e.target.value as ProposalCategory)}>
        {(Object.keys(proposalCategories) as ProposalCategory[]).map(c => <option key={c} value={c}>{proposalCategories[c][en ? 1 : 0]}</option>)}
      </select></label>
    <fieldset className="proposal-pin">
      <legend>{tr("Ubicación", "Location")}</legend>
      <button type="button" className="report-copy" onClick={locate} disabled={status === "locating"}>
        <Crosshair size={16} />{status === "locating" ? tr("Buscando…", "Locating…") : tr("Estoy en el lugar", "I’m at the place")}</button>
      <input value={pinText} maxLength={300} onChange={e => setPinText(e.target.value)}
        placeholder={tr("o pega el pin o enlace de Google Maps", "or paste the Google Maps pin or link")} aria-label={tr("Pin o enlace de Google Maps", "Google Maps pin or link")} />
      {pinText.trim() && !pin && <small role="alert">{tr("No reconozco ese pin. Pega las coordenadas o el enlace de Google Maps.", "I can’t read that pin. Paste the coordinates or the Google Maps link.")}</small>}
      {pin && <small>{"latitude" in pin ? tr("Pin listo ✓", "Pin ready ✓") : tr("Enlace de mapa listo ✓", "Map link ready ✓")}</small>}
    </fieldset>
    <label>{tr("Dirección o referencia", "Address or landmark")}
      <input value={address} maxLength={120} onChange={e => setAddress(e.target.value)} placeholder={tr("Jr. Ancash 902, frente al parque", "Jr. Ancash 902, by the park")} /></label>
    <label>{tr("¿Qué lo hace especial?", "What makes it special?")}
      <textarea rows={3} maxLength={280} value={special} onChange={e => setSpecial(e.target.value)} /></label>
    <label>{owner ? tr("Especialidades y precios aproximados (opcional)", "Specialties and approximate prices (optional)") : tr("¿Qué recomiendas pedir o hacer? (opcional)", "What should people order or do? (optional)")}
      <input value={order} maxLength={160} onChange={e => setOrder(e.target.value)} /></label>
    {owner ? <>
      <label>{tr("Horario", "Hours")}
        <input value={hours} maxLength={120} onChange={e => setHours(e.target.value)} placeholder={tr("Lun–Sáb 9:00–20:00", "Mon–Sat 9:00–20:00")} /></label>
      <label>{tr("Redes sociales (opcional)", "Social media (optional)")}
        <input value={social} maxLength={60} onChange={e => setSocial(e.target.value)} placeholder="Instagram @milocal" /></label>
      {!socialOk && <small role="alert">{tr("Escribe solo el nombre de usuario, sin enlaces.", "Write only the username, no links.")}</small>}
      <label className="proposal-check"><input type="checkbox" checked={invites} onChange={e => setInvites(e.target.checked)} />
        {tr("Invito al equipo de I·GUIDE a conocer mi establecimiento", "I invite the I·GUIDE team to visit my business")}</label>
    </> : <div className="report-kinds" role="group" aria-label={tr("¿Lo visitaste?", "Did you visit it?")}>
      <span>{tr("¿Lo visitaste personalmente?", "Did you visit it yourself?")}</span>
      <button type="button" aria-pressed={visited === true} onClick={() => setVisited(true)}>{tr("Sí", "Yes")}</button>
      <button type="button" aria-pressed={visited === false} onClick={() => setVisited(false)}>{tr("No", "No")}</button>
    </div>}
    <label className="proposal-photo"><Camera size={18} aria-hidden />
      {photo ? photo.name : tr("Agregar una foto (opcional)", "Add a photo (optional)")}
      <input type="file" accept="image/*" onChange={e => { setPhoto(e.target.files?.[0] ?? null); setRights(false); }} /></label>
    {photo && <label className="proposal-check"><input type="checkbox" checked={rights} onChange={e => setRights(e.target.checked)} />
      {owner ? tr("Autorizo a I·GUIDE a usar esta foto en la guía y la app.", "I authorize I·GUIDE to use this photo in the guide and app.")
        : tr("La tomé yo y no muestra rostros reconocibles.", "I took it and it shows no recognizable faces.")}</label>}
    {privateText && <p role="alert">{tr("Quita teléfonos, correos y enlaces de los textos. El pin va solo en «Ubicación».", "Remove phone numbers, email and links from the text. The pin goes only in “Location”.")}</p>}
    <p className="pilot-hint">{mail ? tr("Tu correo abrirá la propuesta para I·GUIDE; al enviarla veremos tu correo.", "Your email app will open the proposal; we will see your address when you send it.")
      : whatsapp ? tr("WhatsApp abrirá la propuesta para I·GUIDE; al enviarla veremos tu número.", "WhatsApp will open the proposal; we will see your number when you send it.")
      : tr("Copia la propuesta y envíala a quien te invitó.", "Copy the proposal and send it to whoever invited you.")}
      {photo && " " + (canShareFiles ? tr("Para enviar la foto, usa «Compartir con foto».", "To send the photo, use “Share with photo”.") : tr("Adjunta la foto en el mensaje antes de enviar.", "Attach the photo to the message before sending."))}</p>
    <button type="button" className={"pilot-shortcut" + (!mail && whatsapp ? " report-whatsapp" : "")} disabled={!ready} onClick={send}>
      {mail ? <Mail size={20} /> : whatsapp ? <MessageCircle size={20} /> : <Copy size={18} />}
      {mail ? tr("Enviar por correo", "Send by email") : whatsapp ? tr("Enviar por WhatsApp", "Send on WhatsApp") : tr("Preparar propuesta", "Prepare proposal")}</button>
    <div className="report-options">
      {canShareFiles && <button type="button" className="report-copy report-share" disabled={!ready} onClick={() => void shareWithPhoto()}>
        <Share2 size={16} />{tr("Compartir con foto", "Share with photo")}</button>}
      <button type="button" className="report-copy" disabled={!ready} onClick={() => void copy()}><Copy size={16} />{tr("Copiar", "Copy")}</button>
    </div>
    {status === "copied" && <p role="status">{tr("Copiado. Pégalo en el chat o correo de I·GUIDE.", "Copied. Paste it into the I·GUIDE chat or email.")}</p>}
    {manual && <label>{tr("Selecciona y copia la propuesta", "Select and copy the proposal")}<textarea rows={6} readOnly value={manual} onFocus={e => e.target.select()} /></label>}
  </div>;
}

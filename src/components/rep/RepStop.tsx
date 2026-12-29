import { useEffect, useState } from "react";
import { Camera, Check, Eye, Magnet, MapPin, Copy, ImagePlus, MessageCircle, Send, Trash2 } from "lucide-react";
import { isUploaded, REP_STATE, type RepMark } from "../../engine/repCloud";
import ClientPitch from "./ClientPitch";
import RepQr from "./RepQr";
import ClientExtras from "../places/ClientExtras";
import PlaceGallery from "../places/PlaceGallery";
import SponsoredTag from "../places/SponsoredTag";
import type { Experience } from "../../types/experience";
import { deletePhoto, loadPhotoBlob, storePhotoBlob } from "../../engine/mediaStorage";
import { compressPhotoFile } from "../../engine/photoProcessing";
import {
  cleanPayLink, isSale, REP_TYPES, repMeters, loadPayLink, MAX_REP_PHOTOS, limaDate, missingToActivate, PAY_METHODS, promoDetail, promoIdeas, patchVisit, peruWhatsapp, PLAN_AMOUNT, REP_PLANS, REP_STATUS, savePayLink, visitText,
  type RepForm, type RepGps, type RepPlan, type RepStatus, type RepStopPlace, type RepVisit,
} from "../../engine/repVisits";

const FIELDS: [keyof RepForm, string, string][] = [
  ["name", "Nombre del local *", "text"], ["address", "Dirección *", "text"], ["hours", "Días y horario *", "text"], ["price", "Precio por persona", "text"],
  ["top", "Lo más pedido", "text"], ["whatsapp", "WhatsApp del local", "tel"], ["contact", "Quién autoriza, nombre y cargo *", "text"], ["social", "Facebook, Instagram o web", "text"], ["ruc", "RUC, solo si pide factura", "tel"],
];

/** Escucha el GPS hasta 10 segundos y se queda con la lectura más precisa. */
function readGps(): Promise<RepGps | null> {
  return new Promise(resolve => {
    if (!navigator.geolocation) { resolve(null); return; }
    let best: RepGps | null = null;
    const end = () => { navigator.geolocation.clearWatch(watch); window.clearTimeout(timer); resolve(best); };
    const timer = window.setTimeout(end, 10000);
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      if (!best || coords.accuracy < best.accuracy) best = { lat: coords.latitude, lng: coords.longitude, accuracy: Math.round(coords.accuracy) };
      if (best.accuracy <= 10) end();
    }, error => { if (error.code === error.PERMISSION_DENIED) end(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
  });
}

/** La misión del representante en un local: foto, ficha, venta, pago y activación. */
export default function RepStop({ place, listed, near, visit, rep, cloud, change, remove }: {
  /** Presente cuando la subida automática está encendida. */ cloud?: { mark?: RepMark; busy: boolean; error: string };
  place: RepStopPlace; listed?: Experience; near: string[]; remove?: () => void; visit: RepVisit; rep: string; change: (update: (visit: RepVisit) => RepVisit) => boolean;
}) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [link, setLink] = useState(loadPayLink);
  const [draft, setDraft] = useState("");
  const [locating, setLocating] = useState(false);
  const [sure, setSure] = useState(false);
  const [pitch, setPitch] = useState(false);
  const photoKey = visit.photos.join("|");

  // El aviso se retira solo: si se quedara, taparía los botones.
  useEffect(() => {
    if (!note || busy) return;
    const timer = window.setTimeout(() => setNote(""), 3500);
    return () => window.clearTimeout(timer);
  }, [note, busy]);

  useEffect(() => {
    let alive = true; const made: string[] = [];
    void Promise.all(photoKey.split("|").filter(Boolean).map(async ref => {
      const blob = await loadPhotoBlob(ref).catch(() => null);
      if (!blob) return null;
      const url = URL.createObjectURL(blob); made.push(url); return [ref, url] as const;
    })).then(list => { if (alive) setUrls(Object.fromEntries(list.filter(x => x !== null))); else made.forEach(URL.revokeObjectURL); });
    return () => { alive = false; made.forEach(URL.revokeObjectURL); };
  }, [photoKey]);

  const set = (patch: Partial<RepVisit>) => { if (!change(v => patchVisit(v, patch))) setNote("El celular no pudo guardar. Libera espacio antes de seguir."); };
  const field = (key: keyof RepForm, value: string) => change(v => patchVisit(v, { form: { ...v.form, [key]: value } }));

  async function addPhoto(file?: File) {
    if (!file || busy) return;
    setBusy(true); setNote("Guardando la foto…");
    try {
      const ref = await storePhotoBlob(await compressPhotoFile(file, 2400, 0.88));
      const ok = change(v => patchVisit(v, { photos: [...v.photos, ref].slice(0, MAX_REP_PHOTOS) }));
      setNote(ok ? "Foto guardada." : "El celular no pudo guardar la foto.");
    } catch { setNote("No se pudo leer esa foto. Prueba con otra."); }
    finally { setBusy(false); }
  }
  async function locate() {
    setLocating(true);
    const gps = await readGps();
    setLocating(false);
    if (!gps) { setNote("No encontré tu ubicación. Activa el GPS y permite la ubicación."); return; }
    set({ gps }); setNote("Ubicación guardada.");
  }
  function removePhoto(ref: string) {
    set({ photos: visit.photos.filter(p => p !== ref) });
    void deletePhoto(ref).catch(() => undefined);
  }

  const shots = visit.photos.map(ref => urls[ref]).filter(Boolean);
  const missing = missingToActivate(visit), sale = isSale(visit), wa = peruWhatsapp(visit.form.whatsapp);
  const promo = visit.form.promo.trim();
  const setPromo = (value: string) => change(v => patchVisit(v, { form: { ...v.form, promo: value, promoUntil: v.form.promoUntil || (value.trim() ? limaDate(30) : "") } }));
  const amount = visit.plan ? PLAN_AMOUNT[visit.plan] : 0;
  const moved = visit.gps && !visit.isNew && place.at ? Math.round(repMeters(place.at, [visit.gps.lat, visit.gps.lng])) : null;
  const preview = { experienceId: place.experienceId, slug: place.slug, type: "restaurant", city: "Huancayo", isActive: true, tags: [], description: "", image: "", coverImage: "", ...listed, title: visit.form.name || place.title, whatsapp: wa || undefined, listingStatus: sale || promo ? "sponsored" : undefined,
    monthlyOffer: promo ? { kind: "promo", title: promo, detail: promoDetail(visit.form), until: visit.form.promoUntil } : undefined,
    ...(shots[0] && { image: shots[0], coverImage: shots[0] }), coverAspectRatio: "16 / 9", gallery: shots.slice(1) } as unknown as Experience;

  async function copy() {
    try { await navigator.clipboard.writeText(visitText(place, visit, rep)); setNote("Ficha copiada."); } catch { setNote("Este navegador no deja copiar."); }
  }
  async function send() {
    const text = visitText(place, visit, rep);
    const blobs = await Promise.all(visit.photos.map(ref => loadPhotoBlob(ref).catch(() => null)));
    const files = blobs.flatMap((b, i) => b ? [new File([b], `${place.slug}-${i + 1}.jpg`, { type: "image/jpeg" })] : []);
    try {
      if (files.length !== visit.photos.length) { setNote("Falta una foto en este celular. Tómala otra vez."); return; }
      if (!navigator.canShare?.({ files })) { await copy(); setNote("Este navegador no envía fotos. Copié la ficha: manda las fotos aparte."); return; }
      await navigator.share({ text, files });
      set({ sentAt: new Date().toISOString() }); setNote("Enviado para publicar.");
    } catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) setNote("No se pudo enviar. Prueba con «Copiar ficha»."); }
  }

  const up = cloud ? isUploaded(visit, cloud.mark) : false, mark = cloud?.mark;
  return <div className="rep-stop">
    {mark && (mark.state === "fix" || mark.state === "rejected") && mark.reason && <p className="rep-warn" role="status"><strong>{REP_STATE[mark.state]}:</strong> {mark.reason}</p>}
    <button type="button" className="rep-main" onClick={() => setPitch(true)}><Eye size={20} aria-hidden="true" />Mostrar al cliente</button>
    {pitch && <ClientPitch place={preview} promo={promo} amount={amount} close={() => setPitch(false)} />}
    <section className="rep-card"><h2>1. Foto</h2>
      <p>Celular echado, letrero o plato al centro y sin caras de clientes.</p>
      {visit.photos.length > 0 && <ul className="rep-photos">{visit.photos.map((ref, i) => <li key={ref}>
        {urls[ref] ? <img src={urls[ref]} alt={`Foto ${i + 1}`} /> : <span>…</span>}
        <button type="button" onClick={() => removePhoto(ref)} aria-label={`Quitar foto ${i + 1}`}><Trash2 size={18} /></button></li>)}</ul>}
      {mark && visit.photos.map((ref, i) => mark.notes[ref] && <p key={ref} className="rep-lack">Foto {i + 1}: {mark.notes[ref]}. Quítala y toma otra.</p>)}
      {visit.photos.length < MAX_REP_PHOTOS && <div className="rep-two">
        <label className="rep-main"><Camera size={20} aria-hidden="true" />Tomar foto<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={e => { void addPhoto(e.target.files?.[0]); e.target.value = ""; }} /></label>
        <label className="rep-second"><ImagePlus size={20} aria-hidden="true" />Elegir<input type="file" accept="image/*" disabled={busy} onChange={e => { void addPhoto(e.target.files?.[0]); e.target.value = ""; }} /></label>
      </div>}
      <label className="rep-check"><input type="checkbox" checked={visit.consent} onChange={e => set({ consent: e.target.checked })} />El local autoriza usar sus fotos en I·GUIDE</label>
    </section>

    <section className="rep-card"><h2>2. Ficha del local</h2>
      {near.length > 0 && <p>Muy cerca ya tenemos: {near.join(", ")}. Revisa que no sea el mismo.</p>}
      {visit.isNew && <fieldset className="rep-chips"><legend>Tipo de local *</legend>{REP_TYPES.map(t => <button key={t} type="button" aria-pressed={visit.form.type === t} onClick={() => field("type", t)}>{t}</button>)}</fieldset>}
      <div className="rep-gps"><strong>Ubicación GPS{visit.isNew && " *"}</strong>
        <p>{visit.gps ? `Guardada con ±${visit.gps.accuracy} m.${visit.gps.accuracy > 25 ? " Es poco exacta: párate en la puerta, al aire libre, y repite." : ""}${moved !== null && moved > 30 ? ` Está a ${moved} m del punto de la app.` : ""}`
          : visit.isNew ? "Párate en la puerta del local y guárdala." : "Ya está en la app. Guárdala solo si el punto no coincide con la puerta."}</p>
        <button type="button" className={visit.isNew && !visit.gps ? "rep-main" : "rep-second"} disabled={locating} onClick={() => void locate()}><MapPin size={20} aria-hidden="true" />{locating ? "Buscando el punto exacto…" : visit.gps ? "Repetir ubicación" : "Guardar ubicación aquí"}</button>
      </div>
      {FIELDS.map(([key, label, type]) => <label key={key} className="rep-field">{label}
        <input type={type} maxLength={300} value={visit.form[key]} autoComplete="off" onChange={e => field(key, e.target.value)} /></label>)}
      <fieldset className="rep-chips"><legend>¿Abre feriados? *</legend>{["Sí", "No", "Algunos"].map(o => <button key={o} type="button" aria-pressed={visit.form.holidays === o} onClick={() => field("holidays", o)}>{o}</button>)}</fieldset>
    </section>

    <section className="rep-card rep-promo"><h2><Magnet size={22} aria-hidden="true" />3. Tu imán de clientes</h2>
      <p><strong>«Di que vienes de I·GUIDE y recibe algo».</strong> Un regalo pequeño trae gente nueva, y usted ve quién llegó por la app.</p>
      <fieldset className="rep-chips"><legend>¿Qué le regalaría?</legend>{promoIdeas(visit.form.type || listed?.type || "").map(idea => <button key={idea} type="button" aria-pressed={visit.form.promo === idea} onClick={() => setPromo(visit.form.promo === idea ? "" : idea)}>{idea}</button>)}</fieldset>
      <label className="rep-field">O escríbala a su manera<input maxLength={70} value={visit.form.promo} autoComplete="off" onChange={e => setPromo(e.target.value)} /></label>
      {promo && <>
        <fieldset className="rep-chips"><legend>Condiciones</legend>{["De 3 a 6 p. m.", "De lunes a jueves", "Uno por mesa"].map(t => <button key={t} type="button" aria-pressed={visit.form.promoTerms === t} onClick={() => field("promoTerms", visit.form.promoTerms === t ? "" : t)}>{t}</button>)}</fieldset>
        <label className="rep-field">Otra condición<input maxLength={120} value={visit.form.promoTerms} autoComplete="off" onChange={e => field("promoTerms", e.target.value)} /></label>
        <label className="rep-field">Válida hasta<input type="date" min={limaDate(0)} value={visit.form.promoUntil} onChange={e => field("promoUntil", e.target.value)} /></label>
        <p>Consejo: haz una rayita en un papel por cada persona que la pida. Así sabrás cuántos llegaron.</p>
      </>}
    </section>

    {(shots.length > 0 || promo) && <section className="rep-card"><h2>4. Así se verá</h2>
      <p>{promo && !sale ? "Enséñaselo al dueño: así queda con un plan. Gratis sale sin promoción ni WhatsApp." : "Enséñaselo al dueño."}</p>
      <div className="rep-preview"><SponsoredTag place={preview} /><h3>{preview.title}</h3><PlaceGallery place={preview} /><ClientExtras place={preview} /></div>
    </section>}

    <section className="rep-card"><h2>5. Venta</h2>
      <fieldset className="rep-chips"><legend>Resultado</legend>{(Object.keys(REP_STATUS) as RepStatus[]).map(s => <button key={s} type="button" aria-pressed={visit.status === s} onClick={() => set({ status: s })}>{REP_STATUS[s]}</button>)}</fieldset>
      <fieldset className="rep-chips"><legend>Plan por trimestre, con IGV</legend>{(Object.keys(REP_PLANS) as RepPlan[]).map(p => <button key={p} type="button" disabled={Boolean(visit.paidAt)} aria-pressed={visit.plan === p} onClick={() => set({ plan: p })}>{REP_PLANS[p]}</button>)}</fieldset>
      {visit.status === "closed" && !sale && <p role="status">Para contar la venta, elige un plan de pago.</p>}
      <label className="rep-field">Próximo paso<input value={visit.next} maxLength={200} placeholder="Ejemplo: volver con el dueño" onChange={e => set({ next: e.target.value })} /></label>
      <label className="rep-field">Fecha<input type="date" value={visit.nextDate} onChange={e => set({ nextDate: e.target.value })} /></label>
    </section>

    {amount > 0 && <section className="rep-card"><h2>6. Pago · S/ {amount}</h2>
      {visit.paidAt ? <>
        <p className="rep-ok"><Check size={20} aria-hidden="true" />Pago confirmado: S/ {visit.paidAmount} por {visit.payMethod}{visit.payRef && `, operación ${visit.payRef}`}</p>
        <button type="button" className="rep-second" onClick={() => set({ paidAt: "", paidAmount: 0 })}>Anular confirmación</button>
      </> : <>
        {link ? <>
          <RepQr link={link} alt="QR del link de pago" />
          <p>El cliente lo escanea y paga <strong>S/ {amount}</strong>.</p>
          {wa && <a className="rep-second" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hola, soy ${rep} de I·GUIDE. Este es el link para pagar tu plan trimestral de S/ ${amount}: ${link}`)}`}><MessageCircle size={20} aria-hidden="true" />Enviar link por WhatsApp</a>}
          <button type="button" className="rep-text" onClick={() => { savePayLink(""); setDraft(link); setLink(""); }}>Cambiar mi link de pago</button>
        </> : <form onSubmit={e => { e.preventDefault(); const clean = cleanPayLink(draft); if (clean && savePayLink(clean)) { setLink(clean); setNote("Link guardado para todos los locales."); } else setNote("Pega un link completo que empiece con https://"); }}>
          <label className="rep-field">Mi link de pago (se escribe una sola vez)<input type="url" inputMode="url" placeholder="https://…" value={draft} onChange={e => setDraft(e.target.value)} /></label>
          <button type="submit" className="rep-second">Guardar link</button>
        </form>}
        <fieldset className="rep-chips"><legend>¿Cómo pagó?</legend>{PAY_METHODS.map(m => <button key={m} type="button" aria-pressed={visit.payMethod === m} onClick={() => set({ payMethod: m })}>{m}</button>)}</fieldset>
        <label className="rep-field">Número de operación<input inputMode="numeric" maxLength={40} autoComplete="off" value={visit.payRef} onChange={e => set({ payRef: e.target.value })} /></label>
        <p>Confirma solo cuando veas el dinero en tu cuenta o en tu mano. No anotes tarjetas ni claves.</p>
        <button type="button" className="rep-main" disabled={!visit.payMethod} onClick={() => set({ paidAt: new Date().toISOString(), paidAmount: amount, status: "closed" })}><Check size={20} aria-hidden="true" />Confirmar pago recibido</button>
      </>}
    </section>}

    <section className={"rep-card rep-activate" + (visit.activatedAt ? " is-on" : "")}><h2>{amount > 0 ? "7" : "6"}. Activar cliente</h2>
      {visit.activatedAt ? <>
        <p className="rep-ok"><Check size={20} aria-hidden="true" />Cliente activado</p>
        {cloud ? <p role="status">{up ? `Subido. ${mark!.state === "approved" ? "Aprobado: listo para publicar." : mark!.state === "review" ? "El administrador lo revisará." : "Corrige lo que se pide arriba."}` : cloud.busy ? "Subiendo…" : cloud.error || "Subirá solo en unos segundos."}</p> : <>
        <p>{visit.sentAt ? "Enviado para publicar. Aparecerá en I·GUIDE cuando se apruebe." : "Falta un paso: envíalo para que aparezca en I·GUIDE."}</p>
        <button type="button" className="rep-main" onClick={() => void send()}><Send size={20} aria-hidden="true" />{visit.sentAt ? "Enviar otra vez" : "Enviar para publicar"}</button>
        </>}
      </> : <>
        {missing.length > 0 && <p>Falta: {missing.join(", ")}.</p>}
        <button type="button" className="rep-main" disabled={missing.length > 0} onClick={() => set({ activatedAt: new Date().toISOString(), ...(visit.status === "pending" ? { status: "visited" as const } : {}) })}><Check size={20} aria-hidden="true" />Activar cliente</button>
      </>}
      <button type="button" className="rep-second" onClick={() => void copy()}><Copy size={18} aria-hidden="true" />Copiar ficha</button>
      {remove && !visit.paidAt && <button type="button" className="rep-text" onClick={() => { if (sure) { visit.photos.forEach(ref => void deletePhoto(ref).catch(() => undefined)); remove(); } else setSure(true); }}>{sure ? "Toca otra vez para borrarlo con sus fotos" : "Quitar esta parada"}</button>}
    </section>
    {note && <p className="rep-note" role="status">{note}</p>}
  </div>;
}

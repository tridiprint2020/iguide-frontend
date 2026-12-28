import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MapPinPlus, Navigation, Share2 } from "lucide-react";
import RepMap from "../components/rep/RepMap";
import RepStop from "../components/rep/RepStop";
import { catalog } from "../data/catalog";
import { repRoute } from "../data/repRoutes";
import { loadUserProfile } from "../data/user";
import { dayText, extendTrack, isNewId, loadExtras, loadTrack, loadVisits, newVisit, REP_STATUS, repMeters, repStats, saveExtras, saveTrack, saveVisits, withExtras, type RepPlace, type RepPoint, type RepStopPlace, type RepVisit, type RepVisits } from "../engine/repVisits";
import "./RepRoute.css";

const listed = new Map(catalog.map(p => [p.experienceId, p]));
const routeIds = repRoute.stops.filter(id => listed.has(id));
const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function toStop(id: string, visits: RepVisits): RepStopPlace {
  const p = listed.get(id), v = visits[id], gps = v?.gps;
  if (p) return { ...(p as RepPlace), slug: p.slug, at: [p.latitude, p.longitude] };
  const title = v?.form.name.trim() || "Local nuevo";
  return { experienceId: id, title, slug: slugify(title) || "local-nuevo", at: gps ? [gps.lat, gps.lng] : null };
}

/** Modo Representante: la ruta de ventas dentro de I·GUIDE. Herramienta interna, no existe en producción. */
export default function RepRoute() {
  const { id } = useParams(), navigate = useNavigate();
  const [visits, setVisits] = useState(loadVisits);
  const latest = useRef(visits);
  const [extras, setExtras] = useState(loadExtras);
  const stops = useMemo(() => withExtras(routeIds, extras).map(id => toStop(id, visits)), [extras, visits]);
  const [walking, setWalking] = useState(false);
  const [fix, setFix] = useState<{ point: RepPoint; accuracy: number } | null>(null);
  const [gpsError, setGpsError] = useState(false);
  const [track, setTrack] = useState(loadTrack);
  const [note, setNote] = useState("");
  const rep = loadUserProfile().name?.trim() || "Representante";
  const place = stops.find(p => p.experienceId === id);

  useEffect(() => { document.title = "Representante · I·GUIDE"; window.scrollTo(0, 0); }, [id]);
  useEffect(() => {
    if (!walking) return;
    let first = true;
    const back = () => { if (!document.hidden) first = true; };
    document.addEventListener("visibilitychange", back);
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      const point: RepPoint = [coords.latitude, coords.longitude], wasFirst = first;
      first = false; setGpsError(false); setFix({ point, accuracy: coords.accuracy });
      setTrack(old => { const next = extendTrack(old, point, coords.accuracy, wasFirst); if (next !== old) saveTrack(next); return next; });
    }, () => setGpsError(true), { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 });
    return () => { navigator.geolocation.clearWatch(watch); document.removeEventListener("visibilitychange", back); };
  }, [walking]);

  function change(target: RepStopPlace, update: (visit: RepVisit) => RepVisit) {
    const next = { ...latest.current, [target.experienceId]: update(latest.current[target.experienceId] ?? newVisit(target)) };
    latest.current = next; setVisits(next);
    return saveVisits(next);
  }
  function addStop() {
    const newId = `NUEVO-${Date.now().toString(36)}`;
    const before = routeIds.find(r => (latest.current[r]?.status ?? "pending") === "pending") ?? "";
    const list = [...extras, { id: newId, before }];
    // Si el GPS ya está listo se guarda solo; se puede repetir en la puerta.
    const gps = fix && fix.accuracy <= 25 ? { lat: fix.point[0], lng: fix.point[1], accuracy: Math.round(fix.accuracy) } : null;
    if (!saveExtras(list) || !change({ experienceId: newId, title: "", slug: "", at: null }, v => ({ ...v, gps }))) { setNote("El celular no pudo guardar la parada."); return; }
    setExtras(list); navigate(`/representante/${newId}`);
  }
  function removeStop(target: string) {
    const list = extras.filter(e => e.id !== target), next = { ...latest.current };
    delete next[target]; latest.current = next; setVisits(next); setExtras(list); saveExtras(list); saveVisits(next); navigate("/representante", { replace: true });
  }
  function start() { if (!navigator.geolocation) { setGpsError(true); return; } setWalking(true); }

  const stats = repStats(stops.map(p => p.experienceId), visits);
  const next = stops.find(p => (visits[p.experienceId]?.status ?? "pending") === "pending");
  const metersTo = (p: RepStopPlace) => fix && p.at ? Math.round(repMeters(fix.point, p.at)) : null;
  const far = (p: RepStopPlace) => { const m = metersTo(p); return m === null ? "" : m <= 30 + Math.min(fix?.accuracy ?? 0, 40) ? "¡Llegaste!" : m < 1000 ? `a ${m} m` : `a ${(m / 1000).toFixed(1)} km`; };
  const add = <button type="button" className="rep-second" onClick={addStop}><MapPinPlus size={20} aria-hidden="true" />Agregar parada aquí</button>;
  const map = <RepMap key={`mapa-${place?.experienceId ?? "ruta"}`} stops={stops} visits={visits} nextId={next?.experienceId} me={fix?.point ?? null} track={track} focus={place} onOpen={to => navigate(`/representante/${to}`)} />;
  const gps = !walking ? <button type="button" className="rep-main" onClick={start}><Navigation size={20} aria-hidden="true" />{track.length ? "Continuar ruta" : "Iniciar ruta"}</button>
    : gpsError ? <p role="alert">No encuentro tu ubicación. Activa el GPS y permite la ubicación.</p> : !fix ? <p role="status">Buscando tu ubicación…</p> : null;

  async function shareDay() {
    const text = dayText(stops, visits, rep);
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setNote("Resumen copiado."); } }
    catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) setNote("No se pudo compartir."); }
  }

  if (place) {
    const n = stops.indexOf(place), after = stops[n + 1], opening = place.openingHours, isNew = isNewId(place.experienceId);
    const near = isNew && place.at ? catalog.filter(p => p.isActive !== false && repMeters(place.at!, [p.latitude, p.longitude]) <= 25).map(p => p.title).slice(0, 3) : [];
    return <main className="rep">
      <nav className="rep-top"><Link to="/representante"><ArrowLeft size={18} aria-hidden="true" />Mi ruta</Link><span>Parada {n + 1} de {stops.length}</span></nav>
      <h1>{place.title}</h1>
      <p className="rep-where">{[place.address, opening && `abre ${opening.replace("-", " a ")}`, far(place)].filter(Boolean).join(" · ")}</p>
      {map}{gps}
      <RepStop key={place.experienceId} place={place} listed={listed.get(place.experienceId)} near={near} remove={isNew ? () => removeStop(place.experienceId) : undefined} visit={visits[place.experienceId] ?? newVisit(place)} rep={rep} change={update => change(place, update)} />
      {add}
      {after ? <Link className="rep-main" to={`/representante/${after.experienceId}`}>Siguiente: {after.title}</Link> : <Link className="rep-main" to="/representante">Ver el resumen de mi ruta</Link>}
    </main>;
  }

  return <main className="rep">
    <nav className="rep-top"><Link to="/perfil"><ArrowLeft size={18} aria-hidden="true" />Perfil</Link><span>Representante</span></nav>
    <h1>{repRoute.title}</h1>
    <p className="rep-where">{stops.length} locales · {repRoute.plan}</p>
    <dl className="rep-stats">
      <div><dt>Visitados</dt><dd>{stats.visited}/{stats.total}</dd></div><div><dt>Interesados</dt><dd>{stats.interested}</dd></div><div><dt>Cerrados</dt><dd>{stats.closed}</dd></div>
      <div><dt>Vendido</dt><dd>S/ {stats.sold}</dd></div><div><dt>Cobrado</dt><dd>S/ {stats.paid}</dd></div><div><dt>Activados</dt><dd>{stats.active}</dd></div>
    </dl>
    {map}{gps}
    {next ? <Link className="rep-next" to={`/representante/${next.experienceId}`}><small>Tu siguiente misión {far(next)}</small><strong>{stops.indexOf(next) + 1}. {next.title}</strong></Link>
      : <p className="rep-ok" role="status">¡Ruta completa!</p>}
    {add}
    <ol className="rep-list">{stops.map((p, i) => { const v = visits[p.experienceId], s = v?.status ?? "pending"; return <li key={p.experienceId}><Link to={`/representante/${p.experienceId}`}>
      <span className={`rep-pin is-${s}`}>{i + 1}</span><span><strong>{p.title}</strong><small>{isNewId(p.experienceId) ? "Nuevo · " : ""}{REP_STATUS[s]}{v?.paidAt ? " · Pagado" : ""}{v?.activatedAt ? (v.sentAt ? " · Enviado" : " · Falta enviar") : ""}</small></span><em>{far(p)}</em></Link></li>; })}</ol>
    <button type="button" className="rep-second" onClick={() => void shareDay()}><Share2 size={18} aria-hidden="true" />Compartir resumen del día</button>
    {note && <p role="status">{note}</p>}
    <p className="rep-small">Todo queda guardado solo en este celular. Envía cada cliente antes de borrar los datos del navegador. La línea une las paradas en orden; camina siempre por la vereda y las calles.</p>
  </main>;
}

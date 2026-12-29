import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, RefreshCw, UserPlus, X } from "lucide-react";
import { REP_STATE, repCall, type RepPerson, type RepState, type ReviewPhoto, type ReviewVisit } from "../../engine/repCloud";
import { missingToActivate, newVisit, REP_PLANS, REP_STATUS, visitText } from "../../engine/repVisits";

const TABS: RepState[] = ["review", "fix", "approved", "rejected"];
const REASONS = { visit: ["Falta un dato", "Dirección dudosa", "Falta permiso", "No va con I·GUIDE"], photo: ["Foto movida", "Salen personas", "No se ve el letrero", "Inclinada"] };
type Ask = { visit: ReviewVisit; photo?: ReviewPhoto; state: RepState };

/** Bandeja del administrador: qué va, qué no y por qué. Aprobar no publica: deja listo para publicar. */
export default function RepReview({ token }: { token: string }) {
  const [data, setData] = useState<{ visits: ReviewVisit[]; people: RepPerson[] } | null>(null);
  const [tab, setTab] = useState<RepState>("review");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [reason, setReason] = useState("");
  const [name, setName] = useState("");
  const [invite, setInvite] = useState<{ code: string; name: string } | null>(null);
  const [sure, setSure] = useState("");

  const load = useCallback(async () => { const d = await repCall<{ visits: ReviewVisit[]; people: RepPerson[] }>("list", {}, token);
    // Completa lo que falte en fichas de versiones anteriores para que la pantalla nunca se caiga.
    return { ...d, visits: d.visits.map(v => { const base = newVisit({ experienceId: v.local_id, title: v.title }); return { ...v, data: { ...base, ...v.data, form: { ...base.form, ...v.data.form } } }; }) }; }, [token]);
  const message = (e: unknown) => setError(e instanceof Error ? e.message : "No se pudo completar.");
  useEffect(() => { let alive = true; load().then(d => { if (alive) setData(d); }, e => { if (alive) message(e); }); return () => { alive = false; }; }, [load]);
  async function run(action: string, body: unknown) {
    setBusy(true); setError("");
    try { const r = await repCall<{ code: string; name: string }>(action, body, token); setData(await load()); return r; }
    catch (e) { message(e); if (action === "decide") await load().then(setData, () => undefined); return null; }
    finally { setBusy(false); }
  }
  const decide = async (a: Ask, why = "") => { const done = await run("decide", a.photo ? { photo: a.photo.id, state: a.state, reason: why } : { person: a.visit.person_id, local: a.visit.local_id, seen: a.visit.updated_at, state: a.state, reason: why }); if (done) { setAsk(null); setReason(""); } };
  const same = (a: Ask | null, v: ReviewVisit, p?: ReviewPhoto) => a?.visit.person_id === v.person_id && a.visit.local_id === v.local_id && a.photo?.id === p?.id;
  const form = (a: Ask) => <form className="rep-why" onSubmit={e => { e.preventDefault(); void decide(a, reason); }}>
    <fieldset className="rep-chips"><legend>¿Por qué?</legend>{REASONS[a.photo ? "photo" : "visit"].map(r => <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)}>{r}</button>)}</fieldset>
    <label className="rep-field">Motivo para el representante<input value={reason} maxLength={400} onChange={e => setReason(e.target.value)} /></label>
    <div className="rep-two"><button type="submit" className="rep-main" disabled={busy || reason.trim().length < 3}>Guardar decisión</button><button type="button" className="rep-second" onClick={() => setAsk(null)}>Cancelar</button></div>
  </form>;
  const open = (a: Ask) => { setAsk(a); setReason(""); };
  const shown = data?.visits.filter(v => v.state === tab) ?? [];

  return <main className="rep">
    <nav className="rep-top"><Link to="/representante"><ArrowLeft size={18} aria-hidden="true" />Mi ruta</Link><button type="button" className="rep-text" disabled={busy} onClick={() => { setError(""); load().then(setData, message); }}><RefreshCw size={16} aria-hidden="true" /> Actualizar</button></nav>
    <h1>Revisar locales</h1>
    <p className="rep-where">Aprobar deja el local listo. Nada se publica solo.</p>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Cargando…</p>}
    {data && <>
      <div className="rep-chips" role="group" aria-label="Estado">{TABS.map(t => <button key={t} type="button" aria-pressed={tab === t} onClick={() => { setTab(t); setAsk(null); }}>{REP_STATE[t]} ({data.visits.filter(v => v.state === t).length})</button>)}</div>
      {!shown.length && <p>No hay locales aquí.</p>}
      {shown.map(v => { const f = v.data.form, missing = missingToActivate(v.data), rows = visitText({ experienceId: v.local_id, title: v.title }, v.data, v.rep).split("\n").slice(1).map(l => { const i = l.indexOf(": "); return i < 0 ? ["", ""] : [l.slice(0, i), l.slice(i + 2)]; }).filter(([k, x]) => x && !["Local", "Fotos", "Resultado", "Plan"].includes(k));
        return <section key={v.person_id + v.local_id} className="rep-card"><h2>{f.name || v.title}</h2>
          <p><strong>{REP_STATUS[v.data.status]}</strong>{v.data.plan && ` · ${REP_PLANS[v.data.plan]}`} · {v.rep}</p>
          {v.reason && <p><strong>Motivo:</strong> {v.reason}</p>}
          {missing.length > 0 && <p className="rep-lack">Falta: {missing.join(", ")}.</p>}
          <ul className="rep-shots">{v.photos.map((p, i) => <li key={p.id} className={`is-${p.state}`}>
            <a href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt={`Foto ${i + 1} de ${f.name || v.title}`} loading="lazy" /></a>
            <p>{p.state === "review" ? "Foto por revisar" : p.state === "approved" ? "Foto aprobada" : `Foto rechazada: ${p.reason}`}</p>
            {same(ask, v, p) ? form(ask!) : <div className="rep-two"><button type="button" className="rep-second" disabled={busy || p.state === "approved"} onClick={() => void decide({ visit: v, photo: p, state: "approved" })}><Check size={18} aria-hidden="true" />Sirve</button>
              <button type="button" className="rep-second" disabled={busy} onClick={() => open({ visit: v, photo: p, state: "rejected" })}><X size={18} aria-hidden="true" />No sirve</button></div>}
          </li>)}</ul>
          <details><summary>Ver todos los datos</summary><dl className="rep-data">{rows.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl></details>
          {same(ask, v) ? form(ask!) : <>
            {v.state !== "approved" && <button type="button" className="rep-main" disabled={busy} onClick={() => void decide({ visit: v, state: "approved" })}><Check size={20} aria-hidden="true" />Aprobar</button>}
            <div className="rep-two">{v.state !== "fix" && <button type="button" className="rep-second" disabled={busy} onClick={() => open({ visit: v, state: "fix" })}>Corregir</button>}{v.state !== "rejected" && <button type="button" className="rep-second" disabled={busy} onClick={() => open({ visit: v, state: "rejected" })}>Rechazar</button>}</div>
          </>}
        </section>; })}
      <section className="rep-card"><h2>Mi equipo</h2>
        <ul className="rep-team">{data.people.filter(p => p.active).map(p => <li key={p.id}><strong>{p.name}</strong> · {p.role === "admin" ? "Administrador" : "Representante"}
          <div className="rep-two"><button type="button" className="rep-second" disabled={busy} onClick={() => void run("invite", { person: p.id }).then(r => { if (r) setInvite(r); })}>Código nuevo</button>
            {!p.me && <button type="button" className="rep-text" disabled={busy} onClick={() => { if (sure === p.id) { setSure(""); void run("revoke", { person: p.id }); } else setSure(p.id); }}>{sure === p.id ? "Toca otra vez para confirmar" : "Quitar acceso"}</button>}</div></li>)}</ul>
        <form onSubmit={e => { e.preventDefault(); void run("invite", { name }).then(r => { if (r) { setInvite(r); setName(""); } }); }}>
          <label className="rep-field">Representante nuevo<input value={name} maxLength={60} placeholder="Nombre" onChange={e => setName(e.target.value)} /></label>
          <button type="submit" className="rep-second" disabled={busy || name.trim().length < 2}><UserPlus size={20} aria-hidden="true" />Crear su código</button>
        </form>
        {invite && <p role="status">Código para {invite.name}: <strong className="rep-code">{invite.code}</strong>. Sirve una sola vez y vence en 48 horas.</p>}
      </section>
    </>}
  </main>;
}

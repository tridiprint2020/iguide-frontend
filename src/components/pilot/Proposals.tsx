import { useMemo, useState } from "react";
import { ClipboardPaste, Copy, MapPin, Trash2 } from "lucide-react";
import { groupProposals, parseProposals, proposalCategories, proposalStages, type Proposal } from "../../engine/placeProposals";

// Solo en la PC del Fundador: lo pegado y sus decisiones se guardan en este navegador.
const STORE = "iguide.proposals.v1";
const decisions = { pendiente: "Pendiente", info: "Pedir información", visita: "Programar visita", aprobado: "Aprobado", descartado: "Descartado" } as const;
type Decision = keyof typeof decisions;
type Saved = { proposals: Proposal[]; decisions: Record<string, Decision> };

function load(): Saved {
  try { const v = JSON.parse(localStorage.getItem(STORE) ?? ""); if (Array.isArray(v?.proposals)) return { proposals: v.proposals, decisions: v.decisions ?? {} }; } catch { /* vacío */ }
  return { proposals: [], decisions: {} };
}

export default function Proposals() {
  const [saved, setSaved] = useState<Saved>(load);
  const [raw, paste] = useState("");
  const [info, notify] = useState("");
  const groups = useMemo(() => groupProposals(saved.proposals), [saved.proposals]);
  const keep = (next: Saved) => { setSaved(next); try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { notify("No se pudo guardar en este navegador."); } };

  function add() {
    const found = parseProposals(raw);
    if (!found.length) { notify("No encontré propuestas. Pega el texto completo, desde «I·GUIDE» hasta el código #LP."); return; }
    const known = new Set(saved.proposals.map(p => p.code));
    const fresh = found.filter(p => !known.has(p.code));
    keep({ ...saved, proposals: [...saved.proposals, ...fresh] });
    paste("");
    notify(fresh.length + " nueva(s) · " + (found.length - fresh.length) + " ya estaba(n).");
  }
  function decide(name: string, d: Decision) { keep({ ...saved, decisions: { ...saved.decisions, [name]: d } }); }
  function forget(name: string) {
    const group = groups.find(g => g.name === name);
    if (!group || !confirm("¿Quitar «" + name + "» y sus " + group.proposals.length + " propuesta(s) de esta bandeja?")) return;
    const codes = new Set(group.proposals.map(p => p.code));
    const rest = { ...saved.decisions }; delete rest[name];
    keep({ proposals: saved.proposals.filter(p => !codes.has(p.code)), decisions: rest });
  }
  async function copyApproved() {
    const approved = groups.filter(g => saved.decisions[g.name] === "aprobado");
    const text = approved.map(g => {
      const p = g.proposals.find(x => x.kind === "local") ?? g.proposals[0];
      return ["Aprobado: " + g.name, "Categoría: " + proposalCategories[p.category][0],
        p.latitude !== undefined ? "Pin: " + p.latitude + ", " + p.longitude : p.mapLink ? "Mapa: " + p.mapLink : "",
        p.address ? "Dirección: " + p.address : "", "Especial: " + p.special, p.order ? "Recomienda: " + p.order : "",
        p.hours ? "Horario: " + p.hours : "", "Recomendaciones: " + g.recommendations + (g.invited ? " · invitó a conocerlo" : ""),
        "Fotos recibidas: " + g.photos].filter(Boolean).join("\n");
    }).join("\n\n");
    try { await navigator.clipboard.writeText(text); notify("Copiado. Pégalo en el chat con Claude para crear las fichas."); }
    catch { notify("No pude copiar. Selecciona el texto a mano."); }
  }

  return <div className="studio-inbox">
    <p>Lo que la comunidad y los dueños proponen desde «Opinar». Nada se publica sin tu aprobación.
      Reglas iniciales: 1 se registra · 3 entra a evaluación · 5 revisión prioritaria · 10 aprobable sin visita. La del dueño no suma.</p>
    <details className="import-box" open={!saved.proposals.length}>
      <summary><ClipboardPaste size={19} />Pegar propuestas del correo o WhatsApp</summary>
      <p>Puedes pegar varias seguidas. Las fotos llegan adjuntas en el mensaje: guárdalas aparte.</p>
      <label>Propuestas
        <textarea rows={5} maxLength={20000} placeholder="I·GUIDE 2.0-… · Lugar propuesto · ES" value={raw} onChange={e => paste(e.target.value)} />
      </label>
      <button type="button" disabled={!raw.trim()} onClick={add}>Agregar a la bandeja</button>
    </details>
    {info && <p role="status">{info}</p>}
    {!!groups.length && <div className="studio-tools">
      <span>{groups.length} lugar(es) · {saved.proposals.length} propuesta(s)</span>
      <button type="button" className="subtle" disabled={!groups.some(g => saved.decisions[g.name] === "aprobado")} onClick={() => void copyApproved()}>
        <Copy size={16} />Copiar aprobados para Claude</button>
    </div>}
    {groups.map(g => {
      const first = g.proposals.find(p => p.latitude !== undefined);
      return <section className={"ticket ticket-" + (saved.decisions[g.name] === "aprobado" ? "done" : saved.decisions[g.name] && saved.decisions[g.name] !== "pendiente" ? "working" : "new")} key={g.name}>
        <div className="ticket-main">
          <small>{proposalStages[g.stage]} · {g.recommendations} recomendación(es){g.fromOwner ? " · ficha del dueño" : ""}{g.invited ? " · te invita" : ""} · {g.photos} foto(s)</small>
          <h2>{g.name}</h2>
          {g.needsLocation && <p role="alert">Falta un pin: pide la ubicación antes de aprobar.</p>}
          {!g.photos && <p role="alert">Llegó sin foto: pídela antes de evaluar.</p>}
          <details><summary>Ver {g.proposals.length} propuesta(s)</summary>
            {g.proposals.map(p => <p key={p.code}>
              <b>#LP-{p.code.toUpperCase()}</b> · {p.kind === "local" ? "Dueño" : p.visited ? "Lo visitó" : "No lo visitó"} · {proposalCategories[p.category][0]}<br />
              {p.special}{p.order ? " · Recomienda: " + p.order : ""}{p.address ? " · " + p.address : ""}{p.hours ? " · " + p.hours : ""}{p.social ? " · " + p.social : ""}
            </p>)}
          </details>
        </div>
        <div className="ticket-buttons">
          <select aria-label={"Decisión sobre " + g.name} value={saved.decisions[g.name] ?? "pendiente"} onChange={e => decide(g.name, e.target.value as Decision)}>
            {(Object.keys(decisions) as Decision[]).map(d => <option key={d} value={d}>{decisions[d]}</option>)}
          </select>
          {first && <a className="subtle" href={"https://www.google.com/maps/search/?api=1&query=" + first.latitude + "," + first.longitude} target="_blank" rel="noreferrer"><MapPin size={16} />Mapa</a>}
          <button type="button" className="subtle" onClick={() => forget(g.name)}><Trash2 size={16} />Quitar</button>
        </div>
      </section>;
    })}
  </div>;
}

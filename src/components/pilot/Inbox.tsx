import { inboxBody } from "./results";
import {useState} from "react";
import {ClipboardPaste, Download, FilePenLine, Inbox as Tray, RefreshCw} from "lucide-react";
import {hasPrivateDetails} from "../../../server/privacy.mjs";
import {getExperienceById} from "../../repository/catalogRepository";
import {kinds,parseReportText,phases,reportScreen,type Ticket} from "./reportScreen";
import {downloadJson,normalize,owner,shortCode} from "./owner";

const filters={all:"Todos",...phases};
const names={new:"Nuevo",working:"En revisión",done:"Resuelto"};
const keys=Object.keys(filters) as (keyof typeof filters)[];
const date=new Intl.DateTimeFormat("es-PE",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"America/Lima"});
const listing=(t:Ticket)=>t.place?getExperienceById(t.place):undefined;
type Props={
  focus?:{screen:string;version:string}; clearFocus:()=>void; token:string; items:Ticket[]; reload:()=>Promise<void>; edit:(ticket:Ticket)=>void;
  update:(t:Ticket)=>void; onError:(e:unknown)=>void; error:string;
};

export default function Inbox({token,items:all,focus,clearFocus,reload,edit,update,onError,error}:Props){
  const items=focus?all.filter(t=>t.phase!=="done" && t.screen===focus.screen && (!focus.version||t.version===focus.version)):all;
  const [filter,choose]=useState<keyof typeof filters>("all");
  const [query,search]=useState("");
  const [raw,paste]=useState("");
  const [busy,setBusy]=useState(false);
  const [info,notify]=useState("");
  const pending=items.filter(t=>t.phase!=="done");
  const visible=items.filter(t=>{
    if(filter!=="all"&&t.phase!==filter)return false;
    return normalize([inboxBody(t),t.place,listing(t)?.title,reportScreen(t.screen,false),kinds[t.kind][0],
        t.version,"#IG-"+shortCode(t.id)].join(" ")).includes(normalize(query));
  });
  async function run(work:()=>Promise<void>){
    if(busy)return;
    setBusy(true);notify("");onError(null);
    try{await work()}catch(e){onError(e)}finally{setBusy(false)}
  }
  async function add(){
    const report=await parseReportText(raw).catch(()=>{throw Error("Pega el informe completo desde I·GUIDE, sin la hora ni el nombre del contacto.")});
    if(hasPrivateDetails(report.message))throw Error("Quita teléfonos, enlaces, correos y coordenadas del mensaje.");
    const created=await owner.add(token,report);
    await reload();
    paste("");choose("all");search("");clearFocus();
    if(report.kind==="prueba"){
      notify((created?"Prueba guardada":"Ya tenías esta prueba")+" · Abre Resultados para ver los totales.");
      return;
    }
    notify((created?"Añadido a la bandeja":"Ya estaba en la bandeja")+" · #IG-"+shortCode(report.id));
  }
  function exportOpen(){
    const records=pending.map(t=>({referencia:"#IG-"+shortCode(t.id),estado:names[t.phase],pantalla:reportScreen(t.screen,false),
      version:t.version,idioma:t.language,tipo:kinds[t.kind][0],lugar:t.place,texto:inboxBody(t)}));
    downloadJson("pendientes_"+new Date().toISOString().slice(0,10),records);
    notify("Revisa el archivo de pendientes antes de compartirlo. Incluye el texto de los mensajes.");
  }
  return <div className="studio-inbox">
    {focus&&<div className="studio-tools">
      Pendientes · {reportScreen(focus.screen,false)} · {focus.version||"Todas las versiones"}
      <button className="subtle" onClick={clearFocus}>Ver toda la bandeja</button>
    </div>}
    <div className="studio-filters">
      {keys.map(k=><button type="button" key={k} aria-pressed={filter===k} onClick={()=>choose(k)}>
        <b>{k==="all"?items.length:items.filter(t=>t.phase===k).length}</b>{filters[k]}
      </button>)}
    </div>
    <div className="studio-tools">
      <input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Buscar local, mensaje o código" aria-label="Buscar comentarios"/>
      <button type="button" className="subtle" disabled={busy} onClick={()=>void run(async()=>{await reload();notify("Bandeja actualizada.")})}><RefreshCw size={16}/>Actualizar</button>
      <button type="button" className="subtle" disabled={!pending.length||busy} onClick={exportOpen}><Download size={16}/>Exportar pendientes</button>
    </div>
    <details className="import-box">
      <summary><ClipboardPaste size={19}/>Pegar informe de un celular</summary>
      <p>Copia el mensaje que recibiste por chat o correo. Empieza en «I·GUIDE» y conserva el código final. Quita nombres y datos privados. «Mi prueba» se suma a Resultados. Si trae un comentario también aparecerá aquí.</p>
      <label>Informe del visitante
        <textarea maxLength={1400} placeholder="I·GUIDE 2.0-…" rows={4} value={raw} onChange={e=>paste(e.target.value)}/>
      </label>
      <button type="button" disabled={!raw.trim()||busy} onClick={()=>void run(add)}>Agregar a mi bandeja</button>
    </details>
    {error&&<p role="alert">{error}</p>}
    {info&&<p role="status">{info}</p>}
    {!visible.length&&<section className="studio-empty">
      <Tray size={31}/>
      <h2>{items.length?"Sin coincidencias":"Bandeja lista"}</h2>
      <p>{items.length?"Cambia de filtro o prueba con otra palabra.":"Abre una ficha en esta PC y pulsa «Opinar». Cuando envíes el mensaje aparecerá aquí. Para un mensaje de celular usa «Pegar informe»."}</p>
    </section>}
    {visible.map(t=>{
      const venue=listing(t);
      return <section className={"ticket ticket-"+t.phase} key={t.id}>
        <div className="ticket-main">
          <small>{kinds[t.kind][0]} · {reportScreen(t.screen,false)} · {t.language.toUpperCase()}</small>
          {venue&&<h2>{venue.title.replaceAll("`","’")}</h2>}
          <p>{inboxBody(t)}</p>
          <span>#IG-{shortCode(t.id)} · {t.version} · {t.imported?"Importado":"Recibido"} {date.format(Date.parse(t.at))}</span>
        </div>
        <div className="ticket-buttons">
          <select aria-label={"Estado de "+shortCode(t.id)} value={t.phase} disabled={busy} onChange={e=>{
            const phase=e.target.value as Ticket["phase"];
            void run(async()=>{update(await owner.update(token,t.id,phase));notify("#IG-"+shortCode(t.id)+" · "+names[phase])});
          }}>
            {(Object.keys(names) as Ticket["phase"][]).map(k=><option key={k} value={k}>{names[k]}</option>)}
          </select>
          {venue&&<button type="button" disabled={busy} onClick={()=>edit(t)}><FilePenLine size={16}/>Corregir ficha</button>}
        </div>
      </section>;
    })}
  </div>;
}

import {useRef,useState} from "react";
import {ExternalLink, MessageCircle, Users, X} from "lucide-react";
import {Link, useLocation} from "react-router-dom";
import {getAppLanguage} from "../../i18n";
import {hasPrivateDetails} from "../../../server/privacy.mjs";
import "./pilot.css";

import { reportScreen, screenKey } from "./reportScreen";
const version="2.0-"+(import.meta.env.VITE_PILOT_REVISION||"local");

export default function Panel({home=false}:{home?:boolean}){
  const {pathname} = useLocation();
  if (import.meta.env.VITE_PILOT_WEB !== "1") return <DesktopPanel home={home}/>;
  const en = getAppLanguage() === "en";
  return <div className={home ? "pilot-bar" : "pilot-footer"}>
    <div className="pilot-brand">
      <span>I.GUIDE 2.0</span>
      <span>{en ? "Private test" : "Prueba privada"} · {version.slice(4)}</span>
    </div>
    <div className="pilot-bar-row">
      {home && <Link to="/memory-cards">{en ? "My memories" : "Mis recuerdos"}</Link>}
      <Link to="/comentarios" state={{screen:screenKey(pathname.split("/")[1]||"inicio")}}>
        <MessageCircle size={17} aria-hidden />{en ? "Feedback & complaints" : "Sugerencias y quejas"}
      </Link>
      {home && <details className="group-info"><summary>{en?"Group missions":"Misiones en grupo"}</summary>
        {en?"Available in the local computer pilot only. This link is for individual missions.":"Por ahora, solo en la prueba local para computadora. Este enlace permite misiones individuales."}
      </details>}
    </div>
  </div>;
}

function DesktopPanel({home}:{home:boolean}){
  const {pathname}=useLocation();
  const lang=getAppLanguage(), en=lang==="en";
  const tr=(es:string,english:string)=>en?english:es;
  const route=pathname.split("/")[1]||"inicio";
  const screen=screenKey(route);
  const dialog=useRef<HTMLDialogElement>(null);
  const [kind,setKind]=useState("idea"), [message,setMessage]=useState("");
  const [status,setStatus]=useState<"draft"|"busy"|"saved"|"failed"|"copied">("draft");
  const id=useRef("");
  const sent=status==="saved";
  const busy=status==="busy";
  const kinds=[["error",tr("Algo falló","Something broke")],["dato",tr("Dato incorrecto","Wrong information")],["idea",tr("Tengo una idea","An idea")]];
  const header="I.GUIDE "+version+" · "+reportScreen(screen,en)+" · "+lang.toUpperCase();
  const summary=header+"\n"+kinds.find(k=>k[0]===kind)?.[1]+"\n"+message.trim();
  const email=String(import.meta.env.VITE_FEEDBACK_EMAIL||"");
  const phone=String(import.meta.env.VITE_FEEDBACK_PHONE||"");
  const privateDetails=hasPrivateDetails(message);
  const acceptable=message.trim().length>=3 && message.length<=700 && !privateDetails;
  async function save(){
    if(busy||sent||!acceptable)return;
    setStatus("busy");
    try {
      id.current ||= crypto.randomUUID();
      const res=await fetch("/api/sugerencia",{method:"POST",headers:{"Content-Type":"application/json"},
        referrerPolicy:"no-referrer",credentials:"omit",signal:AbortSignal.timeout(8000),
        body:JSON.stringify({kind,message:message.trim(),language:lang,version,screen,id:id.current})});
      const reply=await res.json();
      setStatus(res.ok && reply.received && reply.id===id.current?"saved":"failed");
    } catch {setStatus("failed")}
  }
  function changed(){id.current="";setStatus("draft")}
  const feedback=<button type="button" onClick={()=>{
    if(sent){changed();setMessage("")}
    dialog.current?.showModal();
  }}><MessageCircle aria-hidden size={17}/>{tr("Sugerencias y quejas","Feedback & complaints")}</button>;
  return <>
    <div className={home?"pilot-bar":"pilot-footer"}>
      <div className="pilot-brand"><span>I.GUIDE 2.0</span><span>{tr("Piloto","Pilot")} · {version.slice(4)}</span></div>
      <div className="pilot-bar-row">
        {home&&<Link to="/grupo/"><Users aria-hidden size={17}/>{tr("Misiones en grupo","Group missions")}</Link>}
        {home&&<Link to="/memory-cards">{tr("Mis recuerdos","My memories")}</Link>}
        {home&&<Link to="/admin/piloto">{tr("Administrar prueba","Manage pilot")}</Link>}
        {feedback}
      </div>
    </div>
    <dialog ref={dialog} className="pilot-dialog" aria-labelledby="report-title">
      <button type="button" className="pilot-x" aria-label={tr("Cerrar","Close")} onClick={()=>dialog.current?.close()}><X size={19}/></button>
      <h2 id="report-title">{tr("¿Cómo te fue?","How did it go?")}</h2>
      <p className="pilot-hint">{header}</p>
      {sent?<div role="status">
        <p>{tr("Gracias. Tu mensaje se guardó en esta computadora.","Thank you. Your message was saved on this computer.")}</p>
        <button className="pilot-shortcut" type="button" onClick={()=>dialog.current?.close()}>{tr("Listo","Done")}</button>
      </div>:<form onSubmit={e=>{e.preventDefault();void save()}}>
        <label>{tr("¿Qué quieres contar?","What would you like to share?")}
          <select value={kind} disabled={busy} onChange={e=>{setKind(e.target.value);changed()}}>
            {kinds.map(([k,title])=><option key={k} value={k}>{title}</option>)}
          </select>
        </label>
        <label>{tr("Tu mensaje","Your message")}
          <textarea aria-invalid={privateDetails} aria-describedby={privateDetails?"feedback-warning":"feedback-hint"} rows={4} required minLength={3} maxLength={700} disabled={busy} value={message}
            placeholder={tr("Cuéntanos qué pasó y qué esperabas.","What happened and what did you expect?")}
            onChange={e=>{setMessage(e.target.value);changed()}} />
        </label>
        <p id="feedback-hint" className="pilot-hint">{tr("Tu mensaje se guardará en esta computadora con la versión, pantalla, idioma y hora. Evita datos personales.","Your message stays on this computer with the version, screen, language and time. Leave out personal details.")} · {message.length}/700</p>
        <a className="pilot-privacy" href="/privacidad" target="_blank" rel="noopener noreferrer">{tr("Aviso de privacidad","Privacy notice")} <ExternalLink size={15} aria-hidden /></a>
        {privateDetails&&<p id="feedback-warning" role="alert">{tr("Quita correos, teléfonos, números largos, coordenadas y enlaces antes de guardar.","Remove email addresses, phone numbers, long numbers, coordinates and links before saving.")}</p>}
        <button className="pilot-shortcut" type="submit" disabled={!acceptable||busy}>{busy?tr("Guardando…","Saving…"):tr("Guardar en esta computadora","Save on this computer")}</button>
        {acceptable&&<div className="pilot-bar-row">
          <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(summary);setStatus("copied")}catch{setStatus("failed")}}}>{tr("Copiar","Copy")}</button>
          {/^[^@\s?&]+@[^@\s?&]+\.[a-z]+$/i.test(email)&&<a href={"mailto:"+email+"?subject="+encodeURIComponent(header)+"&body="+encodeURIComponent(summary)}>{tr("Correo","Email")}</a>}
          {/^[1-9]\d{7,14}$/.test(phone)&&<a target="_blank" rel="noreferrer" href={"https://wa.me/"+phone+"?text="+encodeURIComponent(summary)}>WhatsApp</a>}
        </div>}
        <div role="status">{status==="failed"?tr("No pude confirmar la operación. Conserva tu texto y vuelve a intentar.","Unable to confirm. Keep your text and try again."):status==="copied"?tr("Copiado para compartir.","Copied to share."):""}</div>
      </form>}
    </dialog>
  </>;
}

import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CheckCircle2, Copy, Lightbulb, MapPin, MessageCircleWarning, Send, Share2 } from "lucide-react";
import { hasPrivateDetails } from "../../../server/privacy.mjs";
import { getAppLanguage } from "../../i18n";
import { getExperienceById, getExperienceBySlug } from "../../repository/catalogRepository";
import { kinds, reportLabel, reportText, screenKey, type Kind, type Report } from "./reportScreen";
import "./pilot.css";

const web=import.meta.env.VITE_PILOT_WEB==="1";
const version="2.0-"+(import.meta.env.VITE_PILOT_REVISION||"local");
const email=web?"":String(import.meta.env.VITE_FEEDBACK_EMAIL||"");
const phone=web?"":String(import.meta.env.VITE_FEEDBACK_PHONE||"");
const icons={error:MessageCircleWarning,dato:MapPin,idea:Lightbulb};

function bySlug(slug:string){
  try{return getExperienceBySlug(decodeURIComponent(slug))}catch{return undefined}
}

export default function WebFeedback({screen,place,close}:{screen?:string;place?:string;close?:()=>void}) {
  const {pathname,search}=useLocation();
  const route=new URLSearchParams(search);
  const key=screenKey(screen??route.get("pantalla")??"");
  const slug=/^\/expedition\/([^/]+)\/?$/.exec(pathname)?.[1];
  const listing=place?getExperienceById(place):slug?bySlug(slug):getExperienceById(!screen?route.get("lugar")??"":"");
  const lang=getAppLanguage(), en=lang==="en";
  const tr=(es:string,english:string)=>en?english:es;
  const [kind,choose]=useState<Kind>("error");
  const [message,write]=useState("");
  const [status,setStatus]=useState<"draft"|"busy"|"saved"|"failed"|"copied"|"shared"|"manual">("draft");
  const [manual,setManual]=useState("");
  const [receipt,setReceipt]=useState("");
  const [id,setId]=useState(()=>crypto.randomUUID());
  const invalid=hasPrivateDetails(message);
  const busy=status==="busy";
  const ready=!invalid && message.trim().length>=3 && message.length<=700 && !busy;
  const label=reportLabel(version,key,en);
  const name=listing?.title.replaceAll("`","’");
  const isAr=key==="ar"||key==="guardianes"||key==="memory-cards";
  const hint=isAr?tr("¿Qué pasó con la cámara, la figura o la foto?","What happened with your camera, figure or photo?"):
    key==="hospes"?tr("¿Qué preguntaste y qué respuesta esperabas?","What did you ask and what did you expect?"):
    kind==="idea"?tr("¿Qué te gustaría poder hacer?","What would you like to do?"):
    kind==="dato"?tr("¿Qué dato debemos corregir?","Which detail should we correct?"):
    tr("¿Qué intentabas hacer y qué pasó?","What did you try and what happened?");
  function changed(){setId(crypto.randomUUID()); setStatus("draft");setManual("");}
  function report():Report{
    return {id,kind,version,language:lang,message:message.trim(),screen:key,
      ...(listing?{place:listing.experienceId}:{})};
  }
  async function share(native:boolean) {
    if(!ready)return;
    const summary=reportText(report(),name);
    setManual("");setStatus("busy");
    try {
      if(native){await navigator.share({text:summary});setStatus("shared");}
      else {await navigator.clipboard.writeText(summary);setStatus("copied");}
    } catch(e) {
      if(e instanceof Error && e.name==="AbortError"){setStatus("draft");return;}
      setManual(summary);setStatus("manual");
    }
  }
  async function save(){
    if(web||!ready)return;
    setStatus("busy");
    try {
      const data=report();
      const res=await fetch("/api/sugerencia",{method:"POST",headers:{"Content-Type":"application/json"},
        referrerPolicy:"no-referrer",credentials:"omit",signal:AbortSignal.timeout(8000),body:JSON.stringify(data)});
      const reply=await res.json();
      if(!res.ok||reply.received!==true||reply.id!==data.id)throw Error();
      setReceipt(data.id.slice(0,8).toUpperCase());setStatus("saved");
    }catch{setStatus("failed")}
  }
  const native=typeof navigator.share==="function";
  const form=<form className={close?"report-form":"pilot-dialog report-form"}
    onSubmit={e=>{e.preventDefault();if(web)void share(native);else void save()}}>
    {!close&&<Link to="/">{tr("Volver al inicio","Back home")}</Link>}
    <h2>{tr("Sugerencias y quejas","Feedback and complaints")}</h2>
    <p className="pilot-hint">{label}</p>
    {name&&<strong className="report-place"><MapPin aria-hidden size={16}/>{name}</strong>}
    {status==="saved"?<div className="report-saved" role="status">
      <CheckCircle2 size={36}/><h3>{tr("¡Gracias por ayudarnos!","Thanks for your help!")}</h3>
      <p>{tr("Tu mensaje se guardó en la bandeja de esta PC.","Your message was saved in this computer’s inbox.")}</p>
      <strong>#{receipt}</strong>
      {close?<button type="button" className="pilot-shortcut" onClick={close}>{tr("Listo","Done")}</button>:
        <Link to="/">{tr("Listo","Done")}</Link>}
    </div>:<>
      <div className="report-kinds" role="group" aria-label={tr("Tipo de comentario","Feedback type")}>
        {(Object.keys(kinds) as Kind[]).map(k=>{
          const Icon=icons[k];
          return <button type="button" key={k} disabled={busy} aria-pressed={k===kind}
            onClick={()=>{choose(k);changed()}}><Icon size={19}/>{kinds[k][en?1:0]}</button>;
        })}
      </div>
      <label>{tr("Tu mensaje","Your message")}
        <textarea rows={4} maxLength={700} minLength={3} required value={message} aria-invalid={invalid}
          disabled={busy} aria-describedby="report-help" onChange={e=>{write(e.target.value);changed()}} placeholder={hint}/>
      </label>
      <div className="report-meta"><a href="/privacidad" target="_blank" rel="noopener noreferrer">
        {tr("Aviso de privacidad","Privacy notice")}</a><span>{message.length}/700</span></div>
      <p id="report-help" className="pilot-hint">
        {tr("Evita nombres, datos de contacto y ubicaciones. ","Leave out names, contact details and locations. ")}
        {web?tr("Comparte el informe con quien te invitó. Tú eliges el destinatario.","Share with the person who invited you. You choose the recipient."):
          tr("Se guarda en esta PC con la pantalla y la versión. No adjuntamos fotos ni GPS.","Saved on this computer with screen and version. No photos or GPS are attached.")}
      </p>
      {invalid&&<p role="alert">{tr("Quita teléfonos, correos, enlaces, coordenadas y números largos.","Remove phone numbers, email, links, coordinates and long numbers.")}</p>}
      <button className="pilot-shortcut" disabled={!ready} type="submit">
        {web?(native?<Share2 size={18}/>:<Copy size={18}/>):<Send size={18}/>}
        {busy?tr("Un momento…","One moment…"):web?(native?tr("Compartir informe","Share report"):tr("Copiar informe","Copy report")):
          tr("Enviar a la bandeja de esta PC","Send to this computer’s inbox")}
      </button>
      {((web&&native)||!web)&&<button className="report-copy" type="button" disabled={!ready} onClick={()=>void share(false)}>
        <Copy size={16}/>{tr("Copiar informe","Copy report")}</button>}
      {ready&&!web&&<div className="report-channels">
        {/^[^@\s?&#]+@[^@\s?&#]+\.[a-z]+$/i.test(email)&&<a href={"mailto:"+email+"?subject="+encodeURIComponent(label)+"&body="+encodeURIComponent(reportText(report(),name))}>{tr("Correo","Email")}</a>}
        {/^[1-9]\d{7,14}$/.test(phone)&&<a target="_blank" rel="noreferrer" href={"https://wa.me/"+phone+"?text="+encodeURIComponent(reportText(report(),name))}>WhatsApp</a>}
      </div>}
      {status==="copied"&&<p role="status">{tr("Copiado. Pégalo en el chat de quien te invitó y pulsa Enviar.","Copied. Paste it in your invitation chat and tap Send.")}</p>}
      {status==="shared"&&<p role="status">{tr("Comprueba el envío en la aplicación que elegiste.","Check that your message was sent in the app you chose.")}</p>}
      {status==="failed"&&<p role="alert">{tr("No pude confirmar la recepción. Reintenta o copia el informe.","Receipt not confirmed. Retry or copy your report.")}</p>}
      {manual&&<label>{tr("Selecciona y copia el informe","Select and copy your report")}<textarea rows={5} readOnly value={manual} onFocus={e=>e.target.select()}/></label>}
    </>}
  </form>;
  return close?form:<main className="web-report">{form}</main>;
}

import TrialFields from "./TrialFields";
import {formatSurvey} from "../../../server/survey.mjs";
import {readTrial} from "../../engine/trial";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ClipboardCheck, CheckCircle2, Copy, Lightbulb, Mail, MapPin, MapPinPlus, MessageCircle, MessageCircleWarning, Send, Share2, Store } from "lucide-react";
import PlaceProposal from "./PlaceProposal";
import type { ProposalKind } from "../../engine/placeProposals";
import { hasPrivateDetails } from "../../../server/privacy.mjs";
import { getAppLanguage } from "../../i18n";
import { getExperienceById, getExperienceBySlug } from "../../repository/catalogRepository";
import { kinds, mailReport, reportLabel, reportText, screenKey, validEmail, whatsappReport, type Kind, type Report } from "./reportScreen";
import "./pilot.css";

const web=import.meta.env.VITE_PILOT_WEB==="1";
const version="2.0-"+(import.meta.env.VITE_PILOT_REVISION||"local");
const email=web?"":String(import.meta.env.VITE_FEEDBACK_EMAIL||"");
const phone=String(import.meta.env.PILOT_WHATSAPP||(!web&&import.meta.env.VITE_FEEDBACK_PHONE)||"");
const whatsapp=/^[1-9]\d{7,14}$/.test(phone);
// En la vista web, si hay correo configurado, es el canal principal y WhatsApp queda como alternativa.
const inbox=String(import.meta.env.PILOT_EMAIL||"");
const mail=web&&validEmail(inbox);
const icons={error:MessageCircleWarning,dato:MapPin,idea:Lightbulb,prueba:ClipboardCheck};

function bySlug(slug:string){
  try{return getExperienceBySlug(decodeURIComponent(slug))}catch{return undefined}
}

export default function WebFeedback({screen,place,close,initialTrial}:{initialTrial?:boolean;screen?:string;place?:string;close?:()=>void}) {
  const {pathname,search}=useLocation();
  const route=new URLSearchParams(search);
  const [kind,choose]=useState<Kind>(initialTrial?"prueba":"error");
  // «Conozco un lugar» / «Presentar mi local»: mismo botón Opinar, formulario propio.
  // Desde «¿No está?» del buscador llega ?propuesta=lugar&nombre=…
  const [proposal,propose]=useState<ProposalKind|null>(()=>{
    const asked=typeof window==="undefined"?null:new URLSearchParams(window.location.search).get("propuesta");
    return asked==="lugar"||asked==="local"?asked:null;
  });
  const [proposedName]=useState(()=>typeof window==="undefined"?"":(new URLSearchParams(window.location.search).get("nombre")??"").slice(0,80));
  const survey=kind==="prueba";
  const key=survey?"inicio":screenKey(screen??route.get("pantalla")??"");
  const slug=/^\/(?:expedition|invita)\/([^/]+)\/?$/.exec(pathname)?.[1];
  const listing=survey?undefined:place?getExperienceById(place):slug?bySlug(slug):getExperienceById(!screen?route.get("lugar")??"":"");
  const lang=getAppLanguage(), en=lang==="en";
  const tr=(es:string,english:string)=>en?english:es;
  const [trial]=useState(readTrial);
  const [answers,setAnswers]=useState({favorite:-1,difficulty:-1,include:false});
  const [comment,writeComment]=useState("");
  const activity=answers.include&&trial?trial.activity:null;
  const answered=answers.favorite>=0&&answers.difficulty>=0;
  const formatted=answered?formatSurvey({...answers,activity,comment},en):"";
  const [message,write]=useState("");
  const [status,setStatus]=useState<"draft"|"busy"|"saved"|"failed"|"copied"|"shared"|"manual"|"whatsapp"|"mail">("draft");
  const [manual,setManual]=useState("");
  const [receipt,setReceipt]=useState("");
  const [id,setId]=useState(()=>crypto.randomUUID());
  const body=survey?formatted:message.trim();
  const invalid=hasPrivateDetails(survey?comment:message) || hasPrivateDetails(body);
  const busy=status==="busy";
  const ready=!invalid && body.length>=3 && body.length<=700 && !busy;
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
    return {id:survey&&trial&&activity?trial.id:id,kind,version,language:lang,message:body,screen:key,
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
  function openChat(){
    if(!ready)return;
    const link=whatsappReport(phone,report(),name);
    if(!link)return;
    setManual("");
    setStatus("whatsapp");
    // Sin precarga del enlace. WhatsApp solo recibe el texto tras un toque explícito.
    try{window.open(link,"_blank","noopener,noreferrer")}
    catch{setManual(reportText(report(),name));setStatus("manual")}
  }
  function openMail(){
    if(!ready)return;
    const link=mailReport(inbox,report(),name);
    if(!link)return;
    setManual("");
    setStatus("mail");
    try{window.location.href=link}
    catch{setManual(reportText(report(),name));setStatus("manual")}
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
    onSubmit={e=>{e.preventDefault();if(proposal)return;if(!web)void save();else if(mail)openMail();else if(whatsapp)openChat();else void share(native)}}>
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
          return <button type="button" key={k} disabled={busy} aria-pressed={!proposal&&k===kind}
            onClick={()=>{propose(null);choose(k);setAnswers({...answers,include:false});changed()}}><Icon size={19}/>{kinds[k][en?1:0]}</button>;
        })}
        {web&&<>
          <button type="button" disabled={busy} aria-pressed={proposal==="lugar"} onClick={()=>propose("lugar")}>
            <MapPinPlus size={19}/>{tr("Conozco un lugar increíble","I know a great place")}</button>
          <button type="button" disabled={busy} aria-pressed={proposal==="local"} onClick={()=>propose("local")}>
            <Store size={19}/>{tr("Presentar mi establecimiento","Add my business")}</button>
        </>}
      </div>
      {proposal?<PlaceProposal key={proposal} kind={proposal} en={en} close={close} initialName={proposedName}/>:<>
      {survey?<><TrialFields en={en} busy={busy} trial={trial} {...answers} change={(k,v)=>{
        setAnswers({...answers,[k]:k==="include"?Boolean(v):v});changed();
      }}/>
        <label>{tr("¿Qué mejorarías? (opcional)","What would you improve? (optional)")}
          <textarea rows={2} maxLength={140} value={comment} aria-invalid={invalid} disabled={busy}
            aria-describedby="report-help" onChange={e=>{writeComment(e.target.value);changed()}}/>
        </label>
      </>:<label>{tr("Tu mensaje","Your message")}
        <textarea rows={4} maxLength={700} minLength={3} required value={message} aria-invalid={invalid}
          disabled={busy} aria-describedby="report-help" onChange={e=>{write(e.target.value);changed()}} placeholder={hint}/>
      </label>}
      <div className="report-meta"><a href="/privacidad" target="_blank" rel="noopener noreferrer">
        {tr("Aviso de privacidad","Privacy notice")}</a><span>{survey?comment.length+"/140":message.length+"/700"}</span></div>
      <p id="report-help" className="pilot-hint">
        {tr("Evita nombres, datos de contacto y ubicaciones. ","Leave out names, contact details and locations. ")}
        {mail?tr("Tu app de correo abrirá el informe para I·GUIDE. Al enviarlo, veremos tu dirección de correo.","Your email app will open your report for I·GUIDE. We will see your email address when you send it."):
          web&&whatsapp?tr("WhatsApp abrirá tu informe para I·GUIDE. Al enviarlo, veremos tu número.","WhatsApp will open your report for I·GUIDE. We will see your number when you send it."):
          web?tr("Comparte el informe con quien te invitó. Tú eliges el destinatario.","Share with the person who invited you. You choose the recipient."):
          tr("Se guarda en esta PC con la pantalla y la versión. No adjuntamos fotos ni GPS.","Saved on this computer with screen and version. No photos or GPS are attached.")}
      </p>
      {survey&&body.length>700&&<p role="alert">{tr("Acorta el comentario para incluir los lugares.","Shorten the comment to include places.")}</p>}
      {invalid&&<p role="alert">{tr("Quita teléfonos, correos, enlaces, coordenadas y números largos.","Remove phone numbers, email, links, coordinates and long numbers.")}</p>}
      <button className={"pilot-shortcut"+(web&&whatsapp&&!mail?" report-whatsapp":"")} disabled={!ready} type="submit">
        {web?(mail?<Mail size={20}/>:whatsapp?<MessageCircle size={20}/>:native?<Share2 size={18}/>:<Copy size={18}/>):<Send size={18}/>}
        {busy?tr("Un momento…","One moment…"):!web?tr("Enviar a la bandeja de esta PC","Send to this computer’s inbox"):
          mail?tr("Enviar por correo","Send by email"):whatsapp?tr("Abrir WhatsApp de I·GUIDE","Open I·GUIDE WhatsApp"):native?tr("Compartir informe","Share report"):tr("Copiar informe","Copy report")}
      </button>
      {status==="mail"&&<p role="status">{tr("Pulsa Enviar en tu correo. Si no se abrió, copia el informe y envíalo a ","Tap Send in your email app. If it didn’t open, copy the report and email it to ")+inbox+"."}</p>}
      {status==="whatsapp"&&<p role="status">{tr("Pulsa Enviar en WhatsApp. Si no se abrió, copia el informe y pégalo en el chat de I·GUIDE.","Tap Send in WhatsApp. If it didn’t open, copy the report and paste it into the I·GUIDE chat.")}</p>}
      {(!web||mail)&&whatsapp&&<p className="pilot-hint">{tr("Si usas WhatsApp y pulsas Enviar, I·GUIDE verá tu número.","If you use WhatsApp and tap Send, I·GUIDE will see your number.")}</p>}
      {(!web||mail)&&whatsapp&&<button type="button" className="report-copy report-whatsapp" disabled={!ready} onClick={openChat}>
        <MessageCircle size={17}/>{tr("Abrir WhatsApp de I·GUIDE","Open I·GUIDE WhatsApp")}</button>}
      {((web&&native)||!web||whatsapp)&&<div className="report-options">
        <button className="report-copy" type="button" disabled={!ready} onClick={()=>void share(false)}>
          <Copy size={16}/>{tr("Copiar informe","Copy report")}</button>
        {web&&(whatsapp||mail)&&native&&<button className="report-copy report-share" type="button" disabled={!ready} onClick={()=>void share(true)}>
          <Share2 size={16}/>{tr("Otra app","Other app")}</button>}
      </div>}
      {ready&&!web&&/^[^@\s?&#]+@[^@\s?&#]+\.[a-z]+$/i.test(email)&&<a href={"mailto:"+email+"?subject="+encodeURIComponent(label)+"&body="+encodeURIComponent(reportText(report(),name))}>{tr("Correo","Email")}</a>}
      {status==="copied"&&<p role="status">{tr("Copiado. Pégalo en el chat de la prueba y pulsa Enviar.","Copied. Paste it into the test chat and tap Send.")}</p>}
      {status==="shared"&&<p role="status">{tr("Comprueba el envío en la aplicación que elegiste.","Check that your message was sent in the app you chose.")}</p>}
      {status==="failed"&&<p role="alert">{tr("No pude confirmar la recepción. Reintenta o copia el informe.","Receipt not confirmed. Retry or copy your report.")}</p>}
      {manual&&<label>{tr("Selecciona y copia el informe","Select and copy your report")}<textarea rows={5} readOnly value={manual} onFocus={e=>e.target.select()}/></label>}
    </>}
    </>}
  </form>;
  return close?form:<main className="web-report">{form}</main>;
}

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Compass, Users, Send, Copy, RefreshCw, ExternalLink } from "lucide-react";
import { catalog } from "../data/catalog";
import { placeCode,placeForCode } from "../engine/memoryPlaceLink";
import { alias,canSchedule,defaultMeeting,forget,invitePath,isStop,newKey,organizerInvite,outingCall,
  peruInput,peruMillis,remember,savedOutings,symbols,validKey,whenPeru } from "../engine/outings";
import { hasOutingArrival } from "../engine/outingArrival";
import { clearTrackingCache, loadTrack } from "../engine/trackingEngine";
import type { Outing } from "../engine/outings";
import type { Experience } from "../types/experience";
import i18n,{getAppLanguage} from "../i18n";
import BrandLogo from "../components/BrandLogo";
import "./ExploreTogether.css";

const codeOf=(p:Experience)=>placeCode(p.experienceId);
const placePath=(p:Experience)=>"/expedition/"+encodeURIComponent(p.slug);
const city=catalog.filter(p=>p.city==="Huancayo" && p.isActive).sort((a,b)=>a.title.localeCompare(b.title,"es"));
const stops=city.filter(isStop);
const tr=(es:string,en:string)=>getAppLanguage()==="en"?en:es;
const dateLabel=(s:string)=>whenPeru(s,getAppLanguage()==="en");
const choices=(list:Experience[])=>list.map(p=><option key={p.experienceId} value={codeOf(p)}>{p.title}</option>);
function failure(e:unknown){
  switch(e instanceof Error?e.message:""){
    case "different":return tr("Elige un encuentro diferente al destino.","Choose a meeting place different from the destination.");
    case "started":return tr("El grupo ya salió. La lista de participantes está cerrada.","The group has set off. The roster is closed.");
    case "closed":return tr("Este grupo ya no está disponible. Puede haber vencido o haberse cancelado.","This group is unavailable. It may have ended or been cancelled.");
    case "time":return tr("Elige una hora futura dentro de los próximos siete días, en hora peruana.","Choose a future time within seven days, in Peru time.");
    case "completed":return tr("El grupo ya completó la misión.","The group already completed the mission.");
    case "early":return tr("La confirmación de llegada se activa a la hora acordada.","Arrival confirmation opens at the scheduled time.");
    case "arrival":return tr("Primero completa la llegada con GPS en la misión de este grupo y vuelve aquí.","First confirm GPS arrival in this group's mission and return here.");
    case "full":return tr("El grupo ya tiene 12 personas.","All 12 spots are taken.");
    case "busy":return tr("Hay muchas convocatorias. Inténtalo más tarde.","There are many invitations. Please try later.");
    case "storage":return tr("Para reconocer tu participación, abre el enlace en tu navegador habitual y permite guardar datos del sitio.","Open this in your usual browser and allow site storage to manage your place.");
    case "invalid":case "denied":return tr("Revisa el enlace y abre el mismo navegador con el que te uniste.","Check the link and use the browser you joined with.");
    default:return tr("No pudimos confirmar la operación. Revisa tu conexión y vuelve a intentarlo.","We could not confirm the change. Check your connection and retry.");
  }
}
function SymbolChoice({symbol,choose}:{symbol:number;choose:(v:number)=>void}){
  return <label>{tr("Elige tu animal para el grupo","Pick your group animal")}
    <select value={symbol} onChange={e=>choose(Number(e.target.value))}>{symbols.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>;
}
function Disclosure(){
  return <details className="go-note"><summary>{tr("Privacidad y duración","Privacy and duration")}</summary>
    <p>{tr("Cualquiera con el enlace puede ver el plan y unirse. Los miembros ven animales y números. Comparte el enlace solo con tus amigos. Cada navegador guarda su propia clave. Si borras los datos del sitio, perderás el control de tu participación.",
      "Anyone with the link can see the plan and join. Members see animals and numbers. Send the link only to friends. Each browser keeps its own key. Clearing site data removes your control.")}</p>
    <p>{tr("Para coordinar guardamos misión, encuentro, hora, símbolos, confirmaciones de llegada y claves protegidas. El enlace vence seis horas después de la cita o al reiniciar el servidor. Puedes salir antes de la hora acordada y se borrará tu participación. Si quien organiza cancela, se elimina el grupo. Esta función no solicita contactos, fotos ni ubicación en vivo.",
      "We store the plan, meeting, time, symbols, arrival confirmations and hashed keys. Access ends six hours after the meeting or when the server restarts. Leaving before departure removes your entry. Cancellation deletes the group. This feature does not request contacts, photos or live location.")}</p>
    <a className="go-link" href="/privacidad" target="_blank" rel="noopener noreferrer">{tr("Aviso de privacidad","Privacy notice")} <ExternalLink size={15} aria-hidden /></a>
  </details>;
}
function Plan(){
  const q=new URLSearchParams(location.search);
  const initial=city.find(place=>codeOf(place)===q.get("mision"));
  const origin=stops.find(place=>codeOf(place)===q.get("encuentro"));
  const [destination,setDestination]=useState(initial?codeOf(initial):"");
  const [meet,setMeet]=useState(origin&&isStop(origin)&&origin!==initial?codeOf(origin):"");
  const [now]=useState(()=>Date.now());
  const [time,setTime]=useState(()=>defaultMeeting(now));
  const [symbol,setSymbol]=useState(0);
  const [error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [saved]=useState(()=>savedOutings());
  const pending=useRef({secret:"",plan:""});
  async function submit(e:FormEvent){
    e.preventDefault();
    if(busy)return;
    const ms=peruMillis(time);
    setError("");setBusy(true);
    try{
      if (destination===meet) throw Error("different");
      if(!canSchedule(ms,Date.now()))throw Error("time");
      const target=placeForCode(destination),meeting=placeForCode(meet);
      if(!target||!meeting||!isStop(meeting))throw Error("invalid");
      const plan=JSON.stringify([destination,meet,time,symbol]);
      const secret=pending.current.plan===plan?pending.current.secret:newKey();
      pending.current={secret,plan};
      const id=await organizerInvite(secret);
      remember({id,secret,destination,title:target.title,expires:ms+21600000});
      await outingCall("create",id,secret,{destination,meet,starts:new Date(ms).toISOString(),symbol});
      location.replace(invitePath(id));
    }catch(err){setError(failure(err));setBusy(false);}
  }
  return <>
    <div className="go-kicker"><Users size={17}/> {tr("MISIÓN EN GRUPO","GROUP MISSION")}</div>
    <h1>{tr("¿Quién se apunta?","Who’s coming?")}</h1>
    <p>{tr("Elige una misión y dónde reunirse. Al crear el grupo tendrás un enlace para invitar a tus amigos.","Choose a mission and a meeting point. Create a group to get a link for your friends.")}</p>
    {saved.length>0&&<section className="go-card"><h2>{tr("Mis grupos en este navegador","My groups in this browser")}</h2>
      {saved.map(s=><a key={s.id} className="go-link" href={invitePath(s.id)}>{s.title} · {dateLabel(new Date(s.expires-21600000).toISOString())} →</a>)}</section>}
    <form onSubmit={submit}><fieldset disabled={busy}>
      <label>{tr("Misión que vamos a explorar","Mission to explore")}<select required value={destination} onChange={e=>{setDestination(e.target.value); if(meet===e.target.value)setMeet("");}}>
        <option value="">{tr("Elige un destino","Choose a destination")}</option>{choices(city)}</select></label>
      <label>{tr("Nos vemos en la entrada de","Meet at the entrance to")}<select required value={meet} onChange={e=>setMeet(e.target.value)}>
        <option value="">{tr("Elige un lugar público","Choose a public place")}</option>{choices(stops.filter(p=>codeOf(p)!==destination))}</select></label>
      <label>{tr("Fecha y hora de encuentro en Perú","Meeting date and time in Peru")}<input type="datetime-local" required value={time} min={peruInput(now)} max={peruInput(now+7*86400000)} onChange={e=>setTime(e.target.value)}/></label>
      <SymbolChoice symbol={symbol} choose={setSymbol}/>
      <p className="go-note">{tr("Hasta 12 personas, dentro de los próximos 7 días. Revisa el horario del destino. Crear el grupo no hace una reserva ni inicia la misión.","Up to 12 people within 7 days. Check opening hours. Creating the group won’t book a visit or start your mission.")}</p>
      {destination&&<a className="go-link" href={placePath(placeForCode(destination)!)} target="_blank" rel="noreferrer">{tr("Consultar la ficha","Check the destination")} <ExternalLink size={15} aria-hidden /></a>}
      <Disclosure/>
      <button className="go-main" type="submit"><Users size={20}/>{busy?tr("Creando…","Creating…"):tr("Crear grupo y obtener enlace","Create group and get link")}</button>
    </fieldset></form>
    {error&&<p role="alert">{error}</p>}
  </>;
}
function Invitation({id}:{id:string}){
  const [data,setData]=useState<Outing|null>(null);
  const [busy,setBusy]=useState(false),[closed,setClosed]=useState(false);
  const [symbol,setSymbol]=useState(1);
  const [actionError,setError]=useState(""),[status,setStatus]=useState("");
  const [readError,setReadError]=useState("");
  const error=readError||actionError;
  const [confirm,setConfirm]=useState(false),[manual,setManual]=useState(false);
  const request=useRef(0);
  const local=["127.0.0.1","localhost"].includes(location.hostname);
  const url=new URL(invitePath(id),location.origin).href;
  useEffect(()=>{
    let active=true;
    const refresh=async()=>{
      if(!active||document.hidden||busy)return;
      const n=++request.current;
      try{
        const secret=savedOutings().find(s=>s.id===id)?.secret??null;
        const g=await outingCall("read",id,secret);
        if(!active||n!==request.current)return;
        setData(g);setReadError("");
      }catch(e){
        if(!active||n!==request.current)return;
        if(e instanceof Error&&e.message==="closed"){forget(id);setClosed(true);setData(null);}
        setReadError(failure(e));
      }
    };
    if(closed||busy)return;
    void refresh();
    const timer=setInterval(refresh,5000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[id,busy,closed]);
  const target=placeForCode(data?.destination),meet=placeForCode(data?.meet);
  async function act(action:"join"|"leave"|"cancel"|"arrive"){
    if(busy||!target||!data)return;
    request.current++;setBusy(true);setError("");setReadError("");setStatus("");
    try{
      let secret=savedOutings().find(s=>s.id===id)?.secret;
      if(action==="join"){
        secret=secret??newKey();
        remember({id,secret,destination:data.destination,expires:Date.parse(data.expires),title:target.title});
      }
      if(!secret)throw Error("storage");
      if(action==="arrive")clearTrackingCache();
      if(action==="arrive" && !hasOutingArrival(target, loadTrack(target.experienceId), data))throw Error("arrival");
      const result=await outingCall(action,id,secret,{symbol});
      setConfirm(false);setData(result);
      if(action==="leave"||action==="cancel"){forget(id);setClosed(true);setStatus(action==="cancel"?tr("Grupo cancelado. Avisa a tus amigos.","Group cancelled. Let your friends know."):tr("Saliste del grupo.","You left the group."));}
    }catch(e){setError(failure(e));}
    finally{setBusy(false);}
  }
  if(!data||!target||!meet)return <section className="go-card"><p role="status">{error||status||tr("Abriendo invitación…","Opening invitation…")}</p>
    {!closed&&error&&<button onClick={()=>location.reload()}>{tr("Volver a intentar","Try again")}</button>}
    <a className="go-link" href="/grupo/">{tr("Mis grupos","My groups")} →</a></section>;
  const joined=data.mine!==null;
  const text=tr("¿Te apuntas a explorar "+target.title+"? Nos vemos en la entrada de "+meet.title+" · ","Join us to explore "+target.title+". Meet at the entrance to "+meet.title+" · ")+dateLabel(data.starts)+tr(" (hora de Perú). Confirma aquí."," (Peru time). Join here.");
  const message=text+" "+url;
  async function share(copy:boolean){
    setStatus("");setManual(false);
    try{
      if(!copy&&navigator.share){await navigator.share({title:"I.GUIDE",text,url});return;}
      await navigator.clipboard.writeText(local?url:message);setStatus(tr("Invitación copiada.","Invitation copied."));
    }catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setManual(true);}
  }
  return <>
    <div className="go-kicker"><Users size={17}/> {tr("MISIÓN EN GRUPO","GROUP MISSION")}</div>
    <h1>{target.title}</h1>
    <section className="go-card">
      <strong className="go-time">{dateLabel(data.starts)} · {tr("hora de Perú","Peru time")}</strong>
      <h2>{tr("Nos vemos en la entrada de ","Meet at the entrance to ")}{meet.title}</h2>
      <a className="go-link" href={placePath(meet)}>{tr("Ver punto de encuentro","See meeting point")} →</a>
      <h2>{tr("Confirmados","Going")} · {data.count}/12</h2>
      {joined && <p role="status"><strong>{data.completed
        ? tr("¡Todos llegaron! Misión completada en grupo.","Everyone arrived! Group mission complete.")
        : tr("Llegaron","Arrived") + " " + data.arrived + " de " + data.count}</strong></p>}
      <ul>{data.members.map(m=><li key={m.seat}>{alias(m)}{m.seat===1?tr(" · organiza"," · host"):""}{m.arrived?tr(" · llegó"," · arrived"):""}{m.seat===data.mine?<b>{tr(" · tú"," · you")}</b>:null}</li>)}</ul>
      <button className="go-small" disabled={busy} onClick={()=>location.reload()}><RefreshCw size={15}/>{tr("Actualizar","Refresh")}</button>
    </section>
    <p className="go-note">{tr("El enlace vence el ","This link expires on ")}{dateLabel(data.expires)} · {tr("hora de Perú","Peru time")}</p>
    <Disclosure/>
    {!joined?<><SymbolChoice symbol={symbol} choose={setSymbol}/><button className="go-main" disabled={busy||data.completed||data.count>=12||data.locked} onClick={()=>void act("join")}>
      {data.locked&&!data.completed?tr("Grupo en marcha","Group underway"):data.completed?tr("Misión completada","Mission complete"):data.count>=12?tr("Grupo completo","Group full"):tr("¡Me apunto!","Count me in!")}</button></>:
      <>{local?<p>{tr("Copia el enlace y pégalo en una ventana privada de esta misma computadora para simular a otra persona.","Copy the link and open it in a private window on this computer to simulate another traveler.")}</p>:<a className="go-button go-main" href={"https://wa.me/?text="+encodeURIComponent(message)} target="_blank" rel="noopener noreferrer"><Send size={18}/>{tr("Invitar por WhatsApp","Invite via WhatsApp")}</a>}
      <div className="go-row">{!local&&<button onClick={()=>void share(false)}>{tr("Compartir","Share")}</button>}<button onClick={()=>void share(true)}><Copy size={16}/>{tr("Copiar","Copy")}</button></div>
      {manual&&<label>{tr("Copia esta invitación","Copy this invitation")}<textarea readOnly value={local?url:message} onFocus={e=>e.target.select()}/></label>}</>}
    {status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}
    <a className="go-button" href={placePath(target)} target={joined?"_blank":undefined} rel="noopener">
      <Compass size={18}/>{tr("Abrir misión del destino","Open destination mission")}
    </a>
    {joined && !data.completed && !data.members.find(member=>member.seat===data.mine)?.arrived &&
      <button disabled={busy} onClick={()=>void act("arrive")}>{tr("Registrar mi llegada en el grupo","Register my group arrival")}</button>}
    <p className="go-note">{tr("Después de confirmar el GPS, informa tu llegada al terminar la misión o desde esta pestaña.","After GPS confirmation, report your arrival at the end of the mission or in this tab.")}</p>
    {joined&&!data.completed&&(!data.locked||data.host)&&(!confirm?<button disabled={busy} className="go-small" onClick={()=>setConfirm(true)}>{data.host?tr("Cancelar el grupo","Cancel group"):tr("Salir del grupo","Leave group")}</button>:
      <div className="go-card"><p>{data.host?tr("Se eliminará el grupo y el enlace dejará de funcionar para todos.","This deletes the group and disables the link for everyone."):tr("Se quitará tu confirmación.","Your RSVP will be removed.")}</p>
        <button disabled={busy} onClick={()=>void act(data.host?"cancel":"leave")}>{tr("Sí, confirmar","Yes, confirm")}</button>
        <button onClick={()=>setConfirm(false)}>{tr("Volver","Go back")}</button></div>)}
    <a className="go-link" href="/grupo/">{tr("Mis grupos","My groups")} →</a>
  </>;
}
export default function ExploreTogether(){
  const en=getAppLanguage()==="en";
  const id=location.hash.slice(1);
  return <main className="together"><div className="go-inner">
    <p className="go-note">{tr("Prueba privada · Los grupos se guardan en este servidor hasta que venza la cita o se reinicie. La lista se cierra a la hora de salida.","Private test · Groups last until they expire or the server restarts. Membership closes at departure.")}</p>
    <header><a href="/"><BrandLogo alt="I.GUIDE"/></a><button onClick={()=>void i18n.changeLanguage(en?"es":"en")}>{en?"Español":"English"}</button></header>
    {!id?<Plan/>:validKey(id)?<Invitation key={id} id={id}/>:<p role="alert">{tr("Enlace de invitación incompleto.","Incomplete invitation link.")}</p>}
    <footer><a className="go-link" href="/">{tr("Ir a la guía","Open the guide")} →</a><span>HUANCAYO · I.GUIDE</span></footer>
  </div></main>;
}

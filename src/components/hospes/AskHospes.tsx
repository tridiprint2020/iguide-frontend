import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {getAppLanguage} from "../../i18n";
import {localAnswer,type Answer} from "../../engine/hospesPilot";

const web = import.meta.env.VITE_PILOT_WEB === "1";

export default function AskHospes(){
  const en=getAppLanguage()==="en";
  const [text,setText]=useState("");
  const [ready,setReady]=useState(false),[useAI,setUseAI]=useState(false);
  const [busy,setBusy]=useState(false);
  const [answer,setAnswer]=useState<(Answer & {assisted:boolean})|null>(null);
  useEffect(()=>{
    if (web) return;
    const controller=new AbortController();
    fetch("/api/estado",{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"})
      .then(r=>r.json()).then(r=>setReady(r.ai===true)).catch(()=>undefined);
    return ()=>controller.abort();
  },[]);
  async function ask(){
    if(busy||!text.trim())return;
    setBusy(true);
    let intent=null;
    if(!web&&ready&&useAI){
      try{
        const r=await fetch("/api/hospes",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",
          headers:{"Content-Type":"application/json"},body:JSON.stringify({question:text.trim(),consent:true}),
          signal:AbortSignal.timeout(9000)});
        if(r.ok)intent=(await r.json()).intent;
      }catch{/* La guía local sigue disponible. */}
    }
    setAnswer({...localAnswer(text,intent),assisted:Boolean(intent)});setBusy(false);
  }
  return <form className="ask-hospes" onSubmit={e=>{e.preventDefault();void ask();}}>
    <label htmlFor="question">{en?"What would you like to do in Huancayo?":"¿Qué te gustaría hacer en Huancayo?"}</label>
    <textarea id="question" required rows={3} maxLength={320} value={text} disabled={busy} onChange={e=>{setText(e.target.value);setAnswer(null)}}
      placeholder={en?"It’s raining. I’d like lunch and a museum.":"Está lloviendo. Quiero almorzar y visitar un museo."}/>
    {!web&&ready?<label><input type="checkbox" checked={useAI} disabled={busy} onChange={e=>setUseAI(e.target.checked)}/>
      {en?" Send only my question to OpenAI to interpret it. Omit personal details.":" Enviar solo mi pregunta a OpenAI para interpretarla. Evita datos personales."}</label>:
      <small>{en?"Local guide · AI disabled":"Guía local · IA desactivada"}</small>}
    <button type="submit" className="pilot-shortcut" disabled={busy||!text.trim()}>{busy?(en?"Checking…":"Consultando…"):(en?"Ask Hospes":"Consultar a Hospes")}</button>
    {answer&&<div role="status">
      <small>{answer.assisted?(en?"AI interpretation · guide data":"Interpretación con IA · datos de la guía"):(en?"Local guide":"Guía local")}</small>
      <p>{answer.message}</p>
      {answer.path&&<Link className="pilot-shortcut" to={answer.path}>{answer.action} →</Link>}
    </div>}
  </form>;
}

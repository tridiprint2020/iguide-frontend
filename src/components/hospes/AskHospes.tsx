import { noteTrial } from "../../engine/trial.ts";
import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {getAppLanguage} from "../../i18n";
import {localAnswer,type Answer} from "../../engine/hospesPilot";

import { Region } from "./Region";

const web = import.meta.env.VITE_PILOT_WEB === "1";

export default function AskHospes(){
  const en=getAppLanguage()==="en";
  const [text,setText]=useState("");
  const [ready,setReady]=useState(false),[useAI,setUseAI]=useState(false);
  const [busy,setBusy]=useState(false);
  const [submission,refresh]=useState(0);
  const [answer,setAnswer]=useState<(Answer & {assisted:boolean})|null>(null);
  useEffect(()=>{
    if (web) return;
    const controller=new AbortController();
    fetch("/api/estado",{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"})
      .then(r=>r.json()).then(r=>setReady(r.ai===true)).catch(()=>undefined);
    return ()=>controller.abort();
  },[]);
  const examples=en
    ? ["Thursday fairs", "Holy Week in Tarma", "What does yapa mean?"]
    : ["Ferias los jueves", "Semana Santa en Tarma", "¿Qué significa yapa?"];
  async function ask(question=text){
    if(busy||!question.trim())return;
    noteTrial("hospes");
    // Un solo camino: localAnswer decide entre lugar, guía regional y ayuda.
    const local=localAnswer(question);
    if (local.guide) refresh(n=>n+1);
    if (web||!ready||!useAI||local.guide) { setAnswer({...local,assisted:false}); return; }
    setBusy(true);
    let intent=null;
      try{
        const r=await fetch("/api/hospes",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",
          headers:{"Content-Type":"application/json"},body:JSON.stringify({question:question.trim(),consent:true}),
          signal:AbortSignal.timeout(9000)});
        if(r.ok)intent=(await r.json()).intent;
      }catch{/* La guía local sigue disponible. */}
    setAnswer({...localAnswer(question,intent),assisted:Boolean(intent)});setBusy(false);
  }
  return <><form className="ask-hospes" onSubmit={e=>{e.preventDefault();void ask();}}>
    <label htmlFor="question">{en?"What would you like to do or discover?":"¿Qué te gustaría hacer o descubrir?"}</label>
    <textarea id="question" required rows={3} maxLength={320} value={text} disabled={busy} onChange={e=>{setText(e.target.value);setAnswer(null)}}
      placeholder={en?"Which market can I visit on Thursday?":"¿Dónde compro los ingredientes de la papa a la huancaína?"}/>
    {!web&&ready?<label><input type="checkbox" checked={useAI} disabled={busy} onChange={e=>setUseAI(e.target.checked)}/>
      {en?" Send only my question to OpenAI to interpret it. Omit personal details.":" Enviar solo mi pregunta a OpenAI para interpretarla. Evita datos personales."}</label>:
      <small>{en?"Local guide · AI disabled":"Guía local · IA desactivada"}</small>}
    <button type="submit" className="pilot-shortcut" disabled={busy||!text.trim()}>{busy?(en?"Checking…":"Consultando…"):(en?"Ask Hospes":"Consultar a Hospes")}</button>
    {answer&&<div role="status" className="hospes-reply">
      <small>{answer.assisted?(en?"AI interpretation · guide data":"Interpretación con IA · datos de la guía"):(en?"Hospes replies":"Hospes responde")}</small>
      <p>{answer.message}</p>
      {answer.suggestion&&<button type="button" className="pilot-shortcut" onClick={()=>{const q=answer.suggestion!;setText(q);void ask(q);}}>
        {en?"Yes, search that":"Sí, busca eso"}</button>}
      {answer.path&&<Link className="pilot-shortcut" to={answer.path}>{answer.action} →</Link>}
    </div>}
    <div className="local-prompts">{examples.map(example=><button key={example} type="button" disabled={busy} onClick={()=>{
      noteTrial("hospes");
      refresh(n=>n+1);setText(example);setAnswer({...localAnswer(example),assisted:false});
    }}>{example}</button>)}
      <button type="button" onClick={()=>document.getElementById("hospes-search")?.focus()}>{en?"App help":"Ayuda con la app"} ↓</button>
    </div>
  </form>
    <Region english={en} compact query={answer?.guide} key={answer?.guide ? submission : "browse"}/>
    </>;
}

import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check, Copy, Share2 } from "lucide-react";
import { hasPrivateDetails } from "../../../server/privacy.mjs";
import { getAppLanguage } from "../../i18n";
import { reportScreen } from "./reportScreen";
import "./pilot.css";

export default function WebFeedback(){
  const en = getAppLanguage()==="en";
  const tr=(es:string,english:string)=>en?english:es;
  // La pantalla viaja en la dirección para que una recarga no la pierda.
  // reportScreen solo acepta nombres conocidos; cualquier otro valor es «Otra pantalla».
  const route=new URLSearchParams(useLocation().search).get("pantalla")??"";
  const from=reportScreen(route, en);
  const [kind,choose]=useState("error");
  const [message,write]=useState("");
  const [result,setResult]=useState("");
  const [manual,setManual]=useState(false);
  const fields=[["error",tr("Algo falló","Something broke")],["dato",tr("Dato incorrecto","Wrong information")],["idea",tr("Tengo una idea","An idea")]];
  const invalid=hasPrivateDetails(message);
  const ready=!invalid && message.trim().length>=3 && message.length<=700;
  const label="I.GUIDE 2.0-"+import.meta.env.VITE_PILOT_REVISION+" · "+from+" · "+(en?"EN":"ES");
  const summary=label+"\n"+fields.find(([id])=>id===kind)?.[1]+"\n"+message.trim();
  function reset(){setResult("");setManual(false)}
  async function share(native:boolean) {
    if(!ready)return;
    reset();
    try {
      if(native){
        await navigator.share({text:summary});
        setResult(tr("Se cerró el menú de compartir.","The share menu closed."));
      } else {
        await navigator.clipboard.writeText(summary);
        setResult(tr("Copiado. Pégalo en el chat de quien te invitó.","Copied. Paste it in your conversation with the tester."));
      }
    } catch(error) {
      if(error instanceof Error && error.name==="AbortError")return;
      setManual(true);
    }
  }
  return <main className="web-report">
    <form className="pilot-dialog" onSubmit={e=>{e.preventDefault();void share(false)}}>
      <Link to="/">{tr("Volver al inicio","Back home")}</Link>
      <h2>{tr("Sugerencias y quejas","Feedback and complaints")}</h2>
      <p className="pilot-hint">{label}</p>
      <label>{tr("¿Qué quieres contar?","What would you like to share?")}
        <select value={kind} onChange={e=>{choose(e.target.value);reset()}}>
          {fields.map(([id,text])=><option key={id} value={id}>{text}</option>)}
        </select>
      </label>
      <label>{tr("Tu mensaje","Your message")}
        <textarea rows={5} maxLength={700} value={message} aria-invalid={invalid} aria-describedby="report-help"
          onChange={e=>{write(e.target.value);reset()}} placeholder={tr("¿Qué ocurrió y qué esperabas?","What happened and what did you expect?")}/>
      </label>
      <p id="report-help" className="pilot-hint">{tr("Omite nombres, teléfonos, enlaces y ubicaciones. Copia el informe o compártelo con quien te invitó. Tú eliges el destinatario. I.GUIDE no lo envía ni lo guarda automáticamente.",
        "Leave out names, phone numbers, links and locations. Copy or share with the person who invited you. You choose the recipient. I.GUIDE does not send or store it automatically.")}</p>
      {invalid && <p role="alert">{tr("Quita los datos personales, las coordenadas o los enlaces.","Remove personal details, coordinates or links.")}</p>}
      <button className="pilot-shortcut" disabled={!ready} type="submit"><Copy size={17}/>{tr("Copiar informe","Copy report")}</button>
      {typeof navigator.share==="function" && <button type="button" className="pilot-shortcut" disabled={!ready} onClick={()=>void share(true)}><Share2 size={17}/>{tr("Elegir dónde compartir","Choose where to share")}</button>}
      {result && <p role="status"><Check size={16}/>{result}</p>}
      {manual && ready && <label>{tr("Selecciona y copia tu informe","Select and copy your report")}<textarea rows={5} readOnly value={summary} onFocus={e=>e.target.select()}/></label>}
    </form>
  </main>;
}

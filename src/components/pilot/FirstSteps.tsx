import {ChevronsRight, Settings2} from "lucide-react";
import {Link} from "react-router-dom";
import {getAppLanguage} from "../../i18n";

export default function FirstSteps(){
  const web=import.meta.env.VITE_PILOT_WEB==="1";
  const en=getAppLanguage()==="en";
  const tr=(es:string,english:string)=>en?english:es;
  return <div className="pilot-start">
    <details className="test-guide">
      <summary>{tr("¿Qué puedo probar?","What can I try?")}</summary>
      <ol>
        <li><Link to="/guardianes">{tr("Posa con Atoq","Pose with Atoq")} <ChevronsRight size={15}/></Link>
          {tr("Toca «Foto AR», acomoda a Atoq con el dedo y descarga tu recuerdo.","Tap AR photo and move the figure before downloading your photo.")}</li>
        <li><Link to="/hospes">{tr("Pregúntale a Hospes","Ask Hospes")} <ChevronsRight size={15}/></Link>
          {tr("Prueba «¿Qué ferias hay el jueves?».","Try “What fairs are on Thursday?”")}</li>
        <li><Link to="/explorer">{tr("Revisa un local","Check a listing")} <ChevronsRight size={15}/></Link>
          {tr("Usa «Opinar» en la ficha para contarnos qué cambiarías.","See an error? Tap Feedback on the listing so we know which place to correct.")}</li>
      </ol>
      {web&&<p>{import.meta.env.PILOT_WHATSAPP?tr("Toca «Abrir WhatsApp de I.GUIDE» y después «Enviar» en el chat. Las misiones en grupo se prueban en PC.",
        "Tap “Open I.GUIDE WhatsApp”, then “Send” in the chat. Group missions are tested on the desktop."):tr("Comparte el informe con quien te invitó. Las misiones en grupo están disponibles en la prueba de PC.",
        "Share your report with whoever invited you. Group missions are available in the desktop pilot.")}</p>}
    </details>
    {!web&&<Link to="/admin/piloto"><Settings2 size={16}/>{tr("Administrar prueba","Manage pilot")}</Link>}
  </div>;
}

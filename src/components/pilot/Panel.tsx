import { ChevronsRight, Users, Images, Settings2 } from "lucide-react";
import { Link } from "react-router-dom";
import { getAppLanguage } from "../../i18n";
import FeedbackButton from "./FeedbackButton";
import "./pilot.css";

const web=import.meta.env.VITE_PILOT_WEB==="1";

export default function Panel({home=false}:{home?:boolean}) {
  const en = getAppLanguage() === "en";
  const tr=(es:string,english:string)=>en?english:es;
  return <div className={home?"pilot-bar":"pilot-footer"}>
    <div className="pilot-brand">
      <span>I.GUIDE 2.0</span>
      <span>{web?tr("Prueba privada","Private test"):tr("Piloto local","Local pilot")} · {import.meta.env.VITE_PILOT_REVISION}</span>
    </div>
    <div className="pilot-bar-row">
      <FeedbackButton variant="long"/>
      {home&&<Link to="/memory-cards"><Images size={17}/>{tr("Mis recuerdos","My memories")}</Link>}
      {home&&!web&&<Link to="/grupo/"><Users size={17}/>{tr("Misiones en grupo","Group missions")}</Link>}
      {home&&!web&&<Link to="/admin/piloto"><Settings2 size={17}/>{tr("Administrar prueba","Manage pilot")}</Link>}
    </div>
    {home&&<details className="test-guide">
      <summary>{tr("¿Primera vez? Prueba estas tres cosas","First visit? Try these three things")}</summary>
      <ol>
        <li><Link to="/guardianes">{tr("Posa con Atoq","Pose with Atoq")} <ChevronsRight size={15}/></Link>
          {tr("Toca Foto AR y mueve la figura antes de descargar la foto.","Tap AR photo and move the figure before downloading your photo.")}</li>
        <li><Link to="/hospes">{tr("Pregúntale a Hospes","Ask Hospes")} <ChevronsRight size={15}/></Link>
          {tr("Prueba «¿Qué ferias hay el jueves?».","Try “What fairs are on Thursday?”")}</li>
        <li><Link to="/explorer">{tr("Revisa un local","Check a listing")} <ChevronsRight size={15}/></Link>
          {tr("Si ves un error, pulsa Opinar en la ficha. Así sabremos qué lugar corregir.","See an error? Tap Feedback on the listing so we know which place to correct.")}</li>
      </ol>
      {web&&<p>{tr("En esta prueba las misiones son individuales. Los grupos se ensayan en la PC.",
        "This pilot has individual missions. Group missions are being tested on the computer.")}</p>}
    </details>}
    <Link className="pilot-privacy-link" to="/privacidad">{tr("Aviso de privacidad","Privacy notice")}</Link>
  </div>;
}

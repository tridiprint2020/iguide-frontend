import { Users, Images } from "lucide-react";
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
    </div>
    <Link className="pilot-privacy-link" to="/privacidad">{tr("Aviso de privacidad","Privacy notice")}</Link>
  </div>;
}

import {useState} from "react";
import {readTrial,startTrial,stopTrial} from "../../engine/trial";
import FeedbackButton from "./FeedbackButton";
import {ChevronsRight, Settings2} from "lucide-react";
import {Link} from "react-router-dom";
import {getAppLanguage} from "../../i18n";

export default function FirstSteps(){
  const [counting,setCounting]=useState(()=>!!readTrial());
  const [failed,setFailed]=useState(false);
  function toggle(){
    const ok=counting?stopTrial():startTrial();
    setFailed(!ok);
    if(ok)setCounting(!counting);
  }
  const web=import.meta.env.VITE_PILOT_WEB==="1";
  const en=getAppLanguage()==="en";
  const tr=(es:string,english:string)=>en?english:es;
  return <div className="pilot-start">
    <details className="test-guide">
      <summary>{tr("¿Qué puedo probar?","What can I try?")}</summary>
      <div className="trial-start">
        <b>{tr("Ayúdanos a mejorar","Help us improve")}</b>
        <p>{tr("Si activas el conteo, esta pestaña recordará desde ahora las funciones que uses y hasta 10 lugares por categoría. Podrás revisar y compartir el resumen en «Mi prueba».",
        "If you start counting, this tab will remember the features you use and up to 10 places per category from now on. Review and share your summary in My trial.")}</p>
        <button type="button" onClick={toggle}>{counting?tr("Detener y borrar conteo","Stop and erase counts"):tr("Contar mi prueba","Count my activity")}</button>
        {failed&&<p role="alert">{tr("No se pudo cambiar el conteo en este navegador.","This browser couldn’t change the setting.")}</p>}
      </div>
      <ol>
        <li><Link to="/guardianes">{tr("Posa con Atoq","Pose with Atoq")} <ChevronsRight size={15}/></Link>
          {tr("Toca «Foto AR» y mueve a Atoq con el dedo. Para sumarlo a tu colección, toca «Ir a la misión» y completa la visita a Torre Torre.","Tap AR photo and drag Atoq into place. To collect him, tap Go to mission and complete your visit to Torre Torre.")}</li>
        <li><Link to="/hospes">{tr("Pregúntale a Hospes","Ask Hospes")} <ChevronsRight size={15}/></Link>
          {tr("Prueba «¿Qué ferias hay el jueves?».","Try “What fairs are on Thursday?”")}</li>
        <li><Link to="/explorer">{tr("Revisa un local","Check a listing")} <ChevronsRight size={15}/></Link>
          {tr("Usa «Opinar» en la ficha para contarnos qué cambiarías.","Tap Feedback on the listing to tell us what you would change.")}</li>
      </ol>
      {web&&<p>{import.meta.env.PILOT_EMAIL?tr("En «Opinar», toca «Enviar por correo» y después «Enviar» en tu app de correo. Las misiones en grupo se prueban en PC.",
        "In Feedback, tap “Send by email”, then “Send” in your email app. Group missions are tested on the desktop."):import.meta.env.PILOT_WHATSAPP?tr("Toca «Abrir WhatsApp de I·GUIDE» y después «Enviar» en el chat. Las misiones en grupo se prueban en PC.",
        "Tap “Open I·GUIDE WhatsApp”, then “Send” in the chat. Group missions are tested on the desktop."):tr("Comparte el informe con quien te invitó. Las misiones en grupo están disponibles en la prueba de PC.",
        "Share your report with whoever invited you. Group missions are available in the desktop pilot.")}</p>}
      {web&&<p>{tr("Los enlaces que compartes se ven largos porque esta es la versión de prueba. Con el dominio propio de I·GUIDE serán cortos.",
        "Shared links look long because this is the test version. With I·GUIDE’s own domain they will be short.")}</p>}
    </details>
    {/* «Mi prueba» solo aparece si la persona activó el conteo. */}
    {counting&&<FeedbackButton variant="trial"/>}
    {counting&&<button className="trial-stop" type="button" onClick={toggle}>{tr("Conteo activo · Detener y borrar","Counting on · Stop and erase")}</button>}
    {!web&&<Link to="/admin/piloto"><Settings2 size={16}/>{tr("Administrar prueba","Manage pilot")}</Link>}
  </div>;
}

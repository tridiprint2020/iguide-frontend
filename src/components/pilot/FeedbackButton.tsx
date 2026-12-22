import { lazy, Suspense, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { MessageCircle, X } from "lucide-react";
import { getAppLanguage } from "../../i18n";
import { screenKey } from "./reportScreen";

const Feedback=import.meta.env.MODE==="piloto"?lazy(()=>import("./WebFeedback")):null;

export default function FeedbackButton({place,variant="short",photo=false}:{
  place?:string; photo?:boolean; variant?:"trial"|"short"|"side"|"long"|"camera"
}) {
  const {pathname}=useLocation();
  const dialog=useRef<HTMLDialogElement>(null);
  const [opened,setOpened]=useState(false);
  const en=getAppLanguage()==="en";
  const title=variant==="trial"?(en?"My trial":"Mi prueba"):en?"Feedback & complaints":"Sugerencias y quejas";
  const screen=photo?"ar":screenKey(pathname.split("/")[1]||"inicio");

  return <>
    <button type="button" aria-label={title} title={title} aria-haspopup="dialog"
      className={"pilot-opinion opinion-"+variant} onClick={()=>{
        setOpened(true);dialog.current?.showModal();
      }}>
      <MessageCircle size={variant==="side"?21:17} aria-hidden/>
      <span>{variant==="long"||variant==="trial"?title:en?"Feedback":"Opinar"}</span>
    </button>
    {typeof document!=="undefined" && document.body && createPortal(
      <dialog ref={dialog} className="pilot-dialog" aria-label={title} onClose={()=>setOpened(false)}>
        <button type="button" className="pilot-x" aria-label={en?"Close":"Cerrar"} onClick={()=>dialog.current?.close()}><X size={18}/></button>
        {opened&&Feedback&&<Suspense fallback={<p>{en?"Loading…":"Cargando…"}</p>}>
          <Feedback initialTrial={variant==="trial"} screen={screen} place={place} close={()=>dialog.current?.close()}/>
        </Suspense>}
      </dialog>,document.body)}
  </>;
}

import MissionARButton from "../ar/MissionARButton";
import { lazy, Suspense, useState } from "react";
import { Scan } from "lucide-react";
import { tx } from "../../i18n";
import "./SeeCollectible.css";

const Viewer = import.meta.env.MODE === "piloto" ? lazy(() => import("./CollectibleViewer")) : null;

export default function SeeCollectible({id,name,place}: {id: string; name: string; place?: string}) {
  const [open,setOpen] = useState(false);
  if (!Viewer) return null;
  return <>
    {place ? <MissionARButton place={place} onClick={() => setOpen(true)}/> :
    <button type="button" className="see-collectible" aria-haspopup="dialog"
      aria-label={tx("Ver en AR") + " · " + tx(name)} onClick={() => setOpen(true)}>
      <Scan size={18} aria-hidden="true" />{tx("Ver en AR")}
    </button>}
    {open && <Suspense fallback={<p role="status">{tx("Cargando…")}</p>}>
      <Viewer id={id} close={() => setOpen(false)}/>
    </Suspense>}
  </>;
}

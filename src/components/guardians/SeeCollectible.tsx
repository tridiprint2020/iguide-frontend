import { canPose } from "../../engine/photoAccess";
import MissionARButton from "../ar/MissionARButton";
import { lazy, Suspense, useState } from "react";
import { Camera, Scan } from "lucide-react";
import { tx } from "../../i18n";
import "./SeeCollectible.css";

const Viewer = import.meta.env.MODE === "piloto" ? lazy(() => import("./CollectibleViewer")) : null;
const Photo = import.meta.env.MODE === "piloto" ? lazy(() => import("./GuardianPhoto")) : null;


export default function SeeCollectible({id,name,place,collected=false,primary=false}: {id: string; name: string; place?: string; collected?: boolean; primary?: boolean}) {
  const [open,setOpen] = useState<"viewer" | "photo" | null>(null);
  const allowed = canPose(id, collected);
  if (!Viewer) return null;
  return <>
    {primary && allowed ? <button type="button" className="figure-photo figure-photo--primary" aria-haspopup="dialog"
        onClick={() => setOpen("photo")}>
        <Camera size={22} aria-hidden="true"/>{tx("Foto con {{name}}", { name: tx(name) })}
      </button> :
    place ? <MissionARButton place={place} onClick={() => setOpen("viewer")}/> :
      <div className="figure-actions">
        {!collected && <small className="figure-access">{tx(allowed ? "Foto de bienvenida" : "Foto al llegar")}</small>}
        {allowed && <button type="button" className="figure-photo" aria-haspopup="dialog"
          aria-label={tx("Foto con {{name}}", { name: tx(name) })} onClick={() => setOpen("photo")}>
          <Camera size={18} aria-hidden="true"/>{tx("Foto AR")}
        </button>}
        <button type="button" className="see-collectible" aria-haspopup="dialog"
          aria-label={tx("Ver en AR") + " · " + tx(name)} onClick={() => setOpen("viewer")}>
          <Scan size={18} aria-hidden="true" />{tx("Ver en AR")}
        </button>
      </div>}
    {open && <Suspense fallback={<p role="status">{tx("Cargando…")}</p>}>
      {open === "photo" && allowed && Photo
        ? <Photo id={id} name={name} close={() => setOpen(null)}/>
        : <Viewer id={id} close={() => setOpen(null)}/>}
    </Suspense>}
  </>;
}

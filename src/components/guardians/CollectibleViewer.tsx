import { Link } from "react-router-dom";
import { noteTrial } from "../../engine/trial.ts";
import { canPose } from "../../engine/photoAccess";
import { useEffect, useRef, useState } from "react";
import { Camera,ChevronLeft,ChevronRight,MoveHorizontal,Pause,Play,X } from "lucide-react";
import { WebGLRenderer } from "three";
import { figureStage } from "../../engine/figures/stage";
import { releaseRenderer } from "../../engine/figures/releaseRenderer";
import GuardianPhoto from "./GuardianPhoto";
import { useCollectibleCollection } from "../../hooks/useCollectibleCollection";
import { getExperienceById } from "../../repository/catalogRepository";
import { tx } from "../../i18n";
import "./CollectibleViewer.css";

export default function CollectibleViewer({id,close}: {id:string;close:()=>void}) {
  const {guardians,stickers} = useCollectibleCollection("mantaro");
  const items = [...guardians,...stickers];
  const [index,setIndex] = useState(()=>Math.max(0,items.findIndex(item=>item.id === id)));
  const item = items[index];
  const place = item.experienceId && getExperienceById(item.experienceId);
  const planned = place && place.type === "expedition" && place.advancePlanning;
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<WebGLRenderer|null>(null);
  const [graphics,setGraphics] = useState(true);
  const [camera,setCamera] = useState(false);
  const [paused,setPaused] = useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const frozen = useRef(paused);
  const turn = useRef(0);
  const drag = useRef<number | null>(null);

  useEffect(()=>{
    if (camera) return;
    const panel=dialog.current!, surface=canvas.current!;
    panel.showModal();
    const failed=()=>setGraphics(false);
    surface.addEventListener("webglcontextlost", failed);
    let failedFrame = 0;
    try {
      renderer.current = new WebGLRenderer({canvas:surface,alpha:true,antialias:true});
      renderer.current.setPixelRatio(Math.min(2,window.devicePixelRatio));
    } catch { failedFrame=requestAnimationFrame(failed); }
    return ()=>{
      cancelAnimationFrame(failedFrame);
      surface.removeEventListener("webglcontextlost",failed);
      releaseRenderer(renderer.current, surface);
      renderer.current=null;
      panel.close();
    };
  },[camera]);

  useEffect(()=>{ frozen.current=paused; },[paused]);
  useEffect(()=>{
    const gpu=renderer.current, surface=canvas.current;
    if(camera || !gpu || !surface || !graphics) return;
    const stage=figureStage(item.id);
    noteTrial("figures");
    turn.current=0;
    let time=0, previous=performance.now(), frame=0, w=0,h=0, lastTurn=NaN;
    const measure=()=>{
      w=surface.clientWidth;
      h=surface.clientHeight;
      gpu.setSize(w,h,false);
      lastTurn=NaN;
    };
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(surface);
    function draw(now:number) {
      const dt=Math.max(0,Math.min(.06,(now-previous)/1000));
      previous=now;
      if (!frozen.current) time+=dt;
      if (!frozen.current || lastTurn!==turn.current) {
        stage.draw(gpu!,w,h,w/2,h/2,Math.min(w,h)*.78,time,false,turn.current);
        lastTurn=turn.current;
      }
      frame=requestAnimationFrame(draw);
    }
    draw(previous);
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();stage.dispose()};
  },[item.id,graphics,camera]);

  if (camera && canPose(item.id, item.collected)) return <GuardianPhoto id={item.id} name={item.name} close={()=>setCamera(false)}/>;
  function step(direction:number){setIndex(pos=>(pos+items.length+direction)%items.length)}
  return <dialog className="ar-gallery" ref={dialog} aria-labelledby="figure-title"
    onCancel={e=>{e.preventDefault();close()}}
    onClose={()=>{ if (dialog.current?.isConnected && !dialog.current.open) close(); }}
    onKeyDown={e=>{if(e.key==="ArrowRight")step(1);if(e.key==="ArrowLeft")step(-1)}}>
    <div className="ar-gallery__view">
      <header>
        <span>I·GUIDE <b>AR</b></span>
        <button type="button" onClick={close} aria-label={tx("Cerrar")} autoFocus><X/></button>
      </header>
      <div className="ar-gallery__stage">
        <canvas ref={canvas} role="img" aria-label={tx(item.name)}
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current=e.clientX}}
          onPointerMove={e=>{
            if(drag.current===null)return;
            turn.current+=(e.clientX-drag.current)*.015;
            drag.current=e.clientX;
          }}
          onLostPointerCapture={()=>{drag.current=null}}/>
        {!graphics && <p role="alert">{tx("El navegador no pudo dibujar la figura 3D.")}</p>}
        <button type="button" aria-label={tx("Anterior")} onClick={()=>step(-1)}><ChevronLeft/></button>
        <button type="button" aria-label={tx("Siguiente")} onClick={()=>step(1)}><ChevronRight/></button>
        {graphics && <span><MoveHorizontal size={17}/>{tx("Desliza para girar")}</span>}
      </div>
      <footer>
        <div aria-live="polite">
          <small>{item.collected ? tx("Coleccionado") : tx("Vista previa")} · {index+1} / {items.length}</small>
          <h2 id="figure-title">{tx(item.name)}</h2>
          <p>{place && place.title}</p>
          {!item.collected && <p>{tx(planned
            ? "Para obtenerlo, completa su misión con GPS. Planifica la salida con anticipación."
            : "Para obtenerlo, completa su misión con GPS.")}</p>}
        </div>
        {graphics && <section>
          <button type="button" onClick={()=>setPaused(p=>!p)} aria-label={tx(paused?"Reanudar animación":"Pausar animación")}>
            {paused?<Play size={20}/>:<Pause size={20}/>}
          </button>
          {canPose(item.id, item.collected) ? <button type="button" className="ar-gallery__camera" onClick={()=>setCamera(true)}>
            <Camera size={19}/>{tx("Foto AR")}
          </button> : <small>{tx("Foto al llegar")}</small>}
        </section>}
        {place && place.isActive!==false && <Link className="ar-gallery__mission"
          to={`/expedition/${place.slug}`} onClick={close}>
          {tx(planned?"Ver cómo planificar":"Ir a la misión")} <ChevronRight size={18} aria-hidden/>
        </Link>}
      </footer>
    </div>
  </dialog>;
}

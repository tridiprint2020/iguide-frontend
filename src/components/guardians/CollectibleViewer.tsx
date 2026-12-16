import { useEffect, useRef, useState } from "react";
import { Camera,CameraOff,ChevronLeft,ChevronRight,MoveHorizontal,Pause,Play,X } from "lucide-react";
import { WebGLRenderer } from "three";
import { figureStage } from "../../engine/figures/stage";
import { requestRearCameraStream, stopArCameraStream } from "../../engine/arSensorEngine";
import { useCollectibleCollection } from "../../hooks/useCollectibleCollection";
import { getExperienceById } from "../../repository/catalogRepository";
import { tx } from "../../i18n";
import "./CollectibleViewer.css";

type CameraState = "off" | "pending" | "live" | "failed";

export default function CollectibleViewer({id,close}: {id:string;close:()=>void}) {
  const {guardians,stickers} = useCollectibleCollection("mantaro");
  const items = [...guardians,...stickers];
  const [index,setIndex] = useState(()=>Math.max(0,items.findIndex(item=>item.id === id)));
  const item = items[index];
  const place = item.experienceId && getExperienceById(item.experienceId);
  const planned = place && place.type === "expedition" && place.advancePlanning;
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<WebGLRenderer|null>(null);
  const [graphics,setGraphics] = useState(true);
  const [camera,setCamera] = useState<CameraState>("off");
  const cameraRequest = useRef({id:0});
  const [paused,setPaused] = useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const frozen = useRef(paused);
  const turn = useRef(0);
  const drag = useRef<number | null>(null);

  function stopCamera() {
    cameraRequest.current.id++;
    const target = video.current;
    if (target) {
      stopArCameraStream(target.srcObject as MediaStream | null);
      target.srcObject = null;
    }
    setCamera("off");
  }

  async function toggleCamera() {
    if (camera==="live" || camera==="pending") { stopCamera(); return; }
    const ticket = ++cameraRequest.current.id;
    setCamera("pending");
    try {
      const stream = await requestRearCameraStream();
      if (!video.current || ticket!==cameraRequest.current.id || document.hidden) {
        stopArCameraStream(stream);
        return;
      }
      video.current.srcObject = stream;
      await video.current.play();
      if (ticket===cameraRequest.current.id) setCamera("live");
    } catch {
      if (ticket!==cameraRequest.current.id) return;
      stopCamera();
      setCamera("failed");
    }
  }

  useEffect(()=>{
    const panel=dialog.current!, target=video.current!, surface=canvas.current!;
    const pending = cameraRequest.current;
    panel.showModal();
    const hide=()=>{if(document.hidden)stopCamera()};
    const failed=()=>{setGraphics(false);stopCamera()};
    window.addEventListener("pagehide", stopCamera);
    document.addEventListener("visibilitychange",hide);
    surface.addEventListener("webglcontextlost", failed);
    let failedFrame = 0;
    try {
      renderer.current = new WebGLRenderer({canvas:surface,alpha:true,antialias:true});
      renderer.current.setPixelRatio(Math.min(2,window.devicePixelRatio));
    } catch { failedFrame=requestAnimationFrame(failed); }
    return ()=>{
      cancelAnimationFrame(failedFrame);
      pending.id++;
      window.removeEventListener("pagehide",stopCamera);
      document.removeEventListener("visibilitychange",hide);
      surface.removeEventListener("webglcontextlost",failed);
      stopArCameraStream(target.srcObject as MediaStream | null);
      target.srcObject=null;
      renderer.current?.dispose();
      renderer.current=null;
      panel.close();
    };
  },[]);

  useEffect(()=>{ frozen.current=paused; },[paused]);
  useEffect(()=>{
    const gpu=renderer.current, surface=canvas.current;
    if(!gpu || !surface || !graphics) return;
    const stage=figureStage(item.id);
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
  },[item.id,graphics]);

  const live=camera==="live";
  function step(direction:number){setIndex(pos=>(pos+items.length+direction)%items.length)}
  return <dialog className="ar-gallery" ref={dialog} aria-labelledby="figure-title"
    onCancel={e=>{e.preventDefault();close()}}
    onKeyDown={e=>{if(e.key==="ArrowRight")step(1);if(e.key==="ArrowLeft")step(-1)}}>
    <video ref={video} muted playsInline aria-hidden="true" hidden={!live}/>
    <div className="ar-gallery__view">
      <header>
        <span>I.GUIDE <b>AR</b></span>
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
            ? "Solo vista previa. Esta salida requiere planificación previa."
            : "Para obtenerlo, completa su misión con GPS.")}</p>}
        </div>
        {camera==="failed" && <p role="status">{tx("No se pudo abrir la cámara. Puedes seguir girando la figura.")}</p>}
        {graphics && <section>
          <button type="button" onClick={()=>setPaused(p=>!p)} aria-label={tx(paused?"Reanudar animación":"Pausar animación")}>
            {paused?<Play size={20}/>:<Pause size={20}/>}
          </button>
          <button type="button" className="ar-gallery__camera" onClick={toggleCamera}>
            {live?<CameraOff size={19}/>:<Camera size={19}/>}
            {tx(live ? "Apagar cámara" : camera==="pending" ? "Cancelar" : "Ver con mi cámara")}
          </button>
        </section>}
      </footer>
    </div>
  </dialog>;
}

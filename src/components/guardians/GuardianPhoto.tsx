import { noteTrial } from "../../engine/trial.ts";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowLeft, Camera, Check, Download, ImagePlus, Minus, Plus, RotateCcw, Share2, SwitchCamera,
} from "lucide-react";
import {
  composePortrait, fitPose, freezePhoto, gesture, initialPose, maxSize, minSize, movePose, readPortraitFile,
} from "../../engine/guardianPhoto";
import { keepGuardianPhoto, type GuardianPhotoEntry } from "../../engine/guardianAlbum";
import { canShareFiles, currentSaveWay, downloadPhoto, sharePhoto } from "../../engine/savePhoto";
import { tx } from "../../i18n";
import FeedbackButton from "../pilot/FeedbackButton";
import {figures} from "../../engine/arCollection";
import PortraitFigure from "./PortraitFigure";
import { usePortraitCamera } from "./usePortraitCamera";
import { loadBrand, watermark } from "../sharing/brandWatermark";
import { brandFill, brandMargin, brandPad, brandRadius, brandShare, brandSideFor } from "../../engine/photoBrand";
import "./GuardianPhoto.css";

type SaveMemory = (photo: Blob) => Promise<void>;
export type FieldPortrait = {
  id: string;
  name: string;
  mission: { stream: MediaStream; atShutter: () => SaveMemory };
};
type Props = { id: string; name: string; initialFrame?: HTMLCanvasElement; mission?: FieldPortrait["mission"]; close: () => void };
type Shot = { frame: HTMLCanvasElement; save?: SaveMemory };

// La misma marca que lleva el JPEG, con las mismas proporciones, para que la foto guardada sea la que se ve.
function BrandCorner({ ratio, side }: { ratio: number; side: "left" | "right" }) {
  const short = Math.min(1, 1 / ratio) * 100; // lado corto en cqw del cuadro
  const logo = short * brandShare, pad = logo * brandPad, margin = short * brandMargin;
  return <span className="gp-brand" aria-hidden="true" style={{
    [side]: margin + "cqw", bottom: margin + "cqw", padding: pad + "cqw",
    borderRadius: pad * brandRadius + "cqw", background: brandFill }}>
    <img src={watermark} alt="" style={{ width: logo + "cqw" }}/>
  </span>;
}

const photoName = (id: string) => "I.GUIDE-" + id + "-" + Date.now() + ".jpg";

export default function GuardianPhoto({ id, name, mission, initialFrame, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const figure = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const phoneCamera = useRef<HTMLInputElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [pose, setPose] = useState(initialPose);
  const [shot, setShot] = useState<Shot | null>(() => initialFrame && !mission ? { frame: initialFrame } : null);
  const [graphics, setGraphics] = useState<boolean | null>(null);
  // Android puede descartar el dibujo 3D al cambiar de app: se vuelve a crear antes de rendirse.
  const [figureTry, setFigureTry] = useState(0);
  const figureLosses = useRef(0);
  const figureReady = useCallback((ok: boolean) => {
    if (ok || figureLosses.current >= 2) { setGraphics(ok); return; }
    figureLosses.current += 1;
    setGraphics(null);
    setFigureTry(n => n + 1);
  }, [setGraphics, setFigureTry]);
  const [busy, setBusy] = useState(false);
  const [way] = useState(currentSaveWay);
  const [shareable] = useState(canShareFiles);
  // La copia de «Mis fotos»: una sola por foto tomada, aunque después se mueva la figura.
  const [kept, setKept] = useState<{ shot: Shot; entry: GuardianPhotoEntry } | null>(null);
  const [feedback, setFeedback] = useState("");
  // Una foto guardada no se vuelve a guardar sin cambios: evita copias repetidas sin querer.
  const [savedFor, setSavedFor] = useState<{ pose: typeof pose; shot: Shot | null } | null>(null);
  const saved = !!shot && savedFor?.shot === shot && savedFor.pose === pose;
  const [landscape, setLandscape] = useState(() => matchMedia("(orientation: landscape)").matches);
  const {video: videoRef, state, selfie, restart, problem, slow} = usePortraitCamera(mission?.stream, Boolean(shot) || graphics === false);
  const ratio = shot ? shot.frame.width/shot.frame.height : landscape ? 4/3 : 3/4;
  const current = fitPose(pose, ratio);
  const ready = state === "ready";
  const canShoot = ready && graphics && !busy;
  const title = tx("Foto con {{name}}", { name: tx(name) });

  useEffect(() => { void loadBrand(); }, []);
  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    const query = matchMedia("(orientation: landscape)");
    const rotate = () => setLandscape(query.matches);
    query.addEventListener("change", rotate);
    return () => { query.removeEventListener("change", rotate); panel.close(); };
  }, []);
  useLayoutEffect(() => {
    const mount = image.current!;
    if (shot) mount.replaceChildren(shot.frame);
    return () => mount.replaceChildren();
  }, [shot]);

  function move(e: PointerEvent<HTMLDivElement>) {
    const touches = fingers.current;
    if (busy || !touches.has(e.pointerId)) return;
    const before = gesture([...touches.values()]);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = gesture([...touches.values()]);
    const bounds = e.currentTarget.getBoundingClientRect();
    setPose(p => movePose(p, before, after, bounds));
    setFeedback("");
  }

  function resize(size: number) {
    setPose(fitPose({ ...current, size }, ratio));
    setFeedback("");
  }

  function shoot() {
    const video = videoRef.current;
    if (!video || !canShoot) return;
    try {
      if (video.readyState < 2 || !(video.srcObject as MediaStream | null)?.active) throw Error("video");
      const frame = freezePhoto(video, ratio, selfie);
      const next: Shot = { frame, save: mission?.atShutter() };
      setPose(current);
      setShot(next);
      setFeedback("");
      // Como en la cámara del celular: la foto queda guardada al tomarla, sin otro paso.
      if (!mission) void save(next, current, way === "download");
    } catch { setFeedback(tx("Espera a que la cámara esté lista e inténtalo otra vez.")); }
  }

  async function pick(input?: File) {
    if (!input || mission || busy) return;
    setBusy(true);
    setFeedback(tx("Preparando tu foto…"));
    try {
      setShot({ frame: await readPortraitFile(input) });
      setFeedback("");
    } catch { setFeedback(tx("Prueba con una foto JPG, PNG o WebP.")); }
    finally { setBusy(false); }
  }

  async function save(target = shot, at = pose, gallery = true) {
    if (!target || busy || !graphics || !figure.current) return;
    setBusy(true);
    try {
      const photo = await composePortrait(target.frame, figure.current, at, await loadBrand());
      if (target.save) {
        await target.save(photo);
        setFeedback(tx("Guardada en Mis recuerdos."));
        window.setTimeout(close, 1400);
        setSavedFor({ pose: at, shot: target });
        noteTrial("photo");
        return;
      }
      const keeping = keepGuardianPhoto(photo, id, kept?.shot === target ? kept.entry : undefined)
        .then(entry => { setKept({ shot: target, entry }); return true; }, () => false);
      if (!gallery) {
        if (!await keeping) setFeedback(tx("La foto todavía no se guardó. Toca «Guardar en la galería»."));
        return;
      }
      if (way === "download") {
        downloadPhoto(photo, photoName(id));
        setFeedback(tx(await keeping
          ? "Guardada en «Mis fotos» y en tu galería, álbum «Descargas» o «Download»."
          : "Guardada en tu galería, álbum «Descargas» o «Download». No se pudo sumar a «Mis fotos»."));
      } else if (way === "share") {
        if (!await sharePhoto(photo, photoName(id))) {
          setFeedback(tx("Falta la galería: toca «Guardar en la galería» y elige «Guardar imagen»."));
          return;
        }
        setFeedback(tx("Listo. Si elegiste «Guardar imagen», la foto está en tu galería."));
      } else {
        setFeedback(tx("Este navegador no deja guardar en la galería. Haz una captura de pantalla o abre I·GUIDE en Chrome o Safari."));
        return;
      }
      setSavedFor({ pose: at, shot: target });
      noteTrial("photo");
    } catch { setFeedback(tx("No se pudo guardar. Tu foto sigue aquí. Vuelve a intentarlo.")); }
    finally { setBusy(false); }
  }

  async function share() {
    if (!shot || busy || !figure.current) return;
    setBusy(true);
    try { await sharePhoto(await composePortrait(shot.frame, figure.current, pose, await loadBrand()), photoName(id)); }
    catch { setFeedback(tx("No se pudo compartir. Vuelve a intentarlo.")); }
    finally { setBusy(false); }
  }

  const opinion=<FeedbackButton photo variant="camera" place={figures.find(f=>f.id===id)?.experienceId}/>;
  const error = graphics === false ? tx("El navegador no pudo dibujar la figura 3D.") :
    !shot && state === "error" ? tx(
      problem === "camera-denied" ? "La cámara está bloqueada para I·GUIDE. Toca el ícono junto a la dirección web, entra a Permisos, permite la Cámara y vuelve a intentar."
      : problem === "camera-busy" ? "Otra app o pestaña está usando la cámara. Ciérrala y toca Reintentar."
      : problem === "camera-frozen" ? "La cámara se quedó sin imagen. Cierra otras apps que la usen y toca Reintentar."
      : "Cámara no disponible") : "";
  return <dialog className="gp" ref={dialog} aria-label={title}
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}
    onClose={() => {
      // El botón Atrás de Android puede cerrar la ventana sin avisar antes: la app debe enterarse.
      const panel = dialog.current;
      if (!panel?.isConnected || panel.open) return;
      if (busy) panel.showModal(); else close();
    }}>
    <div className="gp-shell">
      <div className="gp-heading">
        <button type="button" aria-label={tx("Volver")} disabled={busy} onClick={close}><ArrowLeft/></button>
        <div><span>I·GUIDE AR</span><h2>{title}</h2></div>
        {shot&&opinion}
        {!mission && !shot && <button type="button" disabled={busy}
          onClick={() => { setFeedback(""); restart(true); }}
          aria-label={tx("Cambiar cámara")}><SwitchCamera/></button>}
      </div>
      <div className="gp-window">
        <div className="gp-frame" style={{ aspectRatio: ratio, width: "min(100cqw, " + ratio*100 + "cqh)" }}
          onPointerDown={e => {
            if (busy || fingers.current.size >= 2) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }} onPointerMove={move} onLostPointerCapture={e => fingers.current.delete(e.pointerId)}>
          <video ref={videoRef} muted playsInline aria-hidden="true" hidden={!!shot}
            style={{ transform: selfie ? "scaleX(-1)" : undefined }}/>
          <div className="gp-still" ref={image}/>
          <PortraitFigure key={figureTry} id={id} surface={figure} pose={pose} ratio={ratio}
            paused={!!shot} onReady={figureReady}/>
          <BrandCorner ratio={ratio} side={brandSideFor(current.x)}/>
          {saved && <div className="gp-saved-badge" aria-hidden="true"><Check size={18}/>{tx("Guardada")}</div>}
        </div>
      </div>
      <div className="gp-controls">
        <p role="status">{feedback || error || (shot
          ? tx(mission || saved ? "¿Quedó bien? Aún puedes mover la figura." : savedFor?.shot === shot ? "Tu foto ya está guardada. Si moviste la figura, guárdala otra vez." : kept?.shot === shot ? "Guardada en «Mis fotos». Para tenerla también en tu celular, toca «Guardar en la galería»." : "Mueve la figura si quieres y toca «Guardar en la galería». Si sales antes, la foto se pierde.")
          : ready ? tx("Arrastra con un dedo. Con dos cambia el tamaño.") : tx(slow ? "La cámara está tardando. Si el celular te pide permiso, acéptalo. También puedes tocar Reintentar." : "Abriendo la cámara…"))}</p>
        <div className="gp-sides">
          {["Izquierda", "Centro", "Derecha"].map((label, i) => {
            const next = fitPose({ ...current, x: [0, .5, 1][i] }, ratio);
            return <button type="button" key={label} disabled={busy}
              aria-pressed={Math.abs(current.x - next.x) < .005}
              onClick={() => { setFeedback(""); setPose(next); }}>{tx(label)}</button>;
          })}
        </div>
        <div className="gp-size">
          <button type="button" aria-label={tx("Reducir figura")} disabled={busy || current.size <= minSize}
            onClick={() => resize(current.size - .08)}><Minus size={20}/></button>
          <input type="range" aria-label={tx("Tamaño de la figura")} min={minSize*100} max={maxSize*100}
            disabled={busy} value={Math.round(current.size*100)} onChange={e => resize(+e.target.value/100)}/>
          <button type="button" aria-label={tx("Agrandar figura")} disabled={busy || current.size >= maxSize}
            onClick={() => resize(current.size + .08)}><Plus size={20}/></button>
        </div>
        {shot ? <div className="gp-finish">
          <button type="button" disabled={busy} onClick={() => {
            setFeedback(""); setShot(null); restart();
          }}><RotateCcw size={18}/>{tx("Repetir")}</button>
          {saved && !mission && shareable ?
          <button type="button" className="gp-save" disabled={busy} onClick={() => void share()}>
            <Share2 size={20}/>{tx("Compartir foto")}
          </button> :
          <button type="button" className={saved ? "gp-save gp-saved" : "gp-save"} disabled={busy || !graphics || saved} onClick={() => void save()}>
            {mission || saved ? <Check size={21}/> : <Download size={20}/>}
            {tx(saved ? "Guardada" : busy ? "Guardando…" : mission ? "Guardar recuerdo" : "Guardar en la galería")}
          </button>}
        </div> : <>
          {/* Si el navegador no abre la cámara, la app de cámara del celular siempre puede. */}
          {/* El campo queda montado siempre: si no, la foto se perdería al volver de esa app. */}
          {!mission && <input type="file" hidden accept="image/*" capture={selfie ? "user" : "environment"} ref={phoneCamera}
              onChange={e => { void pick(e.target.files?.[0]); e.target.value = ""; }}/>}
          {!mission && (state === "error" || slow) && graphics !== false &&
            <button type="button" className="gp-phone-camera" disabled={busy}
              onClick={() => phoneCamera.current?.click()}><Camera size={20}/>{tx("Tomar con la cámara del celular")}</button>}
          <div className="gp-actions">
          {!mission && <>
            <input type="file" hidden accept="image/jpeg,image/png,image/webp" ref={file}
              onChange={e => { void pick(e.target.files?.[0]); e.target.value = ""; }}/>
            <button type="button" className="gp-select" disabled={busy || graphics === false}
              onClick={() => file.current?.click()}><ImagePlus size={21}/>{tx("Elegir foto")}</button>
          </>}
          {state === "error" || slow || graphics === false ? <button type="button" className="gp-retry" disabled={busy}
            onClick={() => {
              if (graphics === false) { figureLosses.current = 0; setGraphics(null); setFigureTry(n => n + 1); }
              restart();
            }}><RotateCcw size={19}/>{tx("Reintentar")}</button> :
          <button type="button" className="gp-shutter" aria-label={tx("Tomar foto")} disabled={!canShoot}
            onClick={shoot}><Camera size={28}/></button>}
          {opinion}
        </div></>}
      </div>
    </div>
  </dialog>;
}

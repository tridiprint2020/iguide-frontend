import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import NoriStar from "../components/nori/NoriStar";
import { findCultureStory } from "../data/cultureStories";
import { requestRearCameraStream, stopArCameraStream } from "../engine/arSensorEngine";
import { sensoryFeedbackEngine } from "../engine/sensoryFeedbackEngine";
import { tx } from "../i18n";
import "./CultureStory.css";

/**
 * «Cultura divertida»: se abre al escanear el QR pegado en una escultura.
 * La persona ya está frente a ella, así que el AR no necesita brújula ni GPS.
 */
export default function CultureStory() {
  const { id } = useParams();
  const story = findCultureStory(id);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const noriRef = useRef<HTMLDivElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [step, setStep] = useState(0);
  const [shot, setShot] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let opened: MediaStream | null = null;
    requestRearCameraStream()
      .then(media => {
        if (!active) { stopArCameraStream(media); return; }
        opened = media;
        setStream(media);
      })
      .catch(() => { if (active) setCameraFailed(true); });
    return () => { active = false; stopArCameraStream(opened); };
  }, []);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [stream]);

  if (!story) {
    return <main className="culture-story is-missing">
      <NoriStar size={110} />
      <p>{tx("Este QR no tiene una historia todavía.")}</p>
      <Link to="/">{tx("Ir a I·GUIDE")}</Link>
    </main>;
  }

  const last = step >= story.bubbles.length - 1;
  const showEffect = step >= story.effectAt;

  function next() {
    if (!story || last) return;
    const upcoming = step + 1;
    if (upcoming === story.effectAt) sensoryFeedbackEngine.arrival();
    setStep(upcoming);
  }

  async function takePhoto() {
    const video = videoRef.current;
    const svg = noriRef.current?.querySelector("svg");
    const canvas = document.createElement("canvas");
    const w = video?.videoWidth || 1080, h = video?.videoHeight || 1440;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (video && stream) ctx.drawImage(video, 0, 0, w, h);
    else { ctx.fillStyle = "#16204a"; ctx.fillRect(0, 0, w, h); }
    if (svg) {
      const data = new XMLSerializer().serializeToString(svg);
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(data);
      await img.decode().catch(() => undefined);
      const size = Math.round(Math.min(w, h) * 0.38);
      ctx.drawImage(img, w * 0.04, h - size - h * 0.04, size, size);
    }
    ctx.fillStyle = "rgba(10,12,30,.7)";
    ctx.fillRect(0, 0, w, Math.round(h * 0.09));
    ctx.fillStyle = "#fff";
    ctx.font = `700 ${Math.round(h * 0.035)}px system-ui, sans-serif`;
    ctx.fillText("I·GUIDE · " + story!.title, w * 0.04, h * 0.06);
    setShot(canvas.toDataURL("image/jpeg", 0.9));
  }

  async function sharePhoto() {
    if (!shot || !story) return;
    const blob = await (await fetch(shot)).blob();
    const file = new File([blob], "IGUIDE-" + story.id + ".jpg", { type: "image/jpeg" });
    const text = tx("Nori me contó la historia de {{title}} en {{place}}. ¡Búscala con I·GUIDE!", { title: story.title, place: story.place });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text }).catch(() => undefined);
    } else {
      const a = document.createElement("a");
      a.href = shot; a.download = file.name; a.click();
    }
  }

  return (
    <main className="culture-story">
      {stream && <video ref={videoRef} className="culture-video" playsInline muted autoPlay />}
      {!stream && <div className="culture-backdrop" aria-hidden="true" />}
      <header className="culture-head">
        <Link to="/" className="culture-close" aria-label={tx("Cerrar")}>×</Link>
        <div>
          <strong>{story.title}</strong>
          <span>{story.place}</span>
        </div>
      </header>
      {cameraFailed && <p className="culture-note">{tx("Sin cámara: igual puedes escuchar a Nori.")}</p>}

      {showEffect && story.effect === "chains-to-doves" && <ChainsToDoves />}

      {shot ? (
        <section className="culture-shot">
          <img src={shot} alt={tx("Tu foto con Nori")} />
          <div className="culture-actions">
            <button type="button" onClick={() => void sharePhoto()}>{tx("Compartir foto")}</button>
            <button type="button" className="is-ghost" onClick={() => setShot(null)}>{tx("Otra foto")}</button>
          </div>
        </section>
      ) : (
        <section className="culture-talk">
          <div ref={noriRef} className="culture-nori"><NoriStar size={112} talking /></div>
          <button type="button" className="culture-bubble" onClick={next} aria-live="polite">
            <p>{tx(story.bubbles[step])}</p>
            {!last && <small>{tx("Toca para seguir")} · {step + 1}/{story.bubbles.length}</small>}
          </button>
          {last && (
            <div className="culture-actions">
              <button type="button" onClick={() => void takePhoto()}>{tx("Foto con Nori")}</button>
              <Link to="/" className="is-ghost">{tx("Explorar más")}</Link>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

function ChainsToDoves() {
  return (
    <div className="culture-effect" aria-hidden="true">
      <svg className="culture-chain is-left" viewBox="0 0 120 40" width="150">
        <rect x="4" y="10" width="40" height="20" rx="10" fill="none" stroke="#c9ccd6" strokeWidth="6" />
        <rect x="36" y="10" width="40" height="20" rx="10" fill="none" stroke="#a8acb8" strokeWidth="6" />
      </svg>
      <svg className="culture-chain is-right" viewBox="0 0 120 40" width="150">
        <rect x="44" y="10" width="40" height="20" rx="10" fill="none" stroke="#a8acb8" strokeWidth="6" />
        <rect x="76" y="10" width="40" height="20" rx="10" fill="none" stroke="#c9ccd6" strokeWidth="6" />
      </svg>
      {[0, 1, 2, 3, 4, 5].map(i => (
        <svg key={i} className={"culture-dove d" + i} viewBox="0 0 64 40" width="56">
          <path d="M4 24 Q18 4 30 20 Q42 2 60 10 Q46 16 40 26 Q34 34 22 32 Q12 31 4 24 Z" fill="#fff" />
          <circle cx="44" cy="16" r="1.8" fill="#334" />
        </svg>
      ))}
    </div>
  );
}

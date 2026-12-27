import { useState } from "react";
import { Camera } from "lucide-react";
import { getCameraProblem, requestRearCameraStream, stopArCameraStream } from "../engine/arSensorEngine";
import { markCameraWelcome } from "../engine/cameraWelcome";
import { tx } from "../i18n";
import "./CameraWelcome.css";

/** Último paso de la bienvenida: explica para qué es la cámara antes de que el navegador pregunte. */
export default function CameraWelcome({ onComplete }: { onComplete: () => void }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function finish() { markCameraWelcome(); onComplete(); }

  async function activate() {
    setAsking(true);
    setProblem(null);
    // Pide el permiso y suelta la cámara enseguida: no se graba ni se guarda nada.
    try { stopArCameraStream(await requestRearCameraStream()); finish(); }
    catch (error) {
      setProblem(getCameraProblem(error) === "camera-denied"
        ? "La cámara no quedó activada. Toca el ícono junto a la dirección web, entra a Permisos y permite la Cámara."
        : "No se pudo abrir la cámara. Cierra otras apps que la usen y vuelve a intentar.");
    } finally { setAsking(false); }
  }

  return <div className="camera-welcome" role="dialog" aria-modal="true" aria-labelledby="camera-welcome-title">
    <section>
      <div className="camera-welcome__icon" aria-hidden="true"><Camera size={30}/></div>
      <h2 id="camera-welcome-title">{tx("Activa tu cámara")}</h2>
      <p>{tx("La usamos para mostrarte el faro y para tus fotos con los guardianes.")}</p>
      {problem && <p role="alert">{tx(problem)}</p>}
      <div className="camera-welcome__buttons">
        <button type="button" className="camera-welcome__yes" disabled={asking} onClick={activate}>
          <Camera size={18} aria-hidden="true"/>{tx("Activar cámara")}</button>
        {/* Nunca se bloquea: si el celular no contesta, siempre se puede seguir. */}
        <button type="button" onClick={finish}>{tx("Ahora no")}</button>
      </div>
    </section>
  </div>;
}

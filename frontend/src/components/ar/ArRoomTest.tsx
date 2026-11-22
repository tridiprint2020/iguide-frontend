import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useArSession } from "../../hooks/useArSession";
import { tx } from "../../i18n";
import type { ArScenePlacement } from "../../types/ar";
import type { PlaceMarkerState } from "../../engine/placeMarkerVisualEngine";
import { ArPinScene } from "./ArPinScene";
import "./ArPilot.css";

const roomId = "ar-room-reference";
const roomMarker = new Map<string, PlaceMarkerState>([[roomId, "mission"]]);
const origin = { x: 0, z: 0 };

export function ArRoomTest() {
  const session = useArSession(false, true);
  const [graphicsAvailable, setGraphicsAvailable] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const title = tx("Faro de prueba");
  const detail = tx("Referencia virtual");
  const placements = useMemo<ArScenePlacement[]>(() => [{
    experience: { experienceId: roomId, title, type: "expedition" },
    distanceMeters: 40, relativeBearingDegrees: 0, labelDetail: detail,
  }], [title, detail]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !session.cameraStream) return;
    video.srcObject = session.cameraStream;
    void video.play().catch(() => undefined);
    return () => { video.srcObject = null; };
  }, [session.cameraStream]);

  const ready = session.phase === "ready";
  const starting = session.phase === "requesting" || session.phase === "locating";
  const restart = () => { void session.start(); };

  return (
    <main className="ar-room">
      <video ref={videoRef} muted playsInline aria-label={tx("Cámara de realidad aumentada")} />
      {ready && (
        <ArPinScene placements={placements} markerStates={roomMarker}
          viewQuaternion={session.viewQuaternion} calibrationRevision={session.calibrationRevision}
          orientationReceivedAtMs={session.orientationReceivedAtMs} onRenderAvailability={setGraphicsAvailable}
          screenOrientationDegrees={session.orientationSample?.screenOrientationDegrees ?? 0}
          selectedExperienceId={null} viewerPosition={origin} />
      )}
      <header className="ar-room-header">
        <Link to="/ar/">{tx("Volver al visor")}</Link>
        {ready && <span>{tx("Giro desde el inicio")} <b>{Math.round(Math.abs(session.roomTurnDegrees ?? 0))}°</b></span>}
      </header>
      {!ready ? (
        <section className="ar-room-start">
          <h1>{tx("Diagnóstico de orientación")}</h1>
          <p>{tx("Elige un punto de la pared y apunta la cámara hacia él. Al empezar aparecerá un faro virtual en esa dirección.")}</p>
          <p>{tx("Solo usa la cámara y el sensor de orientación.")}</p>
          {session.errorMessage && <p role="alert">{session.errorMessage}</p>}
          {starting && <p role="status">{session.orientationStale
            ? tx("El navegador aún no entrega orientación. Revisa el permiso de movimiento o abre el enlace en Chrome.")
            : tx("Esperando la cámara y una lectura de orientación con el teléfono apuntando al frente…")}</p>}
          <button type="button" onClick={restart} disabled={starting && !session.orientationStale}>
            {session.phase === "idle" ? tx("Empezar prueba de giro") : tx("Volver a intentar")}
          </button>
        </section>
      ) : (
        <footer className="ar-room-status">
          <strong>{title}</strong>
          <p>{tx("Gira sobre tu sitio mirando al frente. Al dar media vuelta el faro queda detrás de ti. Al volver a la misma pared debería reaparecer.")}</p>
          {!graphicsAvailable && <p role="alert">{tx("El navegador no pudo dibujar el faro 3D. El contador de giro sigue disponible.")}</p>}
          {session.orientationStale && <p role="status">{tx("Sin lecturas recientes. Si estás girando y los grados siguen fijos, vuelve a iniciar la prueba.")}</p>}
          <button type="button" onClick={restart}>{tx("Reiniciar frente a la pared")}</button>
        </footer>
      )}
    </main>
  );
}

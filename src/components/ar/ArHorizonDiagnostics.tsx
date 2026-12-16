import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  getArDeviceQuaternion,
  getArHorizonLine,
  getArViewTiltDegrees,
} from "../../engine/arPoseEngine";
import { AR_MAX_GPS_AGE_MS, AR_MAX_ORIENTATION_AGE_MS, AR_REQUIRED_ACCURACY_METERS } from "../../engine/arSensorEngine";
import type { ArSensorSnapshot } from "../../types/ar";
import type { ArPinSceneHandle } from "./ArPinScene";

type Props = {
  session: ArSensorSnapshot;
  sceneRef: RefObject<ArPinSceneHandle | null>;
};

const angle = (value: number | null | undefined) => value == null ? "—" : `${value.toFixed(1)}°`;

/** Solo ?arDebug=1. No persiste ni envía sensores, cámara o ubicación. */
export function ArHorizonDiagnostics({ session, sceneRef }: Props) {
  const sessionRef = useRef(session);
  const lineRef = useRef<SVGLineElement | null>(null);
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => { sessionRef.current = session; }, [session]);

  useEffect(() => {
    let frame = 0;
    let lastReadAt = -Infinity;
    const update = () => {
      const now = performance.now();
      const snapshot = sessionRef.current;
      const rendered = sceneRef.current?.getDiagnostics();
      const horizon = rendered
        ? getArHorizonLine(rendered.viewQuaternion, rendered.width / rendered.height, rendered.verticalFovDegrees)
        : null;
      const line = lineRef.current;
      if (line) {
        line.style.visibility = horizon ? "visible" : "hidden";
        if (horizon) {
          line.setAttribute("x1", String(horizon.x1));
          line.setAttribute("y1", String(horizon.y1));
          line.setAttribute("x2", String(horizon.x2));
          line.setAttribute("y2", String(horizon.y2));
        }
      }
      if (now - lastReadAt >= 200) {
        lastReadAt = now;
        const tilt = rendered ? getArViewTiltDegrees(rendered.viewQuaternion) : null;
        const sensorTilt = snapshot.orientationSample
          ? getArViewTiltDegrees(getArDeviceQuaternion(snapshot.orientationSample)) : null;
        const sensorAge = snapshot.orientationReceivedAtMs === null ? null : now - snapshot.orientationReceivedAtMs;
        const gpsAge = snapshot.gpsMeasuredAtMs === null ? null : (now - snapshot.gpsMeasuredAtMs) / 1000;
        const interval = snapshot.orientationIntervalMs;
        const camera = snapshot.cameraStream?.getVideoTracks()[0]?.getSettings();
        const warnings = [
          sensorAge === null || sensorAge > AR_MAX_ORIENTATION_AGE_MS ? "Orientación sin lectura reciente" : null,
          snapshot.referenceHeadingDegrees === null ? "Solo nivel · pines en espera de brújula y GPS" : null,
          (snapshot.measuredAccuracyMeters ?? 0) > AR_REQUIRED_ACCURACY_METERS ? "GPS impreciso: revisa ubicación de los pines" : null,
          gpsAge === null || gpsAge * 1000 > AR_MAX_GPS_AGE_MS ? "GPS sin lectura reciente" : null,
        ].filter((value): value is string => value !== null);
        setLines([
          `Dibujo: inclinación ${angle(tilt?.pitch)} · giro ${angle(tilt?.roll)}`,
          `Sensor: inclinación ${angle(sensorTilt?.pitch)} · giro ${angle(sensorTilt?.roll)}`,
          `FPS ${rendered?.framesPerSecond.toFixed(0) ?? "—"} · sensor ${interval && interval > 0 ? (1000 / interval).toFixed(0) : "—"} Hz · edad ${sensorAge?.toFixed(0) ?? "—"} ms`,
          `GPS medido ±${snapshot.measuredAccuracyMeters?.toFixed(0) ?? "—"} m · edad ${gpsAge?.toFixed(1) ?? "—"} s`,
          `Rumbo ${angle(snapshot.headingDegrees)} (${snapshot.headingIsAbsolute ? "absoluto" : "sin norte"}) · pantalla ${snapshot.orientationSample?.screenOrientationDegrees ?? "—"}° · ref ${snapshot.calibrationRevision}`,
          `Cámara ${camera?.width ?? "—"}×${camera?.height ?? "—"} · FOV virtual ${rendered?.verticalFovDegrees ?? "—"}°`,
          ...warnings,
        ]);
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [sceneRef]);

  return (
    <div aria-label="Diagnóstico local del horizonte" style={{ position: "absolute", inset: 0, zIndex: 30, pointerEvents: "none" }}>
      <svg aria-hidden="true" viewBox="0 0 1 1" preserveAspectRatio="none" style={{ position: "absolute", width: "100%", height: "100%" }}>
        <line ref={lineRef} stroke="#39E7FF" strokeWidth="2" strokeDasharray="10 6" vectorEffect="non-scaling-stroke" style={{ visibility: "hidden" }} />
      </svg>
      <div style={{ position: "absolute", left: 12, top: "max(86px, calc(env(safe-area-inset-top) + 74px))", maxWidth: "calc(100% - 24px)", padding: 10, borderRadius: 10, background: "rgba(0,0,0,0.82)", color: "#D6FAFF", font: "11px/1.5 monospace" }}>
        <strong>PRUEBA DE HORIZONTE · solo este teléfono</strong>
        {lines.map((line, index) => <div key={index}>{line}</div>)}
        <div>Diagnóstico sin guardar ni enviar datos. FOV real pendiente.</div>
      </div>
    </div>
  );
}

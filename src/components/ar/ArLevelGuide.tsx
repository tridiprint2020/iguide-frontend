import { getArDeviceQuaternion, getArViewTiltDegrees } from "../../engine/arPoseEngine";
import { AR_REQUIRED_ACCURACY_METERS, AR_REQUIRED_STABLE_GPS_SAMPLES } from "../../engine/arSensorEngine";
import { Link } from "react-router-dom";
import { tx } from "../../i18n";
import type { ArSensorSnapshot } from "../../types/ar";

export function ArLevelGuide({ session, hasPlace }: { session: ArSensorSnapshot; hasPlace: boolean }) {
  const sample = session.orientationSample;
  const tilt = sample && !session.orientationStale ? getArViewTiltDegrees(getArDeviceQuaternion(sample)) : null;
  const level = tilt && tilt.roll !== null && Math.abs(tilt.pitch) <= 6 && Math.abs(tilt.roll) <= 6;
  let instruction = "Sostén el teléfono vertical y apunta a un punto fijo del horizonte.";
  if (tilt) {
    if (tilt.pitch > 6) instruction = "Baja un poco la cámara.";
    else if (tilt.pitch < -6) instruction = "Levanta un poco la cámara.";
    else if (!level) instruction = "Endereza el teléfono hasta juntar las líneas.";
    else instruction = "A nivel. Mantén la mira en ese mismo punto.";
  }
  const calibrating = level && session.phase === "locating";
  const gps = session.measuredAccuracyMeters;
  let gpsText = tx("Esperando ubicación GPS.");
  // Con misión, el faro se muestra con cualquier lectura reciente (hito de París); sin misión se exige ±25 m.
  if (gps !== null) gpsText = !session.stableGpsSamples && gps > AR_REQUIRED_ACCURACY_METERS
    ? hasPlace
      ? tx("Precisión actual ±{{accuracy}} m. Con mejor señal, el faro se ubica con más exactitud.", { accuracy: Math.round(gps) })
      : tx("Precisión actual ±{{accuracy}} m. Para los lugares reales se necesita ±{{required}} m o mejor.", { accuracy: Math.round(gps), required: AR_REQUIRED_ACCURACY_METERS })
    : tx("Lecturas GPS válidas: {{count}} de {{required}}.", { count: session.stableGpsSamples, required: AR_REQUIRED_STABLE_GPS_SAMPLES });
  const offset = Math.max(-48, Math.min(48, (tilt?.pitch ?? 0) * 2));
  return <section className="ar-level-guide" aria-label={tx("Guía de nivelación")}>
    <div className={'ar-level-sight' + (level ? ' is-level' : '')} aria-hidden="true">
      <div className="ar-level-target" />
      <i className="ar-level-tick left" /><i className="ar-level-tick right" />
      {tilt && <div className="ar-level-bearing" style={{ transform: 'translateY(' + offset + 'px) rotate(' + (tilt.roll ?? 0) + 'deg)' }} />}
    </div>
    <div className="ar-level-info">
      <h1>{tx(calibrating ? "Calibrando la vista AR" : "Apunta al horizonte")}</h1>
      <p role="status">{tx(calibrating
        ? "Ya está a nivel. Mantén el celular quieto unos segundos mientras ubicamos tu destino."
        : instruction)}</p>
      {calibrating && <div className="ar-fix" aria-hidden="true">
        {Array.from({length: AR_REQUIRED_STABLE_GPS_SAMPLES}, (_, i) =>
          <span key={i} className={i < session.stableGpsSamples ? "is-fixed" : ""} />)}
      </div>}
      <small>{session.phase === "requesting" ? tx("Esperando permisos de la cámara y los sensores.") :
        (session.stableHeadingReady && !session.orientationStale ? tx("Rumbo listo.") : tx("Esperando brújula.")) + " " + gpsText}</small>
      <small className="ar-magnet-note">{tx("Brújula: imanes, parlantes, motores o estructuras metálicas cercanas desvían el rumbo. Si el faro no coincide, aléjate un par de metros y dibuja un 8 con el celular.")}</small>
      {hasPlace && <Link to="/mapa" className="ar-help-link">{tx("Ver mapa mientras se obtiene la señal")}</Link>}
    </div>
  </section>;
}

import {
  calculateArDistanceMeters,
  calculateArBearingDegrees,
  getSignedAngleDifference,
  normalizeDegrees,
} from "./arGeoEngine";

import type {
  ArCoordinates,
} from "../types/ar";

export const AR_REQUIRED_ACCURACY_METERS =
  25;

export const AR_REQUIRED_STABLE_GPS_SAMPLES =
  3;

export const AR_REQUIRED_STABLE_HEADING_SAMPLES =
  6;

export const AR_MAX_ORIENTATION_AGE_MS = 1000;
export const AR_MAX_GPS_AGE_MS = 10000;

// Margen de prueba para fijar el rumbo. No expresa precisión magnética.
const MAX_REFERENCE_HEADING_SPREAD_DEGREES = 8;
export type ArHeadingReading = { degrees: number; atMs: number };

export function getStableArReferenceHeading(
  readings: ArHeadingReading[],
  nowMs: number
): number | null {
  if (readings.length !== AR_REQUIRED_STABLE_HEADING_SAMPLES) return null;
  const newest = readings[readings.length - 1];
  if (nowMs - newest.atMs > AR_MAX_ORIENTATION_AGE_MS) return null;

  // También admite sensores lentos si las lecturas son continuas.
  const latest = newest.degrees;
  const offsets = readings.map(({ degrees }) => getSignedAngleDifference(degrees, latest));
  const spread = Math.max(...offsets) - Math.min(...offsets);
  // Usar rumbo y postura de la misma lectura evita el retraso del indicador visual.
  return spread <= MAX_REFERENCE_HEADING_SPREAD_DEGREES ? latest : null;
}

type OrientationPermissionConstructor =
  typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<
      "granted" | "denied"
    >;
  };

type CompassOrientationEvent =
  DeviceOrientationEvent & {
    webkitCompassHeading?: number;
    webkitCompassAccuracy?: number;
  };

export type NormalizedHeading = {
  degrees: number;
  isAbsolute: boolean;
};

export function calculateArCompassHeading(
  alphaDegrees: number,
  betaDegrees: number,
  gammaDegrees: number
): number {
  const toRadians = Math.PI / 180;
  const alpha =
    alphaDegrees * toRadians;
  const beta =
    betaDegrees * toRadians;
  const gamma =
    gammaDegrees * toRadians;

  const cosineGamma = Math.cos(gamma);
  const cosineAlpha = Math.cos(alpha);
  const sineBeta = Math.sin(beta);
  const sineGamma = Math.sin(gamma);
  const sineAlpha = Math.sin(alpha);

  const vectorX =
    -cosineAlpha * sineGamma -
    sineAlpha * sineBeta *
      cosineGamma;

  const vectorY =
    -sineAlpha * sineGamma +
    cosineAlpha * sineBeta *
      cosineGamma;

  return normalizeDegrees(
    Math.atan2(
      vectorX,
      vectorY
    ) *
      180 /
      Math.PI
  );
}

export async function requestArOrientationPermission(): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    typeof DeviceOrientationEvent ===
      "undefined"
  ) {
    return false;
  }

  const constructor =
    DeviceOrientationEvent as
      OrientationPermissionConstructor;

  if (!constructor.requestPermission) {
    return true;
  }

  return (
    await constructor.requestPermission()
  ) === "granted";
}

export function getHeadingFromOrientation(
  event: DeviceOrientationEvent
): NormalizedHeading | null {
  const compassEvent =
    event as CompassOrientationEvent;

  if (
    typeof compassEvent.webkitCompassHeading ===
      "number" &&
    Number.isFinite(compassEvent.webkitCompassHeading) &&
    compassEvent.webkitCompassHeading >= 0 && compassEvent.webkitCompassHeading <= 360
  ) {
    return {
      degrees: normalizeDegrees(
        compassEvent.webkitCompassHeading
      ),
      isAbsolute: true,
    };
  }

  if (
    typeof event.alpha !== "number" ||
    typeof event.beta !== "number" ||
    typeof event.gamma !== "number" ||
    !Number.isFinite(event.alpha) ||
    !Number.isFinite(event.beta) ||
    !Number.isFinite(event.gamma)
  ) {
    return null;
  }

  return {
    degrees: calculateArCompassHeading(
      event.alpha,
      event.beta,
      event.gamma
    ),
    isAbsolute: event.absolute === true,
  };
}

export function smoothArHeading(
  previousDegrees: number | null,
  nextDegrees: number,
  strength = 0.1
): number {
  if (previousDegrees === null) {
    return normalizeDegrees(nextDegrees);
  }

  const difference =
    getSignedAngleDifference(
      nextDegrees,
      previousDegrees
    );

  /*
   * El magnetómetro suele oscilar incluso con el teléfono quieto.
   * Conservamos un pequeño punto muerto y limitamos cada corrección
   * para que la escena no salte de lado a lado.
   */
  if (Math.abs(difference) < 1.5) {
    return normalizeDegrees(
      previousDegrees
    );
  }

  const step = Math.max(
    -4,
    Math.min(4, difference * strength)
  );

  return normalizeDegrees(
    previousDegrees + step
  );
}

/** Filtra únicamente el punto de vista AR. Una lectura aislada no mueve la cámara. */
export function createArPositionFilter() {
  let anchor: ArCoordinates | null = null;
  let pending: { point: ArCoordinates; time: number } | null = null;
  return {
    interrupt() { pending = null; },
    update(point: ArCoordinates, time: number, aligned = false): ArCoordinates {
      if (!anchor) return (anchor = point);
      const accuracy = point.accuracyMeters ?? AR_REQUIRED_ACCURACY_METERS;
      // Al girar en el mismo sitio, ambos fixes tienen incertidumbre. Solo se desplaza
      // la cámara cuando el movimiento supera ese margen y la siguiente lectura lo confirma.
      const movementThreshold = aligned ? Math.hypot(accuracy, anchor.accuracyMeters ?? 0) : accuracy;
      if (calculateArDistanceMeters(anchor, point) <= Math.max(2, movementThreshold)) {
        pending = null;
        return anchor;
      }
      if (pending && time - pending.time <= AR_MAX_GPS_AGE_MS) {
        const angle = getSignedAngleDifference(
          calculateArBearingDegrees(anchor, point), calculateArBearingDegrees(anchor, pending.point)
        );
        // Dos lecturas compatibles con desplazamiento peatonal confirman la salida del margen GPS.
        const maxSeparation = Math.max(accuracy, pending.point.accuracyMeters ?? accuracy, 4) * 2 +
          3 * (time - pending.time) / 1000;
        if (Math.abs(angle) <= 60 && calculateArDistanceMeters(pending.point, point) <= maxSeparation) {
          const deltaLongitude = getSignedAngleDifference(point.longitude, pending.point.longitude);
          anchor = {
            latitude: (pending.point.latitude + point.latitude) / 2,
            longitude: getSignedAngleDifference(pending.point.longitude + deltaLongitude / 2, 0),
            accuracyMeters: Math.max(accuracy, pending.point.accuracyMeters ?? accuracy),
          };
          pending = null;
          return anchor;
        }
      }
      pending = { point, time };
      return anchor;
    },
  };
}

export type CameraProblem = "camera-denied" | "camera-busy" | "camera-missing";

/** Por qué el teléfono no entregó la cámara; null si el fallo no viene de ella. */
export function getCameraProblem(error: unknown): CameraProblem | null {
  switch ((error as { name?: string } | null)?.name) {
    case "NotAllowedError": case "SecurityError": return "camera-denied";
    case "NotReadableError": case "AbortError": return "camera-busy";
    case "NotFoundError": case "OverconstrainedError": return "camera-missing";
    default: return null;
  }
}

export async function requestCameraStream(facing: "environment" | "user", retryDelayMs = 700): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      "camera-not-supported"
    );
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (error) {
    // Android tarda un momento en soltar la cámara que usaba otra app, pestaña o la otra cámara: se intenta una vez más.
    if (getCameraProblem(error) !== "camera-busy") throw error;
    await new Promise(resolve => setTimeout(resolve, retryDelayMs));
    return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing } } });
  }
}

export const requestRearCameraStream = (retryDelayMs?: number) => requestCameraStream("environment", retryDelayMs);

export function stopArCameraStream(
  stream: MediaStream | null
) {
  stream?.getTracks().forEach(
    (track) => track.stop()
  );
}

/**
 * Brújula contra giroscopio (prueba del Fundador, 20 dic: Bicho salió ~50° corrido).
 * La escena se fija con una lectura de la brújula; desde ahí el giroscopio sabe cuánto giraste.
 * Si la brújula de ahora no coincide con lo que predice el giroscopio, una de las dos lecturas
 * (la del ancla o la actual) está desviada por imanes o metal, y el faro puede estar corrido.
 */
export const AR_COMPASS_MISMATCH_DEGREES = 25;
export const AR_COMPASS_MATCH_DEGREES = 15;
export const AR_COMPASS_MISMATCH_HOLD_MS = 3000;

/** Rumbo que predice el giroscopio desde el ancla, en grados (misma convención que la alineación manual). */
export function getGyroPredictedHeading(anchorHeadingDegrees: number, anchorYawRadians: number, yawRadians: number) {
  return normalizeDegrees(anchorHeadingDegrees + (anchorYawRadians - yawRadians) * 180 / Math.PI);
}

export type CompassMismatchState = { since: number | null; degrees: number | null };

/** Solo avisa si la diferencia supera 25° durante 3 s seguidos; se apaga al volver a menos de 15°. */
export function trackCompassMismatch(
  state: CompassMismatchState,
  compassDegrees: number,
  gyroDegrees: number,
  now: number,
): CompassMismatchState {
  const diff = getSignedAngleDifference(compassDegrees, gyroDegrees);
  const size = Math.abs(diff);
  if (size < AR_COMPASS_MATCH_DEGREES) return { since: null, degrees: null };
  if (size <= AR_COMPASS_MISMATCH_DEGREES) return { since: null, degrees: state.degrees };
  const since = state.since ?? now;
  return { since, degrees: now - since >= AR_COMPASS_MISMATCH_HOLD_MS ? diff : state.degrees };
}

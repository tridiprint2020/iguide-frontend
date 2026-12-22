import * as THREE from "three";

import type {
  ArOrientationSample,
  ArQuaternion,
} from "../types/ar";

export const AR_VIEWER_HEIGHT_METERS = 1.65;

const DEVICE_CAMERA_ALIGNMENT =
  new THREE.Quaternion(
    -Math.sqrt(0.5),
    0,
    0,
    Math.sqrt(0.5)
  );

const DEVICE_AXIS_Z =
  new THREE.Vector3(0, 0, 1);

function toRadians(
  degrees: number
): number {
  return degrees * Math.PI / 180;
}

function toPlainQuaternion(
  quaternion: THREE.Quaternion
): ArQuaternion {
  return {
    x: quaternion.x,
    y: quaternion.y,
    z: quaternion.z,
    w: quaternion.w,
  };
}

export function getScreenOrientationDegrees(): number {
  const modernAngle =
    window.screen.orientation?.angle;

  if (
    typeof modernAngle === "number" &&
    Number.isFinite(modernAngle)
  ) {
    return modernAngle;
  }

  const legacyWindow = window as
    typeof window & {
      orientation?: number;
    };

  return typeof legacyWindow.orientation ===
    "number"
    ? legacyWindow.orientation
    : 0;
}

export function getArOrientationSample(
  event: DeviceOrientationEvent
): ArOrientationSample | null {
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
    alphaDegrees: event.alpha,
    betaDegrees: event.beta,
    gammaDegrees: event.gamma,
    screenOrientationDegrees:
      getScreenOrientationDegrees(),
  };
}

/**
 * Convierte la orientación W3C del dispositivo a la misma convención
 * de cámara que usa Three.js. Mantener alpha, beta y gamma completos
 * evita que el video se incline mientras la escena permanece pegada
 * artificialmente al centro de la pantalla.
 */
export function getArDeviceQuaternion(
  sample: ArOrientationSample
): ArQuaternion {
  const euler = new THREE.Euler(
    toRadians(sample.betaDegrees),
    toRadians(sample.alphaDegrees),
    -toRadians(sample.gammaDegrees),
    "YXZ"
  );

  const quaternion =
    new THREE.Quaternion()
      .setFromEuler(euler)
      .multiply(DEVICE_CAMERA_ALIGNMENT)
      .multiply(
        new THREE.Quaternion()
          .setFromAxisAngle(
            DEVICE_AXIS_Z,
            -toRadians(
              sample.screenOrientationDegrees
            )
          )
      )
      .normalize();

  return toPlainQuaternion(quaternion);
}

/** El rumbo no está definido cuando la cámara apunta casi verticalmente. */
export function getArReferenceYawRadians(
  sample: ArOrientationSample
): number | null {
  const value = getArDeviceQuaternion(sample);
  const forward = new THREE.Vector3(0, 0, -1)
    .applyQuaternion(new THREE.Quaternion(value.x, value.y, value.z, value.w));

  // Dentro de ~6° del cenit/nadir la proyección horizontal es inestable.
  if (Math.hypot(forward.x, forward.z) < 0.1) return null;
  return Math.atan2(-forward.x, -forward.z);
}

/**
 * La referencia geográfica solo elimina el yaw inicial. Quitar también
 * pitch/roll convertiría la inclinación de inicio en un horizonte falso.
 * La gravedad sigue definiendo +Y, incluso después de recentrar.
 */
export function getRelativeArViewQuaternion(
  reference: ArOrientationSample,
  current: ArOrientationSample
): ArQuaternion | null {
  const referenceYaw = getArReferenceYawRadians(reference);
  if (referenceYaw === null) return null;

  const currentQuaternion =
    getArDeviceQuaternion(current);

  const relative =
    new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), -referenceYaw)
      .multiply(
        new THREE.Quaternion(
          currentQuaternion.x,
          currentQuaternion.y,
          currentQuaternion.z,
          currentQuaternion.w
        )
      )
      .normalize();

  return toPlainQuaternion(relative);
}

/** Suavizado exponencial con la misma respuesta temporal a cualquier FPS. */
export function getArSmoothingAlpha(
  elapsedSeconds: number,
  timeConstantSeconds: number
): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return 0;
  if (!Number.isFinite(timeConstantSeconds) || timeConstantSeconds <= 0) return 1;
  return -Math.expm1(-elapsedSeconds / timeConstantSeconds);
}

export function getArViewTiltDegrees(value: ArQuaternion) {
  const quaternion = new THREE.Quaternion(value.x, value.y, value.z, value.w).normalize();
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion.invert());
  return {
    pitch: Math.asin(THREE.MathUtils.clamp(forward.y, -1, 1)) * 180 / Math.PI,
    roll: Math.hypot(up.x, up.y) < 1e-6
      ? null
      : Math.atan2(up.x, up.y) * 180 / Math.PI,
  };
}

/** Altura local de la punta en el rayo de la mira. La gravedad sigue definiendo la vertical. */
export function getArMarkedHeightMeters(distanceMeters: number, sample: ArOrientationSample): number {
  const pitch = getArViewTiltDegrees(getArDeviceQuaternion(sample)).pitch;
  return AR_VIEWER_HEIGHT_METERS + distanceMeters * Math.tan(toRadians(pitch));
}

/** Segmento del horizonte en coordenadas de pantalla 0..1; null si queda fuera. */
export function getArHorizonLine(
  value: ArQuaternion,
  aspect: number,
  verticalFovDegrees: number
): { x1: number; y1: number; x2: number; y2: number } | null {
  if (!Number.isFinite(aspect) || !(aspect > 0) || !(verticalFovDegrees > 0 && verticalFovDegrees < 180)) return null;
  const quaternion = new THREE.Quaternion(value.x, value.y, value.z, value.w).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion.invert());
  const tangent = Math.tan(toRadians(verticalFovDegrees) / 2);
  // up · (NDC.x * aspect * tan(fov/2), NDC.y * tan(fov/2), -1) = 0
  const a = 2 * up.x * aspect * tangent;
  const b = -2 * up.y * tangent;
  const c = up.y * tangent - up.x * aspect * tangent - up.z;
  const points: { x: number; y: number }[] = [];
  const add = (x: number, y: number) => {
    if (x < -1e-8 || x > 1 + 1e-8 || y < -1e-8 || y > 1 + 1e-8) return;
    if (points.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-8)) return;
    points.push({ x: THREE.MathUtils.clamp(x, 0, 1), y: THREE.MathUtils.clamp(y, 0, 1) });
  };
  if (Math.abs(b) > 1e-8) {
    add(0, -c / b);
    add(1, -(a + c) / b);
  }
  if (Math.abs(a) > 1e-8) {
    add(-c / a, 0);
    add(-(b + c) / a, 1);
  }
  if (points.length < 2) return null;
  return { x1: points[0].x, y1: points[0].y, x2: points[1].x, y2: points[1].y };
}

export function getArQuaternionAngleDegrees(
  quaternion: ArQuaternion
): number {
  const normalized = new THREE.Quaternion(
    quaternion.x,
    quaternion.y,
    quaternion.z,
    quaternion.w
  ).normalize();

  return normalized.angleTo(
    new THREE.Quaternion()
  ) * 180 / Math.PI;
}

/** Aguanta un salto angular aislado sin añadir retraso continuo al giro normal. */
export function createArViewFilter() {
  let accepted: ArQuaternion | null = null;
  let pending: ArQuaternion | null = null;
  let previousTime = -Infinity;
  function distance(a: ArQuaternion, b: ArQuaternion) {
    const dot = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w);
    return 2 * Math.acos(Math.min(1, dot)) * 180 / Math.PI;
  }
  return (pose: ArQuaternion, time: number, reset = false): ArQuaternion => {
    if (!reset && accepted && time === previousTime) return accepted;
    const interval = time - previousTime;
    previousTime = time;
    if (!reset && accepted && interval > 0 && interval <= 180) {
      const angle = distance(accepted, pose);
      if (angle <= 0.65) {
        pending = null;
        return accepted;
      }
      if (angle > 12 && (!pending || distance(pending, pose) >= angle)) {
        pending = pose;
        return accepted;
      }
    }
    pending = null;
    accepted = pose;
    return pose;
  };
}

import { Frustum, MathUtils, Matrix4 } from "three";
import type { Camera, Vector3 } from "three";

export const AR_PIN_HEIGHT_METERS = 7;

export const AR_PIN_MAX_HEIGHT_METERS =
  10.5;

const AR_PIN_SCALE_START_DISTANCE_METERS =
  40;
const AR_PIN_SCALE_END_DISTANCE_METERS =
  150;
const AR_PIN_SELECTED_SCALE_BOOST =
  0.06;

export const AR_MISSION_BEACON_BELOW_GROUND_METERS =
  -40;

export const AR_MISSION_BEACON_ABOVE_GROUND_METERS =
  180;

export const AR_MISSION_BEACON_HEIGHT_METERS =
  AR_MISSION_BEACON_ABOVE_GROUND_METERS -
  AR_MISSION_BEACON_BELOW_GROUND_METERS;

export const AR_MISSION_BEACON_CENTER_Y_METERS =
  (
    AR_MISSION_BEACON_ABOVE_GROUND_METERS +
    AR_MISSION_BEACON_BELOW_GROUND_METERS
  ) / 2;

const AR_PIN_BODY_ROTATION_RADIANS_PER_SECOND =
  -0.32;
const AR_PIN_SYMBOL_ROTATION_RADIANS_PER_SECOND =
  0.5;

export type ArPinRotationState = {
  bodyRotationY: number;
  symbolRotationY: number;
};

/**
 * Conserva siete metros cerca y aumenta únicamente el volumen visual
 * a distancia. La escala ocurre alrededor de la punta: nunca cambia
 * las coordenadas X/Z que representan la latitud y longitud.
 */
export function getArPinVisualScale(
  distanceMeters: number,
  selected: boolean
): number {
  const maximumScale =
    AR_PIN_MAX_HEIGHT_METERS /
    AR_PIN_HEIGHT_METERS;
  const progress = Math.max(
    0,
    Math.min(
      1,
      (
        distanceMeters -
        AR_PIN_SCALE_START_DISTANCE_METERS
      ) /
        (
          AR_PIN_SCALE_END_DISTANCE_METERS -
          AR_PIN_SCALE_START_DISTANCE_METERS
        )
    )
  );
  const distanceScale =
    1 +
    progress * (maximumScale - 1);

  return Math.min(
    maximumScale,
    distanceScale +
      (selected
        ? AR_PIN_SELECTED_SCALE_BOOST
        : 0)
  );
}

/**
 * El pin gira en sentido horario visto desde arriba y el símbolo lo
 * contradice. Esa contra-rotación hace legible su volumen sin mover
 * la etiqueta DOM ni la posición geográfica del conjunto.
 */
export function getArPinRotationState(
  elapsedSeconds: number,
  reducedMotion: boolean
): ArPinRotationState {
  if (reducedMotion) {
    return {
      bodyRotationY: -Math.PI / 9,
      symbolRotationY: Math.PI / 7,
    };
  }

  return {
    bodyRotationY:
      elapsedSeconds *
      AR_PIN_BODY_ROTATION_RADIANS_PER_SECOND,
    symbolRotationY:
      elapsedSeconds *
      AR_PIN_SYMBOL_ROTATION_RADIANS_PER_SECOND,
  };
}

const labelFrustum = new Frustum();
const labelProjection = new Matrix4();

type ViewSize = { width: number; height: number };

/** Proyecta la etiqueta sobre la parte visible del haz por encima del suelo virtual. */
export function projectArMissionBeaconLabel(
  camera: Camera,
  base: Vector3,
  preferredHeight: number,
  viewport: ViewSize,
  label: ViewSize,
  target: Vector3
): boolean {
  const { width, height } = viewport;
  const top = Math.min(76, height * 0.16) + label.height;
  const bottom = height - Math.min(106, height * 0.20);
  const usableHeight = bottom - top;
  if (width <= 0 || usableHeight <= 0) return false;

  // El punto proyectado se dibuja al pie del rótulo. Reserva espacio para el texto y los controles.
  labelProjection.set(
    1, 0, 0, 0,
    0, height / usableHeight, 0, (top + bottom - height) / usableHeight,
    0, 0, 1, 0,
    0, 0, 0, 1
  ).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  labelFrustum.setFromProjectionMatrix(labelProjection);

  const beamHeight = AR_MISSION_BEACON_ABOVE_GROUND_METERS;
  let lowest = 0;
  let highest = beamHeight;
  for (const plane of labelFrustum.planes) {
    const atBase = plane.distanceToPoint(base);
    const atTop = atBase + plane.normal.y * beamHeight;
    if (atBase < 0 && atTop < 0) return false;
    if (atBase >= 0 && atTop >= 0) continue;
    const crossing = beamHeight * atBase / (atBase - atTop);
    if (atBase < 0) lowest = Math.max(lowest, crossing);
    else highest = Math.min(highest, crossing);
    if (lowest > highest) return false;
  }

  // El rótulo permanece junto al pin mientras quepa, y después sube por el mismo haz.
  target.copy(base);
  target.y += MathUtils.clamp(preferredHeight, lowest, highest);
  target.project(camera);
  const sideInset = Math.min(1, (label.width + 12) / width);
  target.x = MathUtils.clamp(target.x, -1 + sideInset, 1 - sideInset);
  return true;
}

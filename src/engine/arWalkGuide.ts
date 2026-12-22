// «Camina y te guío»: el GPS mide hacia dónde avanzas; eso orienta la flecha
// sin depender de la brújula, y de paso mide cuánto se desvía la brújula.
import type { ArCoordinates } from "../types/ar";
import { calculateArBearingDegrees, calculateArDistanceMeters, getSignedAngleDifference, normalizeDegrees } from "./arGeoEngine";

/** Tramo mínimo en línea recta para confiar en el rumbo de la caminata. */
export const WALK_MIN_SEGMENT_METERS = 12;
/** Lecturas GPS peores que esto no sirven para medir el rumbo. */
export const WALK_MAX_ACCURACY_METERS = 15;
/** Desplazamiento / recorrido: por debajo, la persona giró dentro del tramo. */
export const WALK_MIN_STRAIGHTNESS = 0.85;
/** Ventana máxima de un tramo. */
export const WALK_MAX_SEGMENT_MS = 30_000;
/** Ya frente al lugar: el faro y el guardián aparecen aunque falte certeza. */
export const WALK_ARRIVAL_METERS = 25;
/** Tramos coherentes necesarios para confiar en la corrección de brújula. */
export const WALK_OFFSET_MIN_SEGMENTS = 2;
/** Dispersión máxima (grados) entre tramos para dar el faro por confiable. */
export const WALK_OFFSET_MAX_SPREAD = 15;
/** Tramos recientes que cuentan (la brújula cambia al avanzar por la ciudad). */
export const WALK_OFFSET_WINDOW = 5;
/**
 * Ejes de la cuadrícula del centro de Huancayo, medidos sobre la Av. Huancavelica
 * (Breña → Ferrocarril ≈ 150°). Pendiente de verificar en campo en otras calles.
 */
export const HUANCAYO_GRID_DEGREES = 150;
export const WALK_STREET_SNAP_DEGREES = 10;

export type WalkFix = ArCoordinates & { atMs: number; compassDegrees?: number | null };

export type WalkState = {
  points: WalkFix[];
  /** Rumbo de la última caminata recta, en grados desde el norte. */
  courseDegrees: number | null;
  courseAtMs: number | null;
  /** Diferencias caminata − brújula, una por tramo. */
  offsets: number[];
};

export function createWalkState(): WalkState {
  return { points: [], courseDegrees: null, courseAtMs: null, offsets: [] };
}

/** Si el rumbo cae cerca de un eje de la cuadrícula, se ajusta a la calle. */
export function snapToStreet(degrees: number, gridDegrees = HUANCAYO_GRID_DEGREES): number {
  for (let k = 0; k < 4; k++) {
    const axis = normalizeDegrees(gridDegrees + k * 90);
    if (Math.abs(getSignedAngleDifference(degrees, axis)) <= WALK_STREET_SNAP_DEGREES) return axis;
  }
  return normalizeDegrees(degrees);
}

function circularMean(values: number[]): number {
  let x = 0, y = 0;
  for (const v of values) { x += Math.cos(v * Math.PI / 180); y += Math.sin(v * Math.PI / 180); }
  return normalizeDegrees(Math.atan2(y, x) * 180 / Math.PI);
}

/** Añade una lectura GPS. Devuelve el nuevo estado (no muta el anterior). */
/** Tras una pausa larga (bolsillo, otra postura), la corrección de brújula se vuelve a medir. */
export const WALK_PAUSE_RESET_MS = 120_000;

export function addWalkFix(state: WalkState, fix: WalkFix): WalkState {
  if ((fix.accuracyMeters ?? Infinity) > WALK_MAX_ACCURACY_METERS) return state;
  const lastSeen = Math.max(state.points.at(-1)?.atMs ?? -Infinity, state.courseAtMs ?? -Infinity);
  if (fix.atMs - lastSeen > WALK_PAUSE_RESET_MS) state = createWalkState();
  let points = [...state.points, fix].filter(p => fix.atMs - p.atMs <= WALK_MAX_SEGMENT_MS);
  const start = points[0];
  const span = calculateArDistanceMeters(start, fix);
  const floor = Math.max(WALK_MIN_SEGMENT_METERS, 2 * Math.max(start.accuracyMeters ?? 0, fix.accuracyMeters ?? 0));
  if (span < floor) return { ...state, points };

  let path = 0;
  for (let i = 1; i < points.length; i++) path += calculateArDistanceMeters(points[i - 1], points[i]);
  if (path <= 0 || span / path < WALK_MIN_STRAIGHTNESS) {
    // Giró dentro del tramo: se empieza de nuevo desde la mitad.
    return { ...state, points: points.slice(Math.floor(points.length / 2)) };
  }

  const course = snapToStreet(calculateArBearingDegrees(start, fix));
  const compass = points.map(p => p.compassDegrees).filter((d): d is number => typeof d === "number");
  const offsets = compass.length >= 2
    ? [...state.offsets, getSignedAngleDifference(course, circularMean(compass))].slice(-8)
    : state.offsets;
  points = [fix];
  return { points, courseDegrees: course, courseAtMs: fix.atMs, offsets };
}

export type CompassCorrection = { offsetDegrees: number; spreadDegrees: number; segments: number; confident: boolean };

/** Cuánto hay que sumar a la brújula para que coincida con la caminata. */
export function getCompassCorrection(state: WalkState): CompassCorrection | null {
  const recent = state.offsets.slice(-WALK_OFFSET_WINDOW);
  if (!recent.length) return null;
  // El grupo más grande de tramos que coinciden (±15°) manda; los raros
  // (teléfono de lado, un auto al pasar) quedan fuera.
  let used = [recent[recent.length - 1]];
  for (const center of recent) {
    const group = recent.filter(o => Math.abs(getSignedAngleDifference(o, center)) <= WALK_OFFSET_MAX_SPREAD);
    if (group.length > used.length) used = group;
  }
  const mean = getSignedAngleDifference(circularMean(used), 0);
  const spread = Math.max(...used.map(o => Math.abs(getSignedAngleDifference(o, mean))));
  return {
    offsetDegrees: mean,
    spreadDegrees: spread,
    segments: used.length,
    // Mayoría de tramos recientes coherentes dentro de ±15° (abanico de 30°).
    confident: used.length >= WALK_OFFSET_MIN_SEGMENTS && used.length * 2 > recent.length && spread <= WALK_OFFSET_MAX_SPREAD,
  };
}

export type WalkInstruction = "orient" | "straight" | "left" | "right" | "back";

/** Instrucción de la flecha, relativa a la dirección en que caminas. */
export function getWalkInstruction(courseDegrees: number | null, here: ArCoordinates, target: ArCoordinates): { instruction: WalkInstruction; relativeDegrees: number | null } {
  if (courseDegrees === null) return { instruction: "orient", relativeDegrees: null };
  const relative = getSignedAngleDifference(calculateArBearingDegrees(here, target), courseDegrees);
  const a = Math.abs(relative);
  const instruction: WalkInstruction = a <= 25 ? "straight" : a >= 135 ? "back" : relative < 0 ? "left" : "right";
  return { instruction, relativeDegrees: relative };
}

export type WalkStage = "arrow" | "beacon";

/** El faro aparece apenas la brújula quedó corregida con certeza, a cualquier distancia. */
export function getWalkStage(_distanceMeters: number, correction: CompassCorrection | null): WalkStage {
  return correction?.confident ? "beacon" : "arrow";
}

// «Camina y te guío»: el GPS mide hacia dónde avanzas; eso orienta la flecha
// sin depender de la brújula, y de paso mide cuánto se desvía la brújula.
import type { ArCoordinates } from "../types/ar";
import { calculateArBearingDegrees, calculateArDistanceMeters, getSignedAngleDifference, normalizeDegrees } from "./arGeoEngine";

/** Tramo mínimo en línea recta para confiar en el rumbo de la caminata. */
export const WALK_MIN_SEGMENT_METERS = 12;
/** Lecturas GPS peores que esto no sirven para medir el rumbo. */
export const WALK_MAX_ACCURACY_METERS = 25;
/** El tramo crece con el error del GPS: a peor señal, más metros antes de creerle. */
export const WALK_FLOOR_FACTOR = 1.5;
/** Desplazamiento / recorrido: por debajo, la persona giró dentro del tramo. */
export const WALK_MIN_STRAIGHTNESS = 0.85;
/** El GPS tiembla 1–2 m por lectura: el recorrido se mide entre puntos separados al menos esto. */
export const WALK_PATH_STEP_METERS = 5;
/** Un solo tramo basta si va por una calle conocida y la brújula se mantuvo así de quieta (grados). */
export const WALK_STEADY_COMPASS_DEGREES = 12;
/** Ventana máxima de un tramo. */
export const WALK_MAX_SEGMENT_MS = 45_000;
/** Ya frente al lugar: el faro y el guardián aparecen aunque falte certeza. */
export const WALK_ARRIVAL_METERS = 25;
/** Tramos coherentes necesarios para confiar en la corrección de brújula. */
export const WALK_OFFSET_MIN_SEGMENTS = 2;
/** Dispersión máxima (grados) entre tramos para dar el faro por confiable. */
export const WALK_OFFSET_MAX_SPREAD = 15;
/** Con el faro ya encendido, solo lo apagan dos tramos seguidos que lo contradigan por más que esto. */
export const WALK_RELEASE_DEGREES = 30;
/** Tramos recientes que cuentan (la brújula cambia al avanzar por la ciudad). */
export const WALK_OFFSET_WINDOW = 5;
/**
 * Ejes de la cuadrícula del centro de Huancayo, medidos sobre la Av. Huancavelica
 * (Breña → Ferrocarril ≈ 150°). Pendiente de verificar en campo en otras calles.
 */
export const HUANCAYO_GRID_DEGREES = 150;
export const WALK_STREET_SNAP_DEGREES = 10;

/** Fuera de Huancayo (Concepción, Jauja…) las calles tienen otro ángulo: allí no se ajusta el rumbo. */
const HUANCAYO_CENTER = { latitude: -12.06513, longitude: -75.20486 };
const HUANCAYO_GRID_RADIUS_METERS = 6500;
/** Fuera de la cuadrícula, un solo tramo basta si el GPS es así de bueno. */
export const WALK_SINGLE_SEGMENT_ACCURACY_METERS = 15;

/**
 * Arranque rápido: al caminar, el GPS del celular ya informa hacia dónde avanzas. Tres lecturas
 * seguidas que coinciden (unos 4 o 5 pasos) encienden el faro aproximado; el tramo largo lo afina.
 */
export const WALK_QUICK_FIXES = 3;
export const WALK_QUICK_MAX_MS = 6000;
export const WALK_QUICK_MIN_SPEED = 0.6;
export const WALK_QUICK_MIN_METERS = 2.5;
export const WALK_QUICK_COURSE_SPREAD = 15;
/** El tramo largo confirma el arranque rápido si la diferencia no pasa de esto. */
export const WALK_QUICK_AGREE_DEGREES = 25;

export type WalkFix = ArCoordinates & { atMs: number; compassDegrees?: number | null;
  /** Rumbo y velocidad que informa el propio GPS (solo en movimiento). */
  gpsCourseDegrees?: number | null; speedMps?: number | null };

export type WalkState = {
  points: WalkFix[];
  /** Rumbo de la última caminata recta, en grados desde el norte. */
  courseDegrees: number | null;
  courseAtMs: number | null;
  /** Diferencias caminata − brújula, una por tramo. */
  offsets: number[];
  /** El último tramo fue limpio (calle conocida o buen GPS) y la brújula no se movió. */
  steady: boolean;
  /** Corrección en uso: evita que el faro parpadee por un tramo dudoso. */
  trusted: number | null;
  /** Últimas lecturas, para el arranque rápido. */
  recent: WalkFix[];
  /** Corrección provisional del arranque rápido, hasta que haya un tramo largo. */
  quick: number | null;
};

export function createWalkState(): WalkState {
  return { points: [], courseDegrees: null, courseAtMs: null, offsets: [], steady: false, trusted: null, recent: [], quick: null };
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

function maxSpread(values: number[], mean: number): number {
  return Math.max(...values.map(v => Math.abs(getSignedAngleDifference(v, mean))));
}

/** Corrección inmediata con el rumbo del GPS; null si las lecturas no coinciden entre sí. */
function measureQuick(recent: WalkFix[]): { course: number; offset: number } | null {
  if (recent.length < WALK_QUICK_FIXES) return null;
  const first = recent[0], last = recent[recent.length - 1];
  if (last.atMs - first.atMs > WALK_QUICK_MAX_MS) return null;
  const courses: number[] = [], compass: number[] = [];
  for (const fix of recent) {
    if (typeof fix.gpsCourseDegrees !== "number" || !Number.isFinite(fix.gpsCourseDegrees) ||
        typeof fix.compassDegrees !== "number" || !((fix.speedMps ?? 0) >= WALK_QUICK_MIN_SPEED)) return null;
    courses.push(fix.gpsCourseDegrees); compass.push(fix.compassDegrees);
  }
  const course = circularMean(courses), heading = circularMean(compass);
  if (maxSpread(courses, course) > WALK_QUICK_COURSE_SPREAD || maxSpread(compass, heading) > WALK_STEADY_COMPASS_DEGREES) return null;
  // El desplazamiento real tiene que ir hacia el mismo lado: descarta rumbos inventados estando quieto.
  if (calculateArDistanceMeters(first, last) < WALK_QUICK_MIN_METERS ||
      Math.abs(getSignedAngleDifference(calculateArBearingDegrees(first, last), course)) > 45) return null;
  return { course, offset: getSignedAngleDifference(course, heading) };
}

function inHuancayoGrid(here: ArCoordinates): boolean {
  return calculateArDistanceMeters(HUANCAYO_CENTER, here) <= HUANCAYO_GRID_RADIUS_METERS;
}

/** Tras una pausa larga (bolsillo, otra postura), la corrección de brújula se vuelve a medir. */
export const WALK_PAUSE_RESET_MS = 120_000;

/** Añade una lectura GPS. Devuelve el nuevo estado (no muta el anterior). */
export function addWalkFix(state: WalkState, fix: WalkFix): WalkState {
  if ((fix.accuracyMeters ?? Infinity) > WALK_MAX_ACCURACY_METERS) return state;
  const lastSeen = Math.max(state.points.at(-1)?.atMs ?? -Infinity, state.courseAtMs ?? -Infinity);
  if (fix.atMs - lastSeen > WALK_PAUSE_RESET_MS) state = createWalkState();
  state = { ...state, recent: [...state.recent, fix].slice(-WALK_QUICK_FIXES) };
  if (!state.offsets.length) {
    const quick = measureQuick(state.recent);
    if (quick) state = { ...state, quick: quick.offset, courseAtMs: fix.atMs,
      courseDegrees: inHuancayoGrid(fix) ? snapToStreet(quick.course) : quick.course };
  }
  const points = [...state.points, fix].filter(p => fix.atMs - p.atMs <= WALK_MAX_SEGMENT_MS);
  const start = points[0];
  const span = calculateArDistanceMeters(start, fix);
  const floor = Math.max(WALK_MIN_SEGMENT_METERS, WALK_FLOOR_FACTOR * Math.max(start.accuracyMeters ?? 0, fix.accuracyMeters ?? 0));
  if (span < floor) return { ...state, points };

  let path = 0;
  let last = start;
  const pathStep = Math.max(WALK_PATH_STEP_METERS, 0.7 * (fix.accuracyMeters ?? 0));
  for (const p of points) {
    const step = calculateArDistanceMeters(last, p);
    if (step >= pathStep) { path += step; last = p; }
  }
  path += calculateArDistanceMeters(last, fix);
  if (path <= 0 || span / path < WALK_MIN_STRAIGHTNESS) {
    // Giró dentro del tramo: se empieza de nuevo desde la mitad.
    return { ...state, points: points.slice(Math.floor(points.length / 2)) };
  }

  const measured = calculateArBearingDegrees(start, fix);
  const grid = inHuancayoGrid(fix);
  const course = grid ? snapToStreet(measured) : measured;
  const compass = points.map(p => p.compassDegrees).filter((d): d is number => typeof d === "number");
  if (compass.length < 2) return { ...state, points: [fix], courseDegrees: course, courseAtMs: fix.atMs };
  const heading = circularMean(compass);
  const wobble = Math.sqrt(compass.reduce((sum, d) => sum + getSignedAngleDifference(d, heading) ** 2, 0) / compass.length);
  const onStreet = grid && [0, 1, 2, 3].some(k => course === normalizeDegrees(HUANCAYO_GRID_DEGREES + k * 90));
  const goodGps = Math.max(start.accuracyMeters ?? Infinity, fix.accuracyMeters ?? Infinity) <= WALK_SINGLE_SEGMENT_ACCURACY_METERS;
  const next: WalkState = {
    recent: state.recent, quick: null,
    points: [fix], courseDegrees: course, courseAtMs: fix.atMs,
    offsets: [...state.offsets, getSignedAngleDifference(course, heading)].slice(-8),
    steady: (onStreet || goodGps) && compass.length >= 4 && wobble <= WALK_STEADY_COMPASS_DEGREES,
    trusted: state.trusted,
  };
  const measuredNow = measureCorrection(next);
  if (measuredNow?.confident) next.trusted = measuredNow.offsetDegrees;
  else if (state.quick !== null && Math.abs(getSignedAngleDifference(next.offsets[next.offsets.length - 1], state.quick)) <= WALK_QUICK_AGREE_DEGREES)
    next.trusted = next.offsets[next.offsets.length - 1];
  else if (next.trusted !== null) {
    const latest = next.offsets.slice(-2);
    if (latest.length === 2 && latest.every(o => Math.abs(getSignedAngleDifference(o, next.trusted!)) > WALK_RELEASE_DEGREES)) next.trusted = null;
  }
  return next;
}

export type CompassCorrection = { offsetDegrees: number; spreadDegrees: number; segments: number; confident: boolean };

/** Cuánto hay que sumar a la brújula para que coincida con la caminata. */
export function getCompassCorrection(state: WalkState): CompassCorrection | null {
  const current = measureCorrection(state);
  if (!current && state.quick !== null) return { offsetDegrees: state.quick, spreadDegrees: WALK_QUICK_COURSE_SPREAD, segments: 0, confident: true };
  return current && !current.confident && state.trusted !== null
    ? { ...current, offsetDegrees: state.trusted, confident: true }
    : current;
}

function measureCorrection(state: WalkState): CompassCorrection | null {
  const recent = state.offsets.slice(-WALK_OFFSET_WINDOW);
  if (!recent.length) return null;
  // El grupo más grande de tramos que coinciden manda; los raros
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
    // Primer tramo limpio: faro aproximado de inmediato. Si el
    // siguiente lo contradice, vuelve la flecha hasta que la mayoría coincida.
    // Mayoría de tramos recientes coherentes dentro de ±15° (abanico de 30°).
    confident: (recent.length === 1 && state.steady) || used.length >= WALK_OFFSET_MIN_SEGMENTS && used.length * 2 > recent.length && spread <= WALK_OFFSET_MAX_SPREAD,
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

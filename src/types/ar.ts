import type { CompassCorrection } from "../engine/arWalkGuide";
import type {
  Experience,
} from "./experience";

export type ArCoordinates = {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
};

export type ArGeoPlacement = {
  experience: Experience;
  distanceMeters: number;
  spatialDistanceMeters?: number;
  bearingDegrees: number;
  relativeBearingDegrees: number;
};

/** Solo los datos que se pueden dibujar. Un faro de prueba carece de latitud/longitud. */
export type ArScenePlacement = Pick<ArGeoPlacement, "distanceMeters" | "spatialDistanceMeters" | "relativeBearingDegrees"> & {
  labelDetail?: string;
  experience: Pick<Experience, "experienceId" | "title" | "type" | "placeCategory">;
};

export type ArOrientationSample = {
  alphaDegrees: number;
  betaDegrees: number;
  gammaDegrees: number;
  screenOrientationDegrees: number;
};

export type ArQuaternion = {
  x: number;
  y: number;
  z: number;
  w: number;
};

export type ArSessionPhase =
  | "idle"
  | "requesting"
  | "locating"
  | "ready"
  | "error";

export type ArSensorSnapshot = {
  phase: ArSessionPhase;
  coordinates: ArCoordinates | null;
  measuredCoordinates: ArCoordinates | null;
  referenceCoordinates: ArCoordinates | null;
  headingDegrees: number | null;
  referenceHeadingDegrees: number | null;
  headingIsAbsolute: boolean;
  orientationSample: ArOrientationSample | null;
  orientationReceivedAtMs: number | null;
  orientationIntervalMs: number | null;
  orientationStale: boolean;
  gpsMeasuredAtMs: number | null;
  measuredAccuracyMeters: number | null;
  viewQuaternion: ArQuaternion | null;
  roomTurnDegrees: number | null;
  stableGpsSamples: number;
  stableHeadingReady: boolean;
  calibrationRevision: number;
  alignmentSource: "relative" | "compass" | null;
  markedHeightMeters: number;
  cameraStream: MediaStream | null;
  errorMessage: string | null;
  /** Grados entre la brújula y el giroscopio desde el ancla; null si coinciden. */
  compassMismatchDegrees: number | null;
  /** true cuando el navegador entrega giros relativos (giroscopio). Algunos teléfonos no lo tienen. */
  gyroAvailable: boolean;
  /** Rumbo de la última caminata recta medida por GPS (grados), o null. */
  walkCourseDegrees: number | null;
  /** Corrección de la brújula medida al caminar. */
  compassCorrection: CompassCorrection | null;
};

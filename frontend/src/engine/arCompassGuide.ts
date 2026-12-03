import { calculateArBearingDegrees, calculateArDistanceMeters, getSignedAngleDifference } from "./arGeoEngine";
import { AR_MAX_GPS_AGE_MS, AR_MAX_ORIENTATION_AGE_MS, AR_REQUIRED_ACCURACY_METERS } from "./arSensorEngine";
import type { ArCoordinates, ArSensorSnapshot } from "../types/ar";

type Direction = "left" | "right" | "ahead" | "close" | "gps";

export function getArCompassGuide(target: ArCoordinates | null, session: ArSensorSnapshot, now = performance.now()) {
  const { coordinates, gpsMeasuredAtMs, measuredAccuracyMeters, orientationReceivedAtMs, headingDegrees } = session;
  if (!target || !coordinates || !Number.isFinite(target.latitude) || Math.abs(target.latitude) > 90 ||
      !Number.isFinite(target.longitude) || Math.abs(target.longitude) > 180 ||
      !session.stableGpsSamples || gpsMeasuredAtMs === null || now < gpsMeasuredAtMs || now - gpsMeasuredAtMs > AR_MAX_GPS_AGE_MS ||
      measuredAccuracyMeters === null || measuredAccuracyMeters > AR_REQUIRED_ACCURACY_METERS) return null;
  const distance = calculateArDistanceMeters(session.measuredCoordinates ?? coordinates, target);
  let direction: Direction = "gps";
  let x = 0.5;
  if (distance <= Math.max(3, measuredAccuracyMeters)) direction = "close";
  else if (session.headingIsAbsolute && headingDegrees !== null && !session.orientationStale &&
      orientationReceivedAtMs !== null && now >= orientationReceivedAtMs && now - orientationReceivedAtMs <= AR_MAX_ORIENTATION_AGE_MS &&
      (session.phase === "ready" || session.stableHeadingReady)) {
    const difference = getSignedAngleDifference(calculateArBearingDegrees(coordinates, target), headingDegrees);
    direction = difference < -20 ? "left" : difference > 20 ? "right" : "ahead";
    x = Math.max(0.16, Math.min(0.84, 0.5 + difference / 60));
  }
  return { direction, distance, x };
}

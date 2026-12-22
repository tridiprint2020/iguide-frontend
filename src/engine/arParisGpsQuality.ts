export function getArParisGpsMode(distanceMeters: number, accuracyMeters: number | null) {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0 ||
      accuracyMeters === null || !Number.isFinite(accuracyMeters) || accuracyMeters < 0) {
    return "map";
  }

  const uncertainty = Math.atan2(accuracyMeters, distanceMeters) * 180 / Math.PI;
  if (uncertainty <= 8 + 1e-9) return "beacon";
  if (uncertainty <= 15 + 1e-9) return "approximate";
  return "map";
}

/** Tiempo que se conserva la última lectura precisa cuando llega una lectura mala suelta. */
export const AR_PRECISE_FIX_HOLD_MS = 8000;

type Fix = { latitude: number; longitude: number; accuracyMeters: number };

/**
 * Bajo techo el GPS salta entre ±10 m y ±40 m. Una sola lectura mala no debe borrar el faro:
 * se conserva la última lectura precisa si tiene menos de 8 s y la nueva lectura es compatible
 * con seguir en el mismo sitio (la distancia entre ambas cabe en la suma de sus márgenes).
 */
export function shouldHoldPreciseFix(
  lastPrecise: { fix: Fix; at: number } | null,
  current: Fix | null,
  now: number,
  distanceBetween: (a: Fix, b: Fix) => number,
) {
  if (!lastPrecise) return false;
  const age = now - lastPrecise.at;
  if (!Number.isFinite(age) || age < 0 || age > AR_PRECISE_FIX_HOLD_MS) return false;
  if (!current) return true;
  return distanceBetween(current, lastPrecise.fix) <= current.accuracyMeters + lastPrecise.fix.accuracyMeters;
}

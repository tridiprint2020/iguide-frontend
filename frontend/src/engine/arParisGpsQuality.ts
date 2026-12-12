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

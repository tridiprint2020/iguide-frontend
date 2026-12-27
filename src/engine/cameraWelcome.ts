const KEY = "iguide.cameraWelcome";

export function cameraWelcomeSeen() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return true; }
}
export function markCameraWelcome() {
  try { localStorage.setItem(KEY, "1"); } catch { /* Sin almacenamiento solo se repetiría la tarjeta. */ }
}

/** Sale una sola vez, y nunca si la cámara ya está permitida o el equipo no la ofrece. */
export async function shouldOfferCamera() {
  if (cameraWelcomeSeen() || !navigator.mediaDevices?.getUserMedia) return false;
  try {
    return (await navigator.permissions.query({ name: "camera" as PermissionName })).state !== "granted";
  } catch { return true; }
}

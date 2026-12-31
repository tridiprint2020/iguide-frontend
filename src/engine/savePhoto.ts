// Cómo llega una foto a la galería depende del celular y del navegador:
// - Android y computadora: descarga directa, que la galería muestra en «Descargas» o «Download».
// - iPhone y iPad: la descarga va a Archivos; solo el menú Compartir ofrece «Guardar imagen» en Fotos.
// - Dentro de Facebook, Instagram y similares: la descarga falla sin avisar.
export type SaveWay = "download" | "share" | "blocked";

export function saveWay(ua: string, touchPoints: number, sharesFiles: boolean): SaveWay {
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  const insideApp = /FBAN|FBAV|FB_IAB|Instagram|; wv\)/.test(ua);
  if (!apple && !insideApp) return "download";
  return sharesFiles ? "share" : "blocked";
}

const probe = () => new File([""], "foto.jpg", { type: "image/jpeg" });
export function canShareFiles() {
  try { return typeof navigator.share === "function" && !!navigator.canShare?.({ files: [probe()] }); }
  catch { return false; }
}
export const currentSaveWay = () => saveWay(navigator.userAgent, navigator.maxTouchPoints, canShareFiles());

export function downloadPhoto(photo: Blob, name: string) {
  const url = URL.createObjectURL(photo);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Devuelve false si la persona cerró el menú sin elegir nada.
export async function sharePhoto(photo: Blob, name: string) {
  try {
    await navigator.share({ files: [new File([photo], name, { type: "image/jpeg" })] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}

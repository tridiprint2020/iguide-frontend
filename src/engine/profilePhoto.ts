/** La foto del perfil vive solo en este teléfono: no se envía a ningún servidor ni viaja en lo que se comparte. */
const KEY = "iguide.fotoPerfil";
const SIDE = 320;

export function loadProfilePhoto(): string | null {
  try {
    const saved = localStorage.getItem(KEY);
    return saved?.startsWith("data:image/jpeg;base64,") ? saved : null;
  } catch { return null; }
}

/** Guarda o, con null, quita la foto. Devuelve false si el teléfono no dejó guardar. */
export function saveProfilePhoto(photo: string | null): boolean {
  try {
    if (photo) localStorage.setItem(KEY, photo);
    else localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}

/** El cuadrado del centro; en fotos verticales, un poco más arriba, donde suele estar la cara. */
export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return { side, x: (width - side) / 2, y: (height - side) * (height > width ? 0.35 : 0.5) };
}

/** Recorta y achica la foto (las del celular pesan varios MB). Al redibujarla se pierden sus datos ocultos, como el GPS. */
export async function prepareProfilePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { side, x, y } = squareCrop(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error("empty");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIDE;
    const pen = canvas.getContext("2d");
    if (!pen) throw new Error("canvas");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, SIDE, SIDE);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(image, x, y, side, side, 0, 0, SIDE, SIDE);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

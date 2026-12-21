import { getCoverCropRect } from "./arCaptureEngine.ts";
import { brandSideFor, drawBrand, type Brand } from "./photoBrand.ts";

// El encuadre se expresa en fracciones de la foto, nunca de la ventana del teléfono.
export type Pose = { x: number; y: number; size: number };
export const initialPose: Pose = { x: .76, y: .66, size: .48 };
export const minSize = .18, maxSize = .96;
export const figureScale = .86; // Incluye las alas del picaflor en su máxima extensión.
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(n, low));

export function fitPose(pose: Pose, ratio: number) {
  const size = clamp(pose.size, minSize, maxSize);
  const width = size / Math.max(1, ratio), height = size * Math.min(1, ratio);
  return {
    x: clamp(pose.x, width / 2, 1 - width / 2),
    y: clamp(pose.y, height / 2, 1 - height / 2),
    size, width, height,
  };
}

type Point = { x: number; y: number };
export function gesture(points: Point[]) {
  const [a, b = a] = points;
  return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, span: Math.hypot(a.x-b.x, a.y-b.y) };
}

export function movePose(pose: Pose, before: ReturnType<typeof gesture>, after: ReturnType<typeof gesture>,
  bounds: { width: number; height: number }): Pose {
  const scale = before.span >= 5 && after.span >= 5 ? after.span / before.span : 1;
  return fitPose({
    x: pose.x + (after.x-before.x)/bounds.width,
    y: pose.y + (after.y-before.y)/bounds.height,
    size: pose.size * scale,
  }, bounds.width/bounds.height);
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error("photo-context");
  return ctx;
}

// La cámara usa object-fit:cover. Una imagen elegida conserva todo su encuadre.
export function freezePhoto(source: HTMLVideoElement | ImageBitmap, ratio: number, mirror = false) {
  const w = "videoWidth" in source ? source.videoWidth : source.width;
  const h = "videoHeight" in source ? source.videoHeight : source.height;
  const crop = getCoverCropRect(w, h, ratio, 1);
  const max = Math.min(1920, Math.max(crop.sourceWidth, crop.sourceHeight));
  const ctx = canvas2d(Math.max(1, Math.round(max * Math.min(ratio, 1))),
    Math.max(1, Math.round(max / Math.max(ratio, 1))));
  const { width, height } = ctx.canvas;
  if (mirror) { ctx.translate(width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(source, crop.sourceX, crop.sourceY, crop.sourceWidth, crop.sourceHeight, 0, 0, width, height);
  return ctx.canvas;
}

export async function readPortraitFile(input: File) {
  if (!/^image\/(jpeg|png|webp)$/i.test(input.type)) throw Error("format");
  const bitmap = await createImageBitmap(input);
  try { return freezePhoto(bitmap, bitmap.width/bitmap.height); }
  finally { bitmap.close(); }
}

// Se exportan las dos capas visibles y la marca de I·GUIDE. Sin controles, etiquetas ni metadatos del original.
export function composePortrait(frame: HTMLCanvasElement, figure: HTMLCanvasElement, pose: Pose, brand?: Brand) {
  const { width, height } = frame;
  const ctx = canvas2d(width, height);
  const fit = fitPose(pose, width/height);
  const side = fit.size * Math.min(width, height);
  ctx.drawImage(frame, 0, 0);
  ctx.drawImage(figure, fit.x * width - side/2, fit.y * height - side/2, side, side);
  drawBrand(ctx, width, height, brand, brandSideFor(fit.x));
  return new Promise<Blob>((resolve, reject) => ctx.canvas.toBlob(
    blob => blob ? resolve(blob) : reject(Error("jpeg")), "image/jpeg", .93));
}

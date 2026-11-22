import { getCoverCropRect } from "./arCaptureEngine";
import { extractFacadeSignature, FACADE_GRID, MASK_RADIUS } from "./facadeVision";
import type { FacadeMask } from "./facadeVision";

export const FACADE_CROP_FRACTION = 0.62;
const PREVIEW_SIZE = 224;

export function readFacadeCrop(video: HTMLVideoElement) {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) throw Error("camera");
  const crop = getCoverCropRect(video.videoWidth, video.videoHeight, video.clientWidth, video.clientHeight);
  const edge = Math.min(crop.sourceWidth, crop.sourceHeight) * FACADE_CROP_FRACTION;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PREVIEW_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw Error("canvas");
  context.drawImage(video, crop.sourceX + (crop.sourceWidth-edge)/2, crop.sourceY + (crop.sourceHeight-edge)/2,
    edge, edge, 0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
  return canvas;
}

export function coverFacadeDetails(original: HTMLCanvasElement, masks: FacadeMask[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = original.width;
  const context = canvas.getContext("2d");
  if (!context) throw Error("canvas");
  context.drawImage(original, 0, 0);
  context.fillStyle = "#2b3038";
  for (const mask of masks) {
    context.beginPath();
    context.arc(mask.x * canvas.width, mask.y * canvas.height, MASK_RADIUS * canvas.width, 0, Math.PI * 2);
    context.fill();
  }
  return canvas;
}

export function describeFacade(canvas: HTMLCanvasElement, masks: FacadeMask[] = []) {
  const reduced = document.createElement("canvas");
  reduced.width = reduced.height = FACADE_GRID;
  const ctx = reduced.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("canvas");
  ctx.drawImage(canvas, 0, 0, FACADE_GRID, FACADE_GRID);
  const pixels = ctx.getImageData(0, 0, FACADE_GRID, FACADE_GRID).data;
  const gray = new Uint8Array(FACADE_GRID ** 2);
  for (let i = 0; i < gray.length; i++) gray[i] = (77*pixels[4*i]+150*pixels[4*i+1]+29*pixels[4*i+2]) >> 8;
  return extractFacadeSignature(gray, masks);
}

// Vigila que la cámara entregue imagen: en algunos Android queda abierta pero congelada, sin dar error.
export const FRAME_CHECK_MS = 500;
export const FROZEN_CHECKS = 10; // 5 s sin un cuadro nuevo.
export const STEADY_CHECKS = 40; // 20 s seguidos con imagen: el rescate automático vuelve a estar disponible.
export const SLOW_CAMERA_MS = 6000;

/** Cuadros recibidos. currentTime no sirve: Chrome lo sigue sumando con la imagen congelada. */
export function framesSeen(video: HTMLVideoElement) {
  return video.getVideoPlaybackQuality?.().totalVideoFrames ?? video.currentTime;
}

export function createFrameWatch() {
  let last = -1, still = 0, moving = 0;
  return (frames: number, hidden: boolean): "ok" | "steady" | "frozen" => {
    if (hidden) { still = 0; return "ok"; }
    if (frames > 0 && frames !== last) {
      last = frames; still = 0; moving += 1;
      return moving >= STEADY_CHECKS ? "steady" : "ok";
    }
    moving = 0; still += 1;
    return still >= FROZEN_CHECKS ? "frozen" : "ok";
  };
}

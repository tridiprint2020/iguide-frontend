import type { WebGLRenderer } from "three";

// dispose() libera geometrías y texturas, pero el navegador mantiene vivo el contexto WebGL
// hasta que recolecta el lienzo. Al abrir y cerrar varias fotos, Chrome llega a su límite
// (~16 contextos) y apaga el más antiguo: la figura deja de dibujarse.
// Se pierde el contexto solo si el lienzo ya salió de la página. En el doble montaje de
// React StrictMode el mismo lienzo sigue conectado y se reutiliza.
export function releaseRenderer(gpu: WebGLRenderer | null | undefined, canvas: HTMLCanvasElement) {
  if (!gpu) return;
  gpu.dispose();
  window.setTimeout(() => { if (!canvas.isConnected) gpu.forceContextLoss(); }, 0);
}

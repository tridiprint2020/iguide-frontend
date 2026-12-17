import watermark from "../../assets/branding/logo-watermark.png";
import type { Brand } from "../../engine/photoBrand";

export { watermark };

// Se carga una sola vez. Si la imagen falla, la foto se guarda igual, sin marca.
let cached: Promise<Brand | undefined> | undefined;
export function loadBrand(): Promise<Brand | undefined> {
  cached ??= (async () => {
    try {
      const image = new Image();
      image.src = watermark;
      await image.decode();
      return { image, width: image.naturalWidth, height: image.naturalHeight };
    } catch {
      cached = undefined;
      return undefined;
    }
  })();
  return cached;
}

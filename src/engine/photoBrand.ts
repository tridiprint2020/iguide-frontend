// Marca de I.GUIDE en las fotos AR: logo para fondo oscuro sobre una pastilla
// semitransparente, en una esquina inferior (la contraria a la figura, si la hay). Todo se mide sobre el lado
// corto de la foto para que se vea igual en vertical, horizontal o cuadrada.
export type Brand = { image: CanvasImageSource; width: number; height: number };
type Ctx = Pick<CanvasRenderingContext2D, "save" | "restore" | "fillStyle" | "beginPath" | "fill" | "drawImage" | "fillRect"> &
  Partial<Pick<CanvasRenderingContext2D, "roundRect">>;

export const brandShare = .20;   // ancho del logo / lado corto de la foto
export const brandPad = .08;     // relleno de la pastilla / ancho del logo
export const brandMargin = .03;  // distancia al borde / lado corto
export const brandRadius = 1.5;  // radio / relleno
export const brandFill = "rgba(20,20,20,.42)";

export type BrandSide = "left" | "right";
// La marca va en la esquina inferior contraria a la figura para no taparla.
export const brandSideFor = (figureX: number): BrandSide => figureX > .5 ? "left" : "right";

export function brandRect(width: number, height: number, brand: Pick<Brand, "width" | "height">, side: BrandSide = "right") {
  const short = Math.min(width, height);
  const logoW = Math.round(short * brandShare);
  const logoH = Math.round(logoW * brand.height / brand.width);
  const pad = Math.round(logoW * brandPad);
  const margin = Math.round(short * brandMargin);
  const boxW = logoW + 2 * pad;
  const box = { x: side === "left" ? margin : width - margin - boxW, y: height - margin - logoH - 2 * pad,
    width: boxW, height: logoH + 2 * pad };
  return { box, logo: { x: box.x + pad, y: box.y + pad, width: logoW, height: logoH }, radius: pad * brandRadius };
}

export function drawBrand(ctx: Ctx, width: number, height: number, brand?: Brand, side: BrandSide = "right") {
  if (!brand || brand.width <= 0 || brand.height <= 0) return;
  const { box, logo, radius } = brandRect(width, height, brand, side);
  ctx.save();
  ctx.fillStyle = brandFill;
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, radius);
    ctx.fill();
  } else ctx.fillRect(box.x, box.y, box.width, box.height);
  ctx.drawImage(brand.image, logo.x, logo.y, logo.width, logo.height);
  ctx.restore();
}

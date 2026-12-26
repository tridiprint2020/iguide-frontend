/**
 * Ruta del Sabor: los premios van a nombre de una persona. El cajero mira su DNI, compara el nombre
 * con el de la pantalla y escribe su PIN. Nadie anota el DNI y la app no lo pide.
 * El PIN se guarda como hash. Sin servidor, borrar los datos del teléfono permite empezar de nuevo.
 */
export type TasteStop = {
  id: string;
  title: string;
  address: string;
  /** Lo que hay que hacer para ganarlo: siempre un consumo, nunca un sorteo. */
  condition: string;
  prize: string;
  /** hashPin(id, PIN). Se cambia cada mes. */
  pinHash: string;
};
export type TasteRoute = {
  id: string;
  title: string;
  welcome: string;
  stops: TasteStop[];
  /** Premio mayor al completar los sellos; lo entrega una de las paradas. */
  final: { prize: string; stopId: string };
};
/** id de parada (o FINAL) → fecha ISO de entrega. */
export type Redeemed = Record<string, string>;
export const FINAL = "final";

export async function hashPin(stopId: string, pin: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`iguide:${stopId}:${pin}`));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}

const key = (routeId: string) => "iguide.tasteRoute." + routeId;

export function loadRedeemed(routeId: string): Redeemed {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key(routeId)) ?? "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, v]) => typeof v === "string"));
  } catch { return {}; }
}

/** Nombre del ganador, solo en este teléfono. Queda fijo desde el primer premio. */
export function loadHolder(routeId: string): string {
  try { return localStorage.getItem(key(routeId) + ".nombre") ?? ""; } catch { return ""; }
}

export function saveHolder(routeId: string, name: string): boolean {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!/\p{L}{2,}\P{L}+\p{L}{2,}/u.test(clean) || (loadHolder(routeId) && Object.keys(loadRedeemed(routeId)).length)) return false;
  try { localStorage.setItem(key(routeId) + ".nombre", clean); return true; } catch { return false; }
}

export const allStamped = (route: TasteRoute, done: Redeemed) => route.stops.every(s => done[s.id]);

export type RedeemResult = "ok" | "no-name" | "wrong-pin" | "already" | "not-ready" | "not-saved";

/** Entrega un premio una sola vez por teléfono. «Entregado» solo se dice si quedó guardado. */
export async function redeem(route: TasteRoute, target: string, pin: string, now = new Date()): Promise<RedeemResult> {
  const stop = route.stops.find(s => s.id === (target === FINAL ? route.final.stopId : target));
  if (!stop || (target === FINAL && !allStamped(route, loadRedeemed(route.id)))) return "not-ready";
  if (!loadHolder(route.id)) return "no-name";
  if (await hashPin(stop.id, pin) !== stop.pinHash) return "wrong-pin";
  // Se lee después del PIN: dos toques seguidos no entregan dos veces.
  const done = loadRedeemed(route.id);
  if (done[target]) return "already";
  try { localStorage.setItem(key(route.id), JSON.stringify({ ...done, [target]: now.toISOString() })); } catch { return "not-saved"; }
  return "ok";
}

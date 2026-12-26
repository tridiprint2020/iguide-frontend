/**
 * Ruta del Sabor: el cajero anota el DNI en la hoja del local y escribe su PIN en el celular del visitante.
 * El DNI nunca pasa por la app. El PIN se guarda cifrado (hash); sin servidor, el control real es la hoja.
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

export const allStamped = (route: TasteRoute, done: Redeemed) => route.stops.every(s => done[s.id]);

export type RedeemResult = "ok" | "wrong-pin" | "already" | "not-ready" | "not-saved";

/** Entrega un premio una sola vez por teléfono. «Entregado» solo se dice si quedó guardado. */
export async function redeem(route: TasteRoute, target: string, pin: string, now = new Date()): Promise<RedeemResult> {
  const stop = route.stops.find(s => s.id === (target === FINAL ? route.final.stopId : target));
  if (!stop || (target === FINAL && !allStamped(route, loadRedeemed(route.id)))) return "not-ready";
  if (await hashPin(stop.id, pin) !== stop.pinHash) return "wrong-pin";
  // Se lee después del PIN: dos toques seguidos no entregan dos veces.
  const done = loadRedeemed(route.id);
  if (done[target]) return "already";
  try { localStorage.setItem(key(route.id), JSON.stringify({ ...done, [target]: now.toISOString() })); } catch { return "not-saved"; }
  return "ok";
}

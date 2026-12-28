/** Modo Representante: visitas, ficha, venta y pago. Todo queda en este celular hasta que se envía. */
export const REP_STATUS = { pending: "Por visitar", visited: "Visitado", interested: "Interesado", back: "Volver", closed: "Cerrado", no: "No le interesa" } as const;
export type RepStatus = keyof typeof REP_STATUS;
/** Precios por trimestre aprobados por Chris, con IGV. */
export const REP_PLANS = { free: "Gratis", p128: "S/ 128", p161: "S/ 161", p193: "S/ 193" } as const;
export type RepPlan = keyof typeof REP_PLANS;
export const PLAN_AMOUNT: Record<RepPlan, number> = { free: 0, p128: 128, p161: 161, p193: 193 };
export const PAY_METHODS = ["Link de pago", "Yape", "Plin", "Transferencia", "Efectivo"] as const;
export const MAX_REP_PHOTOS = 5;

export type RepForm = { name: string; address: string; hours: string; holidays: string; price: string; top: string; whatsapp: string; contact: string; type: string; social: string; ruc: string;
  promo: string; promoTerms: string; promoUntil: string };
export type RepGps = { lat: number; lng: number; accuracy: number };
export type RepVisit = {
  /** Local que no estaba en I·GUIDE: exige tipo y ubicación. */
  isNew: boolean; gps: RepGps | null;
  status: RepStatus; photos: string[]; consent: boolean; form: RepForm; plan: RepPlan | "";
  payMethod: string; payRef: string; paidAt: string; paidAmount: number;
  next: string; nextDate: string; visitedAt: string; activatedAt: string; sentAt: string;
};
export type RepVisits = Record<string, RepVisit>;
export type RepPlace = { experienceId: string; title: string; address?: string; openingHours?: string; averagePricePen?: number; whatsapp?: string };
export type RepPoint = [number, number];
/** Parada de la ruta: su lugar del catálogo, si existe, y su punto en el mapa, si ya se sabe. */
export type RepStopPlace = RepPlace & { slug: string; at: RepPoint | null };

const VISITS = "iguide.rep.visits", EXTRA = "iguide.rep.extra", TRACK = "iguide.rep.track", LINK = "iguide.rep.payLink";

/** Cortesías que le cuestan poco al local. La clave es el tipo del catálogo o el elegido en un local nuevo. */
const PROMOS: [string[], string[]][] = [
  [["restaurant", "Restaurante"], ["Postre de cortesía", "Refresco gratis con tu almuerzo", "Entrada de cortesía"]],
  [["cafe", "Café"], ["Galleta gratis con tu café", "Segundo café a mitad de precio"]],
  [["bar", "nightclub", "Bar", "Discoteca"], ["Piqueo gratis con la primera ronda", "Trago de bienvenida"]],
  [["hotel", "Hotel"], ["Desayuno de cortesía", "Salida tarde sin costo"]],
  [["craft", "Artesanía"], ["Un detalle de regalo por tu compra"]],
];
export const promoIdeas = (type: string) => PROMOS.find(([types]) => types.includes(type))?.[1] ?? ["Un regalo de bienvenida"];
/** Todos los locales usan la misma frase: así el dueño sabe quién llegó por la app. */
export function promoDetail(f: Pick<RepForm, "promoTerms">): string {
  const terms = f.promoTerms.trim().replace(/\.$/, "");
  return "Di que vienes de I·GUIDE." + (terms ? ` ${terms}.` : "");
}
/** Fecha de Lima dentro de unos días, en formato de calendario. */
export const limaDate = (days: number, now = Date.now()) => new Date(now + days * 86400000).toLocaleDateString("en-CA", { timeZone: "America/Lima" });

/** Parada agregada en el camino. `before` es la parada de la ruta que tocaba después. */
export type RepExtra = { id: string; before: string };
export const REP_TYPES = ["Restaurante", "Café", "Bar", "Discoteca", "Hotel", "Museo", "Artesanía", "Otro"];
export const isNewId = (id: string) => id.startsWith("NUEVO-");
const validGps = (g: unknown): g is RepGps => Boolean(g) && [(g as RepGps).lat, (g as RepGps).lng, (g as RepGps).accuracy].every(Number.isFinite);

export function loadExtras(): RepExtra[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(EXTRA) ?? "[]");
    return Array.isArray(v) ? v.filter((e): e is RepExtra => Boolean(e) && typeof e.id === "string" && isNewId(e.id) && typeof e.before === "string") : []; } catch { return []; }
}
export function saveExtras(extras: RepExtra[]): boolean {
  try { localStorage.setItem(EXTRA, JSON.stringify(extras)); return true; } catch { return false; }
}
/** Mete cada parada nueva en su sitio de la ruta; si ya no quedaban, va al final. */
export function withExtras(route: string[], extras: RepExtra[]): string[] {
  return [...route.flatMap(id => [...extras.filter(e => e.before === id).map(e => e.id), id]), ...extras.filter(e => !route.includes(e.before)).map(e => e.id)];
}

export function newVisit(place: RepPlace): RepVisit {
  return {
    isNew: isNewId(place.experienceId), gps: null, status: "pending", photos: [], consent: false, plan: "", payMethod: "", payRef: "", paidAt: "", paidAmount: 0, next: "", nextDate: "", visitedAt: "", activatedAt: "", sentAt: "",
    form: { name: place.title, address: place.address ?? "", hours: place.openingHours ?? "", holidays: "", price: place.averagePricePen ? `S/ ${place.averagePricePen}` : "", top: "", whatsapp: place.whatsapp ?? "", contact: "", type: "", social: "", ruc: "", promo: "", promoTerms: "", promoUntil: "" },
  };
}

export function loadVisits(): RepVisits {
  try {
    const raw = JSON.parse(localStorage.getItem(VISITS) ?? "{}") as Record<string, Partial<RepVisit>>;
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => v && typeof v === "object").map(([id, v]) => {
      const base = newVisit({ experienceId: id, title: "" });
      return [id, { ...base, ...v, status: v.status && v.status in REP_STATUS ? v.status : "pending", plan: v.plan && v.plan in REP_PLANS ? v.plan : "",
        photos: Array.isArray(v.photos) ? v.photos.filter(p => typeof p === "string").slice(0, MAX_REP_PHOTOS) : [], gps: validGps(v.gps) ? v.gps : null, form: { ...base.form, ...v.form } }];
    }));
  } catch { return {}; }
}
/** Falso si el celular no pudo guardar: la pantalla debe avisarlo. */
export function saveVisits(visits: RepVisits): boolean {
  try { localStorage.setItem(VISITS, JSON.stringify(visits)); return true; } catch { return false; }
}

/** Aplica un cambio. Cualquier dato nuevo después de enviar vuelve a pedir el envío. */
export function patchVisit(visit: RepVisit, patch: Partial<RepVisit>, now = new Date()): RepVisit {
  const next = { ...visit, ...patch };
  if (!("sentAt" in patch)) next.sentAt = "";
  if (patch.status) next.visitedAt = patch.status === "pending" ? "" : visit.visitedAt || now.toISOString();
  if (next.activatedAt && missingToActivate(next).length) next.activatedAt = "";
  return next;
}

/** Celular peruano con 51 delante, o vacío si no es válido. */
export function peruWhatsapp(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^51(?=9\d{8}$)/, "");
  return /^9\d{8}$/.test(digits) ? "51" + digits : "";
}

export function missingToActivate(v: RepVisit): string[] {
  const f = v.form;
  return [
    !v.photos.length && "una foto", !v.consent && "permiso para usar la foto", !f.name.trim() && "nombre del local", !f.address.trim() && "dirección",
    !f.hours.trim() && "horario", !f.holidays && "si abre feriados", v.isNew && !f.type && "tipo de local", v.isNew && !v.gps && "ubicación GPS", !f.contact.trim() && "quién autoriza", !v.plan && "plan",
    Boolean(f.whatsapp.trim()) && !peruWhatsapp(f.whatsapp) && "un WhatsApp válido (9 cifras)",
    Boolean(f.ruc.trim()) && !/^(10|15|17|20)\d{9}$/.test(f.ruc.trim()) && "un RUC válido (11 cifras)",
    Boolean(f.promo.trim()) && !/^\d{4}-\d{2}-\d{2}$/.test(f.promoUntil) && "hasta cuándo vale la promoción",
  ].filter((x): x is string => Boolean(x));
}

/** Una venta está cerrada cuando el local aceptó un plan de pago; el dinero se cuenta solo cuando se confirma. */
export const isSale = (v: RepVisit) => v.status === "closed" && Boolean(v.plan) && v.plan !== "free";

export function repStats(ids: string[], visits: RepVisits) {
  const list = ids.map(id => visits[id]).filter((v): v is RepVisit => Boolean(v));
  const visited = list.filter(v => v.status !== "pending").length, sales = list.filter(isSale);
  return {
    total: ids.length, visited, interested: list.filter(v => v.status === "interested" || v.status === "back").length, closed: sales.length,
    sold: sales.reduce((n, v) => n + PLAN_AMOUNT[v.plan as RepPlan], 0), paid: list.reduce((n, v) => n + (v.paidAt ? v.paidAmount : 0), 0),
    rate: visited ? Math.round(sales.length / visited * 100) : 0, active: list.filter(v => v.activatedAt).length,
  };
}

const when = (iso: string) => iso ? new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

/** La ficha lista para pegar en el administrador de I·GUIDE. */
export function visitText(place: RepPlace, v: RepVisit, rep: string): string {
  const f = v.form;
  return ["FICHA I·GUIDE", `Código: ${v.isNew ? "NUEVO" : place.experienceId}`, `Local: ${f.name || place.title}`, ...(v.isNew ? [`Tipo: ${f.type}`] : []), `Dirección: ${f.address}`,
    `Ubicación GPS: ${v.gps ? `${v.gps.lat.toFixed(6)}, ${v.gps.lng.toFixed(6)} (±${v.gps.accuracy} m)` : v.isNew ? "falta" : "la de la app"}`, `Días y horario: ${f.hours}`, `¿Abre feriados?: ${f.holidays}`,
    `Precio por persona: ${f.price}`, `Lo más pedido: ${f.top}`, `WhatsApp del local: ${peruWhatsapp(f.whatsapp)}`, `Promoción: ${f.promo.trim() ? `${f.promo.trim()}. ${promoDetail(f)} Válida hasta ${f.promoUntil || "(falta fecha)"}` : ""}`, `Redes o web: ${f.social}`, `RUC para comprobante: ${f.ruc}`, `Quién autoriza: ${f.contact}`,
    `Autoriza usar la foto: ${v.consent ? "sí" : "no"}`, `Fotos: ${v.photos.length}`, `Resultado: ${REP_STATUS[v.status]}`, `Plan: ${v.plan ? REP_PLANS[v.plan] + (v.plan === "free" ? "" : " por trimestre") : ""}`,
    `Pago: ${v.paidAt ? `S/ ${v.paidAmount} por ${v.payMethod}${v.payRef ? `, operación ${v.payRef}` : ""} (${when(v.paidAt)})` : "sin confirmar"}`,
    `Próximo paso: ${[v.next, v.nextDate].filter(Boolean).join(", ")}`, `Activar: ${v.activatedAt ? "sí" : "todavía no"}`, `Representante: ${rep}, ${when(v.visitedAt)}`].join("\n");
}

export function dayText(places: RepPlace[], visits: RepVisits, rep: string): string {
  const s = repStats(places.map(p => p.experienceId), visits);
  return [`RESUMEN I·GUIDE · ${rep}`, `Visitados: ${s.visited} de ${s.total}`, `Interesados: ${s.interested}`, `Ventas cerradas: ${s.closed} (S/ ${s.sold})`, `Pagos confirmados: S/ ${s.paid}`, `Cierre: ${s.rate} %`, "",
    ...places.filter(p => visits[p.experienceId] && visits[p.experienceId].status !== "pending").map(p => { const v = visits[p.experienceId];
      return `• ${v.form.name || p.title}${v.isNew ? " (nuevo)" : ""}: ${REP_STATUS[v.status]}${isSale(v) ? ` (${REP_PLANS[v.plan as RepPlan]}, ${v.paidAt ? "pagado" : "sin pagar"})` : ""}${v.next ? `. ${v.next}` : ""}${v.nextDate ? ` (${v.nextDate})` : ""}`; })].join("\n");
}

/** Solo enlaces seguros y sin usuario escondido, para no mandar a un cliente a una página falsa. */
export function cleanPayLink(value: string): string {
  try { const u = new URL(value.trim()); return u.protocol === "https:" && !u.username && u.hostname.includes(".") ? u.href : ""; } catch { return ""; }
}
export function loadPayLink(): string { try { return cleanPayLink(localStorage.getItem(LINK) ?? ""); } catch { return ""; } }
export function savePayLink(value: string): boolean {
  try { if (value) localStorage.setItem(LINK, value); else localStorage.removeItem(LINK); return true; } catch { return false; }
}

export function repMeters([a, b]: RepPoint, [c, d]: RepPoint): number {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
/** Une el recorrido aunque el celular haya estado apagado: la primera lectura al volver se acepta con más margen. */
export function extendTrack(track: RepPoint[], point: RepPoint, accuracy: number, first: boolean): RepPoint[] {
  if (accuracy > (first ? 300 : 45)) return track;
  const last = track.at(-1), moved = last ? repMeters(last, point) : Infinity;
  return moved < Math.max(8, accuracy > 45 ? accuracy * 2 : 0) ? track : [...track, point].slice(-4000);
}
export function loadTrack(): RepPoint[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(TRACK) ?? "[]");
    return Array.isArray(v) ? v.filter((p): p is RepPoint => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) : []; } catch { return []; }
}
export function saveTrack(track: RepPoint[]) { try { localStorage.setItem(TRACK, JSON.stringify(track)); } catch { /* El recorrido es ayuda visual: nunca bloquea la venta. */ } }

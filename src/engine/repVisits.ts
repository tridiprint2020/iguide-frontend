/** Modo Representante: visitas, ficha, venta y pago. Todo queda en este celular hasta que se envía. */
export const REP_STATUS = { pending: "Por visitar", visited: "Visitado", interested: "Interesado", back: "Volver", closed: "Cerrado", no: "No le interesa" } as const;
export type RepStatus = keyof typeof REP_STATUS;
/** Precios por trimestre aprobados por Chris, con IGV. */
export const REP_PLANS = { free: "Gratis", p128: "S/ 128", p161: "S/ 161", p193: "S/ 193" } as const;
export type RepPlan = keyof typeof REP_PLANS;
export const PLAN_AMOUNT: Record<RepPlan, number> = { free: 0, p128: 128, p161: 161, p193: 193 };
export const PAY_METHODS = ["Link de pago", "Yape", "Plin", "Transferencia", "Efectivo"] as const;
export const MAX_REP_PHOTOS = 5;

export type RepForm = { name: string; address: string; hours: string; holidays: string; price: string; top: string; whatsapp: string; contact: string };
export type RepVisit = {
  status: RepStatus; photos: string[]; consent: boolean; form: RepForm; plan: RepPlan | "";
  payMethod: string; payRef: string; paidAt: string; paidAmount: number;
  next: string; nextDate: string; visitedAt: string; activatedAt: string; sentAt: string;
};
export type RepVisits = Record<string, RepVisit>;
export type RepPlace = { experienceId: string; title: string; address?: string; openingHours?: string; averagePricePen?: number; whatsapp?: string };
export type RepPoint = [number, number];

const VISITS = "iguide.rep.visits", TRACK = "iguide.rep.track", LINK = "iguide.rep.payLink";

export function newVisit(place: RepPlace): RepVisit {
  return {
    status: "pending", photos: [], consent: false, plan: "", payMethod: "", payRef: "", paidAt: "", paidAmount: 0, next: "", nextDate: "", visitedAt: "", activatedAt: "", sentAt: "",
    form: { name: place.title, address: place.address ?? "", hours: place.openingHours ?? "", holidays: "", price: place.averagePricePen ? `S/ ${place.averagePricePen}` : "", top: "", whatsapp: place.whatsapp ?? "", contact: "" },
  };
}

export function loadVisits(): RepVisits {
  try {
    const raw = JSON.parse(localStorage.getItem(VISITS) ?? "{}") as Record<string, Partial<RepVisit>>;
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => v && typeof v === "object").map(([id, v]) => {
      const base = newVisit({ experienceId: id, title: "" });
      return [id, { ...base, ...v, status: v.status && v.status in REP_STATUS ? v.status : "pending", plan: v.plan && v.plan in REP_PLANS ? v.plan : "",
        photos: Array.isArray(v.photos) ? v.photos.filter(p => typeof p === "string").slice(0, MAX_REP_PHOTOS) : [], form: { ...base.form, ...v.form } }];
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
    !f.hours.trim() && "horario", !f.holidays && "si abre feriados", !f.contact.trim() && "quién autoriza", !v.plan && "plan",
    Boolean(f.whatsapp.trim()) && !peruWhatsapp(f.whatsapp) && "un WhatsApp válido (9 cifras)",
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
  return ["FICHA I·GUIDE", `Código: ${place.experienceId}`, `Local: ${f.name || place.title}`, `Dirección: ${f.address}`, `Días y horario: ${f.hours}`, `¿Abre feriados?: ${f.holidays}`,
    `Precio por persona: ${f.price}`, `Lo más pedido: ${f.top}`, `WhatsApp del local: ${peruWhatsapp(f.whatsapp)}`, `Quién autoriza: ${f.contact}`,
    `Autoriza usar la foto: ${v.consent ? "sí" : "no"}`, `Fotos: ${v.photos.length}`, `Resultado: ${REP_STATUS[v.status]}`, `Plan: ${v.plan ? REP_PLANS[v.plan] + (v.plan === "free" ? "" : " por trimestre") : ""}`,
    `Pago: ${v.paidAt ? `S/ ${v.paidAmount} por ${v.payMethod}${v.payRef ? `, operación ${v.payRef}` : ""} (${when(v.paidAt)})` : "sin confirmar"}`,
    `Próximo paso: ${[v.next, v.nextDate].filter(Boolean).join(", ")}`, `Activar: ${v.activatedAt ? "sí" : "todavía no"}`, `Representante: ${rep}, ${when(v.visitedAt)}`].join("\n");
}

export function dayText(places: RepPlace[], visits: RepVisits, rep: string): string {
  const s = repStats(places.map(p => p.experienceId), visits);
  return [`RESUMEN I·GUIDE · ${rep}`, `Visitados: ${s.visited} de ${s.total}`, `Interesados: ${s.interested}`, `Ventas cerradas: ${s.closed} (S/ ${s.sold})`, `Pagos confirmados: S/ ${s.paid}`, `Cierre: ${s.rate} %`, "",
    ...places.filter(p => visits[p.experienceId] && visits[p.experienceId].status !== "pending").map(p => { const v = visits[p.experienceId];
      return `• ${p.title}: ${REP_STATUS[v.status]}${isSale(v) ? ` (${REP_PLANS[v.plan as RepPlan]}, ${v.paidAt ? "pagado" : "sin pagar"})` : ""}${v.next ? `. ${v.next}` : ""}${v.nextDate ? ` (${v.nextDate})` : ""}`; })].join("\n");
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

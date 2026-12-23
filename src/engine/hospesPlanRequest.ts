// Entiende pedidos como «armame un itinerario de 11 am a 7 pm para el domingo»
// sin IA externa. Devuelve el día y la franja para abrir el planificador ya listo.
export type PlanRequest = { date?: string; startHour?: number; endMinutes?: number; requestedStartMinutes?: number };

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/a\.\s?m\.?/g, "am").replace(/p\.\s?m\.?/g, "pm").replace(/[^a-z0-9:]+/g, " ").trim();

const PLAN = /\b(itinerario|itinerary|planificame|planifica|organizame|organiza|armame|arma|armar|day plan|plan my day|plan for|plan de|plan para|un plan|mi plan|plan del dia)\b/;
const DAYS: Record<string, number> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};
const TIME = String.raw`(\d{1,2})(?::(\d{2}))?\s*(am|pm|de la manana|de la tarde|de la noche|in the morning|in the afternoon|in the evening|h|hrs|horas)?`;
const RANGE = new RegExp(String.raw`(?:\bde(?:sde)?(?: las?)?|\bfrom|\bbetween)?\s*` + TIME +
  String.raw`\s*(?:a(?: las?)?|hasta(?: las?)?|to|and|y(?: las?)?|-)\s*` + TIME);

function iso(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toHour(hour: number, marker: string | undefined, fallback: "am" | "pm" | undefined) {
  const pm = marker === "pm" || marker === "de la tarde" || marker === "de la noche" ||
    marker === "in the afternoon" || marker === "in the evening";
  const am = marker === "am" || marker === "de la manana" || marker === "in the morning";
  if (pm || (!am && !marker && fallback === "pm")) return hour % 12 + 12;
  if (am) return hour % 12;
  return hour;
}

function readRange(q: string): Pick<PlanRequest, "startHour" | "endMinutes" | "requestedStartMinutes"> {
  const m = RANGE.exec(q);
  if (!m) return {};
  const [, h1, m1, k1, h2, m2, k2] = m;
  let start = toHour(Number(h1), k1, undefined);
  let end = toHour(Number(h2), k2, undefined);
  // «de 11 a 7»: si el final no tiene marca y queda antes del inicio, es de la tarde.
  if (!k2 && end <= start && end < 12) end += 12;
  // «de 3 a 7 pm»: el inicio sin marca toma la del final cuando así tiene sentido.
  if (!k1 && k2 && (k2 === "pm" || k2.startsWith("de la") || k2.startsWith("in the")) && start < 12 && start + 12 < end) start += 12;
  const startMinutes = start * 60 + Number(m1 ?? 0);
  const endMinutes = end * 60 + Number(m2 ?? 0);
  if (start > 23 || end > 24 || endMinutes <= startMinutes || endMinutes > 24 * 60) return {};
  // El planificador trabaja con horas enteras de inicio. Nunca adelanta la salida:
  // «11:30» se ofrece como 12:00 y Hospes avisa del cambio.
  const startHour = Math.ceil(startMinutes / 60);
  if (startHour > 23 || endMinutes <= startHour * 60) return {};
  return startMinutes % 60
    ? { startHour, endMinutes, requestedStartMinutes: startMinutes }
    : { startHour, endMinutes };
}

function readDay(q: string, now: Date): string | undefined {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (/\b(pasado manana|day after tomorrow)\b/.test(q)) { day.setDate(day.getDate() + 2); return iso(day); }
  // «mañana» es el día siguiente, salvo «de la mañana» / «en la mañana» / «por la mañana».
  if (/\btomorrow\b/.test(q) || /(^|[^a-z])manana\b/.test(q.replace(/\b(de|en|por) la manana\b/g, ""))) {
    day.setDate(day.getDate() + 1); return iso(day);
  }
  if (/\b(hoy|today|esta tarde|this afternoon)\b/.test(q)) return iso(day);
  for (const [name, weekday] of Object.entries(DAYS)) {
    if (new RegExp(`\\b${name}\\b`).test(q)) {
      day.setDate(day.getDate() + ((weekday - day.getDay() + 7) % 7));
      return iso(day);
    }
  }
  return undefined;
}

export function readPlanRequest(question: string, now = new Date()): PlanRequest | null {
  const q = normalize(question);
  const range = readRange(q);
  const date = readDay(q, now);
  if (!PLAN.test(q) && !(range.startHour !== undefined && /\b(plan|ruta|recorrido|que hago|what to do|day)\b/.test(q))) return null;
  return { ...range, ...(date ? { date } : {}) };
}

export function planSearch(request: PlanRequest, interests: string[]) {
  const params = new URLSearchParams();
  if (interests.length) params.set("intereses", interests.join(","));
  if (request.date) params.set("dia", request.date);
  if (request.startHour !== undefined && request.endMinutes !== undefined) {
    params.set("desde", String(request.startHour));
    params.set("hasta", String(request.endMinutes));
  }
  const text = params.toString();
  return "/itinerario" + (text ? "?" + text : "");
}

// Lectura en el planificador. Solo acepta valores que el planificador puede usar.
export function readPlanHandoff(search: string) {
  const params = new URLSearchParams(search);
  const date = params.get("dia") ?? "";
  const start = Number(params.get("desde"));
  const end = Number(params.get("hasta"));
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date + "T12:00:00")) ? date : undefined;
  const validRange = params.has("desde") && params.has("hasta") && Number.isInteger(start) && Number.isInteger(end) &&
    start >= 0 && start <= 23 && end > start * 60 && end <= 24 * 60;
  if (!validDate && !validRange) return null;
  return { date: validDate, selectedHour: validRange ? start : undefined, endMinutes: validRange ? end : undefined };
}

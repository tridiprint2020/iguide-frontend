import type { MemoryCardData } from "../types/memoryCard";
import { getAppLanguage, tx } from "../i18n";

/** Qué datos salen en la Memory Card. Cada persona decide; se recuerda en su celular. */
export type CardField = "date" | "time" | "city" | "mode" | "duration" | "gps" | "temperature" | "altitude" | "device" | "map" | "photos" | "note";
export type CardOptions = Record<CardField, boolean>;
/** Datos que la persona corrige o escribe para una sola tarjeta. */
export interface CardDetails { altitude?: string; temperature?: string; own?: string; mode?: string; duration?: string; device?: string }

export const TRAVEL_MODES = ["Caminando", "En bici", "En auto", "En bus", "En tren"];

export const CARD_FIELDS: { id: CardField; label: string }[] = [
  { id: "date", label: "Fecha" },
  { id: "time", label: "Hora" },
  { id: "city", label: "Ciudad" },
  { id: "mode", label: "Cómo fui" },
  { id: "duration", label: "Tiempo de ruta" },
  { id: "temperature", label: "Temperatura" },
  { id: "gps", label: "GPS" },
  { id: "altitude", label: "Altura" },
  { id: "device", label: "Celular" },
  { id: "map", label: "Mapa y recorrido" },
  { id: "photos", label: "Otras fotos" },
  { id: "note", label: "Nota" },
];
// Lo básico viene listo; lo demás se agrega a gusto. El GPS exacto empieza apagado: compartirlo es decisión de cada uno.
const DEFAULTS: CardOptions = { date: true, time: false, city: true, mode: false, duration: false, temperature: false, gps: false, altitude: false, device: false, map: true, photos: true, note: true };
const OPTIONS_KEY = "iguide_card_options";
const DETAILS_KEY = "iguide_card_details";
const MAX_DETAILS = 60;

function read<T>(key: string): Partial<T> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" ? value as Partial<T> : {};
  } catch { return {}; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Sin espacio: vale solo para esta vez. */ }
}

export function loadCardOptions(): CardOptions {
  const saved = read<CardOptions>(OPTIONS_KEY);
  return Object.fromEntries(CARD_FIELDS.map(({ id }) => [id, typeof saved[id] === "boolean" ? saved[id] : DEFAULTS[id]])) as CardOptions;
}
export function saveCardOptions(options: CardOptions) { write(OPTIONS_KEY, options); }

function detailsKey(data: MemoryCardData) {
  return `${data.experienceId ?? data.title}:${data.waypoints?.[0]?.timestamp ?? data.date}`;
}
export function loadCardDetails(data: MemoryCardData): CardDetails {
  const saved = read<Record<string, CardDetails>>(DETAILS_KEY)[detailsKey(data)];
  return saved && typeof saved === "object" ? saved : {};
}
export function saveCardDetails(data: MemoryCardData, details: CardDetails) {
  const key = detailsKey(data);
  const others = Object.entries(read<Record<string, CardDetails>>(DETAILS_KEY)).filter(([id]) => id !== key);
  write(DETAILS_KEY, Object.fromEntries([...others, [key, details]].slice(-MAX_DETAILS)));
}

function coordinates(lat: number, lng: number) {
  const west = getAppLanguage() === "en" ? "W" : "O";
  return `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lng).toFixed(4)}° ${lng < 0 ? west : "E"}`;
}

export function routeTime(seconds = 0): string {
  const minutes = Math.max(0, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** Nombre del celular según el navegador; en Android suele ser un código, por eso se puede corregir. */
export async function detectDevice(): Promise<string> {
  if (/iPhone/.test(navigator.userAgent)) return "iPhone";
  if (/iPad/.test(navigator.userAgent)) return "iPad";
  const hints = (navigator as Navigator & { userAgentData?: { getHighEntropyValues(names: string[]): Promise<{ model?: string }> } }).userAgentData;
  try { return (await hints?.getHighEntropyValues(["model"]))?.model?.trim().slice(0, 24) ?? ""; } catch { return ""; }
}

/** El momento de la tarjeta: el de su foto principal o, sin foto, el último punto. */
export function cardMoment(data: MemoryCardData) {
  return (data.photo ? data.waypoints?.findLast(item => item.type === "memory" && item.photo === data.photo) : undefined) ?? data.waypoints?.at(-1);
}

/** Los datos escritos bajo el título, ya filtrados y en orden. */
export function cardFacts(data: MemoryCardData, options: CardOptions, details: CardDetails): string[] {
  const moment = cardMoment(data);
  const time = moment && new Date(moment.timestamp).toLocaleTimeString(getAppLanguage() === "en" ? "en-US" : "es-PE", { hour: "numeric", minute: "2-digit" });
  return [
    options.city && data.city,
    options.date && data.date,
    options.time && time,
    options.mode && details.mode && tx(details.mode),
    options.duration && (details.duration ?? routeTime(data.stats.durationSeconds)).trim(),
    options.temperature && details.temperature?.trim() && `${details.temperature.trim()} °C`,
    options.gps && data.lat !== undefined && data.lng !== undefined && coordinates(data.lat, data.lng),
    options.altitude && details.altitude?.trim() && tx("{{meters}} m s. n. m.", { meters: details.altitude.trim() }),
    options.device && details.device?.trim() && tx("Foto con {{device}}", { device: details.device.trim() }),
    details.own?.trim(),
  ].filter((fact): fact is string => Boolean(fact));
}

/** Quita de la tarjeta lo que la persona apagó. Sin foto, el mapa queda porque es el fondo. */
export function applyCardOptions(data: MemoryCardData, options: CardOptions): MemoryCardData {
  return {
    ...data,
    note: options.note ? data.note : "",
    extraPhotos: options.photos ? data.extraPhotos : [],
    ...(!options.map && data.photo ? { mapBackground: undefined, path: undefined } : {}),
  };
}

/** Altura del terreno en ese punto. Se pide solo cuando la persona la activa. */
export async function fetchAltitude(lat: number, lng: number): Promise<number | null> {
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const body = await response.json() as { elevation?: unknown[] };
    const meters = body.elevation?.[0];
    return typeof meters === "number" && Number.isFinite(meters) ? Math.round(meters) : null;
  } catch { return null; }
}

/** Temperatura que hacía allí a la hora del momento, no la de ahora. Se pide solo si la persona la activa. */
export async function fetchTemperature(lat: number, lng: number, atMs = Date.now()): Promise<number | null> {
  try {
    const hour = new Date(Math.round(atMs / 3_600_000) * 3_600_000).toISOString().slice(0, 16);
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&hourly=temperature_2m&timezone=GMT&start_hour=${hour}&end_hour=${hour}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const body = await response.json() as { hourly?: { temperature_2m?: unknown[] } };
    const degrees = body.hourly?.temperature_2m?.[0];
    return typeof degrees === "number" && Number.isFinite(degrees) ? Math.round(degrees) : null;
  } catch { return null; }
}

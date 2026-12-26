import type { ItineraryReasonCode, ItineraryTransport, ItineraryWeatherSnapshot, NormalizedItineraryPlanSnapshot } from "../types/itinerary";
import { climateZones, VALLEY } from "../data/climateZones";
import { migrateItinerarySnapshot } from "./itinerarySnapshotMigrationEngine";

/**
 * Enlace corto de un itinerario (/i/<código>), sin servidor: el plan viaja dentro del código, en bits.
 * Lleva fecha, horas, intereses, transporte, paradas y resumen del clima. No lleva el detalle del clima por franja.
 * El orden de estas listas y los tamaños no se cambian: romperían los enlaces ya enviados. Solo se agrega al final.
 */
const kinds = ["RES", "CAF", "BAR", "NGT", "HOT", "MUS", "CRA", "EXP", "FES", "FRT", "EVE", "EVT"];
const interests = ["gastronomy", "culture", "adventure", "photography", "crafts", "festivals", "nightlife", "surprise"];
const transports: ItineraryTransport[] = ["walking", "transport", "taxi"];
const actions = ["recommended", "excluded", "replaced"] as const;
const reasons: ItineraryReasonCode[] = ["interest-match", "weather-compatible", "indoor-priority",
  "weather-unknown-conservative", "full-day-experience", "weather-wet-risk", "weather-unknown-risk",
  "high-mountain-weather", "night-incompatible", "transport-incompatible", "schedule-unverified", "schedule-variable",
  "outside-opening-hours", "after-sunset-outdoor", "meal-window-unavailable", "full-day-conflict", "not-enough-time"];
const skies: ItineraryWeatherSnapshot["condition"][] = ["sunny", "cloudy", "drizzle", "rain", "snow"];
const cities = ["Huancayo", "Chupaca", "Sapallanga", "San Jerónimo de Tunán", "Ingenio", "Concepción", "Jauja", "Huaytapallana", VALLEY,
  "Tarma", "La Merced", "Satipo"];

const EPOCH = Date.UTC(2026, 0, 1), DAY = 86_400_000;
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

class Unsupported extends Error {}

function writer() {
  const bits: number[] = [];
  return {
    bits,
    put(value: number, size: number) {
      if (!Number.isInteger(value) || value < 0 || value >= 2 ** size) throw new Unsupported("range");
      for (let i = size - 1; i >= 0; i--) bits.push((value >> i) & 1);
    },
    pick(list: readonly unknown[], value: unknown, size: number) { this.put(list.indexOf(value), size); },
  };
}

/** Suma de control: un enlace cortado o mal copiado no debe abrir un plan distinto. */
function checksum(bits: number[]): number {
  let sum = 0x5a3;
  for (const bit of bits) sum = ((sum << 1) ^ (sum & 0x800 ? 0x80f : 0) ^ bit) & 0xfff;
  return sum;
}

/** Código corto, o null si el plan tiene algo que este formato no sabe guardar. */
export function encodeShortItinerary(plan: NormalizedItineraryPlanSnapshot): string | null {
  try {
    const out = writer();
    out.put((Date.parse(plan.selectedDate + "T00:00:00Z") - EPOCH) / DAY, 13);
    out.put(plan.selectedHour, 5);
    out.put(plan.endMinutes, 11);
    out.put(plan.totalDurationMinutes, 11);
    out.pick(transports, plan.preferences.transport, 2);
    out.put(plan.preferences.priorities.reduce((mask, item) => {
      const index = interests.indexOf(item);
      if (index < 0) throw new Unsupported("interest");
      return mask | (1 << index);
    }, 0), interests.length);
    out.put(plan.forecast ? 1 : 0, 1);
    if (plan.forecast) {
      const sky = plan.forecast;
      out.pick(skies, sky.condition, 3);
      out.put(Math.round(sky.temperatureMin) + 30, 7);
      out.put(Math.round(sky.temperatureMax) + 30, 7);
      out.put(Math.round(sky.precipitationProbability), 7);
      out.put(Math.min(127, Math.round(sky.windSpeedKmh)), 7);
      out.put(sky.isHighMountainSafe ? 1 : 0, 1);
      out.pick(cities, sky.city, 4);
    }
    out.put(plan.stops.length, 4);
    for (const stop of plan.stops) {
      const id = /^([A-Z]{3})-(\d{4})$/.exec(stop.experienceId);
      if (!id || stop.endMinutes !== stop.startMinutes + stop.visitMinutes) throw new Unsupported("stop");
      out.pick(kinds, id[1], 4);
      out.put(Number(id[2]), 10);
      out.put(stop.startMinutes, 11);
      out.put(stop.visitMinutes, 11);
      out.put(stop.travelMinutes, 9);
      out.pick(actions, stop.explanation.action, 2);
      out.pick(reasons, stop.explanation.reasonCode, 5);
    }
    const sum = checksum(out.bits);
    out.put(sum, 12);
    while (out.bits.length % 6) out.bits.push(0);
    let code = "";
    for (let i = 0; i < out.bits.length; i += 6) code += letters[parseInt(out.bits.slice(i, i + 6).join(""), 2)];
    return code;
  } catch (error) {
    if (error instanceof Unsupported) return null;
    throw error;
  }
}

export function decodeShortItinerary(code: string): NormalizedItineraryPlanSnapshot | null {
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(code)) return null;
  const bits = [...code].flatMap(letter => [...letters.indexOf(letter).toString(2).padStart(6, "0")].map(Number));
  let at = 0;
  const get = (size: number) => {
    if (at + size > bits.length) throw new Unsupported("short");
    const value = parseInt(bits.slice(at, at + size).join(""), 2);
    at += size;
    return value;
  };
  const from = <T,>(list: readonly T[], size: number): T => {
    const value = list[get(size)];
    if (value === undefined) throw new Unsupported("value");
    return value;
  };
  try {
    const selectedDate = new Date(EPOCH + get(13) * DAY).toISOString().slice(0, 10);
    const selectedHour = get(5), endMinutes = get(11), totalDurationMinutes = get(11);
    const transport = from(transports, 2), mask = get(interests.length);
    const priorities = interests.filter((_, index) => mask & (1 << index));
    const forecast = get(1) ? {
      date: selectedDate, condition: from(skies, 3), temperatureMin: get(7) - 30, temperatureMax: get(7) - 30,
      precipitationProbability: get(7), windSpeedKmh: get(7), isHighMountainSafe: get(1) === 1, city: from(cities, 4),
    } : null;
    const stops = Array.from({ length: get(4) }, () => {
      const experienceId = from(kinds, 4) + "-" + String(get(10)).padStart(4, "0");
      const startMinutes = get(11), visitMinutes = get(11), travelMinutes = get(9);
      return { experienceId, startMinutes, endMinutes: startMinutes + visitMinutes, visitMinutes, travelMinutes,
        explanation: { action: from(actions, 2), reasonCode: from(reasons, 5), params: { priorities: priorities.join(","), visitMinutes,
          ...(forecast ? { precipitationProbability: forecast.precipitationProbability, windSpeedKmh: forecast.windSpeedKmh } : {}) } } };
    });
    const body = bits.slice(0, at);
    if (get(12) !== checksum(body) || bits.length - at >= 6) return null;
    return migrateItinerarySnapshot({ schemaVersion: 2, selectedDate, selectedHour, endMinutes,
      availableMinutes: endMinutes - selectedHour * 60, totalDurationMinutes, preferences: { priorities, transport },
      forecast, selectedForecastPeriod: null, stops, exclusions: [] });
  } catch {
    return null;
  }
}

/** Para las pruebas: cada zona de clima debe caber en un enlace corto. */
export const shortLinkCovers = () => climateZones.every(zone => cities.includes(zone.name));

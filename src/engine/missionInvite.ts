import type { Experience } from "../types/experience";
import { getExperienceOpeningStatus, getScheduleReadiness } from "./experienceScheduleEngine";

// Invitación por WhatsApp, sin servidor: solo arma un texto. No sabe quién aceptó ni quién llegó.
export const DEFAULT_MEETING = "Plaza Constitución, frente a la estatua de Ramón Castilla";

const pad = (n: number) => String(n).padStart(2, "0");
export const dateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function readMeeting(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const when = new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  return dateValue(when) === date ? when : null;
}

/** Mañana a las 10:00, o a la hora de salida recomendada si la misión la tiene (Huaytapallana). */
export function defaultMeeting(place: Experience, now: Date): { date: string; time: string } {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const from = place.type === "expedition" ? place.advancePlanning?.departureFrom : undefined;
  return { date: dateValue(tomorrow), time: from ?? "10:00" };
}

/** Avisos antes de invitar; ninguno impide enviar salvo la fecha pasada. */
export function meetingWarning(place: Experience, when: Date, now: Date): "past" | "plan" | "closed" | null {
  if (when.getTime() <= now.getTime()) return "past";
  if (place.type === "expedition" && place.advancePlanning) return "plan";
  if (getScheduleReadiness(place) === "ready" && !getExperienceOpeningStatus(place, when).isOpen) return "closed";
  return null;
}

export const inviteUrl = (slug: string, origin: string) => `${origin.replace(/\/$/, "")}/invita/${encodeURIComponent(slug)}`;

export function inviteText(place: Pick<Experience, "title" | "slug">, when: Date, point: string, origin: string, en: boolean): string {
  const day = new Intl.DateTimeFormat(en ? "en-US" : "es-PE", { weekday: "long", day: "numeric", month: "long" }).format(when);
  const time = pad(when.getHours()) + ":" + pad(when.getMinutes());
  const where = point.replace(/\s+/g, " ").trim().slice(0, 100);
  return (en ? [
    "Let’s go on a mission! 🗺️ " + place.title,
    "📅 " + day + ", " + time,
    "📍 We meet at: " + where,
    "",
    "Open this on your phone: " + inviteUrl(place.slug, origin),
    "Once we’re all there, we tap “Start mission” together.",
  ] : [
    "¡Vamos en misión! 🗺️ " + place.title,
    "📅 " + day + ", " + time,
    "📍 Nos encontramos en: " + where,
    "",
    "Abre esto en tu celular: " + inviteUrl(place.slug, origin),
    "Cuando estemos todos, tocamos juntos «Comenzar misión».",
  ]).join("\n");
}

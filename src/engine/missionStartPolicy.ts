import type { Experience } from "../types/experience";
import type { WeatherStatus } from "./weatherEngine";
import { getExperienceSafetyReason, type ExperienceSafetyReason } from "./experienceSafetyEngine";
import { getExperienceOpeningStatus, getScheduleReadiness } from "./experienceScheduleEngine";

const INACTIVE = "Este lugar ya no está disponible para iniciar una misión.";
/** Hospes no recomienda estas salidas, pero no las prohíbe: avisa y la persona decide. */
const warnings: Record<Exclude<ExperienceSafetyReason, "inactive">, string> = {
  "weather-wet-risk": "Llueve o puede llover en tu destino. Lleva impermeable y cuida tu celular: el piso mojado resbala.",
  "weather-unknown-risk": "Ahora no podemos confirmar el clima. Mira el cielo antes de salir y lleva abrigo.",
  "high-mountain-weather": "⚠️ Mal clima para la alta montaña: puede haber neblina, nieve o rayos, y perderse ahí es peligroso. No vayas sin un guía que conozca la ruta y avisa a alguien a dónde vas.",
  "night-incompatible": "Es de noche: hay menos luz y menos gente en la ruta. Mejor acompañado y por calles iluminadas.",
};
const ASK = "¿Quieres iniciar la misión?";
const clearSky: WeatherStatus = { city: "", temperature: 15, condition: "sunny", isHighMountainSafe: true };

function getStartWarnings(experience: Experience, weather: WeatherStatus | null, now: Date): string[] {
  const reasons = new Set([
    getExperienceSafetyReason(experience, weather, now),
    // La primera razón no debe tapar a la otra: con lluvia y de noche se avisan las dos.
    getExperienceSafetyReason(experience, clearSky, now),
    weather && !weather.isHighMountainSafe && experience.terrain === "mountain" ? "high-mountain-weather" as const : null,
  ]);
  return [...reasons].flatMap(reason => reason && reason !== "inactive" ? [warnings[reason]] : []);
}

export function getMissionStartDecision(experience: Experience, weather: WeatherStatus | null, now: Date):
  { kind: "allow" } | { kind: "block" | "confirm"; message: string } {
  if (experience.isActive === false) return { kind: "block", message: INACTIVE };
  const alerts = getStartWarnings(experience, weather, now);
  const base = getBaseDecision(experience, now);
  if (!alerts.length) return base;
  return { kind: "confirm", message: [...alerts, base.kind === "allow" ? ASK : base.message].join("\n") };
}

function getBaseDecision(experience: Experience, now: Date): { kind: "allow" } | { kind: "confirm"; message: string } {
  // Anticipar, no bloquear: la persona decide con la información completa.
  if (experience.type === "expedition" && experience.advancePlanning) {
    const plan = experience.advancePlanning;
    const [h, m] = (plan.departureUntil ?? "").split(":").map(Number);
    const late = Number.isFinite(h) && now.getHours() * 60 + now.getMinutes() > h * 60 + (m || 0);
    const window = plan.departureFrom && plan.departureUntil ? ` entre las ${plan.departureFrom} y las ${plan.departureUntil}` : "";
    // Una idea por línea: cada línea se traduce por separado.
    return { kind: "confirm", message: [
      late ? `Ya pasó la hora de salida recomendada (${plan.departureUntil}). Subir tarde aumenta el riesgo de mal clima en la montaña.`
        : `Salida de alta montaña: lo recomendable es salir${window}.`,
      "Si vas en tour, el boleto se compra con anticipación (lo ideal, el día anterior). Si vas en tu movilidad, ve con alguien que conozca la ruta.",
      "Pasa al menos uno o dos días en Huancayo antes de subir. Si sientes dolor de cabeza con náusea o mareo, no sigas subiendo; si empeora, baja. Confusión, torpeza o falta de aire en reposo son una emergencia.",
      "Si tienes un oxímetro de dedo, o tu tour lleva uno, mídete en Huancayo antes de subir y durante el paseo. En altura la lectura siempre es más baja que en la costa; si es mucho más baja que la de tus acompañantes, no subas. Ojo: los síntomas mandan, una buena lectura no descarta el soroche.",
      "Lleva abrigo, agua y bloqueador. ¿Quieres iniciar la misión?",
    ].join("\n") };
  }
  const readiness = getScheduleReadiness(experience);
  if (readiness !== "ready") return { kind: "confirm", message: readiness === "variable"
    ? "El horario o punto de esta experiencia es variable. No podemos confirmar que esté disponible ahora. ¿Quieres iniciar el recorrido de todos modos?"
    : "El horario de este lugar no está verificado. No podemos confirmar que esté abierto. ¿Quieres iniciar el recorrido de todos modos?" };
  if (!getExperienceOpeningStatus(experience, now).isOpen) {
    return { kind: "confirm", message: "Este lugar está cerrado según su horario publicado. Puedes acercarte a verlo por fuera; no se garantiza atención. ¿Quieres iniciar el recorrido?" };
  }
  return { kind: "allow" };
}

// Run before any GPS, track, storage or active-journey mutation.
export function authorizeMissionStart(
  experience: Experience, weather: WeatherStatus | null, now: Date,
  dialog: { block: (message: string) => void; confirm: (message: string) => boolean },
): boolean {
  const decision = getMissionStartDecision(experience, weather, now);
  if (decision.kind === "block") { dialog.block(decision.message); return false; }
  return decision.kind === "allow" || dialog.confirm(decision.message);
}

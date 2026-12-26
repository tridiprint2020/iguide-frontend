import SponsoredTag from "../places/SponsoredTag";
import {
  Wind,
} from "lucide-react";
import {
  getWeatherVisual,
} from "../../engine/weatherEngine";
import {
  getAppLanguage,
  tx,
} from "../../i18n";
import type {
  ItineraryPlan,
  ItineraryReasonCode,
  ItineraryReasonParams,
} from "../../types/itinerary";

type ItineraryPlanResultProps = {
  plan: ItineraryPlan;
  onStart: (slug: string) => void;
  onReplace: (index: number) => void;
};

function formatMinutes(
  totalMinutes: number
): string {
  const normalized =
    ((totalMinutes % (24 * 60)) +
      24 * 60) %
    (24 * 60);
  const hour = Math.floor(
    normalized / 60
  );
  const minute = normalized % 60;
  return new Date(
    2026,
    0,
    1,
    hour,
    minute
  ).toLocaleTimeString(
    getAppLanguage() === "en"
      ? "en-US"
      : "es-PE",
    {
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

function formatForecastDate(
  date: string
): string {
  const [year, month, day] =
    date.split("-").map(Number);

  return new Date(
    year,
    month - 1,
    day,
    12
  ).toLocaleDateString(
    getAppLanguage() === "en"
      ? "en-US"
      : "es-PE",
    {
      weekday: "short",
      day: "numeric",
    }
  );
}

function formatForecastClock(
  value: string
): string | null {
  const match = value.match(
    /T(\d{2}):(\d{2})/
  );

  if (!match) return null;

  return new Date(
    2026,
    0,
    1,
    Number(match[1]),
    Number(match[2])
  ).toLocaleTimeString(
    getAppLanguage() === "en"
      ? "en-US"
      : "es-PE",
    {
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

function getReasonLabel(
  reasonCode: ItineraryReasonCode,
  params?: ItineraryReasonParams
): string {
  if (reasonCode === "schedule-unverified" && params?.advancePlanning) {
    return tx("Requiere organizar la salida desde el día anterior");
  }
  if (reasonCode === "meal-window-unavailable" || reasonCode === "not-enough-time") {
    if (params?.mealConstraint === "slot-covered") {
      return tx("Esta franja de comida ya está cubierta por otra parada");
    }
    if (params?.mealConstraint === "next-slot-outside-plan") {
      return tx("La siguiente franja de comida empieza cuando tu plan ya termina");
    }
  }
  const labels: Record<
    ItineraryReasonCode,
    string
  > = {
    "interest-match":
      "Coincide con lo que quieres vivir",
    "weather-compatible":
      "Compatible con el pronóstico",
    "indoor-priority":
      "Prioridad bajo techo por lluvia",
    "weather-unknown-conservative":
      "Opción prudente mientras llega el pronóstico",
    "full-day-experience":
      "Actividad de jornada completa",
    "weather-wet-risk":
      "Excluido por lluvia o terreno sensible",
    "weather-unknown-risk":
      "Excluido hasta confirmar el clima",
    "high-mountain-weather":
      "Excluido por riesgo en alta montaña",
    "night-incompatible":
      "No es compatible con ese horario nocturno",
    "transport-incompatible":
      "No es viable con el transporte elegido",
    "schedule-unverified":
      "Horario o fecha todavía sin verificar",
    "schedule-variable":
      "Celebración sin hora ni punto fijo",
    "outside-opening-hours":
      "Queda fuera del horario publicado",
    "after-sunset-outdoor":
      "Excluido porque terminaría después del atardecer",
    "meal-window-unavailable":
      "No corresponde a una franja de comida disponible",
    "full-day-conflict":
      "Necesita una jornada exclusiva",
    "not-enough-time":
      "No alcanza el tiempo disponible",
  };

  return tx(labels[reasonCode]);
}

function getHospesPlanMessage(
  plan: ItineraryPlan
): string {
  if (plan.stops.length === 0) {
    return tx(
      "No encontré una combinación segura para esa fecha y hora. Cambia el horario o revisa las exclusiones."
    );
  }

  if (plan.forecast === null) {
    return tx(
      "Aún no tengo pronóstico para esa fecha. Preparé una opción conservadora y dejé fuera los terrenos sensibles."
    );
  }

  const hasIndoorPriority =
    plan.stops.some(
      (stop) =>
        stop.explanation.reasonCode ===
        "indoor-priority"
    ) ||
    plan.exclusions.some(
      (item) =>
        item.explanation.reasonCode ===
        "weather-wet-risk"
    );

  if (hasIndoorPriority) {
    return tx(
      "He priorizado lugares bajo techo por el pronóstico de lluvia y mantuve visibles las opciones descartadas."
    );
  }

  if (
    plan.exclusions.some(
      (item) =>
        item.explanation.reasonCode ===
        "high-mountain-weather"
    )
  ) {
    return tx(
      "Organicé el día sin alta montaña porque el viento o las condiciones no son seguras."
    );
  }

  return tx(
    "Organicé el recorrido según tu interés, el tiempo disponible y el pronóstico de la fecha elegida."
  );
}

export function ItineraryPlanResult({
  plan,
  onStart,
  onReplace,
}: ItineraryPlanResultProps) {
  const weatherVisual =
    plan.forecast
      ? getWeatherVisual(
          plan.forecast.condition
        )
      : null;

  return (
    <section
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        marginBottom: "20px",
      }}
    >
      <article
        role="status"
        style={{
          borderRadius: "18px",
          padding: "14px",
          background:
            "var(--pink-wash, rgba(255,0,200,0.065))",
          border:
            "1px solid var(--tinted-line, rgba(255,0,200,0.2))",
        }}
      >
        <strong
          style={{
            display: "block",
            marginBottom: "5px",
            color: "var(--day-pink, #FF65DC)",
            fontSize: "max(11px, var(--floor-secondary))",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          Hospes
        </strong>
        <p
          style={{
            margin: 0,
            color:
              "var(--day-body, rgba(255,255,255,0.84))",
            fontSize: "max(12px, var(--floor-secondary))",
            lineHeight: 1.5,
          }}
        >
          {getHospesPlanMessage(plan)}
        </p>
        <span
          style={{
            display: "block",
            marginTop: "7px",
            color: "var(--day-soft, rgba(255,255,255,0.62))",
            fontSize: "max(10px, var(--floor-micro))",
          }}
        >
          {tx("Ventana elegida")}: {formatMinutes(
            plan.selectedHour * 60
          )} – {formatMinutes(plan.endMinutes)}
        </span>
      </article>

      {plan.forecast && weatherVisual && (
        <article
          style={{
            display: "grid",
            gridTemplateColumns:
              "auto 1fr auto",
            alignItems: "center",
            gap: "10px",
            padding: "12px 14px",
            borderRadius: "16px",
            background:
              "var(--cool-wash, rgba(57,231,255,0.045))",
            border:
              "1px solid var(--cool-line, rgba(57,231,255,0.13))",
          }}
        >
          <span
            aria-hidden="true"
            style={{ fontSize: "24px" }}
          >
            {weatherVisual.icon}
          </span>

          <div>
            <strong
              style={{
                display: "block",
                color: "var(--c-text)",
                fontSize: "max(12px, var(--floor-secondary))",
              }}
            >
              {tx("Pronóstico usado")}: {" "}
              {formatForecastDate(
                plan.forecast.date
              )}
            </strong>
            <span
              style={{
                color:
                  "var(--day-soft, rgba(255,255,255,0.58))",
                fontSize: "max(10px, var(--floor-micro))",
              }}
            >
              {plan.selectedForecastPeriod
                ?.temperature ??
                plan.forecast.temperatureMin}°
              {plan.selectedForecastPeriod
                ?.apparentTemperature !== undefined
                ? ` · ${tx("sensación")} ${plan.selectedForecastPeriod.apparentTemperature}°`
                : ""}
              {" · "}
              {plan.selectedForecastPeriod
                ?.precipitationProbability ??
                plan.forecast
                  .precipitationProbability}%{" "}
              {tx("lluvia")}
            </span>
            {(plan.forecast.uvIndexMax !==
              undefined ||
              plan.forecast.sunset) && (
              <span
                style={{
                  display: "block",
                  marginTop: "3px",
                  color:
                    "var(--day-soft, rgba(255,255,255,0.48))",
                  fontSize: "max(9px, var(--floor-micro))",
                }}
              >
                {plan.forecast.uvIndexMax !==
                  undefined
                  ? `${tx("UV máximo")} ${Math.round(plan.forecast.uvIndexMax)}`
                  : ""}
                {plan.forecast.uvIndexMax !==
                  undefined &&
                plan.forecast.sunset
                  ? " · "
                  : ""}
                {plan.forecast.sunset
                  ? `${tx("Atardecer")} ${formatForecastClock(plan.forecast.sunset) ?? ""}`
                  : ""}
              </span>
            )}
          </div>

          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              color:
                "var(--day-soft, rgba(255,255,255,0.64))",
              fontSize: "max(10px, var(--floor-micro))",
            }}
          >
            <Wind
              size={13}
              aria-hidden="true"
            />
            {plan.selectedForecastPeriod
              ?.windSpeedKmh ??
              plan.forecast.windSpeedKmh} km/h
          </span>
        </article>
      )}

      {plan.forecast === null && (
        <p
          style={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: "14px",
            background:
              "rgba(255,190,70,0.07)",
            border:
              "1px solid rgba(255,190,70,0.18)",
            color:
              "var(--day-soft, rgba(255,255,255,0.72))",
            fontSize: "max(11px, var(--floor-secondary))",
            lineHeight: 1.45,
          }}
        >
          {tx(
            "Plan creado sin pronóstico: se aplicó la política conservadora."
          )}
        </p>
      )}

      {plan.stops.length === 0 && (
        <article
          style={{
            padding: "16px",
            borderRadius: "18px",
            background:
              "var(--day-inset, rgba(255,255,255,0.03))",
            border:
              "1px solid var(--line, rgba(255,255,255,0.08))",
            color:
              "var(--day-soft, rgba(255,255,255,0.72))",
            fontSize: "max(12px, var(--floor-secondary))",
            textAlign: "center",
          }}
        >
          {tx(
            "No hay paradas seguras y viables con esta combinación."
          )}
        </article>
      )}

      {plan.stops.map((stop, index) => {
        const experience =
          stop.experience;

        return (
          <article
            key={experience.experienceId}
            style={{
              borderRadius: "18px",
              padding: "14px",
              background:
                "var(--day-inset, rgba(255,255,255,0.03))",
              border:
                "1px solid var(--line, rgba(255,255,255,0.06))",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems: "flex-start",
                gap: "10px",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    margin: "0 0 3px",
                    color: "var(--link, #39E7FF)",
                    fontSize: "max(11px, var(--floor-secondary))",
                    fontWeight: 800,
                  }}
                >
                  {formatMinutes(
                    stop.startMinutes
                  )}{" "}
                  –{" "}
                  {formatMinutes(
                    stop.endMinutes
                  )}
                </p>
                <strong
                  style={{
                    display: "block",
                    color: "var(--c-text)",
                    fontSize: "14px",
                  }}
                >
                  {experience.title}
                </strong>
                <SponsoredTag place={experience} />
                <span
                  style={{
                    display: "block",
                    marginTop: "4px",
                    color:
                      "var(--day-soft, rgba(255,255,255,0.48))",
                    fontSize: "max(10px, var(--floor-micro))",
                  }}
                >
                  {stop.travelMinutes} min{" "}
                  {tx("de traslado estimado")} ·{" "}
                  {stop.visitMinutes} min{" "}
                  {tx("de visita")}
                </span>
              </div>

              {stop.explanation.action ===
                "replaced" && (
                <span
                  style={{
                    flexShrink: 0,
                    padding: "5px 8px",
                    borderRadius: "999px",
                    background:
                      "var(--pink-wash, rgba(255,0,200,0.12))",
                    color: "var(--day-pink, #FF83E2)",
                    fontSize: "max(9px, var(--floor-micro))",
                    fontWeight: 800,
                  }}
                >
                  {tx("Reemplazo seguro")}
                </span>
              )}
            </div>

            <p
              style={{
                margin: "10px 0",
                padding: "7px 9px",
                borderRadius: "10px",
                background:
                  "var(--cool-wash, rgba(57,231,255,0.06))",
                color:
                  "var(--day-soft, rgba(255,255,255,0.72))",
                fontSize: "max(10px, var(--floor-micro))",
                lineHeight: 1.35,
              }}
            >
              {getReasonLabel(
                stop.explanation.reasonCode
              )}
            </p>

            <div
              style={{
                display: "flex",
                gap: "6px",
              }}
            >
              <button
                type="button"
                onClick={() =>
                  onStart(experience.slug)
                }
                style={{
                  flex: 1,
                  minHeight: "36px",
                  padding: "0 12px",
                  border: "none",
                  borderRadius: "10px",
                  background:
                    "var(--day-action, linear-gradient(135deg, #FF00C8, #B500FF))",
                  color: "#FFFFFF",
                  fontSize: "max(11px, var(--floor-secondary))",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {tx("Iniciar")}
              </button>

              <button
                type="button"
                onClick={() =>
                  onReplace(index)
                }
                style={{
                  flex: 1,
                  minHeight: "36px",
                  padding: "0 12px",
                  borderRadius: "10px",
                  border:
                    "1px solid var(--line, rgba(255,255,255,0.12))",
                  background:
                    "var(--day-inset, rgba(255,255,255,0.05))",
                  color: "var(--c-text)",
                  fontSize: "max(11px, var(--floor-secondary))",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {tx("Reemplazar")}
              </button>
            </div>
          </article>
        );
      })}

      {plan.exclusions.length > 0 && (
        <details
          style={{
            borderRadius: "16px",
            padding: "12px 14px",
            background:
              "var(--day-inset, rgba(255,255,255,0.025))",
            border:
              "1px solid var(--line, rgba(255,255,255,0.07))",
          }}
        >
          <summary
            style={{
              color:
                "var(--day-soft, rgba(255,255,255,0.72))",
              fontSize: "max(11px, var(--floor-secondary))",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {tx("Opciones descartadas")} ({
              plan.exclusions.length
            })
          </summary>

          <ul
            style={{
              margin: "10px 0 0",
              paddingLeft: "18px",
              color:
                "var(--day-soft, rgba(255,255,255,0.58))",
              fontSize: "max(10px, var(--floor-micro))",
              lineHeight: 1.5,
            }}
          >
            {plan.exclusions.map((item) => (
              <li key={item.experienceId}>
                <strong
                  style={{
                    color:
                      "var(--day-body, rgba(255,255,255,0.78))",
                  }}
                >
                  {item.title}
                </strong>
                :{" "}
                {getReasonLabel(
                  item.explanation.reasonCode,
                  item.explanation.params
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

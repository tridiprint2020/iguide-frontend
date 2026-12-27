import {
  useEffect,
  useState,
} from "react";
import {
  createPortal,
} from "react-dom";
import {
  CalendarDays,
  X,
} from "lucide-react";
import {
  useNavigate,
} from "react-router-dom";

import RouteWeather from "./RouteWeather";
import { useWeather } from "../../context/useWeather";
import type {
  WeatherForecast,
  WeatherForecastDay,
} from "../../engine/weatherEngine";
import {
  createWeatherItinerarySearch,
  getWeatherPeriodViewModels,
} from "../../engine/weatherPeriodEngine";
import type {
  WeatherPeriodKey,
} from "../../engine/weatherPeriodEngine";
import {
  fetchSevenDayForecast,
} from "../../engine/weatherService";
import {
  getAppLanguage,
  tx,
} from "../../i18n";

type Props = {
  onClose: () => void;
};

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
      month: "short",
    }
  );
}

function ForecastDayCard({
  day,
  onSelectPeriod,
}: {
  day: WeatherForecastDay;
  onSelectPeriod: (
    date: string,
    period: WeatherPeriodKey
  ) => void;
}) {
  const periods =
    getWeatherPeriodViewModels(day);

  return (
    <article
      style={{
        minWidth: 0,
        padding: "12px 10px",
        borderRadius: "17px",
        border:
          "1px solid var(--line, rgba(255,255,255,0.09))",
        background:
          "var(--day-surface, linear-gradient(160deg, rgba(255,255,255,0.065), rgba(255,255,255,0.025)))",
      }}
    >
      <strong
        style={{
          display: "block",
          marginBottom: "9px",
          color: "var(--c-text)",
          fontSize: "max(11px, var(--floor-secondary))",
          textTransform: "capitalize",
        }}
      >
        {formatForecastDate(day.date)}
      </strong>

      <div
        style={{
          display: "grid",
          gap: "7px",
        }}
      >
        {periods.map((period) => {
          const statusColor =
            period.decision.action ===
            "recommended"
              ? "var(--day-green, #7EF7C9)"
              : period.decision.action ===
                  "adapted"
                ? "var(--day-amber, #FFD166)"
                : "var(--day-soft, rgba(255,255,255,0.56))";

          return (
            <button
              key={period.definition.key}
              type="button"
              onClick={() =>
                onSelectPeriod(
                  day.date,
                  period.definition.key
                )
              }
              aria-label={`${tx(
                period.definition.label
              )}: ${tx(
                period.conditionLabel
              )}, ${
                period.temperature ?? "--"
              }°. ${tx(
                period.statusLabel
              )}. ${tx(
                "Preparar esta franja en el itinerario"
              )}`}
              style={{
                width: "100%",
                minHeight: "62px",
                display: "grid",
                gridTemplateColumns:
                  "minmax(0, 1fr) auto",
                alignItems: "center",
                gap: "6px",
                padding: "6px 7px",
                borderRadius: "11px",
                border:
                  "1px solid var(--cool-line, rgba(66,232,245,0.08))",
                background:
                  "var(--day-inset, rgba(4,6,15,0.48))",
                font: "inherit",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <span>
                <span
                  style={{
                    display: "block",
                    color:
                      "var(--day-soft, rgba(255,255,255,0.52))",
                    fontSize: "max(8px, var(--floor-micro))",
                    fontWeight: 800,
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                  }}
                >
                  {tx(
                    period.definition.label
                  )}
                </span>
                <strong
                  style={{
                    display: "block",
                    marginTop: "2px",
                    color: "var(--c-text)",
                    fontSize: "14px",
                  }}
                >
                  {period.temperature ?? "--"}°
                </strong>
                <span
                  style={{
                    display: "block",
                    marginTop: "3px",
                    color: statusColor,
                    fontSize: "max(7px, var(--floor-micro))",
                    fontWeight: 750,
                    lineHeight: 1.2,
                  }}
                >
                  {tx(period.statusLabel)}
                </span>
              </span>

              <span
                aria-hidden="true"
                title={tx(
                  period.conditionLabel
                )}
                style={{
                  fontSize: "21px",
                  lineHeight: 1,
                }}
              >
                {period.icon}
              </span>
            </button>
          );
        })}
      </div>
    </article>
  );
}

export default function HomeWeeklyWeatherDialog({
  onClose,
}: Props) {
  const navigate = useNavigate();
  const { zone, weather, readAt } = useWeather();
  const [forecast, setForecast] =
    useState<WeatherForecast | null>(null);
  const [loading, setLoading] =
    useState(true);
  const [hasError, setHasError] =
    useState(false);

  useEffect(() => {
    let active = true;

    void fetchSevenDayForecast({ zone })
      .then((nextForecast) => {
        if (active) {
          setForecast(nextForecast);
        }
      })
      .catch(() => {
        if (active) {
          setHasError(true);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [zone]);

  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow;

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.body.style.overflow = "hidden";
    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [onClose]);

  async function handleRetry() {
    setLoading(true);
    setHasError(false);

    try {
      setForecast(
        await fetchSevenDayForecast({
          forceRefresh: true,
          zone,
        })
      );
    } catch {
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-weather-title"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 140000,
        display: "grid",
        placeItems: "center",
        boxSizing: "border-box",
        padding:
          "max(16px, env(safe-area-inset-top)) 12px max(20px, env(safe-area-inset-bottom))",
        overflowY: "auto",
        background: "var(--scrim, rgba(2,3,10,0.86))",
        backdropFilter: "blur(14px)",
      }}
    >
      <section
        onClick={(event) =>
          event.stopPropagation()
        }
        style={{
          boxSizing: "border-box", minWidth: 0,
          width: "min(100%, 1040px)",
          maxHeight: "min(88vh, 720px)",
          overflow: "auto",
          borderRadius: "24px",
          border:
            "1px solid var(--cool-line, rgba(66,232,245,0.24))",
          background:
            "var(--day-surface, radial-gradient(circle at 90% 5%, rgba(66,232,245,0.13), transparent 28%), radial-gradient(circle at 8% 95%, rgba(255,61,232,0.13), transparent 28%), #0D0F19)",
          boxShadow:
            "var(--day-shadow, 0 28px 90px rgba(0,0,0,0.68))",
          color: "var(--c-text)",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "12px",
            padding: "17px 17px 12px",
          }}
        >
          <div>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "var(--link, #42E8F5)",
                fontSize: "max(9px, var(--floor-micro))",
                fontWeight: 900,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              <CalendarDays size={14} />
              {tx("{{city}} esta semana", { city: tx(weather.city) })}
            </span>
            <h2
              id="home-weather-title"
              style={{
                margin: "6px 0 0",
                fontSize: "clamp(19px, 4vw, 28px)",
                lineHeight: 1.08,
              }}
            >
              {tx("Clima de mañana, tarde y noche")}
            </h2>
            {readAt !== null && <p className="weather-now" style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.4 }}>
              <strong>{tx("Ahora {{t}}° en {{place}}", { t: weather.temperature, place: tx(zone.name) })}</strong>
              {" · "}{tx("actualizado {{time}}", { time: new Date(readAt).toLocaleTimeString(getAppLanguage() === "en" ? "en-US" : "es-PE", { hour: "numeric", minute: "2-digit" }) })}
              <br />{tx("Es un cálculo para toda la zona: puede variar unos grados frente a tu celular.")}
            </p>}
            <p
              style={{
                margin: "6px 0 0",
                color:
                  "var(--day-soft, rgba(255,255,255,0.58))",
                fontSize: "max(10px, var(--floor-micro))",
              }}
            >
              {tx(
                "Toca una franja para preparar ese momento en tu itinerario."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tx("Cerrar")}
            style={{
              width: "44px",
              height: "38px",
              flex: "0 0 auto",
              display: "grid",
              placeItems: "center",
              borderRadius: "50%",
              border:
                "1px solid var(--line, rgba(255,255,255,0.13))",
              background:
                "var(--day-inset, rgba(255,255,255,0.055))",
              color: "var(--c-text)",
              cursor: "pointer",
            }}
          >
            <X size={19} />
          </button>
        </header>

        <div
          aria-live="polite"
          aria-busy={loading}
          style={{
            maxHeight: "calc(min(88vh, 720px) - 106px)",
            overflowY: "auto",
            padding: "3px 17px 18px",
          }}
        >
          {loading && !forecast && (
            <p
              style={{
                margin: "18px 0",
                color:
                  "var(--day-soft, rgba(255,255,255,0.68))",
                fontSize: "max(12px, var(--floor-secondary))",
              }}
            >
              {tx("Consultando el clima...")}
            </p>
          )}

          {!loading && hasError && !forecast && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                margin: "12px 0 18px",
              }}
            >
              <p
                role="alert"
                style={{
                  margin: 0,
                  color:
                    "var(--day-soft, rgba(255,255,255,0.70))",
                  fontSize: "max(12px, var(--floor-secondary))",
                }}
              >
                {tx(
                  "No pudimos cargar el pronóstico semanal."
                )}
              </p>
              <button
                type="button"
                onClick={() =>
                  void handleRetry()
                }
                style={{
                  minHeight: "38px",
                  padding: "0 13px",
                  borderRadius: "11px",
                  border:
                    "1px solid var(--cool-line, rgba(66,232,245,0.28))",
                  background:
                    "var(--cool-wash, rgba(66,232,245,0.08))",
                  color: "var(--c-text)",
                  fontSize: "max(11px, var(--floor-secondary))",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {tx("Reintentar")}
              </button>
            </div>
          )}

          {forecast && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(7, minmax(max(132px, var(--forecast-width, 132px)), 1fr))",
                gap: "8px",
                overflowX: "auto",
                paddingBottom: "6px",
              }}
            >
              {forecast.days.map((day) => (
                <ForecastDayCard
                  key={day.date}
                  day={day}
                  onSelectPeriod={(
                    date,
                    period
                  ) => {
                    const search =
                      createWeatherItinerarySearch(
                        date,
                        period
                      );

                    onClose();
                    navigate(
                      `/itinerario?${search}`
                    );
                  }}
                />
              ))}
            </div>
          )}
          <RouteWeather />
        </div>

      </section>
    </div>,
    document.body
  );
}

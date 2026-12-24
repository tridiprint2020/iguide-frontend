import FirstSteps from "./pilot/FirstSteps";
import SkinToggle from "./SkinToggle";
import { fs } from "../styles/typeScale";
import WeatherCard from "./WeatherCard";
import HomeWeeklyWeatherDialog from "./home/HomeWeeklyWeatherDialog";

import {
  useState,
} from "react";

import { loadUserProfile } from "../data/user";
import { Theme } from "../styles/theme";

import {
  tx,
} from "../i18n";

import { VALLEY } from "../data/climateZones";
import type { WeatherStatus } from "../engine/weatherEngine";

type Props = {
  weather: WeatherStatus;
  /** Zona climática de donde sale la temperatura. */
  zoneName: string;
  isWeatherLoading?: boolean;
  /** Si la consulta falló, el respaldo no se muestra como dato actual. */
  weatherUnconfirmed?: boolean;
  onRetryWeather?: () => void;
};

function Hero({
  weather,
  zoneName,
  isWeatherLoading = false,
  weatherUnconfirmed = false,
  onRetryWeather,
}: Props) {
  const [
    isWeatherOpen,
    setIsWeatherOpen,
  ] = useState(false);

  const profile =
    loadUserProfile();

  const displayName =
    profile.name?.trim() ||
    tx("Explorador");

  return (
    <section className="guide-welcome">
      <SkinToggle />
      <div className="welcome-copy">
        <div>
          <p className="welcome-greeting"
            style={{
              margin: "0 0 5px",

              fontSize: fs(13, "secondary"),

              color:
                Theme.Colors
                  .textSoft,

              textAlign:
                "left",
            }}
          >
            {tx("¡Hola, {{name}}!", {
              name: displayName,
            })} 👋
          </p>

          <h1>
            {tx("Bienvenido al")}
            <br />

            <span className="is-long">
              {tx(VALLEY)}
            </span>
          </h1>

          <p className="welcome-tagline"
            style={{
              margin: 0,

              lineHeight: 1.35,

              color:
                Theme.Colors
                  .textSoft,


              textAlign:
                "left",

              fontSize: fs(12, "body"),
            }}
          >
            {
              tx("No visites.\nPertenece.\nVive el {{region}} como un local.", { region: tx(VALLEY) })
            }
          </p>
        </div>
        {import.meta.env.MODE==="piloto"&&<FirstSteps/>}
      </div>

      {isWeatherLoading ? (
        <div className="weather-pending"
          style={{
            minWidth: "82px",

            color:
              Theme.Colors
                .textSoft,

            fontSize: fs(10, "micro"),

            textAlign:
              "right",
          }}
        >
          {tx("Consultando clima…")}
        </div>
      ) : weatherUnconfirmed ? (
        <div className="weather-pending weather-unconfirmed"
          style={{ minWidth: "82px", color: Theme.Colors.textSoft, fontSize: fs(10, "micro"), textAlign: "right" }}>
          {tx("Clima sin confirmar")}
          {onRetryWeather && <button type="button" onClick={onRetryWeather}
            style={{ display: "block", marginLeft: "auto", marginTop: 4, background: "none", border: 0, padding: 0,
              color: "inherit", textDecoration: "underline", font: "inherit", cursor: "pointer" }}>
            {tx("Reintentar")}
          </button>}
        </div>
      ) : (
        <WeatherCard
          temperature={
            weather.temperature
          }
          weather={{
            condition:
              weather.condition,
          }}
          zoneName={zoneName}
          onClick={() =>
            setIsWeatherOpen(true)
          }
          expanded={isWeatherOpen}
        />
      )}

      {isWeatherOpen && (
        <HomeWeeklyWeatherDialog
          onClose={() =>
            setIsWeatherOpen(false)
          }
        />
      )}
    </section>
  );
}

export default Hero;

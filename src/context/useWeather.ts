import { createContext, useContext } from "react";
import type { WeatherStatus } from "../engine/weatherEngine";
import type { ClimateZone, Point } from "../data/climateZones";

type WeatherContextValue = {
  /** Clima de la zona donde está la persona; `city` es el pueblo del saludo. */
  weather: WeatherStatus;
  /** Clima de la zona de un destino. */
  weatherAt: (point: Point) => WeatherStatus;
  /** Hora de la última lectura real. */
  readAt: number | null;
  zone: ClimateZone;
  reportPosition: (point: Point) => void;
  isLoading: boolean;
  error: string | null;
  refreshWeather: () => Promise<void>;
};

export const WeatherContext =
  createContext<WeatherContextValue | undefined>(
    undefined
  );

export function useWeather() {
  const context =
    useContext(WeatherContext);

  if (!context) {
    throw new Error(
      "useWeather debe utilizarse dentro de WeatherProvider."
    );
  }

  return context;
}

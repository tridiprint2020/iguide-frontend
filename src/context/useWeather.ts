import { createContext, useContext } from "react";
import type { WeatherStatus } from "../engine/weatherEngine";

type WeatherContextValue = {
  weather: WeatherStatus;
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

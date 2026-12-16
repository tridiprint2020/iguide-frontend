import { WeatherContext } from "./useWeather";
import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { currentWeather as fallbackWeather } from "../data/currentWeather";
import { fetchCurrentWeather } from "../engine/weatherService";

import type { WeatherStatus } from "../engine/weatherEngine";

export function WeatherProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [weather, setWeather] =
    useState<WeatherStatus>(
      fallbackWeather
    );

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const readWeather = useCallback(async (): Promise<void> => {

    try {
      const liveWeather =
        await fetchCurrentWeather();

      setWeather(liveWeather);

      console.info(
        "🌤️ Clima real I.GUIDE:",
        liveWeather
      );
    } catch (weatherError) {
      const message =
        weatherError instanceof Error
          ? weatherError.message
          : "No se pudo consultar el clima.";

      console.warn(
        "Hospes utilizará el clima de respaldo:",
        weatherError
      );

      setError(message);
      setWeather(fallbackWeather);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshWeather = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);
    await readWeather();
  }, [readWeather]);

  useEffect(() => {
    // Cancelar el primer intento si React desmonta inmediatamente el proveedor.
    const initial = window.setTimeout(() => void readWeather(), 0);

    /*
     * Actualiza el clima cada 15 minutos.
     * No consulta la API en cada render.
     */
    const refreshInterval =
      window.setInterval(
        () => {
          void refreshWeather();
        },
        15 * 60 * 1000
      );

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(
        refreshInterval
      );
    };
  }, [readWeather, refreshWeather]);

  return (
    <WeatherContext.Provider
      value={{
        weather,
        isLoading,
        error,
        refreshWeather,
      }}
    >
      {children}
    </WeatherContext.Provider>
  );
}

import { WeatherContext } from "./useWeather";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { currentWeather as fallbackWeather } from "../data/currentWeather";
import { homeZone, placeNameAt, zoneAt, type Point } from "../data/climateZones";
import { fetchZoneWeather, type ZoneWeather } from "../engine/weatherService";
import { loadReturnPoint } from "../engine/returnPointEngine";

const REFRESH_MS = 15 * 60 * 1000;
/** Si una actualización falla, la última lectura real vale hasta una hora. */
const KEEP_MS = 60 * 60 * 1000;

function savedPoint(): Point | null {
  const saved = loadReturnPoint();
  return saved ? { latitude: saved.lat, longitude: saved.lng } : null;
}

export function WeatherProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [byZone, setByZone] = useState<ZoneWeather | null>(null);
  const [readAt, setReadAt] = useState<number | null>(null);
  const lastRead = useRef(0);
  const [position, setPosition] = useState<Point | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reportPosition = useCallback((point: Point) => {
    // Solo importa el pueblo y la zona: moverse unos metros no vuelve a dibujar la app.
    setPosition(previous =>
      previous && placeNameAt(previous) === placeNameAt(point) && zoneAt(previous) === zoneAt(point)
        ? previous
        : { latitude: point.latitude, longitude: point.longitude });
  }, []);

  /** Actualiza el lugar solo si el permiso ya fue dado: nunca abre la pregunta por su cuenta. */
  const locateQuietly = useCallback(async (maximumAge = 5 * 60 * 1000) => {
    try {
      const permission = await navigator.permissions?.query({ name: "geolocation" });
      if (permission?.state !== "granted") return;
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => reportPosition(coords),
        () => {},
        { maximumAge, timeout: 10000 }
      );
    } catch {
      // Navegador sin consulta de permisos: queda la última posición conocida.
    }
  }, [reportPosition]);

  const readWeather = useCallback(async (): Promise<void> => {
    try {
      setByZone(await fetchZoneWeather());
      lastRead.current = Date.now();
      setReadAt(lastRead.current);
      setError(null);
    } catch (weatherError) {
      if (Date.now() - lastRead.current < KEEP_MS) return;
      console.warn("Hospes utilizará el clima de respaldo:", weatherError);
      setError(weatherError instanceof Error
        ? weatherError.message
        : "No se pudo consultar el clima.");
      setByZone(null);
      setReadAt(null);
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
    const initial = window.setTimeout(() => { void readWeather(); void locateQuietly(); }, 0);
    const refreshInterval = window.setInterval(
      () => { void readWeather(); void locateQuietly(); },
      REFRESH_MS
    );
    // Al volver a la app después de un viaje en combi, el saludo ya debe ser el del nuevo pueblo.
    // Y el clima también: con el celular guardado, el reloj de 15 minutos se detiene.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void locateQuietly(0);
      if (Date.now() - lastRead.current >= REFRESH_MS) void readWeather();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(refreshInterval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [readWeather, locateQuietly]);

  const here = position ?? savedPoint();
  const zone = (here && zoneAt(here)) || homeZone;
  const city = here ? placeNameAt(here) : homeZone.name;
  const weatherAt = (point: Point) => byZone?.[(zoneAt(point) ?? homeZone).id] ?? fallbackWeather;

  return (
    <WeatherContext.Provider
      value={{
        weather: { ...(byZone?.[zone.id] ?? fallbackWeather), city },
        weatherAt,
        readAt,
        zone,
        reportPosition,
        isLoading,
        error,
        refreshWeather,
      }}
    >
      {children}
    </WeatherContext.Provider>
  );
}

import { useWeather } from "../../context/useWeather";
import { routeZones } from "../../data/climateZones";
import { weatherVisuals } from "../../engine/weatherEngine";
import { tx } from "../../i18n";
import "./RouteWeather.css";

/** Clima de ahora en cada ciudad de Huancayo a Satipo. Avisa, no prohíbe. */
export default function RouteWeather() {
  const { weatherAt, isLoading, error } = useWeather();
  if (isLoading || error) return null; // Sin dato real no se muestra el de respaldo.
  const stops = routeZones.map(zone => ({ name: zone.name, now: weatherAt(zone) }));
  const temps = stops.map(stop => stop.now.temperature);
  const min = Math.min(...temps), max = Math.max(...temps);
  const wet = stops.filter(stop => ["drizzle", "rain", "snow"].includes(stop.now.condition)).map(stop => stop.name);
  return <section className="route-weather">
    <h3>{tx("Ruta a la selva: clima ahora")}</h3>
    <ol>{stops.map(({ name, now }) => <li key={name}>
      <span role="img" aria-label={tx(weatherVisuals[now.condition].label)}>{weatherVisuals[now.condition].icon}</span>
      <strong>{now.temperature}°</strong>{name}
    </li>)}</ol>
    {max - min >= 8 && <p>{tx("Vas de {{min}}° a {{max}}°: lleva abrigo y ropa ligera.", { min, max })}</p>}
    {wet.length > 0 && <p>{tx("Lluvia ahora en {{places}}. Pregunta por la carretera antes de salir.", { places: wet.join(", ") })}</p>}
    <p>{tx("Entre Jauja y Tarma la carretera sube y hace más frío.")}</p>
  </section>;
}

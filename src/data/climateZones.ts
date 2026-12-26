import { region } from "./region.ts";
// Zonas de clima del Valle del Mantaro y nombres para el saludo.
// Coordenadas de los pueblos: GeoNames. Huancayo y Huaytapallana: las del catálogo.
export type Point = { latitude: number; longitude: number };
export type ClimateZone = Point & { id: string; name: string; /** Alcance propio (km), para la montaña. */ reachKm?: number;
  /** Fuera del Valle: provincia que se nombra lejos de la plaza. */ province?: string };

export const VALLEY = region.name;

export const climateZones: ClimateZone[] = [
  { id: "huancayo", name: "Huancayo", latitude: -12.06513, longitude: -75.20486 },
  { id: "chupaca", name: "Chupaca", latitude: -12.06667, longitude: -75.28333 },
  { id: "sur", name: "Sapallanga", latitude: -12.14122, longitude: -75.15785 },
  { id: "san-jeronimo", name: "San Jerónimo de Tunán", latitude: -11.95591, longitude: -75.28411 },
  { id: "ingenio", name: "Ingenio", latitude: -11.89019, longitude: -75.26641 },
  { id: "concepcion", name: "Concepción", latitude: -11.91762, longitude: -75.31401 },
  { id: "jauja", name: "Jauja", latitude: -11.77584, longitude: -75.49656 },
  { id: "huaytapallana", name: "Huaytapallana", latitude: -11.9311, longitude: -75.0473, reachKm: 8 },
  // Ruta a la selva central: puntos de Google Maps junto a cada plaza.
  { id: "tarma", name: "Tarma", latitude: -11.42008, longitude: -75.68747, province: "Tarma" },
  { id: "la-merced", name: "La Merced", latitude: -11.05555, longitude: -75.32906, province: "Chanchamayo" },
  { id: "satipo", name: "Satipo", latitude: -11.25339, longitude: -74.63671, province: "Satipo" },
];
export const homeZone = climateZones[0];
/** De Huancayo a la selva central, en el orden del viaje. */
export const routeZones = ["huancayo", "jauja", "tarma", "la-merced", "satipo"]
  .map(id => climateZones.find(zone => zone.id === id)!);

/** [nombre, latitud, longitud] */
const towns: [string, number, number][] = [
  ["Chupaca", -12.06667, -75.28333], ["Ahuac", -12.08575, -75.32076], ["Pilcomayo", -12.04722, -75.24931],
  ["Huamancaca Chico", -12.07993, -75.24523], ["Sicaya", -12.0152, -75.2801], ["Chongos Bajo", -12.13432, -75.26804],
  ["Huancán", -12.10634, -75.21703], ["Huayucachi", -12.13822, -75.22317], ["Viques", -12.15967, -75.23236],
  ["Chupuro", -12.1552, -75.24539], ["Sapallanga", -12.14122, -75.15785], ["Pucará", -12.1725, -75.14536],
  ["San Agustín de Cajas", -11.99024, -75.24421], ["Hualhuas", -11.97147, -75.25065], ["Saño", -11.95671, -75.25685],
  ["Quilcas", -11.93581, -75.25959], ["San Jerónimo de Tunán", -11.95591, -75.28411], ["Ingenio", -11.89019, -75.26641],
  ["Santa Rosa de Ocopa", -11.87678, -75.29513], ["Concepción", -11.91762, -75.31401], ["Orcotuna", -11.96886, -75.3078],
  ["Mito", -11.93695, -75.33887], ["Matahuasi", -11.89377, -75.34394], ["Apata", -11.85461, -75.35344],
  ["Muquiyauyo", -11.81371, -75.45482], ["Jauja", -11.77584, -75.49656], ["Paca", -11.70891, -75.51833],
  ["Acolla", -11.73193, -75.54634], ["Acopalca", -11.9876, -75.10193],
];

const CITY_KM = 6.5;   // Huancayo, El Tambo y Chilca se saludan como «Huancayo».
const PLAZA_KM = 1.5;  // Muy cerca de la plaza de un pueblo, manda el pueblo.
const TOWN_KM = 3;
const VALLEY_KM = 15;  // Más lejos (Lima, Cusco) se muestra Huancayo, el destino.

function km(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos((a.latitude + b.latitude) / 2 * rad);
  return 6371 * Math.hypot(x, (b.latitude - a.latitude) * rad);
}

/** Zona de clima más cercana; null fuera del Valle. */
export function zoneAt(point: Point): ClimateZone | null {
  return climateZones
    .map(zone => ({ zone, d: km(point, zone) }))
    .filter(({ zone, d }) => d <= (zone.reachKm ?? VALLEY_KM))
    .sort((a, b) => a.d - b.d)[0]?.zone ?? null;
}

/** Nombre para «Bienvenido a…». Si no hay un pueblo claro, dice «Valle del Mantaro» en vez de adivinar. */
export function placeNameAt(point: Point): string {
  const zone = zoneAt(point);
  if (!zone) return homeZone.name;
  if (zone.reachKm) return zone.name;
  if (zone.province) return km(point, zone) <= TOWN_KM ? zone.name : zone.province;
  const [name, d] = towns
    .map(([n, latitude, longitude]) => [n, km(point, { latitude, longitude })] as const)
    .sort((a, b) => a[1] - b[1])[0];
  if (d <= PLAZA_KM) return name;
  if (km(point, homeZone) <= CITY_KM) return homeZone.name;
  return d <= TOWN_KM ? name : VALLEY;
}

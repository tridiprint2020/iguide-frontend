import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
let vite, z, w, s;
before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
  z = await vite.ssrLoadModule("/src/data/climateZones.ts");
  w = await vite.ssrLoadModule("/src/engine/weatherService.ts");
  s = await vite.ssrLoadModule("/src/engine/experienceSafetyEngine.ts");
});
after(() => vite.close());
const p = (latitude, longitude) => ({ latitude, longitude });

test("el saludo nombra el pueblo y no adivina", () => {
  const cases = [
    [p(-12.0681, -75.21), "Huancayo"], [p(-12.049, -75.1976), "Huancayo"], // Plaza Constitución, Parque de la Identidad
    [p(-12.0306, -75.2353), "Huancayo"], // El Tambo norte
    [p(-12.0863, -75.2083), "Huancayo"], // Chilca
    [p(-11.7758, -75.4966), "Jauja"], [p(-11.9176, -75.314), "Concepción"], [p(-11.9715, -75.2507), "Hualhuas"],
    [p(-12.0667, -75.2833), "Chupaca"], [p(-12.1412, -75.1579), "Sapallanga"], [p(-11.9311, -75.0473), "Huaytapallana"],
    [p(-11.83, -75.40), z.VALLEY], // campo, sin pueblo claro
    [p(-12.0464, -77.0428), "Huancayo"], // Lima: se saluda con el destino
  ];
  for (const [point, name] of cases) assert.equal(z.placeNameAt(point), name, JSON.stringify(point));
  assert.equal(z.zoneAt(p(-12.0464, -77.0428)), null);
  assert.equal(z.zoneAt(p(-11.7758, -75.4966)).id, "jauja");
  assert.equal(z.zoneAt(p(-11.9715, -75.2507)).id, "san-jeronimo");
});

test("una sola consulta trae todas las zonas y no envía la posición de la persona", async () => {
  const urls = [], real = globalThis.fetch;
  const current = i => ({ time: "2026-12-23T16:00", temperature_2m: 10 + i, precipitation: 0, rain: 0, weather_code: i === 7 ? 73 : 1, wind_speed_10m: 5 });
  globalThis.fetch = async url => { urls.push(new URL(url)); return { ok: true, json: async () => z.climateZones.map((_, i) => ({ current: current(i) })) }; };
  try {
    const all = await w.fetchZoneWeather();
    assert.equal(urls.length, 1);
    assert.equal(urls[0].searchParams.get("latitude"), z.climateZones.map(c => c.latitude).join(","));
    assert.equal(all.jauja.temperature, 16); assert.equal(all.jauja.city, "Jauja");
    assert.equal(all.huaytapallana.condition, "snow"); assert.equal(all.huancayo.condition, "sunny");
    globalThis.fetch = async () => ({ ok: true, json: async () => [{ current: current(0) }] });
    await assert.rejects(w.fetchZoneWeather());
  } finally { globalThis.fetch = real; }
});

test("cada destino se juzga con el clima de su zona", () => {
  const base = { city: "", temperature: 15, isHighMountainSafe: true };
  const trail = (experienceId, latitude) => ({ experienceId, latitude, longitude: -75.2, type: "expedition", title: "Sendero", environment: "outdoor", terrain: "trail" });
  const source = e => ({ ...base, condition: e.latitude > -11.95 ? "rain" : "sunny" });
  const ok = s.filterSafeExperiences([trail("lluvia", -11.9), trail("sol", -12.06)], source, new Date(2026, 11, 23, 11));
  assert.deepEqual(ok.map(e => e.experienceId), ["sol"]);
});

test("el pronóstico semanal se guarda por zona", async () => {
  const real = globalThis.fetch; let calls = 0;
  const times = [9, 15, 21].map(h => `2026-12-23T${String(h).padStart(2, "0")}:00`), one = v => [v];
  globalThis.fetch = async () => { calls++; return { ok: true, json: async () => ({
    hourly: { time: times, temperature_2m: [1, 2, 3], weather_code: [1, 1, 1] },
    daily: { time: ["2026-12-23"], weather_code: one(1), temperature_2m_min: one(1), temperature_2m_max: one(9), precipitation_probability_max: one(0), wind_speed_10m_max: one(3) } }) }; };
  try {
    const zone = z.climateZones.find(c => c.id === "jauja");
    assert.equal((await w.fetchSevenDayForecast({ zone })).city, "Jauja");
    assert.equal((await w.fetchSevenDayForecast()).city, "Huancayo");
    await w.fetchSevenDayForecast({ zone });
    assert.equal(calls, 2);
  } finally { globalThis.fetch = real; }
});

test("la ruta a la selva tiene clima propio y no toma el de Huancayo", () => {
  assert.deepEqual(z.routeZones.map(c => c.name), ["Huancayo", "Jauja", "Tarma", "La Merced", "Satipo"]);
  for (const [point, zone, name] of [
    [p(-11.42, -75.688), "tarma", "Tarma"], [p(-11.0556, -75.329), "la-merced", "La Merced"],
    [p(-11.1239, -75.3503), "la-merced", "Chanchamayo"], // San Ramón
    [p(-11.2528, -74.6409), "satipo", "Satipo"],
  ]) { assert.equal(z.zoneAt(point).id, zone); assert.equal(z.placeNameAt(point), name); }
});

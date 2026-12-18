import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server, buildItineraryPlan, catalog;
before(async () => {
  globalThis.localStorage = { getItem: k => (k === "iguide.lang" ? "es" : null), setItem() {}, removeItem() {} };
  globalThis.window ??= globalThis;
  globalThis.document ??= { documentElement: { lang: "es", setAttribute() {} } };
  server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
  ({ buildItineraryPlan } = await server.ssrLoadModule("/src/engine/itineraryEngine.ts"));
  ({ catalog } = await server.ssrLoadModule("/src/data/catalog/index.ts"));
});
after(() => server?.close());

const weather = p => ({
  date: "2026-12-20", city: "Huancayo", condition: "rain", temperatureMin: 7, temperatureMax: 18,
  precipitationProbability: p, windSpeedKmh: 10, isHighMountainSafe: true,
  sunrise: "2026-12-20T05:45", sunset: "2026-12-20T18:30",
  periods: {
    morning: { hour: 9, temperature: 12, apparentTemperature: 11, condition: "cloudy", precipitationProbability: p, windSpeedKmh: 6 },
    afternoon: { hour: 15, temperature: 17, apparentTemperature: 16, condition: "rain", precipitationProbability: p, windSpeedKmh: 10 },
    night: { hour: 20, temperature: 10, apparentTemperature: 9, condition: "rain", precipitationProbability: p, windSpeedKmh: 8 },
  },
});
const profile = { name: "X8b", firstVisit: false, returnPointOnboardingComplete: true, travelMode: "solo",
  interests: [], visitedExperiences: [], achievements: [], favorites: [] };
const sunday = (priorities, rain) => buildItineraryPlan(
  { profile, answers: { selectedDate: "2026-12-20", selectedHour: 11, endMinutes: 19 * 60, priorities, transport: "walking" } },
  { forecast: weather(rain), experiences: catalog });

function idle(plan) {
  const spans = []; let cursor = 11 * 60;
  for (const s of plan.stops) { const leave = s.startMinutes - s.travelMinutes; if (leave > cursor) spans.push([cursor, leave]); cursor = s.endMinutes; }
  if (plan.stops.length) spans.push([cursor, plan.endMinutes]);
  return spans.filter(([a, b]) => b - a >= 120);
}

test("domingo 11–19: todo tiempo libre de 2 h o más queda avisado", () => {
  for (const priorities of [["surprise"], ["culture"], ["gastronomy"], ["gastronomy", "culture"]])
    for (const rain of [20, 70]) {
      const plan = sunday(priorities, rain);
      const notices = (plan.freeTime ?? []).map(f => [f.startMinutes, f.endMinutes]);
      assert.deepEqual(notices, idle(plan), `${priorities} ${rain}%`);
    }
});

test("sorpresa con lluvia llena la tarde con lugares techados y no con más comidas", () => {
  const plan = sunday(["surprise"], 70);
  assert.ok(plan.stops.length >= 3, `${plan.stops.length} paradas`);
  const meals = plan.stops.filter(s => ["restaurant", "cafe", "food_route"].includes(s.experience.type));
  assert.ok(meals.length <= 2, `${meals.length} comidas`);
  assert.ok(plan.stops.every(s => s.experience.type !== "expedition"), "nada al aire libre con 70% de lluvia");
});

test("un plan que no se puede llenar lo dice, no deja seis horas en blanco", () => {
  const plan = sunday(["gastronomy"], 70);
  assert.ok(plan.freeTime?.some(f => f.endMinutes - f.startMinutes >= 240));
});

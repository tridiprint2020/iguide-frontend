import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { documentElement: {}, querySelector: () => null, addEventListener() {} };
let vite, track, card;
before(async () => {
  vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  track = await vite.ssrLoadModule("/src/engine/trackingEngine.ts");
  card = await vite.ssrLoadModule("/src/engine/memoryCardRenderEngine.ts");
});
after(() => vite.close());
const at = (type, lat, lng) => ({ id: type + lat, type, lat, lng, timestamp: 1 });

test("un viaje con I·GUIDE en segundo plano se une en magenta sin sumar kilómetros", () => {
  const trip = [at("start", -12.068, -75.21), at("resume", -11.919, -75.315), at("memory", -11.919, -75.315), at("finish", -11.9191, -75.3151)];
  assert.deepEqual(track.getTimelineRouteGaps(trip), [[[-12.068, -75.21], [-11.919, -75.315]]]);
  assert.equal(track.getTimelineRouteSegments(trip)[0].length, 1);
  assert.ok(track.getJourneyStats(trip, 1).totalDistanceKm < 0.1);
  assert.deepEqual(track.getTimelineRouteGaps([at("start", -12, -75), at("walk", -12.001, -75)]), []);
  assert.deepEqual(track.getTimelineRouteGaps([at("start", -12, -75), at("resume", -12.00001, -75)]), []);
});
test("la tarjeta se aleja lo necesario para mostrar un viaje largo completo", () => {
  const ends = [[-12.068, -75.21], [-11.775, -75.5]];
  const map = card.createMapProjection(ends, 420, 300);
  for (const point of ends.map(map.project)) assert.ok(point.x >= 0 && point.x <= 420 && point.y >= 0 && point.y <= 300, JSON.stringify(point));
});

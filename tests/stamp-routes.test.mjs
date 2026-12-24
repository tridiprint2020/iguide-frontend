import assert from "node:assert/strict";
import test from "node:test";
import { stampRoutes, findStampRoute, findStampRouteForExperience, listenLinks, stopSpot } from "../src/data/stampRoutes.ts";

test("las rutas de sellos son cortas, con fuentes y sin música incrustada", () => {
  for (const route of stampRoutes) {
    assert.ok(route.sources.length > 0);
    assert.ok(route.radiusMeters >= 50 && route.radiusMeters <= 200);
    const ids = new Set();
    for (const stop of route.stops) {
      assert.ok(!ids.has(stop.id)); ids.add(stop.id);
      assert.ok(stop.bubbles.length >= 1 && stop.bubbles.length <= 4);
      assert.ok(stop.bubbles.every(b => b.length <= 170), stop.id);
    }
  }
  assert.equal(findStampRouteForExperience("parque-identidad")?.guardianId, "picaflor");
  assert.equal(findStampRoute("no-existe"), null);
});

const meters = (a, b) => Math.hypot((a.latitude - b.latitude) * 111195, (a.longitude - b.longitude) * 111195 * Math.cos(12.07 * Math.PI / 180));

test("en la Calle Real cada sello tiene su punto: estar en uno no regala otro", () => {
  const route = findStampRouteForExperience("paseo-calle-real");
  assert.equal(route.stops.length, 5);
  assert.equal(route.missionXp, 150);
  const spots = route.stops.map(s => stopSpot(route, s));
  for (const [i, here] of spots.entries()) for (const [j, other] of spots.entries())
    if (i !== j) assert.ok(meters(here, other) > other.radiusMeters + 15, `${route.stops[i].id} regala ${route.stops[j].id}`);
  // El decreto de 1854 no se firmó en La Merced: allí fue la Constitución de 1839.
  assert.doesNotMatch(route.stops.find(s => s.id === "la-merced").bubbles.join(" "), /Castilla|esclav/);
});

test("la Calle Real cuenta el valle en 8 etapas y los 5 sellos las abren todas", () => {
  const route = findStampRoute("calle-real"), stops = new Set(route.stops.map(s => s.id));
  assert.equal(route.eras.length, 8);
  assert.ok(route.eras.every(e => stops.has(e.stopId) && e.text.length <= 430), route.eras.map(e => e.text.length).join());
  assert.equal(new Set(route.eras.map(e => e.stopId)).size, 5);
});

test("en el parque todas las paradas comparten el mismo punto", () => {
  const park = findStampRoute("parque-identidad");
  for (const s of park.stops) assert.equal(stopSpot(park, s).radiusMeters, 120);
  assert.equal(park.missionXp, undefined);
});

test("escuchar abre búsquedas en Spotify y YouTube", () => {
  const links = listenLinks("Flor Pucarina");
  assert.equal(links.spotify, "https://open.spotify.com/search/Flor%20Pucarina");
  assert.equal(links.youtube, "https://www.youtube.com/results?search_query=Flor%20Pucarina");
});

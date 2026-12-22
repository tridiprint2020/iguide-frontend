import assert from "node:assert/strict";
import test from "node:test";
import { noriRoutes, findNoriRoute, findNoriRouteForExperience, listenLinks } from "../src/data/noriRoutes.ts";

test("las rutas de Nori son cortas, con fuentes y sin música incrustada", () => {
  for (const route of noriRoutes) {
    assert.ok(route.sources.length > 0);
    assert.ok(route.radiusMeters >= 50 && route.radiusMeters <= 200);
    const ids = new Set();
    for (const stop of route.stops) {
      assert.ok(!ids.has(stop.id)); ids.add(stop.id);
      assert.ok(stop.bubbles.length >= 1 && stop.bubbles.length <= 4);
      assert.ok(stop.bubbles.every(b => b.length <= 170), stop.id);
    }
  }
  assert.equal(findNoriRouteForExperience("parque-identidad")?.guardianId, "picaflor");
  assert.equal(findNoriRoute("no-existe"), null);
});

test("escuchar abre búsquedas en Spotify y YouTube", () => {
  const links = listenLinks("Flor Pucarina");
  assert.equal(links.spotify, "https://open.spotify.com/search/Flor%20Pucarina");
  assert.equal(links.youtube, "https://www.youtube.com/results?search_query=Flor%20Pucarina");
});

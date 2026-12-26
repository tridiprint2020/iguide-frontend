import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

let vite, catalog, isRetiredPlace;
before(async () => {
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.document ??= { documentElement: {} };
  vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  ({ catalog, isRetiredPlace } = await vite.ssrLoadModule("/src/data/catalog/index.ts"));
});
after(() => vite.close());

test("solo los locales retirados se mandan al mapa", () => {
  assert.ok(isRetiredPlace("paris"));
  assert.ok(!isRetiredPlace("no-existe"));
  assert.ok(!isRetiredPlace(undefined));
  for (const place of catalog) assert.ok(!isRetiredPlace(place.slug), place.slug);
});

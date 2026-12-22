import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { createServer } from "vite";

let server, share, catalog;
before(async () => {
  const storage = new Map();
  globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
  globalThis.window = { dispatchEvent: () => {}, location: { origin: "https://example.test" } };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { language: "es-PE" } });
  globalThis.document = { documentElement: { lang: "es" } };
  server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
  share = await server.ssrLoadModule("/src/engine/shareEngine.ts");
  ({ catalog } = await server.ssrLoadModule("/src/data/catalog/catalog.ts"));
});
after(async () => { await server?.close(); });

test("el texto compartido usa I·GUIDE (no un enlace) y trae el enlace corto a la misión", () => {
  const place = catalog.find(item => item.title === "La Serranita") ?? catalog[0];
  const text = share.buildShareText({ experienceId: place.experienceId, title: place.title, placeLabel: place.title,
    city: "Huancayo", date: "21/12/2026", stats: { totalDistanceKm: 0.1, totalMemories: 1 } }, "https://example.test/");
  assert.match(text, /con I·GUIDE\./);
  assert.doesNotMatch(text, /I\.GUIDE/);
  assert.ok(text.startsWith("Descubrí "), text);
  assert.ok(text.includes(`Recorrido: 0.10 km · 1 recuerdo\n\n¿Te animas? Vive esta misión: https://example.test/m/${place.slug}`), text);
});

test("sin misión conocida no inventa enlace", () => {
  assert.equal(share.buildMissionShareUrl(undefined, "https://example.test"), null);
  assert.equal(share.buildMissionShareUrl("no-existe", "https://example.test"), null);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("lo básico sale solo y cada persona agrega o corrige lo demás; el GPS empieza apagado", async () => {
  const saved = new Map(), before = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) } });
  globalThis.document ??= { documentElement: {}, querySelector: () => null, addEventListener() {} };
  const vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const card = await vite.ssrLoadModule("/src/engine/cardOptions.ts");
    const data = { title: "Valle Azul", placeLabel: "", city: "Quichuay", date: "26/12/2026", lat: -11.890438, lng: -75.290763, photo: "a", extraPhotos: ["b"], note: "Trucha", stats: { durationSeconds: 4800 }, mapBackground: { center: [0, 0], path: [], memories: [] } };
    const options = card.loadCardOptions();
    assert.deepEqual(card.cardFacts(data, options, { altitude: "3270", device: "iPhone", mode: "En bici" }), ["Quichuay", "26/12/2026"]);
    card.saveCardOptions({ ...options, city: false, mode: true, duration: true, gps: true, altitude: true, device: true, map: false, photos: false, note: false });
    card.saveCardDetails(data, { altitude: "3270", own: "5 amigos", mode: "Caminando", device: "iPhone" });
    const mine = card.loadCardOptions(), details = card.loadCardDetails(data);
    assert.deepEqual(card.cardFacts(data, mine, details), ["26/12/2026", "Caminando", "1 h 20 min", "11.8904° S, 75.2908° O", "3270 m s. n. m.", "Foto con iPhone", "5 amigos"]);
    assert.ok(card.cardFacts(data, mine, { ...details, duration: "3 horas" }).includes("3 horas"));
    const shown = card.applyCardOptions(data, mine);
    assert.equal(shown.mapBackground, undefined); assert.deepEqual(shown.extraPhotos, []); assert.equal(shown.note, "");
    assert.ok(card.applyCardOptions({ ...data, photo: undefined }, mine).mapBackground);
    saved.set("iguide_card_options", "roto"); assert.equal(card.loadCardOptions().gps, false);
  } finally { await vite.close(); if (before) Object.defineProperty(globalThis, "localStorage", { configurable: true, value: before }); }
});

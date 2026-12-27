import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { documentElement: {}, querySelector: () => null, addEventListener() {} };
test("la tarjeta reúne varios momentos sin repetir la foto principal ni llenarse de texto", async () => {
  const vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { extraCardPhotos, joinNotes } = await vite.ssrLoadModule("/src/engine/cardMoments.ts");
    const trip = "abcdefgh".split("").map((photo, i) => ({ id: photo, type: "memory", lat: 0, lng: 0, timestamp: i, photo }));
    assert.deepEqual(extraCardPhotos(trip.slice(0, 3), "c"), ["a", "b"]);
    const many = extraCardPhotos(trip, "h");
    assert.equal(many.length, 4); assert.equal(many[0], "a"); assert.equal(many[3], "g");
    assert.deepEqual(extraCardPhotos([], undefined), []);
    assert.equal(joinNotes(["Trucha", " ", "Trucha", "El puente"]), "Trucha · El puente");
    assert.equal(joinNotes(["x".repeat(90), "La última"]), "La última");
    assert.equal(joinNotes([]), "");
    const { wrapText } = await vite.ssrLoadModule("/src/engine/memoryCardRenderEngine.ts");
    const chars = text => text.length;
    assert.deepEqual(wrapText(chars, "Restaurant Campestre Valle Azul", 20, 2), { lines: ["Restaurant Campestre", "Valle Azul"], complete: true });
    assert.deepEqual(wrapText(chars, "uno dos tres cuatro cinco", 8, 2).lines, ["uno dos", "tres…"]);
  } finally { await vite.close(); }
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

test("la Feria Dominical solo se sugiere en tiempo libre de domingo dentro de 7:00–18:30", async () => {
  const server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
  try {
    const { suggestionsFor } = await server.ssrLoadModule("/src/data/freeTimeSuggestions.ts");
    assert.deepEqual(suggestionsFor("2026-12-20", 14 * 60, 18 * 60).map(s => s.id), ["feria-dominical"]);
    assert.equal(suggestionsFor("2026-12-19", 14 * 60, 18 * 60).length, 0, "sábado");
    assert.equal(suggestionsFor("2026-12-20", 17 * 60 + 45, 19 * 60).length, 0, "menos de una hora abierta");
  } finally { await server.close(); }
});

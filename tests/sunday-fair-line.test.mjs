import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

test("la línea de la Feria Dominical solo existe los domingos de Huancayo", async () => {
  const server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
  try {
    const { sundayFair, sundayFairLine, limaWeekday } = await server.ssrLoadModule("/src/data/sundayFair.ts");
    // Domingo 20 dic 2026, 00:30 en Lima = 05:30 UTC.
    assert.equal(limaWeekday(new Date("2026-12-20T05:30:00Z")), 0);
    // Sábado 19 dic 23:30 en Lima, aunque en UTC ya sea domingo.
    assert.equal(limaWeekday(new Date("2026-12-20T04:30:00Z")), 6);
    assert.equal(sundayFairLine(new Date("2026-12-19T17:00:00Z")), null, "sábado");
    const line = sundayFairLine(new Date("2026-12-20T15:00:00Z"));
    if (sundayFair.start) {
      assert.equal(line.length, 2);
      assert.deepEqual(line.at(-1), [-12.080290758619821, -75.2087591156025]);
    } else {
      assert.equal(line, null, "sin inicio marcado no se dibuja nada");
    }
  } finally { await server.close(); }
});

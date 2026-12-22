import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

test("?arFieldDebug=1 activa el diagnóstico en el navegador y ?arFieldDebug=0 lo apaga", async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  const server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
  try {
    const { rememberArFieldDebug, arFieldDebugEnabled } = await server.ssrLoadModule("/src/engine/arDebugFlag.ts");
    assert.equal(arFieldDebugEnabled(), false);
    rememberArFieldDebug("?x=1");
    assert.equal(arFieldDebugEnabled(), false, "otros parámetros no lo activan");
    rememberArFieldDebug("?arFieldDebug=1");
    assert.equal(arFieldDebugEnabled(), true);
    rememberArFieldDebug("");
    assert.equal(arFieldDebugEnabled(), true, "se mantiene al navegar");
    rememberArFieldDebug("?arFieldDebug=0");
    assert.equal(arFieldDebugEnabled(), false);
  } finally { await server.close(); }
});

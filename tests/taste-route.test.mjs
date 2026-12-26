import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { exampleTasteRoute as route } from "../src/data/tasteRoute.ts";
import { allStamped, FINAL, loadRedeemed, redeem } from "../src/engine/tasteRoute.ts";

let store;
beforeEach(() => {
  store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
});

test("un premio se entrega una sola vez y solo con el PIN del local", async () => {
  assert.equal(await redeem(route, "ejemplo-1", "0000"), "wrong-pin");
  assert.deepEqual(loadRedeemed(route.id), {});
  const both = await Promise.all([redeem(route, "ejemplo-1", "1234"), redeem(route, "ejemplo-1", "1234")]);
  assert.deepEqual(both.sort(), ["already", "ok"]);
});

test("el premio mayor necesita todos los sellos", async () => {
  assert.equal(await redeem(route, FINAL, "1234"), "not-ready");
  for (const s of route.stops) assert.equal(await redeem(route, s.id, "1234"), "ok");
  assert.ok(allStamped(route, loadRedeemed(route.id)));
  assert.equal(await redeem(route, FINAL, "1234"), "ok");
  assert.equal(await redeem(route, FINAL, "1234"), "already");
});

test("si el teléfono no guarda, no se da por entregado", async () => {
  globalThis.localStorage.setItem = () => { throw new Error("lleno"); };
  assert.equal(await redeem(route, "ejemplo-2", "1234"), "not-saved");
  store.set("iguide.tasteRoute.ejemplo", "roto{");
  assert.deepEqual(loadRedeemed(route.id), {});
});

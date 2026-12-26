import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { exampleTasteRoute as route } from "../src/data/tasteRoute.ts";
import { allStamped, FINAL, loadHolder, loadRedeemed, redeem, saveHolder } from "../src/engine/tasteRoute.ts";

let store;
beforeEach(() => {
  store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  saveHolder(route.id, "Ana Pérez");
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

test("el premio va a nombre de una persona y no cambia después del primero", async () => {
  store.clear();
  assert.equal(await redeem(route, "ejemplo-1", "1234"), "no-name");
  assert.ok(!saveHolder(route.id, "Ana"));
  assert.ok(saveHolder(route.id, "  Ana   Peres "));
  assert.ok(saveHolder(route.id, "Ana Pérez"));
  assert.equal(await redeem(route, "ejemplo-1", "1234"), "ok");
  assert.ok(!saveHolder(route.id, "Otra Persona"));
  assert.equal(loadHolder(route.id), "Ana Pérez");
});

test("quien ya tenía sellos sin nombre puede ponerlo y seguir", async () => {
  store.clear();
  store.set("iguide.tasteRoute.ejemplo", JSON.stringify({ "ejemplo-1": "2026-12-26T00:00:00.000Z" }));
  assert.ok(saveHolder(route.id, "Ana Pérez"));
  assert.equal(await redeem(route, "ejemplo-2", "1234"), "ok");
});

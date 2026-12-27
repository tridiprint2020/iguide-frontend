import test from "node:test";
import assert from "node:assert/strict";
import { createFrameWatch, FROZEN_CHECKS, STEADY_CHECKS } from "../src/engine/cameraWatch.ts";

test("la cámara congelada se detecta, y la que entrega imagen no", () => {
  const live = createFrameWatch();
  for (let i = 1; i < STEADY_CHECKS; i++) assert.equal(live(i, false), "ok");
  assert.equal(live(STEADY_CHECKS, false), "steady");
  const black = createFrameWatch();
  for (let i = 1; i < FROZEN_CHECKS; i++) assert.equal(black(0, false), "ok");
  assert.equal(black(0, false), "frozen");
});
test("con la app en segundo plano no se cuenta como congelada", () => {
  const check = createFrameWatch();
  check(1, false);
  for (let i = 0; i < 50; i++) assert.equal(check(1, true), "ok");
  assert.equal(check(1, false), "ok");
});

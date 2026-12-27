import test from "node:test";
import assert from "node:assert/strict";
import { markCameraWelcome, shouldOfferCamera } from "../src/engine/cameraWelcome.ts";

test("la tarjeta de la cámara sale una sola vez y nunca si ya está permitida", async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const as = state => Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia() {} }, permissions: { query: async () => ({ state }) } } });
  as("granted"); assert.equal(await shouldOfferCamera(), false);
  as("denied"); assert.equal(await shouldOfferCamera(), true);
  as("prompt"); assert.equal(await shouldOfferCamera(), true);
  markCameraWelcome(); assert.equal(await shouldOfferCamera(), false);
});

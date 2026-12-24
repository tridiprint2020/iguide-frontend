import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

let vite, getCameraProblem, requestRearCameraStream;
before(async () => {
  vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  ({ getCameraProblem, requestRearCameraStream } = await vite.ssrLoadModule("/src/engine/arSensorEngine.ts"));
});
after(() => vite.close());

const failure = name => Object.assign(new Error("x"), { name });
function camera(...answers) {
  let calls = 0;
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia: async () => {
    const answer = answers[calls++]; if (answer instanceof Error) throw answer; return answer;
  } } } });
  return () => calls;
}

test("distingue cámara bloqueada, ocupada y ausente", () => {
  assert.equal(getCameraProblem(failure("NotAllowedError")), "camera-denied");
  assert.equal(getCameraProblem(failure("NotReadableError")), "camera-busy");
  assert.equal(getCameraProblem(failure("NotFoundError")), "camera-missing");
  assert.equal(getCameraProblem(new Error("orientation-denied")), null);
  assert.equal(getCameraProblem(undefined), null);
});
test("si la cámara estaba ocupada, lo intenta una vez más; si está bloqueada, no insiste", async () => {
  let calls = camera(failure("NotReadableError"), "video");
  assert.equal(await requestRearCameraStream(0), "video"); assert.equal(calls(), 2);
  calls = camera(failure("NotReadableError"), failure("NotReadableError"), "video");
  await assert.rejects(requestRearCameraStream(0), { name: "NotReadableError" }); assert.equal(calls(), 2);
  calls = camera(failure("NotAllowedError"), "video");
  await assert.rejects(requestRearCameraStream(0), { name: "NotAllowedError" }); assert.equal(calls(), 1);
});

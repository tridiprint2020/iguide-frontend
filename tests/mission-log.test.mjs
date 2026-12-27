import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { documentElement: {}, querySelector: () => null, addEventListener() {} };
let vite, log;
before(async () => {
  vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  log = await vite.ssrLoadModule("/src/engine/missionLog.ts");
});
after(() => vite.close());
const at = (type, timestamp) => ({ id: type + timestamp, type, lat: -12, lng: -75, timestamp });
const track = (...timeline) => ({ experienceId: "X", sessionId: "s", startedAt: 1000, timeline });

test("una misión pasada dura hasta su último punto, no hasta hoy", () => {
  assert.equal(log.missionStats(track(at("start", 1000), at("memory", 601000)), "unfinished").durationSeconds, 600);
  assert.equal(log.missionStats(track(at("start", 1000), at("finish", 301000)), "arrived").durationSeconds, 300);
});
test("solo dice «Llegaste» con llegada confirmada", () => {
  assert.equal(log.missionStatus(track(at("start", 1), at("finish", 2)), true), "arrived");
  assert.equal(log.missionStatus(track(at("start", 1), at("walk", 2)), true), "active");
  assert.equal(log.missionStatus(track(at("start", 1), at("walk", 2)), false), "unfinished");
  assert.equal(log.missionStatus(track(at("start", 1), at("abort", 2)), true), "unfinished");
});

import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { createServer } from "vite";
let server, m, catalog;
before(async () => {
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  globalThis.document = { documentElement: { lang: "es" } };
  server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false } });
  m = await server.ssrLoadModule("/src/engine/missionInvite.ts");
  ({ catalog } = await server.ssrLoadModule("/src/data/catalog/catalog.ts"));
});
after(async () => server?.close());
const id = x => catalog.find(p => p.experienceId === x);
const now = new Date(2026, 11, 23, 13, 0);

test("el mensaje lleva misión, día, hora, punto y enlace de invitación", () => {
  const text = m.inviteText(id("EXP-0005"), new Date(2026, 11, 26, 10, 0), "  Plaza  Constitución ", "https://iguide.test/", false);
  assert.match(text, /Paseo por la Calle Real/);
  assert.match(text, /sábado,? 26 de diciembre, 10:00/);
  assert.match(text, /Nos encontramos en: Plaza Constitución\n/);
  assert.match(text, /https:\/\/iguide\.test\/invita\/paseo-calle-real\n/);
  assert.match(m.inviteText(id("EXP-0005"), new Date(2026, 11, 26, 10, 0), "Main square", "https://iguide.test", true), /Saturday, December 26, 10:00/);
});
test("propone mañana a las 10:00, y Huaytapallana a su hora de salida", () => {
  assert.deepEqual(m.defaultMeeting(id("RES-0003"), now), { date: "2026-12-24", time: "10:00" });
  assert.deepEqual(m.defaultMeeting(id("EXP-0002"), now), { date: "2026-12-24", time: "05:00" });
  assert.equal(m.defaultMeeting(id("RES-0003"), new Date(2026, 11, 31, 20)).date, "2027-01-01");
});
test("no deja invitar al pasado, avisa si está cerrado y advierte la montaña", () => {
  assert.equal(m.meetingWarning(id("RES-0003"), new Date(2026, 11, 23, 12, 0), now), "past");
  assert.equal(m.meetingWarning(id("RES-0003"), new Date(2026, 11, 24, 23, 0), now), "closed");
  assert.equal(m.meetingWarning(id("RES-0003"), new Date(2026, 11, 24, 12, 0), now), null);
  assert.equal(m.meetingWarning(id("EXP-0002"), new Date(2026, 11, 26, 5, 0), now), "plan");
  assert.equal(m.readMeeting("2026-02-30", "10:00"), null);
  assert.equal(m.readMeeting("", "10:00"), null);
});

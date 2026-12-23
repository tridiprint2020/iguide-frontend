import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

let vite, m;
before(async () => {
  vite = await createServer({ root: process.cwd(), appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  m = await vite.ssrLoadModule("/src/engine/placeProposals.ts");
});
after(async () => vite?.close());

const base = { kind: "lugar", language: "es", category: "comida", special: "La mejor pachamanca del barrio", visited: true };

test("readPin entiende coordenadas pegadas y enlaces de Google Maps", () => {
  assert.deepEqual(m.readPin("-12.071061, -75.207705"), { latitude: -12.071061, longitude: -75.207705 });
  assert.deepEqual(m.readPin("https://www.google.com/maps/place/X/@-12.0679,-75.2100,17z"), { latitude: -12.0679, longitude: -75.21 });
  assert.deepEqual(m.readPin("https://maps.app.goo.gl/AbC123"), { mapLink: "https://maps.app.goo.gl/AbC123" });
  assert.equal(m.readPin("frente al parque"), null);
  assert.equal(m.readPin("https://evil.example/maps/x"), null);
});

test("el texto enviado se vuelve a leer igual, en ES y EN", () => {
  for (const language of ["es", "en"]) {
    const p = { ...base, language, code: "a1b2c3d4", name: "Huarique de Doña Rosa", latitude: -12.07, longitude: -75.2, address: "Jr. Puno 300", order: "Patasca", photo: true };
    const [back] = m.parseProposals(m.proposalText(p, "2.0-abc"));
    assert.equal(back.name, p.name); assert.equal(back.category, "comida"); assert.equal(back.latitude, -12.07);
    assert.equal(back.visited, true); assert.equal(back.photo, true); assert.equal(back.order, "Patasca");
  }
});

test("el dueño puede invitar y su ficha no suma recomendaciones", () => {
  const owner = { ...base, kind: "local", code: "00000001", name: "Café del Valle", latitude: -12.07, longitude: -75.2, hours: "Lun-Sáb 8:00-20:00", social: "Instagram cafedelvalle", invites: true };
  const fans = [2, 3, 4].map(i => ({ ...base, code: "0000000" + i, name: "Cafe del Valle", latitude: -12.0701, longitude: -75.2001 }));
  const text = [owner, ...fans].map(p => m.proposalText(p, "2.0-abc")).join("\n\n");
  const [group] = m.groupProposals(m.parseProposals(text));
  assert.equal(group.name, "Café del Valle");
  assert.equal(group.recommendations, 3);
  assert.equal(group.invited, true);
  assert.equal(group.stage, "evaluar");
});

test("un mismo informe pegado dos veces cuenta una sola vez; lugares distintos no se mezclan", () => {
  const a = { ...base, code: "aaaaaaaa", name: "Mirador del Bosque" };
  const b = { ...base, code: "bbbbbbbb", name: "Galería Central", latitude: -12.06, longitude: -75.21 };
  const text = [a, a, b].map(p => m.proposalText(p, "2.0-abc")).join("\n");
  const groups = m.groupProposals(m.parseProposals(text));
  assert.equal(groups.length, 2);
  assert.ok(groups.every(g => g.recommendations === 1 && g.stage === "registrar"));
  assert.equal(groups.find(g => g.name === "Mirador del Bosque").needsLocation, true);
});

test("reglas iniciales: 5 = prioridad, 10 = aprobable sin visita", () => {
  const many = n => Array.from({ length: n }, (_, i) => ({ ...base, code: (i + 16).toString(16).padStart(8, "0"), name: "Restaurante Andino" }));
  assert.equal(m.groupProposals(many(5))[0].stage, "prioridad");
  assert.equal(m.groupProposals(many(10))[0].stage, "aprobable");
});

test("un informe incompleto o de otro tipo se ignora", () => {
  assert.equal(m.parseProposals("I·GUIDE 2.0-abc · Inicio · ES\nAlgo falló\nhola\n#IG-ABCDEF12").length, 0);
  assert.equal(m.parseProposals("I·GUIDE 2.0-abc · Lugar propuesto · ES\nNombre: X\n#LP-ABCDEF12").length, 0);
});

test("la bandeja del Fundador agrupa lo pegado, muestra el estado y avisa si falta el pin", async () => {
  const store = {};
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const fans = [1, 2, 3].map(i => ({ ...base, code: "1000000" + i, name: "Huarique de Doña Rosa", latitude: -12.07, longitude: -75.2 }));
  const owner = { ...base, kind: "local", code: "20000001", name: "Galería Central", special: "Arte wanka contemporáneo", invites: true };
  store["iguide.proposals.v1"] = JSON.stringify({ proposals: m.parseProposals([...fans, owner].map(p => m.proposalText(p, "2.0-abc")).join("\n")), decisions: { "Galería Central": "visita" } });
  const { default: Proposals } = await vite.ssrLoadModule("/src/components/pilot/Proposals.tsx");
  const html = renderToStaticMarkup(createElement(Proposals));
  assert.match(html, /Huarique de Doña Rosa/);
  assert.match(html, /En evaluación · 3 recomendación/);
  assert.match(html, /Galería Central/);
  assert.match(html, /te invita/);
  assert.match(html, /Falta un pin/);
  assert.match(html, /value="visita" selected/);
  delete globalThis.localStorage;
});

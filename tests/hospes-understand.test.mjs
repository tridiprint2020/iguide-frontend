import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test, before, after } from "node:test";
import { createServer } from "vite";
let vite, ask, i18n;
before(async () => {
  globalThis.localStorage = { getItem: k => (k === "iguide.lang" ? "es" : null), setItem() {} };
  globalThis.document = { documentElement: { lang: "es" } };
  vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  ({ localAnswer: ask } = await vite.ssrLoadModule("/src/engine/hospesPilot.ts"));
  i18n = (await vite.ssrLoadModule("/src/i18n/index.ts")).default;
  await i18n.changeLanguage("es");
});
after(async () => vite?.close());

test("prueba de campo 23/12: sin el «de», sigue siendo el mercado de Huamanmarca", () => {
  for (const q of ["Donde esta el mercado de artesanías huamanmarca", "mercado artesanias huamanmarca", "artesanías en Huamanmarca"]) {
    const a = ask(q);
    assert.equal(a.path, "/expedition/mercado-artesanias-huamanmarca", q);
    assert.doesNotMatch(a.message, /Feria Dominical|Quisiste decir/);
  }
  assert.match(ask("Donde esta el mercado de artesanías huamanmarca").message, /Jr\. Ancash 902/);
});
test("con errores de tipeo pregunta «¿Quisiste decir…?»", () => {
  assert.match(ask("mercado artesanias huamamarca").message, /Quisiste decir «Mercado de artesanías de Huamanmarca»/);
  assert.match(ask("donde queda la serranta").message, /Quisiste decir «La Serranita»/);
  const fix = ask("que hago con el sorocje");
  assert.match(fix.message, /Quisiste decir/); assert.match(ask(fix.suggestion).message, /emergencia/);
});
test("un nombre corto basta: girasoles, leopardo, salesiano", () => {
  assert.match(ask("¿dónde queda girasoles?").message, /Calle Real 1820/);
  assert.match(ask("leopardo").message, /El Leopardo/);
  assert.match(ask("¿el Salesiano está abierto?", null, new Date(2026, 11, 23, 14, 0)).message, /Ahora está cerrado/);
  assert.match(ask("¿el Salesiano está abierto?", null, new Date(2026, 11, 23, 16, 0)).message, /Ahora está abierto/);
});
test("si no entiende lo dice, y no inventa un lugar", () => {
  for (const q of ["asdkj qwe", "xyzzy", "me llamo Roberto"]) {
    const a = ask(q);
    assert.equal(a.unknown, true, q); assert.match(a.message, /No comprendí tu pregunta/); assert.equal(a.path, undefined);
  }
});
test("palabras comunes no se confunden con un local", () => {
  assert.doesNotMatch(ask("¿a qué hora salgo, a las 18?").message, /Azotea/);
  assert.doesNotMatch(ask("quiero un restaurante italiano").message, /Polares/);
  assert.match(ask("ferias de artesanía el domingo").message, /Feria Dominical/);
});
test("contesta con lugares cuando piden un tipo de sitio, y pone primero lo que está abierto", () => {
  const noon = new Date(2026, 11, 23, 12, 0);
  const eat = ask("donde puedo comer", null, noon);
  assert.match(eat.message, /^Para comer: .*abierto ahora/); assert.equal(eat.path, "/explorer?types=restaurant");
  assert.match(ask("donde hay un hotel").message, /^Para hospedarte: Hotel/);
  assert.match(ask("quiero una cerveza").message, /^Para tomar algo:/);
  assert.match(ask("discotecas").message, /^Para bailar:/);
  assert.match(ask("donde compro artesania", null, noon).message, /Huamanmarca \(abierto ahora\)|Mercado de artesanías/);
  assert.match(ask("ferias los juebes").message, /^Jueves · Sapallanga/);
});
test("saluda, orienta a familias y atiende lo urgente primero", () => {
  assert.match(ask("hola").message, /Soy Hospes/);
  assert.match(ask("me robaron en el hotel").message, /Policía 105 · SAMU \(ambulancia\) 106 · Bomberos 116/);
  assert.equal(ask("lugares para niños").path, "/guardianes");
  assert.match(ask("quiero comer pachamanka").message, /pachamanca/);
});
test("la pantalla usa el mismo motor que estas pruebas", () => {
  const screen = readFileSync("src/components/hospes/AskHospes.tsx", "utf8");
  assert.doesNotMatch(screen, /askRegion/); assert.match(screen, /localAnswer\(question\)/);
});

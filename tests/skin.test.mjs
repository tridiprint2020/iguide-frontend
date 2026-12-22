import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { getSkin, initSkin, setSkin } from "../src/styles/skin.ts";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const bootstrap = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function root() {
  const meta = { content: "#080910", setAttribute(key, value) { this[key] = value; } };
  return {
    documentElement: { dataset: {} },
    querySelector: key => key === 'meta[name="theme-color"]' ? meta : null,
    meta,
  };
}

function startup(mode, values = {}) {
  const document = root();
  const localStorage = { getItem(key) {
    if (values === null) throw new Error("blocked");
    return values[key] ?? null;
  }};
  runInNewContext(bootstrap.replace("%MODE%", mode), { document, localStorage });
  return [document.documentElement.dataset.skin, document.meta.content];
}

test("La versión estándar inicia en oscuro y el piloto local en claro", () => {
  assert.deepEqual(startup("production"), ["oscuro", "#080910"]);
  assert.deepEqual(startup("piloto"), ["claro", "#F8F7F9"]);
});
test("Respeta la elección anterior de I·GUIDE 2.0 al abrir la página", () => {
  assert.equal(startup("production", { "iguide.apariencia": "light" })[0], "claro");
  assert.equal(startup("piloto", { "iguide.apariencia": "dark" })[0], "oscuro");
});
test("Una selección explícita prevalece sobre la antigua", () => {
  assert.equal(startup("piloto", { "iguide-skin": "oscuro", "iguide.apariencia": "light" })[0], "oscuro");
  assert.equal(startup("production", { "iguide-skin": "claro", "iguide.apariencia": "dark" })[0], "claro");
});
test("Ignora valores inválidos y tolera errores de lectura del tema", () => {
  assert.equal(startup("piloto", { "iguide-skin": "sepia", "iguide.apariencia": "invalid" })[0], "claro");
  assert.equal(startup("production", null)[0], "oscuro");
});
test("El cambio de aspecto se sincroniza sin reescribir otras preferencias", t => {
  let listener;
  const saved = [];
  const environment = {
    window: { addEventListener(type, callback) {
      assert.equal(type, "storage");
      listener = callback;
    }},
    document: root(),
    localStorage: { setItem: (key, value) => saved.push([key, value]) },
  };
  for (const [key, value] of Object.entries(environment)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  initSkin();
  setSkin("claro");
  assert.equal(document.meta.content, "#F8F7F9");
  listener({ key: "iguide.lang", newValue: "oscuro" });
  listener({ key: "iguide-skin", newValue: null });
  assert.equal(getSkin(), "claro");
  listener({ key: "iguide-skin", newValue: "oscuro" });
  assert.equal(getSkin(), "oscuro");
  assert.equal(document.meta.content, "#080910");
  assert.deepEqual(saved, [["iguide-skin", "claro"]]);
  localStorage.setItem = () => { throw new Error("blocked"); };
  setSkin("claro");
  assert.equal(getSkin(), "claro");
});

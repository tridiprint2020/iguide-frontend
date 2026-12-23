import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

let server, Catalog;
before(async () => {
  globalThis.localStorage = { getItem: k => (k === "iguide.lang" ? "es" : null), setItem() {}, removeItem() {} };
  globalThis.document = { documentElement: { lang: "es" } };
  server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false } });
  ({ default: Catalog } = await server.ssrLoadModule("/src/components/ExplorerCatalog.tsx"));
});
after(async () => server?.close());

const render = q => renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ["/explorer?q=" + encodeURIComponent(q)] }, createElement(Catalog)));

test("la búsqueda no distingue tildes ni apóstrofos", () => {
  assert.match(render("pizzeria"), /Lalo&#x27;s/);
  assert.match(render("lalos"), /Lalo&#x27;s/);
  assert.match(render("HUAMANMARCA"), /Huamanmarca/);
});

test("sin resultados lo dice con claridad", () => {
  assert.match(render("zzzz lugar inexistente"), /No hay lugares con estos filtros/);
});

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

// El catálogo usa las rutas sin extensión y las imágenes que normalmente resuelve Vite.
registerHooks({
  load(url, context, next) {
    if (url.endsWith(".png")) return { format: "module", source: "export default " + JSON.stringify(url), shortCircuit: true };
    return next(url, context);
  },
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && context.parentURL?.includes("/src/")) {
      const url = new URL(specifier, context.parentURL);
      for (const suffix of [".ts", "/index.ts"]) {
        if (existsSync(fileURLToPath(url) + suffix)) return { url: url.href + suffix, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
});
const { catalog } = await import("../src/data/catalog/index.ts");
const { placeCode } = await import("../src/engine/memoryPlaceLink.ts");
const out = resolve("dist");
const template = await readFile(resolve(out, "index.html"), "utf8");
const escapeHtml = (value) => value.replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));

const origin = process.env.VITE_PUBLIC_SITE_URL ?? "https://iguide-faro-plaza-huancayo.burlydaisy5.chatgpt.site";
for (const place of catalog) {
  const title = escapeHtml(place.title);
  const city = escapeHtml(place.city);
  const canonical = "/expedition/" + encodeURIComponent(place.slug) + "/";
  const short = "/m/" + encodeURIComponent(placeCode(place.experienceId)) + "/";
  const html = template.replace(/<title>[^<]*<\/title>/, "<title>" + title + " · I.GUIDE</title>")
    .replace(/(property="og:title"\s+content=")[^"]*/, "$1" + title + " · " + city)
    .replace(/(property="og:url"\s+content=")[^"]*/, "$1" + new URL(short, origin).href)
    .replace('<div id="root"></div>', '<div id="root"><main style="max-width:36rem;margin:12vh auto;padding:1rem;font:1rem system-ui"><h1>' + title + '</h1><p>' + city + '</p><p data-place-status>Abriendo la ficha…</p><p>Si no carga, abre este enlace en Chrome o Safari.</p><a href="' + canonical + '">Abrir ficha del lugar</a></main></div>');
  for (const route of [short, canonical]) {
    const path = resolve(out, "." + route);
    await mkdir(path, { recursive: true });
    await writeFile(resolve(path, "index.html"), html);
  }
}

// Se ejecuta antes de publicar la vista previa. La protección de acceso se
// configura y verifica por separado en Vercel.
import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";

const root = new URL("../dist-piloto/", import.meta.url);
const index = await readFile(new URL("index.html", root), "utf8");
const files = await readdir(root, {recursive: true});
const scripts = files.filter(path => path.endsWith(".js"));
const output = (await Promise.all(scripts.map(path => readFile(new URL(path, root), "utf8")))).join("\n");

for (const name of ["ARPage", "MemoryCardsPage", "AskHospes", "LocalPrivacy", "WebFeedback", "Guardians", "CollectibleViewer"]) {
  assert(scripts.some(file => file.includes(name + "-")), "Falta " + name);
  assert(!index.includes("/" + name + "-"), "Se debe cargar bajo demanda " + name);
}
for (const name of ["ExploreTogether-", "ShareArrival-", "MerchantPhotos-", "PilotStudio-", "datos-privados", ".env", ".map", ".mjs"]) {
  assert(!files.some(path => path.includes(name)), "Recurso inesperado " + name);
}
// El medidor anónimo de visitas solo se permite en producción, y entonces el aviso de privacidad debe explicarlo.
const production = process.env.VERCEL_ENV === "production";
if (production) assert(output.includes("/_vercel/insights") && output.includes("Medición de visitas"), "Producción debe medir visitas y avisarlo");
for (const value of ["iguide.draft.", "iguide.owner.", "Pegar informe", "Destinos por llegadas", "Exportar totales", "/admin/piloto", "/api/", "/grupo/", "api.openai.com", "supabase.co", ...(production ? [] : ["/_vercel/insights"]), "datos-privados"]) {
  assert(!output.includes(value), "Servicio inesperado " + value);
}
// La vista previa se presenta como prueba; producción ya no.
const isProduction = process.env.VERCEL_ENV === "production";
assert(isProduction ? !output.includes("Prueba privada") && !output.includes("Private test")
  : output.includes("Prueba privada") && output.includes("Private test"), "Etiqueta de prueba según el entorno");
assert(index.includes('property="og:image"'), "Falta la imagen para compartir");
for (const tag of ["og:title", "og:description", "og:image"])
  assert(index.split('"' + tag + '"').length === 2, "Etiqueta repetida o ausente: " + tag + " (WhatsApp usa la última)");
const business=process.env.IGUIDE_PILOT_WHATSAPP?.trim().replace(/^\+/,"");
const mailbox=process.env.IGUIDE_PILOT_EMAIL?.trim();
if(process.env.VERCEL_GIT_COMMIT_REF==="piloto"||process.env.VERCEL_ENV==="production")
  assert(business||mailbox,"Falta el contacto de sugerencias (IGUIDE_PILOT_EMAIL o IGUIDE_PILOT_WHATSAPP) para este entorno de Vercel.");
if(mailbox)assert(output.includes(mailbox)&&output.includes("mailto:"),"Comprueba el correo de sugerencias");
assert(output.includes("Contar mi prueba")&&output.includes("My trial"),"Falta la prueba voluntaria");
if(business)assert(output.includes(business)&&output.includes("https://wa.me/"),"Comprueba el canal de sugerencias");
const sha = process.env.VERCEL_GIT_COMMIT_SHA;
if (sha) assert(output.includes("2.0-" + sha.slice(0, 8)), "Revisión incorrecta");
console.log("Vista web verificada. Cámara y recuerdos disponibles, sin servicios del equipo local.");

import { test } from "node:test";
import assert from "node:assert/strict";
import * as r from "../src/engine/repVisits.ts";
import { buildReport, jpegSize, reportText, textWidth, wrapText } from "../src/engine/repReport.ts";
const place = { experienceId: "CAF-0001", title: "Bicho", openingHours: "08:00-21:00" };

test("solo se activa con todo completo, y borrar un dato lo desactiva", () => {
  let v = r.newVisit(place);
  assert.deepEqual(r.missingToActivate(v), ["una foto", "permiso para usar la foto", "dirección", "si abre feriados", "quién autoriza", "plan"]);
  v = r.patchVisit(v, { photos: ["a"], consent: true, plan: "free", form: { ...v.form, address: "Jr. Puno 1", holidays: "Sí", contact: "Ana, dueña" } });
  assert.deepEqual(r.missingToActivate(v), []);
  v = r.patchVisit(r.patchVisit(v, { activatedAt: "x" }), { sentAt: "y" });
  assert.equal(v.sentAt, "y"); assert.equal(v.activatedAt, "x");
  assert.equal(r.patchVisit(v, { next: "llamar" }).sentAt, "");
  assert.equal(r.patchVisit(v, { consent: false }).activatedAt, "");
  assert.equal(r.missingToActivate({ ...v, form: { ...v.form, whatsapp: "123" } }).length, 1);
});
test("las ventas y lo cobrado se cuentan por separado", () => {
  const sale = r.patchVisit(r.newVisit(place), { status: "closed", plan: "p161" });
  assert.equal(r.isSale(sale), true); assert.equal(r.isSale({ ...sale, plan: "free" }), false);
  const paid = r.patchVisit(sale, { paidAt: "2026-12-28T15:00:00Z", paidAmount: 161, payMethod: "Yape", payRef: "99" });
  assert.deepEqual(r.repStats(["a", "b", "c"], { a: sale, b: paid }), { total: 3, visited: 2, interested: 0, closed: 2, sold: 322, paid: 161, rate: 100, active: 0 });
  assert.match(r.visitText(place, paid, "Chris"), /Pago: S\/ 161 por Yape, operación 99/);
  assert.match(r.visitText(place, sale, "Chris"), /Pago: sin confirmar/);
});
test("link de pago seguro, WhatsApp peruano y recorrido continuo", () => {
  assert.equal(r.cleanPayLink("https://pago.pe/abc"), "https://pago.pe/abc");
  for (const bad of ["http://pago.pe", "javascript:alert(1)", "https://a@b.pe", "hola"]) assert.equal(r.cleanPayLink(bad), "");
  assert.equal(r.peruWhatsapp("+51 948 374 174"), "51948374174"); assert.equal(r.peruWhatsapp("948374174"), "51948374174"); assert.equal(r.peruWhatsapp("064 123456"), "");
  const a = r.extendTrack([], [-12.0686, -75.2103], 10, true); assert.equal(a.length, 1);
  assert.equal(r.extendTrack(a, [-12.06861, -75.2103], 10, false).length, 1);
  assert.equal(r.extendTrack(a, [-12.0706, -75.2103], 100, false).length, 1);
  assert.equal(r.extendTrack(a, [-12.0706, -75.2103], 100, true).length, 2);
});
test("una parada nueva entra antes de la siguiente y exige tipo, GPS y RUC válido", () => {
  assert.deepEqual(r.withExtras(["a", "b", "c"], [{ id: "NUEVO-1", before: "b" }, { id: "NUEVO-2", before: "" }]), ["a", "NUEVO-1", "b", "c", "NUEVO-2"]);
  let v = r.newVisit({ experienceId: "NUEVO-1", title: "" });
  assert.ok(r.missingToActivate(v).includes("ubicación GPS") && r.missingToActivate(v).includes("tipo de local"));
  v = r.patchVisit(v, { gps: { lat: -12.0686, lng: -75.2103, accuracy: 9 }, form: { ...v.form, name: "Doña Rosa", type: "Restaurante", ruc: "123" } });
  assert.ok(!r.missingToActivate(v).includes("ubicación GPS")); assert.ok(r.missingToActivate(v).includes("un RUC válido (11 cifras)"));
  const text = r.visitText({ experienceId: "NUEVO-1", title: "Doña Rosa" }, v, "Chris");
  assert.match(text, /Código: NUEVO/); assert.match(text, /Ubicación GPS: -12\.068600, -75\.210300 \(±9 m\)/);
});
test("una visita guardada con la versión anterior se conserva", () => {
  const old = { "CAF-0001": { status: "closed", plan: "p161", photos: ["x"], form: { name: "Bicho", contact: "Ana" } } };
  globalThis.localStorage = { getItem: () => JSON.stringify(old), setItem() {} };
  const v = r.loadVisits()["CAF-0001"];
  assert.equal(v.status, "closed"); assert.equal(v.form.contact, "Ana"); assert.equal(v.form.ruc, ""); assert.equal(v.gps, null); assert.equal(v.isNew, false);
});
test("el imán de clientes lleva la misma frase, fecha obligatoria y sale en la ficha", () => {
  const v = r.newVisit(place), form = { ...v.form, promo: "Postre de cortesía", promoTerms: "Uno por mesa." };
  assert.equal(r.promoDetail(form), "Di que vienes de I·GUIDE. Uno por mesa.");
  assert.ok(r.missingToActivate({ ...v, form }).includes("hasta cuándo vale la promoción"));
  const dated = { ...v, form: { ...form, promoUntil: "2027-01-27" } };
  assert.ok(!r.missingToActivate(dated).includes("hasta cuándo vale la promoción"));
  assert.match(r.visitText(place, dated, "Chris"), /Promoción: Postre de cortesía\. Di que vienes de I·GUIDE\. Uno por mesa\. Válida hasta 2027-01-27/);
  assert.equal(r.limaDate(1, Date.parse("2026-12-29T03:00:00Z")), "2026-12-29");
  assert.ok(r.promoIdeas("Café").length && r.promoIdeas("museum").length);
});
test("informe en PDF con fotos, tildes y posiciones correctas", async () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 90, 0, 160, 1, 1, 0x11, 0, 0xff, 0xd9]);
  assert.deepEqual(jpegSize(jpg), { width: 160, height: 90 }); assert.equal(jpegSize(new Uint8Array([1, 2, 3])), null);
  assert.equal(reportText("Café 😀 S/ 161\nñandú"), "Café S/ 161 ñandú");
  assert.ok(wrapText("x".repeat(300) + " fin", 11, 200).every(line => textWidth(line, 11) <= 200));
  const item = { title: "Bicho (café)", result: "Interesado", rows: [["Dirección", ""], ["WhatsApp", "51948374174"]], missing: ["dirección"], photos: [{ bytes: jpg, width: 160, height: 90 }], lostPhotos: 0 };
  const blob = buildReport({ title: "Informe", subtitle: "Chris", stats: [["Visitados", "1 de 1"]], items: [item, { ...item, photos: [] }] });
  const raw = Buffer.from(await blob.arrayBuffer()).toString("latin1");
  assert.ok(raw.startsWith("%PDF-1.4")); assert.match(raw, /Bicho \\\(caf\\351\\\)/); assert.equal(raw.split("/DCTDecode").length - 1, 1);
  const start = Number(raw.match(/startxref\n(\d+)/)[1]); assert.ok(raw.startsWith("xref", start));
  [...raw.slice(start).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(raw.startsWith(`${i + 1} 0 obj`, Number(m[1]))));
});

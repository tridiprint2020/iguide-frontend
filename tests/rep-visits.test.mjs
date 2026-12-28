import { test } from "node:test";
import assert from "node:assert/strict";
import * as r from "../src/engine/repVisits.ts";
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
  assert.match(r.dayText([place], { "CAF-0001": paid }, "Chris"), /Bicho: Cerrado \(S\/ 161, pagado\)/);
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

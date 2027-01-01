import test from "node:test";
import assert from "node:assert/strict";
import { keepGuardianPhoto, loadGuardianPhotos, removeGuardianPhoto } from "../src/engine/guardianAlbum.ts";

function setup({ full = false } = {}) {
  const data = new Map(), blobs = new Set(); let n = 0;
  globalThis.localStorage = { getItem: k => data.get(k) ?? null, removeItem: k => data.delete(k),
    setItem: (k, v) => { if (full) throw Error("quota"); data.set(k, v); } };
  return { data, blobs, files: { store: async () => { const r = "foto-" + ++n; blobs.add(r); return r; }, remove: async r => { blobs.delete(r); } } };
}

test("la foto libre entra a «Mis fotos» sin crear misiones ni visitas", async () => {
  const { data, files } = setup();
  await keepGuardianPhoto({}, "atoq", undefined, files);
  await keepGuardianPhoto({}, "atoq", undefined, files);
  assert.equal(loadGuardianPhotos().length, 2);
  assert.deepEqual([...data.keys()], ["iguide_guardian_photos"]);
});
test("corregir la figura reemplaza la foto y no deja copias", async () => {
  const { blobs, files } = setup();
  const first = await keepGuardianPhoto({}, "atoq", undefined, files);
  await keepGuardianPhoto({}, "atoq", first, files);
  assert.equal(loadGuardianPhotos().length, 1);
  assert.deepEqual([...blobs], ["foto-2"]);
});
test("borrar quita la foto y su archivo; sin espacio no queda archivo suelto", async () => {
  const a = setup();
  await removeGuardianPhoto(await keepGuardianPhoto({}, "atoq", undefined, a.files), a.files);
  assert.equal(loadGuardianPhotos().length, 0); assert.equal(a.blobs.size, 0);
  const b = setup({ full: true });
  await assert.rejects(keepGuardianPhoto({}, "atoq", undefined, b.files)); assert.equal(b.blobs.size, 0);
});
test("datos dañados no rompen el álbum", () => {
  const { data } = setup(); data.set("iguide_guardian_photos", "{mal"); assert.deepEqual(loadGuardianPhotos(), []);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { loadProfilePhoto, saveProfilePhoto, squareCrop } from "../src/engine/profilePhoto.ts";

const photo = "data:image/jpeg;base64,AAAA";

test("la foto de perfil se guarda, se cambia y se quita", () => {
  const box = new Map();
  globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) };
  assert.equal(loadProfilePhoto(), null);
  assert.ok(saveProfilePhoto(photo));
  assert.equal(loadProfilePhoto(), photo);
  assert.ok(saveProfilePhoto(null));
  assert.equal(loadProfilePhoto(), null);
  box.set("iguide.fotoPerfil", "javascript:alert(1)");
  assert.equal(loadProfilePhoto(), null, "un dato ajeno no se muestra");
});

test("sin espacio en el teléfono, avisa en vez de fallar", () => {
  globalThis.localStorage = { getItem() { throw new Error("x"); }, setItem() { throw new Error("lleno"); }, removeItem() {} };
  assert.equal(saveProfilePhoto(photo), false);
  assert.equal(loadProfilePhoto(), null);
});

test("el recorte es cuadrado y queda dentro de la foto", () => {
  for (const [w, h] of [[4000, 3000], [3000, 4000], [500, 500], [10, 9000]]) {
    const { side, x, y } = squareCrop(w, h);
    assert.equal(side, Math.min(w, h));
    assert.ok(x >= 0 && y >= 0 && x + side <= w && y + side <= h);
  }
});

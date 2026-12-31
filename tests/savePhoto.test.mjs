import test from "node:test";
import assert from "node:assert/strict";
import { saveWay } from "../src/engine/savePhoto.ts";

const honor = "Mozilla/5.0 (Linux; Android 14; HONOR X8b) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

test("Android en Chrome y computadora: descarga directa", () => {
  assert.equal(saveWay(honor, 5, true), "download");
  assert.equal(saveWay(mac, 0, true), "download");
});
test("iPhone y iPad: menú Compartir, donde está «Guardar imagen»", () => {
  assert.equal(saveWay(iphone, 5, true), "share");
  assert.equal(saveWay(mac, 5, true), "share");
});
test("dentro de Instagram o Facebook nunca se anuncia una descarga que no ocurre", () => {
  assert.equal(saveWay(honor + " Instagram 300.0", 5, false), "blocked");
  assert.equal(saveWay(honor.replace("HONOR X8b)", "HONOR X8b; wv)"), 5, false), "blocked");
  assert.equal(saveWay(honor + " [FB_IAB/FB4A;FBAV/400]", 5, true), "share");
});

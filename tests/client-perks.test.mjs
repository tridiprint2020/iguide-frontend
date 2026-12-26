import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as perks from "../src/engine/clientPerks.ts";

const place = (extra = {}) => ({ title: "Café & Té", listingStatus: "sponsored", whatsapp: "51900000000", ...extra });

test("el botón de WhatsApp es solo para clientes y aliados, con un número válido", () => {
  assert.equal(perks.whatsappLink(place(), "Hola, vi Café & Té"), "https://wa.me/51900000000?text=Hola%2C%20vi%20Caf%C3%A9%20%26%20T%C3%A9");
  assert.ok(perks.whatsappLink(place({ listingStatus: "pilot_partner" }), "Hola"));
  for (const bad of [{ listingStatus: "editorial" }, { listingStatus: undefined }, { listingStatus: "access_point" }, { whatsapp: undefined }, { whatsapp: "+51 900" }])
    assert.equal(perks.whatsappLink(place(bad), "Hola"), null);
});

test("Hospes y los recomendadores no miran quién paga", () => {
  const files = readdirSync("src/engine").filter(f => /hospes|recommend|itinerary|outings/i.test(f) && f.endsWith(".ts"));
  assert.ok(files.length > 3);
  for (const file of files) assert.doesNotMatch(readFileSync("src/engine/" + file, "utf8"), /listingStatus|clientPerks|sponsored/, file);
});

test("la galería llega a 5 fotos con la portada y no repite", () => {
  const gallery = ["a", "b", "b", "portada", "c", "d", "e", ""];
  assert.deepEqual(perks.extraPhotos({ listingStatus: "sponsored", coverImage: "portada", gallery }), ["a", "b", "c", "d"]);
  assert.deepEqual(perks.extraPhotos({ listingStatus: "editorial", coverImage: "portada", gallery }), []);
  assert.deepEqual(perks.extraPhotos({ listingStatus: "sponsored", coverImage: "", gallery }), []);
});

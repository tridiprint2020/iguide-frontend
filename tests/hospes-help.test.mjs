import assert from "node:assert/strict";
import { test } from "node:test";
import { findHospesHelp } from "../src/engine/hospesHelp.ts";
import en from "../src/i18n/en.ts";

test("Hospes: preguntas en español, sin depender de tildes ni mayúsculas", () => {
  for (const [query, id] of [
    ["¿Por qué me recomiendas este lugar?", "suggestions"],
    ["Mi UBICACION no aparece", "gps"],
    ["¿Dónde cambio a taxi?", "transport"],
    ["como empiezo una mision", "mission"],
    ["¿Qué pasa si llueve?", "weather"],
    ["No puedo quitar una reacción de favoritos", "favorites"],
    ["¿Puedo reservar una mesa?", "booking"],
  ]) {
    assert.equal(findHospesHelp(query)[0]?.id, id, query);
  }
});

test("Hospes: preguntas en inglés y palabras clave de uso común", () => {
  for (const [query, id] of [
    ["How do I share my itinerary?", "sharing"],
    ["Why did you recommend this place?", "suggestions"],
    ["Location permission", "gps"],
    ["Walk or taxi?", "transport"],
    ["It might rain", "weather"],
    ["WhatsApp", "sharing"],
    ["Book a table", "booking"],
    ["GPS", "gps"],
  ]) {
    assert.equal(findHospesHelp(query)[0]?.id, id, query);
  }
});

test("Hospes: sin coincidencias no inventa una respuesta; limpiar restaura la lista", () => {
  for (const query of ["¿Dónde cambio dólares?", "!!!", "  ¿cómo? ", "wifi", "xyz123"]) {
    assert.deepEqual(findHospesHelp(query), [], query);
  }
  const topics = findHospesHelp("  ");
  assert.ok(topics.length >= 8);
  assert.equal(new Set(topics.map((item) => item.id)).size, topics.length);
  assert.deepEqual(findHospesHelp(""), topics);
});

test("Hospes: cada pregunta y respuesta tiene versión en inglés", () => {
  for (const { question, answer } of findHospesHelp("")) {
    for (const text of [question, answer]) {
      assert.ok(en[text]?.trim(), text);
      assert.notEqual(en[text], text);
    }
  }
});

import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, nextResolve) {
    try {
      return await nextResolve(specifier, context);
    } catch (error) {
      if (error.code === "ERR_MODULE_NOT_FOUND" &&
          specifier.startsWith(".") && !/\\.(ts|tsx|mjs|js)$/.test(specifier)) {
        return nextResolve(specifier + ".ts", context);
      }
      throw error;
    }
  }
`));

const { pickWalkStory } = await import("../src/engine/walkStories.ts");

const here = { latitude: -12.0680, longitude: -75.2100, accuracyMeters: 5 };
const R = 111320;
function at(bearing, meters, id, title = id) {
  const b = bearing * Math.PI / 180;
  return { experienceId: id, title,
    latitude: here.latitude + meters * Math.cos(b) / R,
    longitude: here.longitude + meters * Math.sin(b) / (R * Math.cos(here.latitude * Math.PI / 180)) };
}
const base = { here, courseDegrees: 240, shownIds: new Set(), targetId: null, lastShownAtMs: null, nowMs: 100_000 };

test("anuncia el lugar recomendado más afín que esté cerca y delante", () => {
  const story = pickWalkStory({ ...base, candidates: [at(240, 90, "lejos"), at(250, 25, "cafe"), at(230, 15, "otro")] });
  assert.equal(story.place.experienceId, "cafe");
  assert.equal(story.side, "ahead");
});

test("no anuncia lo que quedó detrás", () => {
  assert.equal(pickWalkStory({ ...base, candidates: [at(60, 20, "atras")] }), null);
});

test("indica el lado", () => {
  assert.equal(pickWalkStory({ ...base, candidates: [at(180, 20, "izq")] }).side, "left");
  assert.equal(pickWalkStory({ ...base, candidates: [at(300, 20, "der")] }).side, "right");
});

test("no repite, no anuncia el destino y respeta la pausa", () => {
  const c = [at(240, 20, "bicho"), at(240, 25, "visto"), at(240, 30, "nuevo")];
  assert.equal(pickWalkStory({ ...base, candidates: c, targetId: "bicho", shownIds: new Set(["visto"]) }).place.experienceId, "nuevo");
  assert.equal(pickWalkStory({ ...base, candidates: c, lastShownAtMs: 80_000 }), null);
  assert.ok(pickWalkStory({ ...base, candidates: c, lastShownAtMs: 50_000 }));
});

test("con GPS malo calla", () => {
  assert.equal(pickWalkStory({ ...base, here: { ...here, accuracyMeters: 60 }, candidates: [at(240, 20, "x")] }), null);
});

test("sin rumbo todavía, anuncia lo cercano sin lado", () => {
  const story = pickWalkStory({ ...base, courseDegrees: null, candidates: [at(60, 20, "x")] });
  assert.equal(story.side, null);
});

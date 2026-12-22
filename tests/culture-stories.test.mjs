import assert from "node:assert/strict";
import test from "node:test";
import { cultureStories, findCultureStory } from "../src/data/cultureStories.ts";

test("cada historia de cultura divertida es corta, tiene fuentes y su efecto cae dentro", () => {
  const ids = new Set();
  for (const story of cultureStories) {
    assert.match(story.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(story.id)); ids.add(story.id);
    assert.ok(story.bubbles.length >= 2 && story.bubbles.length <= 5);
    assert.ok(story.bubbles.every(b => b.length <= 160), "burbujas cortas");
    assert.ok(story.effectAt >= 0 && story.effectAt < story.bubbles.length);
    assert.ok(story.sources.length > 0, "datos con fuente");
  }
  assert.equal(findCultureStory("ramon-castilla")?.title, "Ramón Castilla");
  assert.equal(findCultureStory("no-existe"), null);
  assert.ok(findCultureStory("ramon-castilla").bubbles.some(b => b.includes("3 de diciembre de 1854")));
});

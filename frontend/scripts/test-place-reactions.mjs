import assert from "node:assert/strict";
import { test } from "node:test";
import { getFavorite, getFavoriteReactions, togglePlaceReaction, saveUserProfile, loadUserProfile } from "../src/data/user.ts";

test("cada reacción se quita por separado y las marcas antiguas siguen editables", () => {
  const values = new Map();
  Object.defineProperty(globalThis, "window", { configurable: true, value: new EventTarget() });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)
  } });
  const K = "HOT-0103", W = "HOT-0101";
  saveUserProfile({ ...loadUserProfile(), favorites: [{experienceId:K, reaction:"loved", createdAt:7, updatedAt:7}] });
  const active = id => getFavoriteReactions(getFavorite(id));
  togglePlaceReaction(K,"recommended"); togglePlaceReaction(K,"must_try"); togglePlaceReaction(W,"recommended");
  assert.deepEqual(active(K),["loved","recommended","must_try"]);
  togglePlaceReaction(K,"recommended"); assert.deepEqual(active(K),["loved","must_try"]);
  togglePlaceReaction(K,"loved"); togglePlaceReaction(K,"must_try");
  assert.deepEqual(active(K),["saved"]); assert.deepEqual(active(W),["recommended"]); assert.equal(getFavorite(K).createdAt,7);
});

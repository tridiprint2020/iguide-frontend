import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("amigos por QR: ida y vuelta, sin duplicar y sin creer cualquier código", async () => {
  const saved = new Map(), before = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) } });
  const vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const f = await vite.ssrLoadModule("/src/engine/friends.ts");
    const id = f.myFriendId();
    assert.match(id, /^[a-z0-9]{8}$/); assert.equal(f.myFriendId(), id);
    const url = new URL(f.friendUrl("https://iguide.pe/", id, "José  Ñahui 🦊", 350));
    assert.equal(url.pathname, "/amigos"); assert.equal(url.search, "", "el nombre va tras #, no llega al servidor");
    assert.deepEqual(f.readFriendHash(url.hash, 5), { id, name: "José Ñahui 🦊", xp: 350, seenAt: 5 });
    const withTier = new URL(f.friendUrl("https://iguide.pe", id, "Ana", 2600, 4));
    assert.deepEqual(f.readFriendHash(withTier.hash, 5), { id, name: "Ana", xp: 2600, seenAt: 5, tier: 4 });
    assert.equal(f.readFriendHash("#abcdefgh.5-9.Ana"), null, "nivel inexistente");
    for (const bad of ["", "#", "#abc", "#abcdefgh.-1.Ana", "#abcdefgh.5.", "#abcdefgh.5.%E0%A4%A", "#../../x.1.Ana", "#abcdefgh.99999999.Ana"]) assert.equal(f.readFriendHash(bad), null, bad);
    assert.equal(f.readFriendHash("#abcdefgh.5." + encodeURIComponent("<b>" + "x".repeat(60))).name.length, 24);
    assert.ok(f.addFriend({ id: "abcdefgh", name: "Ana", xp: 5, seenAt: 1 })); f.addFriend({ id: "abcdefgh", name: "Ana", xp: 200, seenAt: 2 });
    assert.deepEqual(f.loadFriends().map(x => x.xp), [200]);
    f.removeFriend("abcdefgh"); assert.deepEqual(f.loadFriends(), []);
    saved.set("iguide.friends", "roto"); assert.deepEqual(f.loadFriends(), []);
  } finally { await vite.close(); if (before) Object.defineProperty(globalThis, "localStorage", { configurable: true, value: before }); }
});

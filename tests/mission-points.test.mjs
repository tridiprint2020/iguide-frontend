import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("escala de puntos: cada misión vale según su esfuerzo y los niveles piden variedad", async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.document ??= { documentElement: {}, querySelector: () => null, addEventListener() {} };
  const vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { getMissionPoints, missionProgress } = await vite.ssrLoadModule("/src/engine/missionPoints.ts");
    const { catalog } = await vite.ssrLoadModule("/src/data/catalog/index.ts");
    const { stampRoutes } = await vite.ssrLoadModule("/src/data/stampRoutes.ts");
    const { getAllLocalityTiers } = await vite.ssrLoadModule("/src/engine/localityIndexEngine.ts");
    const by = id => catalog.find(p => p.experienceId === id), points = id => getMissionPoints(by(id));
    for (const [id, xp] of [["CAF-0001", 50], ["RES-0002", 50], ["RES-0011", 100], ["HOT-0101", 0], ["MUS-0001", 100], ["CRA-0001", 100], ["EXP-0003", 100], ["EXP-0001", 200], ["EXP-0005", 200], ["FRT-0001", 200], ["FES-0001", 200], ["EXP-0013", 200], ["EXP-0002", 500], ["EXP-0009", 500]])
      assert.equal(points(id), xp, id);
    assert.deepEqual(missionProgress(catalog, ["HOT-0101", "CAF-0001"]), { visited: 1, total: catalog.filter(p => p.isActive !== false && p.type !== "hotel").length });
    // Pagar no compra puntos.
    assert.equal(getMissionPoints({ ...by("RES-0002"), listingStatus: "sponsored" }), 50);
    for (const route of stampRoutes.filter(r => r.missionXp)) assert.equal(getMissionPoints(catalog.find(p => p.slug === route.experienceSlug)), route.missionXp);
    const sum = list => list.reduce((t, p) => t + getMissionPoints(p), 0);
    const tiers = Object.fromEntries(getAllLocalityTiers().map(t => [t.id, t.minimumXp]));
    const eating = catalog.filter(p => ["restaurant", "cafe", "bar", "nightclub"].includes(p.type));
    const culture = catalog.filter(p => !eating.includes(p) && p.type !== "hotel");
    assert.ok(sum(culture) / culture.length >= 2 * sum(eating) / eating.length, "la cultura y el campo valen al menos el doble");
    assert.ok(sum(catalog.filter(p => p.type !== "festival" && p.experienceId !== "EXP-0002")) >= tiers.honorary, "alcanzable sin fiestas ni nevado");
  } finally { await vite.close(); }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Localómetro automático: se ajusta solo con 10, 50 o 1000 lugares y nunca baja", async () => {
  const saved = new Map(), before = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) } });
  globalThis.document ??= { documentElement: {}, querySelector: () => null, addEventListener() {} };
  const oldWindow = globalThis.window; globalThis.window = new EventTarget();
  const vite = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { catalog } = await vite.ssrLoadModule("/src/data/catalog/index.ts");
    const { getMissionPoints } = await vite.ssrLoadModule("/src/engine/missionPoints.ts");
    const { getAllLocalityTiers, getLocalityProgress, localityWorlds } = await vite.ssrLoadModule("/src/engine/localityIndexEngine.ts");
    const { localityGoals, pointsToward } = await vite.ssrLoadModule("/src/engine/localityTiers.ts");
    const user = await vite.ssrLoadModule("/src/data/user.ts");
    const missions = catalog.filter(p => p.isActive !== false && getMissionPoints(p) > 0);
    const eating = missions.filter(p => ["restaurant", "cafe", "bar", "nightclub", "food_route"].includes(p.type));
    const other = missions.filter(p => !eating.includes(p));
    const make = n => Array.from({ length: n }, (_, i) => ({ ...missions[i % missions.length], experienceId: `SIM-${i}`, slug: `sim-${i}` }));
    const visit = (places, seen, extra = {}) => getLocalityProgress({ experience: localityWorlds(seen).table + localityWorlds(seen).discovery, visitedExperiences: seen.map(p => p.experienceId), ...extra }, places);
    const mixed = list => { const e = list.filter(p => ["restaurant", "cafe", "bar", "nightclub", "food_route"].includes(p.type)), o = list.filter(p => !e.includes(p)); return list.map((_, i) => [e[i], o[i]]).flat().filter(Boolean); };
    const needed = places => { const order = mixed(places); return order.findIndex((_, i) => visit(places, order.slice(0, i + 1)).currentTier.id === "honorary") + 1; };

    const report = {};
    for (const n of [3, 10, 25, missions.length, 200, 1000]) {
      const places = n === missions.length ? missions : make(n), tiers = getAllLocalityTiers(places).map(t => t.minimumXp);
      const world = localityWorlds(places), total = world.table + world.discovery;
      assert.ok(tiers.every((t, i) => !i || t >= tiers[i - 1]) && tiers[4] <= total, `${n}: metas en orden y alcanzables`);
      assert.equal(visit(places, places).currentTier.id, "honorary", `${n}: quien visita todo llega`);
      assert.equal(visit(places, []).currentTier.id, "visitor");
      report[n] = { total, metas: tiers.slice(1).join("/"), visitas: needed(places) };
    }
    assert.deepEqual(getAllLocalityTiers(make(1000)).map(t => t.minimumXp), getAllLocalityTiers(make(5000)).map(t => t.minimumXp), "el tope no crece");
    assert.ok(Math.abs(report[200].visitas - report[1000].visitas) <= 5, "mil lugares cuestan como doscientos");

    // Un solo mundo no basta para ser Local de corazón.
    const big = make(1000), e = big.filter(p => eating.some(x => x.type === p.type)), o = big.filter(p => !e.includes(p));
    assert.notEqual(visit(big, e).currentTier.id, "honorary"); assert.notEqual(visit(big, o).currentTier.id, "honorary");
    assert.equal(visit(missions, other).currentTier.id, "explorer", "los niveles bajos no piden variedad"); assert.ok(visit(missions, other).missing.table > 0);
    assert.equal(visit(e, e).currentTier.id, "honorary", "un lugar sin cultura no exige lo que no existe");
    assert.deepEqual(localityGoals({ table: 0, discovery: 0 }).map(g => g.points), [0, 0, 0, 0, 0]);
    assert.equal(getLocalityProgress({ experience: 0 }, []).currentTier.id, "visitor");
    const goal = localityGoals({ table: 100, discovery: 900 })[4]; assert.equal(pointsToward(goal, { table: 0, discovery: 900 }), goal.points - goal.needs.table);

    // El nivel ganado se conserva aunque la app crezca.
    const few = make(10), done = visit(few, few).tierIndex;
    assert.equal(done, 4); assert.equal(visit(big, few).currentTier.id !== "honorary", true); assert.equal(visit(big, few, { localityTier: done }).currentTier.id, "honorary");
    assert.equal(visit(big, big.slice(0, 5)).tierProgressPercent <= 99, true);

    // Perfiles guardados antes del cambio, y perfiles nuevos.
    assert.equal(user.loadUserProfile().localityTier, 0);
    const key = (user.saveUserProfile({ ...user.loadUserProfile(), experience: 2600 }), [...saved.keys()].find(k => saved.get(k).includes("2600")));
    assert.equal(user.loadUserProfile().localityTier, 0, "un perfil nuevo no usa la escala vieja");
    const old = JSON.parse(saved.get(key)); delete old.localityTier;
    for (const [xp, tier] of [[0, 0], [199, 0], [200, 1], [600, 2], [1500, 3], [2499, 3], [2500, 4]]) { saved.set(key, JSON.stringify({ ...old, experience: xp })); assert.equal(user.loadUserProfile().localityTier, tier, String(xp)); }
    user.rememberLocalityTier(1); assert.equal(user.loadUserProfile().localityTier, 4, "nunca baja");
  } finally { await vite.close(); globalThis.window = oldWindow; if (before) Object.defineProperty(globalThis, "localStorage", { configurable: true, value: before }); }
});

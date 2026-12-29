import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCode, handle, newCode, sha256 } from "../supabase/functions/rep/logic.ts";

function memory() {
  const m = { keys: new Map(), people: [], visits: [], photos: [], logs: [], files: new Map(), t: 0 }, id = () => crypto.randomUUID();
  const at = (p, l) => m.visits.find(v => v.person_id === p && v.local_id === l) ?? null;
  return Object.assign(m, { store: {
    claimInvite: async h => { const k = m.keys.get(h); if (!k || k.kind !== "invite" || k.used || Date.parse(k.exp) < Date.now()) return null; k.used = true; return k.person; },
    deviceOwner: async h => { const k = m.keys.get(h); return k?.kind === "device" ? k.person : null; },
    addKey: async (h, person, kind, exp) => { m.keys.set(h, { person, kind, exp }); }, dropKeys: async p => { for (const [h, k] of m.keys) if (k.person === p) m.keys.delete(h); },
    person: async i => m.people.find(p => p.id === i) ?? null, people: async () => m.people, addPerson: async (name, role) => { const p = { id: id(), name, role, active: true }; m.people.push(p); return p; }, deactivate: async i => { m.people.find(p => p.id === i).active = false; },
    visit: async (p, l) => structuredClone(at(p, l)), visits: async p => m.visits.filter(v => !p || v.person_id === p), putVisit: async v => { m.visits = m.visits.filter(x => x !== at(v.person_id, v.local_id)); m.visits.push({ ...v, updated_at: String(++m.t) }); },
    decide: async (p, l, state, reason) => { Object.assign(at(p, l), { state, reason }); },
    photos: async (p, l) => m.photos.filter(x => (!p || x.person_id === p) && (!l || x.local_id === l)).map(x => ({ ...x })), photo: async i => m.photos.find(x => x.id === i) ?? null,
    addPhoto: async (p, b) => { m.files.set(p.path, b); m.photos.push({ ...p, id: id(), state: "review", reason: "", removed: false }); }, setPhoto: async (i, patch) => { Object.assign(m.photos.find(x => x.id === i), patch); },
    sign: async paths => Object.fromEntries(paths.map(p => [p, "https://firma/" + p])), log: async e => { m.logs.push(e); },
  } });
}
const jpg = new Uint8Array(200); jpg.set([0xff, 0xd8]);
async function setup() {
  const m = memory(), admin = await m.store.addPerson("Chris", "admin");
  await m.store.addKey(await sha256("ABCDEFGHJKMN"), admin.id, "invite", new Date(Date.now() + 1000).toISOString());
  const call = async (a, body, token, extra = "") => { const r = await handle(new Request(`https://x/rep?a=${a}${extra}`, { method: "POST", headers: token ? { "x-iguide-rep": token } : {}, body: body instanceof Uint8Array ? body : JSON.stringify(body ?? {}) }), m.store); return { status: r.status, ...(await r.json()) }; };
  const chief = (await call("claim", { code: "abcd-efgh-jkmn" })).token;
  return { m, call, chief };
}
test("código de un solo uso y puerta cerrada sin llave", async () => {
  const { m, call, chief } = await setup();
  assert.equal(chief.length, 36); assert.ok(![...m.keys.keys()].includes(chief), "la llave no se guarda en claro");
  assert.equal((await call("claim", { code: "ABCDEFGHJKMN" })).status, 403);
  for (const a of ["put", "mine", "list", "decide", "invite", "photo"]) assert.equal((await call(a, {})).status, 401);
  assert.equal((await call("list", {}, chief + "X")).status, 401);
  assert.match(newCode(), /^[A-HJKMNP-TV-Z2-9]{12}$/); assert.equal(cleanCode(" ab-cd 12 "), "ABCD12");
});
test("subir, revisar con motivo y volver a revisión al cambiar un dato", async () => {
  const { m, call, chief } = await setup();
  const inv = await call("invite", { name: "Ana" }, chief), ana = (await call("claim", { code: inv.code })).token;
  assert.equal((await call("list", {}, ana)).status, 403); assert.equal((await call("invite", { name: "Otro" }, ana)).status, 403);
  assert.equal((await call("photo", jpg, ana, "&local=CAF-0001&ref=f1")).status, 409, "la foto no entra sin ficha");
  const put = (data, photos = ["f1"]) => call("put", { id: "CAF-0001", title: "Bicho", data, photos }, ana);
  assert.deepEqual((await put({ b: 1, a: "x" })).have, []);
  assert.equal((await call("photo", jpg, ana, "&local=CAF-0001&ref=f1")).status, 200); assert.equal((await call("photo", jpg, ana, "&local=CAF-0001&ref=f1")).status, 200);
  assert.equal(m.photos.length, 1, "repetir no duplica"); assert.equal((await call("photo", new Uint8Array(200), ana, "&local=CAF-0001&ref=f2")).status, 400);
  let v = (await call("list", {}, chief)).visits[0]; assert.equal(v.rep, "Ana"); assert.match(v.photos[0].url, /^https:\/\/firma/);
  const decide = (state, reason, seen = v.updated_at) => call("decide", { person: v.person_id, local: v.local_id, state, reason, seen }, chief);
  assert.equal((await decide("fix", "")).status, 400); assert.equal((await decide("approved", "", "viejo")).status, 409); assert.equal((await decide("fix", "Foto movida")).status, 200);
  const mine = await call("mine", {}, ana); assert.deepEqual(mine.visits, [{ id: "CAF-0001", state: "fix", reason: "Foto movida" }]);
  assert.equal((await put({ a: "x", b: 1 })).state, "fix", "sin cambios no se pierde la decisión");
  assert.equal((await put({ a: "y", b: 1 })).state, "review"); assert.deepEqual(m.logs.at(-1).previous.data, { b: 1, a: "x" });
  await put({ a: "y", b: 1 }, []); assert.equal(m.photos[0].removed, true); assert.equal(m.files.size, 1, "quitar una foto no la borra del servidor");
  await put({ a: "y", b: 1 }); const photo = m.photos[0].id;
  assert.equal((await call("decide", { photo, state: "rejected" }, chief)).status, 400); assert.equal((await call("decide", { photo, state: "rejected", reason: "Hay un niño" }, chief)).status, 200);
  assert.equal((await call("mine", {}, ana)).photos[0].reason, "Hay un niño");
  assert.equal((await call("put", { id: "../x", data: {} }, ana)).status, 400);
  assert.equal((await call("revoke", { person: v.person_id }, chief)).status, 200); assert.equal((await call("mine", {}, ana)).status, 401);
});

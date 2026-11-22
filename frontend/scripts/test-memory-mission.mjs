import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

registerHooks({
  load(url, context, next) {
    // Vite imports static images as URLs; the Node tests need only those URLs.
    if (url.endsWith(".png")) return { format: "module", source: "export default " + JSON.stringify(url), shortCircuit: true };
    return next(url, context);
  },
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && context.parentURL?.includes("/src/")) {
      const url = new URL(specifier, context.parentURL);
      for (const suffix of [".ts", "/index.ts"]) {
        if (existsSync(fileURLToPath(url) + suffix)) return { url: url.href + suffix, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
});
const values = new Map();
const storage = {
  getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key), key: index => [...values.keys()][index] ?? null,
  get length() { return values.size; },
};
Object.assign(globalThis, { window: new EventTarget(), document: { documentElement: {} }, localStorage: storage });
const { catalog } = await import("../src/data/catalog/index.ts");
const { getArMissionPlacements, getArGeoPlacements } = await import("../src/engine/arGeoEngine.ts");
const { loadMemoryAlbum } = await import("../src/engine/memoryAlbum.ts");
const { MemoryCardEngine } = await import("../src/engine/memoryCardEngine.ts");
const { clearTrackingCache, saveTrack, loadTrack, updateMemoryPhoto, isTrackPhotoInUse } = await import("../src/engine/trackingEngine.ts");

const hotel = catalog.find(place => place.slug === "hotel-kiya");
const plaza = { latitude: -12.06805556, longitude: -75.21 };
const oldPhoto = "iguide-photo:old";
function track(id, time, photo = oldPhoto) {
  return { experienceId: hotel.experienceId, sessionId: id, startedAt: time, timeline: [
    { id: "start", type: "start", timestamp: time, lat: plaza.latitude, lng: plaza.longitude },
    { id: "picture", type: "memory", timestamp: time + 1, lat: plaza.latitude, lng: plaza.longitude, note: "Mi visita", photo },
  ] };
}
beforeEach(() => { values.clear(); clearTrackingCache(); });

test("en una plaza con varios lugares, el visor dibuja exclusivamente el hotel de la misión", () => {
  assert.ok(getArGeoPlacements(catalog, plaza, 180).length > 1);
  assert.deepEqual(getArMissionPlacements(hotel, plaza, 180).map(p => p.experience.title), ["Hotel Kiya"]);
  assert.deepEqual(getArMissionPlacements(null, plaza, 180), []);
  const second = catalog.find(place => place.slug === "la-serranita");
  assert.deepEqual(getArMissionPlacements(second, plaza, 180).map(p => p.experience.slug), ["la-serranita"]);
  assert.deepEqual(getArMissionPlacements({ ...hotel, latitude: NaN }, plaza, 180), []);
  assert.equal(getArMissionPlacements(hotel, { latitude: -12.06, longitude: -75.20 }, 0).length, 1);
});

test("editar el archivo conserva la sesión activa, las otras fotos y el momento de cada tarjeta", () => {
  saveTrack(track("anterior", 100)); saveTrack(track("actual", 200));
  const updated = updateMemoryPhoto(hotel.experienceId, "picture", "iguide-photo:new", { sessionId: "anterior", expectedPhoto: oldPhoto });
  assert.equal(updated.sessionId, "anterior");
  assert.equal(loadTrack(hotel.experienceId).sessionId, "actual");
  const album = loadMemoryAlbum([hotel]);
  assert.deepEqual(album.map(row => row.track.sessionId), ["actual", "anterior"]);
  assert.equal(new Set(album.map(row => row.key)).size, 2);
  for (const row of album) {
    const card = MemoryCardEngine.buildFromTimelineItem(row.experience, row.track, row.item);
    assert.equal(card.photo, row.track.sessionId === "actual" ? oldPhoto : "iguide-photo:new");
    assert.equal(card.note, "Mi visita");
  }
  assert.equal(isTrackPhotoInUse(oldPhoto), true);
  assert.equal(updateMemoryPhoto(hotel.experienceId, "picture", "wrong", { sessionId: "anterior", expectedPhoto: oldPhoto }), null);
});

test("el álbum recupera un recorrido antiguo y admite añadir foto a un recuerdo con solo nota", () => {
  const legacy = track("legacy", 100); delete legacy.timeline[1].photo; delete legacy.timeline[1].id;
  storage.setItem("iguide_track_" + hotel.experienceId, JSON.stringify(legacy));
  const [entry] = loadMemoryAlbum([hotel]);
  assert.equal(entry.track.sessionId, "legacy");
  assert.equal(entry.item.photo, undefined);
  assert.ok(entry.item.id);
  assert.ok(updateMemoryPhoto(hotel.experienceId, entry.item.id, "iguide-photo:first", { sessionId: "legacy", expectedPhoto: undefined }));
  assert.equal(loadMemoryAlbum([hotel])[0].item.photo, "iguide-photo:first");
});

test("si el almacén rechaza una edición, la foto anterior sigue accesible", () => {
  saveTrack(track("a", 10));
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("quota"); };
  try {
    assert.throws(() => updateMemoryPhoto(hotel.experienceId, "picture", "new", { sessionId: "a", expectedPhoto: oldPhoto }), /quota/);
  } finally { storage.setItem = write; }
  assert.equal(loadMemoryAlbum([hotel])[0].item.photo, oldPhoto);
});

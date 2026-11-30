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

const { getArCompassGuide } = await import("../src/engine/arCompassGuide.ts");
const { placeCode, placeForCode, getMemoryShareUrl, memoryShareCaption } = await import("../src/engine/memoryPlaceLink.ts");
const { createReviewService } = await import("../src/engine/travelerReviews.ts");

test("todos los lugares admiten enlace directo, incluido un recuerdo antiguo y Wanka Palace", () => {
  for (const place of catalog) assert.equal(placeForCode(placeCode(place.experienceId))?.experienceId, place.experienceId);
  const base = "https://piloto.example";
  assert.equal(getMemoryShareUrl(hotel, base), base + "/m/kiya/");
  assert.equal(getMemoryShareUrl({title:hotel.title, city:hotel.city},base), base + "/m/kiya/");
  assert.equal(getMemoryShareUrl({experienceId:"no-existe", title:hotel.title,city:hotel.city},base), null);
  assert.equal(memoryShareCaption(hotel,base), hotel.title + " · " + hotel.city + "\n" + base + "/m/kiya/");
  assert.equal(placeForCode("WANKA").slug,"hotel-wanka-palace");
});

test("un único GPS reciente permite orientar con brújula fresca aun sin 3D", () => {
  const fix = { coordinates:{latitude:0,longitude:0}, gpsMeasuredAtMs:9000, measuredAccuracyMeters:4, stableGpsSamples:1,
    headingDegrees:0, headingIsAbsolute:true, stableHeadingReady:true, orientationStale:false, orientationReceivedAtMs:9900, phase:"locating" };
  const north={latitude:0.001,longitude:0};
  assert.equal(getArCompassGuide(north,fix,10000).direction,"ahead");
  assert.equal(getArCompassGuide({latitude:0,longitude:0.001},fix,10000).direction,"right");
  assert.equal(getArCompassGuide({latitude:0,longitude:-0.001},fix,10000).direction,"left");
  assert.equal(getArCompassGuide(north,{...fix,headingIsAbsolute:false},10000).direction,"gps");
  assert.equal(getArCompassGuide(north,{...fix,orientationStale:true},10000).direction,"gps");
  assert.equal(getArCompassGuide(fix.coordinates,fix,10000).direction,"close");
  assert.equal(getArCompassGuide(north,fix,21000),null);
});

test("la lectura pública y la edición autenticada tienen permisos distintos", async () => {
  const calls = [];
  const api = createReviewService(async (path, options, token) => {
    calls.push({path,options,token});
    if (path.includes("/auth/v1/token")) return Response.json({ access_token:"test-session", expires_in:600 });
    if (path.endsWith("iguide_submit_review")) {
      if (JSON.parse(options.body).p_expected === "old") return Response.json({code:"40001"},{status:409});
      return Response.json("new-version");
    }
    if (path.endsWith("iguide_remove_review")) return Response.json(false);
    return Response.json([]);
  });
  await api.list("HOT-0103"); await api.totals("HOT-0103");
  assert.equal(calls.at(-1).token,undefined);
  const draft={stars:4,visited:false,alias:" A ",body:" Me interesa. "};
  await assert.rejects(api.save("HOT-0103",draft,null),/session/);
  await api.signIn("test@example.test","fixture");
  assert.equal(await api.save("HOT-0103",draft,null),"new-version");
  assert.equal(calls.at(-1).token,"test-session");
  assert.deepEqual(JSON.parse(calls.at(-1).options.body),{p_place_id:"HOT-0103",p_stars:4,p_visited:false,p_alias:"A",p_body:"Me interesa.",p_expected:null});
  await assert.rejects(api.save("HOT-0103",draft,"old"),/conflict/);
  await assert.rejects(api.remove("HOT-0103","old"),/conflict/);
  await api.signOut();
  assert.equal(api.signedIn(),false);
});

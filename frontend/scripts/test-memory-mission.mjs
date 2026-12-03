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

const { assessMissionArrival, getMissionArrivalPoint, isCurrentArrivalFix } = await import("../src/engine/missionArrival.ts");
const { certifyArrivalAtPosition, canCompleteJourney, completeTrack, addMemoryToTrack } = await import("../src/engine/trackingEngine.ts");
const { isArMemoryCardPhoto } = await import("../src/engine/memoryCardEngine.ts");
function readingNorthOfKiya(meters, accuracy, timestamp = Date.now()) {
  return { timestamp, coords: { latitude: hotel.arrivalLatitude + meters / 6371000 * 180 / Math.PI,
    longitude: hotel.arrivalLongitude, accuracy } };
}

test("llegada de Kiya: 30 y 21 m fuera, el borde de 20 m es inclusivo y la incertidumbre también cuenta", () => {
  const now = Date.now();
  saveTrack(track("llegada", now - 1000));
  for (const [meters, accuracy, reason] of [[36, 1, "distance"], [30, 2, "distance"], [20.1, 0, "distance"],
    [18, 5, "gps"], [0, 30, "gps"], [10, NaN, "gps"], [10, -1, "gps"]]) {
    const result = certifyArrivalAtPosition(hotel.experienceId, readingNorthOfKiya(meters, accuracy, now));
    assert.equal(result.reason, reason);
    assert.equal(canCompleteJourney(hotel.experienceId).success, false);
    assert.equal(completeTrack(hotel.experienceId), null);
  }
  assert.equal(certifyArrivalAtPosition(hotel.experienceId, readingNorthOfKiya(0, 1, now - 20_000)).reason, "gps");
  assert.equal(isCurrentArrivalFix(now + 1, now), false);
  const origin = { latitude: 0, longitude: 0 };
  const exactEdge = { latitude: 20 / 6371000 * 180 / Math.PI, longitude: 0 };
  assert.equal(assessMissionArrival(origin, exactEdge, 0), "inside");
  assert.equal(assessMissionArrival(hotel, readingNorthOfKiya(20, 0).coords, 0), "inside");
  assert.equal(assessMissionArrival(hotel, readingNorthOfKiya(20.001, 0).coords, 0), "distance");
  assert.equal(assessMissionArrival(hotel, hotel, 20), "inside");
  assert.equal(certifyArrivalAtPosition(hotel.experienceId, readingNorthOfKiya(15, 4, now)).success, true);
  assert.equal(canCompleteJourney(hotel.experienceId).success, true);
  assert.ok(completeTrack(hotel.experienceId).completedAt);
  assert.equal(loadTrack(hotel.experienceId).timeline.filter(item => item.type === "finish").length, 1);
});

test("el piloto usa la entrada registrada, incluso si un catálogo antiguo permitía más de 20 m", () => {
  const differentDoor = { ...hotel, latitude: plaza.latitude, longitude: plaza.longitude,
    manualCertificationRadiusMeters: 80, certificationRadiusMeters: 80 };
  assert.deepEqual(getMissionArrivalPoint(differentDoor), {latitude: hotel.arrivalLatitude, longitude: hotel.arrivalLongitude});
  assert.equal(assessMissionArrival(differentDoor, plaza, 1), "distance");
  assert.equal(assessMissionArrival(differentDoor, readingNorthOfKiya(25, 1).coords, 1), "distance");
  assert.equal(assessMissionArrival(differentDoor, hotel, 1), "inside");
});

test("llegada automática: un recuerdo a 36 m no certifica, un GPS preciso al acercarse sí", async () => {
  const { LocationTracker } = await import("../src/engine/locationTracker.ts");
  let feed;
  const geoBefore = Object.getOwnPropertyDescriptor(navigator, "geolocation");
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
    watchPosition(cb) { feed = cb; return 8; }, clearWatch() {}
  } });
  const { sensoryFeedbackEngine } = await import("../src/engine/sensoryFeedbackEngine.ts");
  sensoryFeedbackEngine.setEnabled(false);
  const tracker = new LocationTracker();
  try {
    saveTrack(track("auto", Date.now() - 1500));
    let successes = 0;
    tracker.start(hotel.experienceId, () => {}, () => { successes++; completeTrack(hotel.experienceId); });
    feed(readingNorthOfKiya(36, 3));
    addMemoryToTrack(hotel.experienceId, { lat: plaza.latitude, lng: plaza.longitude, photo: "foto", arCapture: true });
    feed(readingNorthOfKiya(29.9, 2)); feed(readingNorthOfKiya(18, 5)); feed(readingNorthOfKiya(0, 1, Date.now() - 15000));
    assert.equal(successes, 0);
    assert.ok(!loadTrack(hotel.experienceId).completedAt);
    feed(readingNorthOfKiya(14, 4)); feed(readingNorthOfKiya(12, 2));
    assert.equal(successes, 1);
    assert.ok(loadTrack(hotel.experienceId).completedAt);
  } finally {
    tracker.stop();
    if (geoBefore) Object.defineProperty(navigator, "geolocation", geoBefore); else delete navigator.geolocation;
  }
});

test("una llegada antigua sin precisión se puede volver a certificar sin duplicar el hito", () => {
  const unfinished = track("anterior", Date.now() - 15_000);
  unfinished.timeline.push({ id: "fin-viejo", type: "finish", lat: hotel.latitude, lng: hotel.longitude, timestamp: unfinished.startedAt + 5 });
  saveTrack(unfinished);
  assert.equal(canCompleteJourney(hotel.experienceId).success, false);
  assert.equal(certifyArrivalAtPosition(hotel.experienceId, readingNorthOfKiya(10, 3)).success, true);
  assert.deepEqual(loadTrack(hotel.experienceId).timeline.filter(item => item.type === "finish").map(item => item.id), ["fin-viejo"]);
});

test("el encabezado AR se aplica solo a la foto AR elegida y admite edición y sustitución", () => {
  saveTrack(track("tarjeta", 10));
  addMemoryToTrack(hotel.experienceId, { lat: hotel.latitude, lng: hotel.longitude, photo: "nueva", arCapture: true });
  const current = () => loadTrack(hotel.experienceId);
  const card = () => MemoryCardEngine.buildFromTimelineItem(hotel, current(), current().timeline.at(-1));
  assert.equal(isArMemoryCardPhoto(card()), true);
  assert.equal(isArMemoryCardPhoto(MemoryCardEngine.build(hotel, current(), { photo: oldPhoto })), false);
  const id = current().timeline.at(-1).id;
  updateMemoryPhoto(hotel.experienceId, id, "recortada", { sessionId: "tarjeta", expectedPhoto: "nueva" });
  assert.equal(isArMemoryCardPhoto(card()), true);
  updateMemoryPhoto(hotel.experienceId, id, "otra", { sessionId: "tarjeta", expectedPhoto: "recortada", replacesOriginal: true });
  assert.equal(isArMemoryCardPhoto(card()), false);
});

test("las dos partes del faro 3D nacen en la punta del pin y nunca bajan al caminar o al seleccionarlo", async () => {
  const { Box3 } = await import("three");
  const { createArPinModel, updateArPinModel, disposeArPinModel } = await import("../src/engine/arPinModelEngine.ts");
  const model = createArPinModel(hotel, "mission");
  try {
    for (const distance of [5, 36, 150]) {
      updateArPinModel(model, 4, false, true, distance);
      for (const mesh of [model.missionBeacon.beam, model.missionBeacon.core]) {
        const box = new Box3().setFromObject(mesh);
        assert.equal(box.min.y, 0);
        assert.equal(box.max.y, 180);
      }
    }
  } finally { disposeArPinModel(model); }
});

test("el JPG exportado dibuja el encabezado y todo el nombre a la derecha del logo en vertical y horizontal", async t => {
  const { renderMemoryCardBlob } = await import("../src/engine/memoryCardRenderEngine.ts");
  const { tx } = await import("../src/i18n/index.ts");
  const title = "Hotel Kiya junto a la Plaza de la Constitución de Huancayo";
  let photoSize;
  const logo = { width: 800, height: 600 };
  const photoUrl = "https://example.test/foto";
  const draws = [], texts = [];
  const context = new Proxy({
    textAlign: "left", createLinearGradient: () => ({ addColorStop() {} }),
    measureText(value) { return { width: value.length * 11 }; },
    drawImage(image, ...args) { if (image === logo) draws.push(args); },
    fillText(value, x, y, maxWidth) { texts.push({value, x, y, maxWidth, align:this.textAlign}); },
  }, { get(target, name) { return name in target ? target[name] : () => {}; } });
  function setMock(object, key, value) {
    const before = Object.getOwnPropertyDescriptor(object,key);
    Object.defineProperty(object,key,{configurable:true,value});
    t.after(() => before ? Object.defineProperty(object,key,before) : delete object[key]);
  }
  setMock(window, "setTimeout", setTimeout);
  setMock(window, "clearTimeout", clearTimeout);
  setMock(window, "createImageBitmap", true);
  setMock(globalThis, "fetch", async url => new Response(String(url)));
  setMock(globalThis, "createImageBitmap", async blob => (await blob.text()) === photoUrl ? photoSize : logo);
  setMock(document, "createElement", () => ({
    getContext: () => context, toBlob: done => done(new Blob([], { type:"image/jpeg" })),
  }));
  for (photoSize of [{width:390,height:844},{width:844,height:390}]) {
    draws.length = texts.length = 0;
    const data = { title, placeLabel:"Huancayo", city:"Huancayo", date:"2/12/2026", photo:photoUrl,
      waypoints:[{ type:"memory", photo:photoUrl, arCapture:true }], stats:{durationSeconds:0,totalDistanceKm:0,totalMemories:1} };
    assert.equal((await renderMemoryCardBlob(data)).type, "image/jpeg");
    const logoRight = draws[0][4] + draws[0][6];
    const header = texts.filter(item => item.y < 170);
    assert.equal(header[0].value, "I.GUIDE AR");
    assert.equal(header.slice(1).map(item => item.value).join(" "), tx("MISIÓN · {{title}}", { title }));
    assert.ok(header.every(item => item.align === "right" && item.x - item.maxWidth > logoRight && item.x < 864));
    texts.length = 0;
    await renderMemoryCardBlob({...data, waypoints:[]});
    assert.ok(!texts.some(item => item.value === "I.GUIDE AR"));
  }
});

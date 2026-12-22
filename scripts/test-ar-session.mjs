import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PerspectiveCamera, Vector3 } from "three";
import { projectArMissionBeaconLabel } from "../src/engine/arPinVisualEngine.ts";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { getArDeviceQuaternion, getArViewTiltDegrees } from "../src/engine/arPoseEngine.ts";

// Node ejecuta el hook real. Vite normalmente resuelve estas extensiones.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && context.parentURL?.includes("/src/")) {
      const url = new URL(specifier, context.parentURL);
      for (const suffix of [".ts", "/index.ts"]) {
        if (existsSync(fileURLToPath(url) + suffix)) {
          return { url: url.href + suffix, shortCircuit: true };
        }
      }
    }
    return next(specifier, context);
  },
});

const epoch = Date.UTC(2026, 10, 19);
const windowTarget = new EventTarget();
const screenTarget = new EventTarget();
const documentTarget = new EventTarget();
const container = Object.assign(new EventTarget(), {
  nodeType: 1, nodeName: "DIV", tagName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml", ownerDocument: documentTarget,
});
Object.assign(documentTarget, { documentElement: {}, defaultView: windowTarget });
Object.assign(windowTarget, {
  document: documentTarget, isSecureContext: true, screen: { orientation: screenTarget },
  HTMLIFrameElement: class {}, ondeviceorientationabsolute: null,
});
Object.assign(globalThis, {
  window: windowTarget, document: documentTarget, DeviceOrientationEvent: class {},
  localStorage: { getItem: () => "es", setItem() {} }, IS_REACT_ACT_ENVIRONMENT: true,
});

let now, gps, gpsError, stoppedTracks, root, session;
const stream = { getTracks: () => [{ stop: () => { stoppedTracks++; } }] };
const mediaDevices = { getUserMedia: async () => stream };
const geolocation = {
  watchPosition(onFix, onError) { gps = onFix; gpsError = onError; return 1; },
  clearWatch() { gps = null; gpsError = null; },
};
Object.defineProperty(globalThis, "navigator", { configurable: true,
  value: { language: "es", mediaDevices, geolocation },
});
Object.defineProperty(performance, "now", { configurable: true, value: () => now });
Date.now = () => epoch + now;
const { useArSession } = await import("../src/hooks/useArSession.ts");

function Probe({ debug = false, room = false }) { session = useArSession(debug, room); return null; }
beforeEach(async () => {
  now = 100; stoppedTracks = 0; screenTarget.angle = 0;
  windowTarget.screen.orientation = screenTarget;
  windowTarget.orientation = 0;
  mediaDevices.getUserMedia = async () => stream;
  root = createRoot(container);
  await act(async () => root.render(createElement(Probe)));
});
afterEach(async () => { if (root) await act(async () => root.unmount()); });

async function start() { await act(async () => { await session.start(); }); }
async function face(alpha = 0, beta = 90, gamma = 0, eventName = "deviceorientationabsolute") {
  now += 16;
  const event = Object.assign(new Event(eventName), { absolute: eventName === "deviceorientationabsolute", alpha, beta, gamma });
  await act(async () => windowTarget.dispatchEvent(event));
}
async function hold(alpha = 0, beta = 90) {
  for (let n = 0; n < 6; n++) await face(alpha, beta);
}
async function fix(accuracy = 4, timestamp = epoch + now + 10, northMeters = 0) {
  now += 10;
  await act(async () => gps({ timestamp, coords: { latitude: -12.07 + northMeters / 111195, longitude: -75.21, accuracy } }));
}
async function locate() { for (let n = 0; n < 3; n++) await fix(); }
async function ready() {
  await start(); await hold(); await locate(); assert.equal(session.phase, "ready");
}
async function recenter() {
  let result;
  await act(async () => { result = session.recalibrate(); });
  return result;
}
function near(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} vs ${expected}`); }

test("el giro de pantalla corrige la vista sin inventar una lectura de sensor", async () => {
  await ready();
  const { orientationReceivedAtMs, orientationIntervalMs, referenceHeadingDegrees } = session;
  screenTarget.angle = 90;
  await act(async () => screenTarget.dispatchEvent(new Event("change")));
  assert.equal(session.orientationSample.screenOrientationDegrees, 90);
  const tilt = getArViewTiltDegrees(session.viewQuaternion);
  near(tilt.pitch, 0); near(Math.abs(tilt.roll), 90);
  assert.equal(session.orientationReceivedAtMs, orientationReceivedAtMs);
  assert.equal(session.orientationIntervalMs, orientationIntervalMs);
  assert.equal(session.referenceHeadingDegrees, referenceHeadingDegrees);
  assert.equal(session.calibrationRevision, 0);
  await face(90, 0, -90);
  near(getArViewTiltDegrees(session.viewQuaternion).roll, 0);
});

test("la rotación heredada también actualiza una vista sin otra muestra", async () => {
  windowTarget.screen.orientation = undefined;
  await ready();
  windowTarget.orientation = -90;
  await act(async () => windowTarget.dispatchEvent(new Event("orientationchange")));
  assert.equal(session.orientationSample.screenOrientationDegrees, -90);
});

test("seis rumbos en pleno giro esperan, y al detenerse se fija el rumbo actual", async () => {
  await start(); await locate();
  for (const alpha of [0, 40, 80, 120, 160, 200]) await face(alpha);
  assert.equal(session.referenceHeadingDegrees, null);
  assert.equal(session.phase, "locating");
  await hold(200);
  assert.equal(session.phase, "ready");
  near(session.referenceHeadingDegrees, 160);
});

test("los rumbos próximos a ambos lados del norte forman una referencia válida", async () => {
  await start(); await locate();
  for (const alpha of [358, 359, 0, 1, 2, 359]) await face(alpha);
  assert.equal(session.phase, "ready");
  near(session.referenceHeadingDegrees, 1);
});

test("las muestras mirando al suelo no cuentan para fijar el rumbo", async () => {
  await start(); await locate(); await hold(0, 0); await face();
  assert.equal(session.phase, "locating");
  await hold(); assert.equal(session.phase, "ready");
});

test("un GPS de 80 m bloquea el recentrado y conserva la escena al inclinar", async () => {
  await ready(); const original = session.referenceCoordinates;
  await fix(80); await face(0, 60);
  assert.equal(await recenter(), false);
  assert.equal(session.phase, "ready");
  assert.deepEqual(session.referenceCoordinates, original);
  assert.equal(session.measuredAccuracyMeters, 80);
  near(getArViewTiltDegrees(session.viewQuaternion).pitch, -30);
  await locate(); assert.equal(await recenter(), true);
  near(getArViewTiltDegrees(session.viewQuaternion).pitch, -30);
});

test("un GPS de más de 10 s y datos entregados desde caché no recentran", async () => {
  await ready(); now += 20000; await hold();
  assert.equal(await recenter(), false);
  await fix(4, epoch + now - 15000);
  assert.equal(await recenter(), false);
  assert.ok(now - session.gpsMeasuredAtMs >= 15000);
  assert.equal(session.phase, "ready");
});

test("duplicados y posiciones fuera de orden no cuentan como tres mediciones", async () => {
  await start(); await hold();
  const t = epoch + now;
  await fix(4, t); await fix(4, t); await fix(4, t - 1);
  assert.equal(session.phase, "locating");
  await fix(); await fix(); assert.equal(session.phase, "ready");
});

test("un rumbo caducado y una lectura con precisión inválida no fijan referencia", async () => {
  await start(); await hold(); now += 1100; await locate();
  assert.equal(session.phase, "locating");
  await fix(NaN); await hold(); assert.equal(session.phase, "locating");
  await locate(); assert.equal(session.phase, "ready");
});

test("un fallo temporal de GPS conserva el horizonte y exige datos nuevos para recentrar", async () => {
  await ready();
  await act(async () => gpsError({ code: 3 }));
  assert.equal(session.phase, "ready"); assert.equal(await recenter(), false);
  await face(0, 70); near(getArViewTiltDegrees(session.viewQuaternion).pitch, -20);
  await locate(); assert.equal(await recenter(), true);
});

test("un tiempo de espera GPS inicial conserva la cámara y permite recuperar la misión", async () => {
  await start(); await hold();
  await act(async () => gpsError({ code: 3 }));
  assert.equal(session.phase, "locating"); assert.ok(session.cameraStream);
  await locate(); assert.equal(session.phase, "ready");
});

test("retirar permiso de ubicación cierra la sesión y los recursos", async () => {
  await ready(); await act(async () => gpsError({ code: 1 }));
  assert.equal(session.phase, "error"); assert.equal(stoppedTracks, 1); assert.equal(gps, null);
});

test("salir mientras se abre la cámara libera el vídeo y no instala sensores tardíos", async () => {
  let release;
  mediaDevices.getUserMedia = () => new Promise(resolve => { release = resolve; });
  let pending;
  await act(async () => { pending = session.start(); });
  await act(async () => { root.unmount(); root = null; });
  await act(async () => { release(stream); await pending; });
  assert.equal(stoppedTracks, 1); assert.equal(gps, null);
});

test("el diagnóstico puede medir inclinación con orientación relativa mientras espera GPS", async () => {
  await act(async () => root.render(createElement(Probe, { debug: true })));
  await start();
  for (let n = 0; n < 6; n++) await face(145, 60, 0, "deviceorientation");
  assert.equal(session.phase, "locating");
  assert.equal(session.referenceHeadingDegrees, null);
  assert.equal(session.headingIsAbsolute, false);
  near(getArViewTiltDegrees(getArDeviceQuaternion(session.orientationSample)).pitch, -30);
  await act(async () => gpsError({ code: 3 }));
  assert.equal(session.phase, "locating"); assert.ok(session.cameraStream);
  await locate();
  assert.equal(await recenter(), false);
  await hold(40, 60);
  assert.equal(session.phase, "ready"); near(session.referenceHeadingDegrees, 320);
  const sourceTime = session.orientationReceivedAtMs;
  await face(180, 15, 0, "deviceorientation");
  assert.equal(session.orientationReceivedAtMs, sourceTime);
  near(getArViewTiltDegrees(session.viewQuaternion).pitch, -30);
});

test("la vista turística ordinaria conserva la espera del rumbo absoluto", async () => {
  await start(); await locate();
  for (let n = 0; n < 6; n++) await face(90, 70, 0, "deviceorientation");
  assert.equal(session.phase, "locating");
  near(getArViewTiltDegrees(getArDeviceQuaternion(session.orientationSample)).pitch, -20);
  assert.equal(session.referenceHeadingDegrees, null);
  assert.equal(session.headingIsAbsolute, false);
  assert.equal(await recenter(), false);
});

test("si el sensor gira antes que la pantalla, la última corrección se aplica una sola vez", async () => {
  await ready();
  await face(90, 0, -90);
  const lastSample = session.orientationReceivedAtMs;
  screenTarget.angle = 90;
  await act(async () => screenTarget.dispatchEvent(new Event("change")));
  near(getArViewTiltDegrees(session.viewQuaternion).roll, 0);
  assert.equal(session.orientationReceivedAtMs, lastSample);
  await face(90, 0, -90);
  near(getArViewTiltDegrees(session.viewQuaternion).roll, 0);
});

test("el recentrado manual exige reposo y acepta una nueva postura inclinada al estabilizarse", async () => {
  await ready();
  for (const a of [15, 30, 45, 60, 75, 90]) await face(a, 70);
  assert.equal(await recenter(), false);
  assert.equal(session.calibrationRevision, 0);
  await hold(90, 70);
  assert.equal(await recenter(), true);
  assert.equal(session.calibrationRevision, 1);
  near(session.referenceHeadingDegrees, 270);
  near(getArViewTiltDegrees(session.viewQuaternion).pitch, -20);
});

test("seis lecturas estables a 2 Hz también permiten fijar el rumbo", async () => {
  await start(); await locate();
  for (let n = 0; n < 6; n++) { now += 484; await face(0, 70); }
  assert.equal(session.phase, "ready");
  near(getArViewTiltDegrees(session.viewQuaternion).pitch, -20);
});

test("la nueva referencia espera una serie continua tras una pausa del sensor", async () => {
  await ready(); now += 2500;
  await face();
  assert.equal(await recenter(), false);
  await hold();
  assert.equal(await recenter(), true);
});

async function room() {
  await act(async () => root.render(createElement(Probe, { room: true })));
  await start();
}

test("en un cuarto un giro horizontal vuelve al mismo faro tras 360° sin consultar el GPS", async () => {
  await room();
  assert.equal(gps, null, "la prueba local no debe pedir ubicación");
  const viewport = { width: 390, height: 760 };
  const camera = new PerspectiveCamera(62, viewport.width / viewport.height, 0.1, 20000);
  camera.position.y = 1.65;
  const center = new Vector3(0, 0, -40);
  // El norte del sensor puede ser arbitrario, incluido un arranque mirando al sur.
  for (const sign of [-1, 1]) {
    await room();
    for (let turn = 0; turn <= 360; turn += 5) {
      await face((180 - sign * turn + 720) % 360, 90, 0, "deviceorientation");
      assert.equal(session.phase, "ready");
      assert.equal(session.referenceCoordinates, null);
      assert.equal(session.referenceHeadingDegrees, null);
      near(session.roomTurnDegrees, sign * turn);
      const q = session.viewQuaternion;
      camera.quaternion.set(q.x, q.y, q.z, q.w);
      camera.updateMatrixWorld();
      const label = new Vector3();
      const visible = projectArMissionBeaconLabel(camera, center, 7.45, viewport, { width: 100, height: 32 }, label);
      if (turn === 0 || turn === 360) { assert.equal(visible, true); near(label.x, 0); }
      if ([90, 180, 270].includes(turn)) assert.equal(visible, false);
    }
  }
});

test("el faro de interior usa un solo marco al llegar canales con ceros distintos", async () => {
  await room();
  await face(180, 90, 0, "deviceorientation");
  await face(14, 90, 0, "deviceorientationabsolute");
  near(session.roomTurnDegrees, 0);
  await face(135, 90, 0, "deviceorientation");
  near(session.roomTurnDegrees, 45);
});

test("la prueba local admite un teléfono que solo entrega orientación absoluta", async () => {
  await room(); await face(218); await face(198);
  assert.equal(session.phase, "ready"); near(session.roomTurnDegrees, 20);
  assert.equal(session.coordinates, null);
});

test("la prueba local espera al horizonte y no adivina un giro sin datos", async () => {
  await room(); await face(null, 90, 0, "deviceorientation"); await face(120, 0);
  assert.equal(session.phase, "locating");
  assert.equal(session.viewQuaternion, null);
  assert.equal(session.roomTurnDegrees, null);
  await face(120, 90); near(session.roomTurnDegrees, 0);
});

test("el visor aprovecha un rumbo absoluto válido recibido por el canal estándar", async () => {
  await start(); await locate();
  for (let n = 0; n < 6; n++) {
    now += 25;
    const e = Object.assign(new Event("deviceorientation"), { absolute: true, alpha: 180, beta: 90, gamma: 0 });
    await act(async () => windowTarget.dispatchEvent(e));
  }
  assert.equal(session.phase, "ready"); near(session.referenceHeadingDegrees, 180);
});

test("en reposo una oscilación de 3 m o un salto aislado de 18 m no desplazan la cámara; caminar sí", async () => {
  await ready(); const origin = session.coordinates;
  const north = meters => fix(4, epoch + now + 10, meters);
  for (const meters of [3, -3, 18, 0]) {
    await north(meters); near(session.coordinates.latitude, origin.latitude);
  }
  for (const meters of [3, 6, 9, 12, 15]) await north(meters);
  assert.ok((session.coordinates.latitude - origin.latitude) * 111195 >= 8);
  assert.deepEqual(session.referenceCoordinates, origin);
});

test("un navegador que omite la propiedad del canal aún puede emitir rumbo absoluto", async () => {
  delete windowTarget.ondeviceorientationabsolute;
  try {
    await start(); await locate(); await hold(90);
    assert.equal(session.phase, "ready"); near(session.referenceHeadingDegrees, 270);
  } finally {
    windowTarget.ondeviceorientationabsolute = null;
  }
});

test("la prueba interior funciona incluso si el navegador no ofrece geolocalización", async () => {
  navigator.geolocation = undefined;
  try {
    await room(); await face(180, 90, 0, "deviceorientation");
    assert.equal(session.phase, "ready");
    assert.equal(session.referenceCoordinates, null);
  } finally {
    navigator.geolocation = geolocation;
  }
});

test("alinear una fachada corrige el rumbo del visor y de la flecha, conservando GPS e inclinación", async () => {
  await ready();
  const { coordinates, headingDegrees, viewQuaternion } = session;
  const facade = { latitude: coordinates.latitude, longitude: coordinates.longitude + 0.001 };
  const { calculateArBearingDegrees, calculateArDistanceMeters } = await import("../src/engine/arGeoEngine.ts");
  const expected = calculateArBearingDegrees(coordinates, facade);
  const originalDistance = calculateArDistanceMeters(coordinates, facade);
  let result;
  await act(async () => { result = session.recalibrate(facade); });
  assert.equal(result, true);
  near(session.referenceHeadingDegrees, expected);
  near(session.headingDegrees, expected);
  assert.deepEqual(session.viewQuaternion, viewQuaternion);
  near(calculateArDistanceMeters(session.coordinates, facade), originalDistance);
  await face(); near(session.headingDegrees, expected);
  assert.equal(await recenter(), true); near(session.headingDegrees, headingDegrees);
});

test("una referencia dentro de la incertidumbre GPS o con datos vencidos no mueve el faro", async () => {
  await ready();
  const revision = session.calibrationRevision;
  let result;
  await act(async () => { result = session.recalibrate(session.coordinates); });
  assert.equal(result, false);
  now += 11000;
  await act(async () => { result = session.recalibrate({ latitude: -12, longitude: -75 }); });
  assert.equal(result, false);
  assert.equal(session.calibrationRevision, revision);
});

async function turnWithBothSensors(relativeAlpha, compassAlpha, beta = 90) {
  await face(relativeAlpha, beta, 0, "deviceorientation");
  await face(compassAlpha, beta);
}

async function markParis(beta = 90) {
  await start();
  for (let i = 0; i < 6; i++) await turnWithBothSensors(48, 12, beta);
  for (let i = 0; i < 3; i++) await fix(16);
  const target = { latitude: session.coordinates.latitude + 70 / 111195, longitude: session.coordinates.longitude };
  let marked;
  await act(async () => { marked = session.recalibrate(target); });
  assert.equal(marked, true);
  return target;
}

test("París a 70 m: una vuelta completa con un cambio magnético de 24° devuelve faro y flecha a la marca", async () => {
  await markParis();
  const initialView = session.viewQuaternion;
  let halfway;
  for (let angle = 15; angle <= 360; angle += 15) {
    await turnWithBothSensors((48 + angle) % 360, (12 + angle + 24) % 360);
    if (angle === 180) halfway = session.headingDegrees;
  }
  assert.deepEqual(session.viewQuaternion, initialView);
  near(session.headingDegrees, 0);
  near(halfway, 180);
  assert.equal(session.calibrationRevision, 1);
});

test("la punta marcada conserva altura y dirección al mirar al suelo, al cielo y volver en ambas orientaciones", async () => {
  const { AR_VIEWER_HEIGHT_METERS } = await import("../src/engine/arPoseEngine.ts");
  const { calculateArDistanceMeters } = await import("../src/engine/arGeoEngine.ts");
  const target = await markParis(77);
  assert.equal(session.alignmentSource, "relative");
  const distance = calculateArDistanceMeters(session.referenceCoordinates, target);
  const height = session.markedHeightMeters;
  const project = () => {
    const camera = new PerspectiveCamera(62, 390 / 760, 0.1, 20000);
    camera.position.set(0, AR_VIEWER_HEIGHT_METERS, 0);
    camera.quaternion.copy(session.viewQuaternion);
    camera.updateMatrixWorld();
    return new Vector3(0, session.markedHeightMeters, -distance).project(camera);
  };
  near(project().x, 0); near(project().y, 0);
  await turnWithBothSensors(48, 40, 110);
  assert.ok(project().y < -0.5);
  await turnWithBothSensors(48, 40, 45);
  assert.ok(project().y > 0.5);
  screenTarget.angle = 90;
  await act(async () => screenTarget.dispatchEvent(new Event("change")));
  await turnWithBothSensors(48, 64, 77);
  near(project().x, 0); near(project().y, 0);
  screenTarget.angle = 0;
  await act(async () => screenTarget.dispatchEvent(new Event("change")));
  near(project().x, 0); near(project().y, 0);
  near(session.markedHeightMeters, height);
});

test("GPS ±16 m: dos lecturas que se solapan no mueven el visor marcado, caminar fuera del margen sí", async () => {
  await markParis();
  const fixed = session.referenceCoordinates;
  for (const meters of [18, 19]) await fix(16, epoch + now + 10, meters);
  assert.deepEqual(session.coordinates, fixed);
  assert.notEqual(session.measuredCoordinates.latitude, fixed.latitude);
  for (const meters of [26, 29]) await fix(16, epoch + now + 10, meters);
  assert.ok(session.coordinates.latitude > fixed.latitude);
  assert.deepEqual(session.referenceCoordinates, fixed);
});

test("volver a la brújula elimina altura y corrección manual sin reutilizar el cero del giro relativo", async () => {
  await markParis(78);
  assert.notEqual(session.markedHeightMeters, 0);
  for (let i = 0; i < 6; i++) await turnWithBothSensors(272, 20, 92);
  assert.equal(await recenter(), true);
  assert.equal(session.alignmentSource, null);
  assert.equal(session.markedHeightMeters, 0);
  near(session.headingDegrees, 340);
  near(session.orientationSample.alphaDegrees, 20);
  await face(130, 100, 0, "deviceorientation");
  near(session.orientationSample.alphaDegrees, 20);
});

test("un equipo con solo brújula también vuelve al rumbo marcado al girar y excluye muestras relativas antiguas", async () => {
  await ready();
  await face(63, 80, 0, "deviceorientation");
  now += 1200;
  await hold();
  const target = { ...session.coordinates, latitude: session.coordinates.latitude + 0.001 };
  await act(async () => { assert.equal(session.recalibrate(target), true); });
  assert.equal(session.alignmentSource, "compass");
  await face(90); near(session.headingDegrees, 270);
  await face(180); near(session.headingDegrees, 180);
  await face(1); near(session.headingDegrees, 359);
  await face(0); near(session.headingDegrees, 0);
});

test("tras una pausa, el otro canal no reemplaza silenciosamente la referencia marcada", async () => {
  await markParis();
  const original = session.viewQuaternion;
  now += 1500;
  await face(121);
  assert.deepEqual(session.viewQuaternion, original);
  await face(112, 90, 0, "deviceorientation");
  near(session.headingDegrees, 296);
  await face(48, 90, 0, "deviceorientation");
  near(session.headingDegrees, 0);
  assert.deepEqual(session.viewQuaternion, original);
});

test("una lectura relativa aislada no deja inmóvil el faro de un teléfono que sigue enviando brújula", async () => {
  await ready();
  await face(128, 90, 0, "deviceorientation");
  const target = { ...session.coordinates, latitude: session.coordinates.latitude + 0.001 };
  await act(async () => { assert.equal(session.recalibrate(target), true); });
  assert.equal(session.alignmentSource, "compass");
  await face(270); near(session.headingDegrees, 90);
  await face(0); near(session.headingDegrees, 0);
});

test("fuera de cuadro indica hacia dónde volver sin inventar otro haz en la vista 3D ni en la foto", async () => {
  const { getArCompassGuide } = await import("../src/engine/arCompassGuide.ts");
  const target = await markParis(77);
  const guide = () => getArCompassGuide(target, session, now, true);
  assert.equal(guide(), null);
  await turnWithBothSensors(48, 36, 42);
  assert.equal(guide().direction, "up");
  assert.equal(getArCompassGuide(target, session, now, false).direction, "up");
  await turnWithBothSensors(48, 36, 125);
  assert.equal(guide().direction, "down");
  assert.equal(getArCompassGuide(target, session, now, false).direction, "down");
  await turnWithBothSensors(138, 126, 77);
  assert.equal(guide().direction, "right");
  await turnWithBothSensors(318, 306, 77);
  assert.equal(guide().direction, "left");
  await turnWithBothSensors(48, 36, 77);
  assert.equal(guide(), null);
  // Sin gráficos 3D se conserva la indicación de brújula para los equipos que la necesitan.
  assert.equal(getArCompassGuide(target, session, now, false).direction, "ahead");
});

test("otro destino: la punta proyectada sale de cuadro a 90° y regresa tras varios giros en ambos sentidos", async () => {
  const { AR_VIEWER_HEIGHT_METERS, createArViewFilter } = await import("../src/engine/arPoseEngine.ts");
  const { getArMissionPlacements, projectArPlacementToWorld } = await import("../src/engine/arGeoEngine.ts");
  await start();
  for (let i = 0; i < 6; i++) await turnWithBothSensors(354, 223, 82);
  await locate();
  const target = { experienceId: "otro", latitude: -12.07025, longitude: -75.2095 };
  await act(async () => { assert.equal(session.recalibrate(target), true); });
  const [placement] = getArMissionPlacements(target, session.referenceCoordinates, session.referenceHeadingDegrees);
  const world = projectArPlacementToWorld(placement);
  const camera = new PerspectiveCamera(62, 390 / 760, 0.1, 20000);
  camera.position.set(0, AR_VIEWER_HEIGHT_METERS, 0);
  const filter = createArViewFilter();
  const point = new Vector3(world.x, session.markedHeightMeters, world.z);
  const wrap = angle => (angle + 360) % 360;
  const rotate = turn => turnWithBothSensors(wrap(354 + turn), wrap(223 + turn + 31), 82);
  function project() {
    camera.quaternion.copy(filter(session.viewQuaternion, session.orientationReceivedAtMs));
    camera.updateMatrixWorld();
    return point.clone().project(camera);
  }
  near(project().x, 0); near(project().y, 0);
  for (const total of [90, -90, 360, -360]) {
    for (let n = 1; n <= Math.abs(total) / 5; n++) {
      const turn = Math.sign(total) * n * 5;
      await rotate(turn);
      const screen = project();
      if (Math.abs(turn) === 90) assert.ok(Math.abs(screen.x) > 1 || screen.z > 1);
    }
    if (Math.abs(total) === 90) {
      for (let n = 17; n >= 0; n--) {
        const turn = Math.sign(total) * n * 5;
        await rotate(turn);
        project();
      }
    }
    near(project().x, 0); near(project().y, 0);
    near(session.headingDegrees, session.referenceHeadingDegrees);
  }
});

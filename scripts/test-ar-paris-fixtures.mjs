import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

// Allow Node to resolve the extensionless TypeScript imports used by Vite.
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, nextResolve) {
    try {
      return await nextResolve(specifier, context);
    } catch (error) {
      if (error.code === "ERR_MODULE_NOT_FOUND" &&
          specifier.startsWith(".") && !/\\.(ts|tsx|mjs|js)$/.test(specifier)) {
        return nextResolve(specifier + ".ts", context);
      }
      throw error;
    }
  }
`));

const geo = await import("../src/engine/arGeoEngine.ts");
const sensors = await import("../src/engine/arSensorEngine.ts");
const pose = await import("../src/engine/arPoseEngine.ts");
const { getArCompassGuide } = await import("../src/engine/arCompassGuide.ts");

const { getArParisGpsMode } = await import("../src/engine/arParisGpsQuality.ts");

const paris = { latitude: -12.066938209309713, longitude: -75.20915417754811 };
const metersPerDegree = 111320;
const toRadians = (degrees) => degrees * Math.PI / 180;

function position(northMeters, eastMeters, accuracyMeters = 4) {
  return {
    latitude: paris.latitude + northMeters / metersPerDegree,
    longitude: paris.longitude + eastMeters /
      (metersPerDegree * Math.cos(toRadians(paris.latitude))),
    accuracyMeters,
  };
}

function assertHeading(actual, expected, tolerance, context) {
  assert.ok(
    Math.abs(geo.getSignedAngleDifference(actual, expected)) <= tolerance,
    `${context}: ${actual}° vs ${expected}° (tolerancia ${tolerance}°)`,
  );
}

for (const [label, north, east, expected, tolerance] of [
  ["sur", -85, 0, 0, 0.5],
  ["norte", 85, 0, 180, 0.5],
  ["oeste", 0, -85, 90, 0.5],
  ["este", 0, 85, 270, 0.5],
  ["suroeste", -60.1, -60.1, 45, 0.6],
]) {
  test(`rumbo geográfico hacia París desde el ${label}`, () => {
    assertHeading(geo.calculateArBearingDegrees(position(north, east), paris), expected, tolerance, label);
  });
}

test("la distancia geográfica a París es 85 m con tolerancia de 0,5 m", () => {
  assert.ok(Math.abs(geo.calculateArDistanceMeters(position(-85, 0), paris) - 85) < 0.5);
});

test("un objetivo al este se proyecta sobre el eje x positivo", () => {
  const { x, z } = geo.projectArDistanceToWorld(85, 90);
  assert.ok(x > 84 && Math.abs(z) < 1e-6);
});

test("un objetivo al frente se proyecta sobre el eje z negativo", () => {
  const { x, z } = geo.projectArDistanceToWorld(85, 0);
  assert.ok(Math.abs(x) < 1e-6 && Math.abs(z + 85) < 1e-6);
});

// Dirección de la cámara trasera obtenida de la matriz ZXY de W3C.
function headingFromMatrix(alpha, beta, gamma) {
  const [a, b, g] = [alpha, beta, gamma].map(toRadians);
  const x = Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g);
  const y = Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g);
  return (Math.atan2(-x, -y) * 180 / Math.PI + 360) % 360;
}

const poses = [];
for (const heading of [0, 37, 90, 133, 180, 222, 270, 315]) {
  for (const beta of [70, 85, 90, 100, 115]) {
    for (const gamma of [-12, 0, 8]) {
      poses.push([(360 - heading) % 360, beta, gamma]);
    }
  }
}

test("el rumbo de la cámara coincide con la matriz W3C en 120 poses", () => {
  for (const [alpha, beta, gamma] of poses) {
    assertHeading(sensors.calculateArCompassHeading(alpha, beta, gamma),
      headingFromMatrix(alpha, beta, gamma), 1.5, [alpha, beta, gamma]);
  }
});

test("el rumbo del sensor coincide con el eje de la vista 3D", () => {
  for (const [alpha, beta, gamma] of poses) {
    const yaw = pose.getArReferenceYawRadians({
      alphaDegrees: alpha, betaDegrees: beta, gammaDegrees: gamma, screenOrientationDegrees: 0,
    });
    assert.notEqual(yaw, null);
    assertHeading(sensors.calculateArCompassHeading(alpha, beta, gamma),
      ((-yaw * 180 / Math.PI) + 360) % 360, 2, [alpha, beta, gamma]);
  }
});

test("la orientación relativa de Android no se interpreta como brújula", () => {
  const heading = sensors.getHeadingFromOrientation({
    alpha: 10, beta: 90, gamma: 0, absolute: false, type: "deviceorientation",
  });
  assert.equal(heading.isAbsolute, false);
});

const now = 10000;
function headingSamples(degrees, lastAgeMs) {
  return Array.from({ length: 6 }, (_, index) => ({
    degrees: degrees + index % 2,
    atMs: now - lastAgeMs - (5 - index) * 10,
  }));
}

test("seis lecturas estables y recientes establecen una referencia", () => {
  assert.notEqual(sensors.getStableArReferenceHeading(headingSamples(100, 500), now), null);
});

test("una última lectura de 1,2 s no establece una referencia", () => {
  assert.equal(sensors.getStableArReferenceHeading(headingSamples(100, 1200), now), null);
});

test("[DEFECTO v9] la estabilidad admite un sesgo de 40°", () => {
  const heading = sensors.getStableArReferenceHeading(headingSamples(100, 25), now);
  assert.ok(heading !== null && Math.abs(heading - 60) > 30);
});

function sessionAt(distance, accuracy = 4) {
  const coordinates = position(-distance, 0, accuracy);
  return {
    phase: "ready", coordinates, measuredCoordinates: coordinates,
    gpsMeasuredAtMs: 9900, measuredAccuracyMeters: accuracy,
    orientationReceivedAtMs: 9950, headingDegrees: 0, headingIsAbsolute: true,
    orientationStale: false, stableGpsSamples: 3, stableHeadingReady: true,
    alignmentSource: null, viewQuaternion: null, markedHeightMeters: 0,
  };
}

test("París al frente con ±4 m a 85 m", () => {
  assert.equal(getArCompassGuide(paris, sessionAt(85), now, true)?.direction, "ahead");
});

test("París queda a la izquierda al mirar al este", () => {
  assert.equal(
    getArCompassGuide(paris, { ...sessionAt(85), headingDegrees: 90 }, now, true)?.direction,
    "left",
  );
});

test("[DEFECTO v9] la guía acepta ±16 m a 90 m", () => {
  assert.ok(getArCompassGuide(paris, sessionAt(90, 16), now, true));
});

test("la guía rechaza ±26 m de precisión reportada", () => {
  assert.equal(getArCompassGuide(paris, sessionAt(85, 26), now, true), null);
});

test("[DEFECTO v9] la guía frontal admite unos 10° de incertidumbre de posición", () => {
  const session = sessionAt(90, 16);
  const distance = geo.calculateArDistanceMeters(session.coordinates, paris);
  const uncertainty = Math.atan(session.measuredAccuracyMeters / distance) * 180 / Math.PI;
  assert.ok(uncertainty > 9.9 && uncertainty < 10.3);
  assert.equal(getArCompassGuide(paris, session, now, true)?.direction, "ahead");
});

test("rumbo vencido: se espera una lectura y se deja de indicar giro", () => {
  assert.equal(
    getArCompassGuide(paris, { ...sessionAt(85), orientationReceivedAtMs: 8800 }, now, true)?.direction,
    "gps",
  );
});

test("sin rumbo absoluto se espera una lectura y se deja de indicar giro", () => {
  assert.equal(
    getArCompassGuide(paris, { ...sessionAt(85), headingIsAbsolute: false }, now, true)?.direction,
    "gps",
  );
});

test("la guía indica cercanía cuando París cae dentro del margen de ubicación", () => {
  assert.equal(getArCompassGuide(paris, sessionAt(3), now, true)?.direction, "close");
});

test("criterio pendiente: una referencia estable y sesgada no habilita el faro automático preciso", { todo: true });
test("±16 m a 90 m solo habilita dirección aproximada", () => {
  assert.equal(getArParisGpsMode(90, 16), "approximate");
});
test("la degradación y recuperación reproducen las lecturas del HONOR", () => {
  assert.equal(getArParisGpsMode(101, 4), "beacon");
  assert.equal(getArParisGpsMode(98, 48), "map");
  assert.equal(getArParisGpsMode(101, 4), "beacon");
});

test("los límites de 8° y 15° son inclusivos y una lectura inválida va al mapa", () => {
  const accuracyAt = (degrees) => 100 * Math.tan(toRadians(degrees));
  assert.equal(getArParisGpsMode(100, accuracyAt(8)), "beacon");
  assert.equal(getArParisGpsMode(100, accuracyAt(15)), "approximate");
  assert.equal(getArParisGpsMode(100, accuracyAt(15.01)), "map");
  assert.equal(getArParisGpsMode(100, null), "map");
});

test("una lectura mala suelta bajo techo no borra el faro (máx. 8 s y mismo sitio)", async () => {
  const { shouldHoldPreciseFix, AR_PRECISE_FIX_HOLD_MS } = await import("../src/engine/arParisGpsQuality.ts");
  const dist = geo.calculateArDistanceMeters;
  // Lectura del 20 dic en el HONOR: ±9.7 m y luego ±36.7 m en el mismo cuarto.
  const good = { latitude: -12.0662, longitude: -75.2085, accuracyMeters: 9.7 };
  const bad = { latitude: -12.0663, longitude: -75.2086, accuracyMeters: 36.7 };
  assert.equal(shouldHoldPreciseFix({ fix: good, at: 1000 }, bad, 1000 + 3000, dist), true);
  assert.equal(shouldHoldPreciseFix({ fix: good, at: 1000 }, null, 1000 + 3000, dist), true, "sin lectura nueva");
  assert.equal(shouldHoldPreciseFix({ fix: good, at: 1000 }, bad, 1000 + AR_PRECISE_FIX_HOLD_MS + 1, dist), false, "más de 8 s");
  const far = { latitude: -12.0700, longitude: -75.2085, accuracyMeters: 20 };
  assert.equal(shouldHoldPreciseFix({ fix: good, at: 1000 }, far, 2000, dist), false, "se movió ~420 m");
  assert.equal(shouldHoldPreciseFix(null, bad, 2000, dist), false, "nunca hubo lectura precisa");
});

test("brújula contra giroscopio: avisa con ~50° sostenidos 3 s (Bicho, 20 dic) y no con ruido", async () => {
  const s = await import("../src/engine/arSensorEngine.ts");
  // Ancla a 139° con el giroscopio en 0 rad; el usuario gira 90° a la derecha (yaw baja 90°).
  const gyro = s.getGyroPredictedHeading(139, 0, -Math.PI / 2);
  assert.ok(Math.abs(gyro - 229) < 1e-6);
  let st = { since: null, degrees: null };
  // La brújula dice 279°: 50° más que el giroscopio.
  st = s.trackCompassMismatch(st, 279, gyro, 0);
  assert.equal(st.degrees, null, "todavía no: hace falta sostenerlo");
  st = s.trackCompassMismatch(st, 279, gyro, 2900);
  assert.equal(st.degrees, null);
  st = s.trackCompassMismatch(st, 279, gyro, 3100);
  assert.ok(Math.abs(st.degrees - 50) < 1e-6, "avisa ~50°");
  // Ruido de ±10° no avisa ni apaga a medias; volver a coincidir lo apaga.
  st = s.trackCompassMismatch(st, 249, gyro, 3200);
  assert.ok(st.degrees !== null, "entre 15° y 25° se mantiene el aviso");
  st = s.trackCompassMismatch(st, 236, gyro, 3300);
  assert.equal(st.degrees, null, "menos de 15° lo apaga");
  let quiet = { since: null, degrees: null };
  for (let t = 0; t <= 10000; t += 100) quiet = s.trackCompassMismatch(quiet, 229 + (t % 2 ? 9 : -9), gyro, t);
  assert.equal(quiet.degrees, null, "el temblor normal de la brújula no avisa");
});

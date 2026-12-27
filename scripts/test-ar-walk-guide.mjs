import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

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

const walk = await import("../src/engine/arWalkGuide.ts");

const bicho = { latitude: -12.068743208762504, longitude: -75.21075289115389 };
const home = { latitude: -12.0662, longitude: -75.2087 };
const R = 111320;
function move(p, bearing, meters) {
  const b = bearing * Math.PI / 180;
  return {
    latitude: p.latitude + meters * Math.cos(b) / R,
    longitude: p.longitude + meters * Math.sin(b) / (R * Math.cos(p.latitude * Math.PI / 180)),
  };
}
// Caminata recta: una lectura por segundo a 1,3 m/s, brújula sesgada.
function walkLine(state, from, bearing, seconds, { bias = 0, startMs = 0, accuracy = 5 } = {}) {
  let p = from;
  for (let s = 0; s < seconds; s++) {
    p = move(p, bearing, 1.3);
    state = walk.addWalkFix(state, { ...p, accuracyMeters: accuracy, atMs: startMs + s * 1000,
      compassDegrees: (bearing + bias + (s % 3) - 1 + 360) % 360 });
  }
  return { state, at: p };
}

test("una caminata recta fija el rumbo sin usar la brújula", () => {
  const { state } = walkLine(walk.createWalkState(), home, 240, 12);
  assert.ok(state.courseDegrees !== null);
  assert.ok(Math.abs(state.courseDegrees - 240) <= 1.5, "rumbo " + state.courseDegrees);
});

test("fuera de la cuadrícula, con GPS regular la certeza pide dos tramos coherentes", () => {
  let state = walk.createWalkState(), at = home;
  ({ state, at } = walkLine(state, at, 195, 24, { bias: 50, accuracy: 18 }));
  assert.equal(walk.getCompassCorrection(state)?.confident, false, "un tramo no basta");
  ({ state } = walkLine(state, at, 195, 24, { bias: 50, accuracy: 18, startMs: 24_000 }));
  const c = walk.getCompassCorrection(state);
  assert.ok(c.confident, JSON.stringify(c));
  assert.ok(Math.abs(c.offsetDegrees + 50) <= 3, "corrección " + c.offsetDegrees);
});

const concepcion = { latitude: -11.91762, longitude: -75.31401 };
test("en Concepción un tramo limpio enciende el faro, y el rumbo no se ajusta a las calles de Huancayo", () => {
  const { state } = walkLine(walk.createWalkState(), concepcion, 156, 12, { bias: 50 });
  assert.ok(Math.abs(state.courseDegrees - 156) <= 1.5, "rumbo " + state.courseDegrees);
  assert.ok(walk.getCompassCorrection(state).confident);
  assert.ok(Math.abs(walk.getCompassCorrection(state).offsetDegrees + 50) <= 3);
});

// Lecturas con el rumbo que informa el GPS del celular al caminar.
function quickWalk(seconds, { bearing = 195, course = () => bearing, speed = 1.3, bias = 50, step = 1.3, accuracy = 18 } = {}) {
  let state = walk.createWalkState(), p = concepcion;
  for (let s = 0; s < seconds; s++) {
    p = move(p, bearing, step);
    state = walk.addWalkFix(state, { ...p, accuracyMeters: accuracy, atMs: s * 1000, compassDegrees: bearing + bias, gpsCourseDegrees: course(s), speedMps: speed });
  }
  return state;
}
test("arranque rápido: con el rumbo del GPS el faro aparece en 3 segundos de caminata", () => {
  assert.equal(walk.getCompassCorrection(quickWalk(2)), null);
  const c = walk.getCompassCorrection(quickWalk(3));
  assert.ok(c.confident); assert.ok(Math.abs(c.offsetDegrees + 50) <= 1);
  assert.ok(walk.getCompassCorrection(quickWalk(24)).confident, "el tramo largo lo confirma y no se apaga");
});
test("arranque rápido: quieto, girando o con un rumbo que no va con el avance, no enciende nada", () => {
  assert.equal(walk.getCompassCorrection(quickWalk(8, { step: 0, speed: 0 })), null);
  assert.equal(walk.getCompassCorrection(quickWalk(8, { step: 0.1 })), null);
  assert.equal(walk.getCompassCorrection(quickWalk(8, { course: s => (s * 40) % 360 })), null);
  assert.equal(walk.getCompassCorrection(quickWalk(8, { course: () => 15 })), null);
  assert.equal(walk.getCompassCorrection(quickWalk(8, { course: () => null })), null);
});
test("si el tramo largo contradice al arranque rápido, vuelve la flecha", () => {
  const state = quickWalk(24, { course: () => 235 });
  assert.equal(walk.getCompassCorrection(state).confident, false);
});

test("tramos incoherentes (brújula que salta) no dan certeza", () => {
  let state = walk.createWalkState();
  let at = home, t = 0;
  for (const bias of [10, 60, -30, 40, -70]) {
    ({ state, at } = walkLine(state, at, 240, 24, { bias, startMs: t }));
    t += 24000;
  }
  assert.equal(walk.getCompassCorrection(state).confident, false);
});

test("lecturas GPS malas se ignoran", () => {
  const { state } = walkLine(walk.createWalkState(), home, 240, 20, { accuracy: 30 });
  assert.equal(state.courseDegrees, null);
});

test("dar vueltas en el mismo sitio no produce un rumbo falso", () => {
  let state = walk.createWalkState();
  let at = home;
  for (let i = 0; i < 6; i++) ({ state, at } = walkLine(state, at, i % 2 ? 60 : 240, 6, { startMs: i * 6000 }));
  assert.equal(state.courseDegrees, null);
});

test("la flecha se orienta respecto de la caminata", () => {
  const start = move(bicho, 42, 350);
  const toward = walkLine(walk.createWalkState(), start, 222, 12);
  assert.equal(walk.getWalkInstruction(toward.state.courseDegrees, toward.at, bicho).instruction, "straight");
  const away = walkLine(walk.createWalkState(), start, 42, 12);
  assert.equal(walk.getWalkInstruction(away.state.courseDegrees, away.at, bicho).instruction, "back");
  const side = walkLine(walk.createWalkState(), start, 132, 12);
  assert.equal(walk.getWalkInstruction(side.state.courseDegrees, side.at, bicho).instruction, "right");
  assert.equal(walk.getWalkInstruction(null, start, bicho).instruction, "orient");
});

test("el rumbo se ajusta a la calle de la cuadrícula", () => {
  assert.equal(walk.snapToStreet(154), 150);
  assert.equal(walk.snapToStreet(236), 240);
  assert.equal(walk.snapToStreet(195), 195);
});

test("el faro aparece con certeza a cualquier distancia", () => {
  const sure = { offsetDegrees: -50, spreadDegrees: 4, segments: 3, confident: true };
  const unsure = { ...sure, confident: false };
  assert.equal(walk.getWalkStage(300, sure), "beacon");
  assert.equal(walk.getWalkStage(50, unsure), "arrow");
  assert.equal(walk.getWalkStage(50, null), "arrow");
  assert.equal(walk.getWalkStage(50, sure), "beacon");
});

test("un tramo raro no impide la certeza", () => {
  let state = walk.createWalkState();
  let at = home, t = 0;
  for (const [bias, seconds] of [[50, 24], [95, 10], [50, 24]]) {
    ({ state, at } = walkLine(state, at, 240, seconds, { bias, startMs: t }));
    t += seconds * 1000;
  }
  const c = walk.getCompassCorrection(state);
  assert.ok(c.confident, JSON.stringify(c) + " " + JSON.stringify(state.offsets));
  assert.ok(Math.abs(c.offsetDegrees + 50) <= 4, JSON.stringify(c));
});

test("tras una pausa de más de dos minutos, la corrección de brújula se vuelve a medir", () => {
  let { state, at } = walkLine(walk.createWalkState(), home, 330, 60, { bias: -90 });
  assert.ok(walk.getCompassCorrection(state)?.confident, "antes de la pausa ya había certeza");
  ({ state } = walkLine(state, at, 330, 3, { bias: -90, startMs: 60_000 + walk.WALK_PAUSE_RESET_MS + 1000 }));
  assert.equal(walk.getCompassCorrection(state), null, "la certeza vieja no sobrevive a la pausa");
});

test("un solo tramo limpio por una calle conocida enciende el faro en unos 15 metros", () => {
  const { state } = walkLine(walk.createWalkState(), home, 240, 12, { bias: 50 });
  const c = walk.getCompassCorrection(state);
  assert.ok(c.confident); assert.ok(Math.abs(c.offsetDegrees + 50) <= 3);
});

test("encendido, el faro no parpadea por un tramo raro; dos seguidos que lo contradicen lo apagan", () => {
  let { state, at } = walkLine(walk.createWalkState(), home, 240, 12, { bias: 50 });
  ({ state, at } = walkLine(state, at, 240, 11, { bias: 100, startMs: 12_000 }));
  assert.equal(state.offsets.length, 2);
  assert.ok(walk.getCompassCorrection(state).confident, "un tramo raro no lo apaga");
  assert.ok(Math.abs(walk.getCompassCorrection(state).offsetDegrees + 50) <= 3, "y conserva la corrección buena");
  ({ state } = walkLine(state, at, 240, 11, { bias: 170, startMs: 23_000 }));
  assert.equal(walk.getCompassCorrection(state).confident, false);
});

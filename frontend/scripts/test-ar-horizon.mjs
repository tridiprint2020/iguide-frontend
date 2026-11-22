import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";

import {
  getArDeviceQuaternion,
  getArHorizonLine,
  getArSmoothingAlpha,
  getArViewTiltDegrees,
  getRelativeArViewQuaternion,
} from "../src/engine/arPoseEngine.ts";

const degrees = (radians) => radians * 180 / Math.PI;
const radians = (angle) => angle * Math.PI / 180;
const quaternion = (value) => new THREE.Quaternion(value.x, value.y, value.z, value.w);
const sample = (beta, alpha = 0, gamma = 0, screen = 0) => ({
  alphaDegrees: alpha,
  betaDegrees: beta,
  gammaDegrees: gamma,
  screenOrientationDegrees: screen,
});

function pitch(value) {
  assert.ok(value, "la referencia debe ser utilizable");
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion(value));
  return degrees(Math.asin(THREE.MathUtils.clamp(forward.y, -1, 1)));
}

function gravityInCamera(value) {
  assert.ok(value, "la referencia debe ser utilizable");
  return new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion(value).invert());
}

test("iniciar con la cámara inclinada conserva su elevación real", () => {
  for (const beta of [30, 60, 75, 90, 110, 140, 160]) {
    const pose = sample(beta, 42);
    const view = getRelativeArViewQuaternion(pose, pose);
    assert.ok(Math.abs(pitch(view) - (beta - 90)) < 1e-6,
      `beta=${beta}: se esperaba ${beta - 90}°, se obtuvo ${pitch(view)}°`);
  }
});

test("volver a nivel no conserva la inclinación del inicio", () => {
  for (const beta of [30, 60, 75, 110, 140, 160]) {
    const view = getRelativeArViewQuaternion(sample(beta, 42), sample(90, 42));
    assert.ok(Math.abs(pitch(view)) < 1e-6,
      `inicio beta=${beta}: el horizonte nivelado quedó en ${pitch(view)}°`);
  }
});

test("girar y cambiar de pantalla conserva la gravedad: 1296 combinaciones", () => {
  let combinations = 0;
  for (const beta of [40, 65, 90, 115, 140, 160]) {
    for (const referenceAlpha of [0, 67, 179]) {
      for (const gamma of [-25, 0, 25]) {
        const reference = sample(beta, referenceAlpha, gamma);
        for (const alpha of [0, 28, 89, 179, 270, 359]) {
          for (const screen of [0, 90, 180, 270]) {
            const current = sample(72, alpha, -12, screen);
            const view = getRelativeArViewQuaternion(reference, current);
            const expected = gravityInCamera(getArDeviceQuaternion(current));
            assert.ok(gravityInCamera(view).distanceTo(expected) < 1e-10,
              `se alteró la gravedad: ${JSON.stringify({ reference, current })}`);
            combinations += 1;
          }
        }
      }
    }
  }
  assert.equal(combinations, 1296);
});

test("recentrar conserva inclinación y roll, alineando solo el rumbo", () => {
  const current = sample(67, 135, -18);
  const before = getRelativeArViewQuaternion(sample(110, 42, 14), current);
  const after = getRelativeArViewQuaternion(current, current);
  assert.ok(gravityInCamera(before).distanceTo(gravityInCamera(after)) < 1e-10);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion(after));
  assert.ok(Math.abs(forward.x) < 1e-10);
  assert.ok(forward.z < 0);
});

test("una cámara físicamente nivelada tiene el mismo horizonte en retrato y paisaje", () => {
  // Posturas W3C equivalentes: se gira físicamente el teléfono junto con la pantalla.
  const poses = [sample(90), sample(0, 90, -90, 90), sample(-90, 180, 0, 180), sample(0, 270, 90, 270)];
  for (const pose of poses) {
    const view = getRelativeArViewQuaternion(pose, pose);
    assert.ok(Math.abs(pitch(view)) < 1e-6);
    assert.ok(Math.abs(getArViewTiltDegrees(view).roll) < 1e-6);
  }
});

test("una referencia apuntando al cenit o al suelo espera un rumbo utilizable", () => {
  for (const beta of [0, 180, 3, 177]) {
    const vertical = sample(beta, 42);
    assert.equal(getRelativeArViewQuaternion(vertical, vertical), null);
  }
  const reference = sample(90, 42);
  assert.ok(getRelativeArViewQuaternion(reference, sample(0, 42)),
    "una vez calibrado sí se permite mirar arriba y abajo");
});

test("la respuesta del filtro depende del tiempo, a 15, 30, 60 y 120 FPS", () => {
  const target = new THREE.Quaternion().setFromEuler(new THREE.Euler(radians(25), radians(70), radians(-12), "YXZ"));
  for (const timeConstant of [0.075, 0.20, 0.23]) {
    for (const fps of [15, 30, 60, 120]) {
      const view = new THREE.Quaternion();
      let position = 0;
      const durationSeconds = 0.2;
      for (let frame = 0; frame < durationSeconds * fps; frame += 1) {
        const alpha = getArSmoothingAlpha(1 / fps, timeConstant);
        view.slerp(target, alpha);
        position += (100 - position) * alpha;
      }
      const expectedAlpha = 1 - Math.exp(-durationSeconds / timeConstant);
      const expectedView = new THREE.Quaternion().slerp(target, expectedAlpha);
      assert.ok(view.angleTo(expectedView) < 1e-7, `${fps} FPS, tau=${timeConstant}`);
      assert.ok(Math.abs(position - 100 * expectedAlpha) < 1e-10);
    }
  }
  assert.equal(getArSmoothingAlpha(0, 0.075), 0, "una captura adicional sin tiempo transcurrido no mueve la vista");
  assert.equal(getArSmoothingAlpha(-1, 0.075), 0);
  assert.equal(getArSmoothingAlpha(NaN, 0.075), 0);
});

test("el paso por norte 359°/0° sigue el arco corto sin voltear la cámara", () => {
  const reference = sample(90);
  const from = quaternion(getRelativeArViewQuaternion(reference, sample(90, 359)));
  const to = quaternion(getRelativeArViewQuaternion(reference, sample(90, 1)));
  const middle = from.slerp(to, 0.5);
  assert.ok(middle.angleTo(new THREE.Quaternion()) < 1e-7);
});

test("el horizonte de diagnóstico está al centro cuando la cámara está nivelada", () => {
  for (const aspect of [9 / 16, 1, 16 / 9]) {
    const line = getArHorizonLine({ x: 0, y: 0, z: 0, w: 1 }, aspect, 62);
    assert.deepEqual(line, { x1: 0, y1: 0.5, x2: 1, y2: 0.5 });
  }
});

test("la línea de diagnóstico coincide con el plano horizontal proyectado", () => {
  for (const aspect of [9 / 16, 16 / 9]) {
    // A 9:16 el FOV horizontal es menor que el vertical, incluso con roll=90°.
    for (const pitch of [-10, 0, 10]) {
      for (const roll of [-90, -30, 0, 30, 90]) {
        const view = new THREE.Quaternion().setFromEuler(new THREE.Euler(radians(pitch), 0, radians(roll), "YXZ"));
        const camera = new THREE.PerspectiveCamera(62, aspect, 0.1, 20000);
        camera.quaternion.copy(view);
        camera.updateMatrixWorld();
        const line = getArHorizonLine(view, aspect, 62);
        assert.ok(line);
        for (const [x, y] of [[line.x1, line.y1], [line.x2, line.y2]]) {
          const ray = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).normalize();
          assert.ok(Math.abs(ray.y) < 1e-10, "el rayo del horizonte debe ser horizontal en el mundo");
        }
      }
    }
  }
});

test("mirar al cielo o al suelo saca el horizonte de pantalla", () => {
  for (const pitch of [-90, -80, 80, 90]) {
    const view = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), radians(pitch));
    assert.equal(getArHorizonLine(view, 9 / 16, 62), null);
    assert.ok(Math.abs(getArViewTiltDegrees(view).pitch - pitch) < 1e-6);
  }
  for (const aspect of [0, NaN, Infinity]) {
    assert.equal(getArHorizonLine(new THREE.Quaternion(), aspect, 62), null);
  }
});

test("la cámara filtra vibración y un salto aislado, sigue un giro real al segundo dato y cruza el norte", async () => {
  const { createArViewFilter, getArDeviceQuaternion } = await import("../src/engine/arPoseEngine.ts");
  const filter = createArViewFilter();
  const pose = a => getArDeviceQuaternion({ alphaDegrees: a, betaDegrees: 90, gammaDegrees: 0, screenOrientationDegrees: 0 });
  const origin = pose(359.8);
  assert.deepEqual(filter(origin, 0), origin);
  assert.deepEqual(filter(pose(0.15), 16), origin);
  assert.deepEqual(filter(pose(24), 32), origin);
  assert.deepEqual(filter(pose(24), 32), origin, "una actualización de GPS no es un nuevo dato de giro");
  assert.deepEqual(filter(pose(0), 48), origin);
  assert.deepEqual(filter(pose(20), 64), origin);
  assert.deepEqual(filter(pose(35), 80), pose(35));
  assert.deepEqual(filter(pose(90), 80, true), pose(90), "un recentrado aplica la nueva base de inmediato");
  assert.deepEqual(filter(pose(110), 600), pose(110), "se conserva la respuesta de un sensor lento");
});

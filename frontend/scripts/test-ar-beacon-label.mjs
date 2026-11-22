import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import {
  AR_MISSION_BEACON_ABOVE_GROUND_METERS,
  AR_PIN_HEIGHT_METERS,
  getArPinVisualScale,
  projectArMissionBeaconLabel,
} from "../src/engine/arPinVisualEngine.ts";

const portrait = { width: 390, height: 760 };
const landscape = { width: 760, height: 390 };
const label = { width: 112, height: 40 };
const rad = MathUtils.degToRad;

function cameraAt(pitch, yaw = 0, roll = 0, view = portrait) {
  const camera = new PerspectiveCamera(62, view.width / view.height, 0.1, 20000);
  camera.position.y = 1.65;
  camera.rotation.set(rad(pitch), rad(yaw), rad(roll), "YXZ");
  camera.updateMatrixWorld();
  return camera;
}

function preferredHeight(distance) {
  return AR_PIN_HEIGHT_METERS * getArPinVisualScale(distance, false) + 0.45;
}

function projection(camera, base, view = portrait) {
  const point = new Vector3();
  return projectArMissionBeaconLabel(camera, base, preferredHeight(base.length()), view, label, point)
    ? point : null;
}

function assertFits(point, view = portrait) {
  assert.ok(point, "el haz debe tener un tramo visible con espacio para el rótulo");
  const centerX = (point.x + 1) * view.width / 2;
  const bottomY = (1 - point.y) * view.height / 2;
  assert.ok(centerX - label.width / 2 >= -1e-6 && centerX + label.width / 2 <= view.width + 1e-6);
  assert.ok(bottomY - label.height >= -1e-6 && bottomY <= view.height + 1e-6);
  assert.ok(point.z >= -1 && point.z <= 1);
}

for (const distance of [68, 288]) {
  test(`Hotel Kiya a ${distance} m conserva el rótulo junto al pin al mirar al frente`, () => {
    const camera = cameraAt(0);
    const base = new Vector3(0, 0, -distance);
    const abovePin = new Vector3(0, preferredHeight(distance), -distance).project(camera);
    const actual = projection(camera, base);
    assertFits(actual);
    assert.ok(actual.distanceTo(abovePin) < 1e-9);
  });

  test(`Hotel Kiya a ${distance} m sigue mostrando su rótulo al levantar la cámara 45°`, () => {
    const camera = cameraAt(45);
    const base = new Vector3(0, 0, -distance);
    const original = base.clone();
    const abovePin = new Vector3(0, preferredHeight(distance), -distance).project(camera);
    assert.ok(abovePin.y < -1.08, "el ancla anterior ya salió del visor");
    const actual = projection(camera, base);
    assertFits(actual);
    const world = actual.clone().unproject(camera);
    assert.ok(Math.abs(world.x) < 1e-6 && Math.abs(world.z + distance) < 1e-6);
    assert.ok(world.y > preferredHeight(distance) && world.y <= AR_MISSION_BEACON_ABOVE_GROUND_METERS);
    assert.ok(base.equals(original), "subir el rótulo no debe mover el destino");
  });
}

test("oculta el rótulo si todo el faro queda fuera de vista, detrás o fuera de profundidad", () => {
  const base = new Vector3(0, 0, -288);
  assert.equal(projection(cameraAt(85), base), null);
  assert.equal(projection(cameraAt(-80), base), null);
  assert.equal(projection(cameraAt(0, 180), base), null);
  assert.equal(projection(cameraAt(0), new Vector3(0, 0, -25000)), null);
  assert.equal(projection(cameraAt(0), new Vector3(0, 0, -0.04)), null);
});

test("la etiqueta sigue al haz inclinado en paisaje y conserva la posición del destino al caminar", () => {
  const camera = cameraAt(38, 0, 18, landscape);
  const base = new Vector3(7, 0, -100);
  for (const viewerX of [0, 3, 5]) {
    camera.position.x = viewerX;
    camera.updateMatrixWorld();
    const point = projection(camera, base, landscape);
    assertFits(point, landscape);
    const world = point.clone().unproject(camera);
    assert.ok(Math.abs(world.x - base.x) < 1e-6 && Math.abs(world.z - base.z) < 1e-6);
  }
});

test("el rótulo de un haz lateral visible cabe entero en el móvil", () => {
  const camera = cameraAt(0);
  const distance = 68;
  const edgeX = distance * Math.tan(rad(31)) * camera.aspect;
  for (const side of [-1, 1]) {
    assertFits(projection(camera, new Vector3(side * edgeX * 0.99, 0, -distance)));
    assert.equal(projection(camera, new Vector3(side * edgeX * 1.1, 0, -distance)), null);
  }
});

test("una pantalla sin espacio para el rótulo no produce proyecciones ficticias", () => {
  const camera = cameraAt(0);
  const base = new Vector3(0, 0, -68);
  assert.equal(projection(camera, base, { width: 0, height: 0 }), null);
  assert.equal(projection(camera, base, { width: 390, height: 20 }), null);
});

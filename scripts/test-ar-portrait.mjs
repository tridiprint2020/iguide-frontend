import test from "node:test";
import assert from "node:assert/strict";
import { Box3 } from "three";
import { figures } from "../src/engine/arCollection.ts";
import { buildFigure } from "../src/engine/figures/model.ts";
import {
  composePortrait, fitPose, freezePhoto, gesture, initialPose,
  movePose, minSize, maxSize, figureScale,
} from "../src/engine/guardianPhoto.ts";

test("El guardián queda entero en las esquinas y es cuadrado al rotar o cambiar de tamaño", () => {
  for (const ratio of [9/16, 3/4, 1, 4/3, 16/9, 3]) {
    for (const size of [-1, minSize, .5, 1.5]) {
      for (const x of [-1,.5,2]) for (const y of [-1,.5,2]) {
        const p = fitPose({ x,y,size }, ratio);
        assert.ok(p.x >= p.width/2 && p.x + p.width/2 <= 1);
        assert.ok(p.y >= p.height/2 && p.y + p.height/2 <= 1);
        assert.ok(Math.abs(p.width * ratio - p.height) < 1e-9);
        assert.equal(p.size, Math.min(maxSize, Math.max(minSize, size)));
      }
    }
  }
});

test("Un dedo desplaza. Dos cambian el tamaño sin saltar al soltar uno", () => {
  const frame = { width: 300, height: 400 };
  const drag = movePose(initialPose, gesture([{x:180,y:164}]), gesture([{x:102,y:100}]), frame);
  assert.equal(drag.x, .5);
  assert.equal(drag.y, .5);
  assert.equal(drag.size, initialPose.size);
  const pinch = movePose(drag, gesture([{x:10,y:50},{x:20,y:50}]), gesture([{x:5,y:50},{x:25,y:50}]), frame);
  assert.equal(pinch.x, .5);
  assert.equal(pinch.size, maxSize);
  assert.deepEqual(movePose(pinch, gesture([{x:1,y:3}]), gesture([{x:1,y:3}]), frame), pinch);
  assert.equal(movePose(pinch, gesture([{x:2,y:3},{x:2,y:3}]), gesture([{x:2,y:3}]), frame).size, maxSize);
});

test("Hay margen para las seis figuras animadas, incluidas puntas de alas y astas", () => {
  assert.equal(figures.length, 6);
  const bounds = new Box3();
  for (const item of figures) {
    const actor = buildFigure(item.id);
    try {
      for (let n=0; n<96; n++) {
        actor.pose(.113*n);
        bounds.setFromObject(actor.model,true);
        for (const edge of [bounds.min.x, bounds.min.y, bounds.max.x, bounds.max.y]) {
          assert.ok(Math.abs(edge)*figureScale < 1, item.id);
        }
      }
    } finally { actor.dispose(); }
  }
});

function recordedCanvases(t) {
  const commands = [];
  const previous = globalThis.document;
  t.after(() => { if (previous) globalThis.document=previous; else delete globalThis.document; });
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, "canvas");
      return {
        getContext() { return {
          canvas: this,
          translate: (...args) => commands.push(["translate", ...args]),
          scale: (...args) => commands.push(["scale", ...args]),
          drawImage: (...args) => commands.push(["draw", ...args]),
          save: () => commands.push(["save"]),
          restore: () => commands.push(["restore"]),
          beginPath: () => {},
          roundRect: (...args) => commands.push(["round", ...args]),
          fill: () => commands.push(["fill"]),
          fillRect: (...args) => commands.push(["rect", ...args]),
          set fillStyle(v) { commands.push(["style", v]); },
        }; },
        toBlob(callback, type) { callback(new Blob(["jpeg"], {type})); },
      };
    },
  };
  return commands;
}

test("La selfie aplica una sola reflexión al fondo, con el mismo recorte de la pantalla", t => {
  const log = recordedCanvases(t);
  const camera = { videoWidth:1280, videoHeight:720 };
  const frame = freezePhoto(camera,3/4,true);
  assert.deepEqual([frame.width,frame.height],[540,720]);
  assert.deepEqual(log, [["translate",540,0],["scale",-1,1],["draw",camera,370,0,540,720,0,0,540,720]]);
  assert.throws(() => freezePhoto({videoWidth:0,videoHeight:0},1));
});

test("El JPEG lleva una copia limpia de la foto y la figura exactamente donde se soltó", async t => {
  const log = recordedCanvases(t);
  const bitmap = { width: 4000, height:3000 };
  const frame = freezePhoto(bitmap,4/3);
  const figure = {};
  const jpeg = await composePortrait(frame,figure,{x:.25,y:.75,size:.5});
  assert.equal(jpeg.type,"image/jpeg");
  assert.deepEqual(log, [
    ["draw",bitmap,0,0,4000,3000,0,0,1920,1440],
    ["draw",frame,0,0],
    ["draw",figure,120,720,720,720],
  ]);
});

test("Toda Foto AR lleva el logo de I·GUIDE en la esquina contraria a la figura", async t => {
  const log = recordedCanvases(t);
  const frame = freezePhoto({ width: 1080, height: 1440 }, 3/4);
  const figure = {}, logo = {};
  const brand = { image: logo, width: 520, height: 305 };
  log.length = 0;
  await composePortrait(frame, figure, initialPose, brand); // figura a la derecha
  // lado corto 1080 · logo 216×127 · relleno 17 · margen 32 · pastilla 250×161
  assert.deepEqual(log.slice(2), [
    ["save"], ["style","rgba(20,20,20,.42)"], ["round",32,1247,250,161,25.5], ["fill"],
    ["draw",logo,49,1264,216,127], ["restore"],
  ]);
  log.length = 0;
  await composePortrait(frame, figure, { x:.2, y:.7, size:.4 }, brand); // figura a la izquierda
  assert.deepEqual(log.find(c=>c[0]==="draw"&&c[1]===logo), ["draw",logo,815,1264,216,127]);
  log.length = 0;
  await composePortrait(frame, figure, initialPose); // sin imagen de marca, la foto se guarda igual
  assert.equal(log.some(c=>c[0]==="save"), false);
});

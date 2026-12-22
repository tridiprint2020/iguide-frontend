import * as T from "three";
import { buildFigure } from "./model.ts";

// La misma figura y el mismo fotograma se usan en el visor, la foto AR y la ficha.
export function figureStage(id: string) {
  const actor = buildFigure(id);
  const stage = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.01,40);
  camera.position.z = 10;
  const key = new T.DirectionalLight(0xfff2e0,2.12);
  key.position.set(4,7,5);
  const rim = new T.DirectionalLight(0xacefff,1.83);
  rim.position.set(-3,2,-4);
  stage.add(actor.model, key, rim, new T.HemisphereLight(0xfffaf5,0xf3dcee,1.92));
  let lastWidth = 0, lastHeight = 0;
  return {
    draw(renderer: T.WebGLRenderer, width: number, height: number,
      x: number, y: number, diameter: number, time: number, still: boolean, turn=0) {
      if (width <= 0 || height <= 0 || diameter <= 0) return;
      const units = 2 / Math.min(width,height);
      if (width !== lastWidth || height !== lastHeight) {
        camera.left=-width/2; camera.right=width/2;
        camera.top=height/2; camera.bottom=-height/2;
        camera.zoom = 1 / units;
        camera.updateProjectionMatrix();
        lastWidth=width; lastHeight=height;
      }

      actor.model.position.set((x-width/2)*units,(height/2-y)*units,0);
      actor.model.scale.setScalar(diameter*units/2);
      actor.pose(time,still,turn);
      renderer.render(stage,camera);
    },
    dispose: actor.dispose,
  };
}

export type FigureStage = ReturnType<typeof figureStage>;

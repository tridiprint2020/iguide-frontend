import * as T from "three";
import { mammal, bird } from "./guardians.ts";
import { mate, loom } from "./crafts.ts";
import { joint, type Pose } from "./sculpt.ts";

const creators: Record<string, (root:T.Group)=>Pose> = {
  atoq: root => mammal(root,true),
  taruka: root => mammal(root,false),
  picaflor: root => bird(root,true),
  condor: root => bird(root,false),
  "mate-burilado": mate,
  "telar-wanka": loom,
};

export function buildFigure(id: string) {
  if (!Object.hasOwn(creators,id)) throw Error("Unknown collectible");
  const model = new T.Group(), pivot = joint(model), body = joint(pivot);
  const animate = creators[id](body);
  animate(0);
  const bounds = new T.Box3().setFromObject(body,true);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  pivot.scale.setScalar(1.86 / Math.max(size.x,size.y,size.z));
  const rest = body.position.clone();
  return {
    model,
    pose(seconds: number, still = false, turn = 0) {
      const t = still ? 0 : seconds;
      body.position.copy(rest);
      animate(t);
      body.position.sub(center);
      pivot.rotation.y = turn;
      pivot.position.y = .039*Math.sin(t*2.2);
    },
    dispose() {
      model.removeFromParent();
      model.traverse(child=>{
        if (child instanceof T.Mesh) {
          child.geometry.dispose();
          child.material.dispose();
        }
      });
      model.clear();
    }
  };
}
export type Figure = ReturnType<typeof buildFigure>;

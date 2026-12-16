import * as T from "three";

type Point = [number, number, number];
const Y = new T.Vector3(0, 1, 0);
export type Pose = (seconds: number) => void;

export function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

// Solo hay una malla por segmento articulado. Los colores se guardan en sus
// vértices para evitar un draw call por pluma, hilo o punto del tejido.
export class Section {
  private xyz: number[] = [];
  private rgb: number[] = [];

  private add(shape: T.BufferGeometry, color: number) {
    const position = shape.getAttribute("position");
    const c = new T.Color(color);
    for (let i = 0; i < (shape.index?.count ?? position.count); i++) {
      const j = shape.index?.getX(i) ?? i;
      this.xyz.push(position.getX(j),position.getY(j),position.getZ(j));
      this.rgb.push(c.r,c.g,c.b);
    }
    shape.dispose();
  }

  oval(c: number, center: Point, radii: Point, angle = 0, pitch = 0) {
    this.add(new T.SphereGeometry(1,12,8).scale(...radii).rotateX(pitch).rotateZ(angle).translate(...center), c);
  }

  box(c: number, center: Point, sides: Point, pitch = 0, angle = 0) {
    this.add(new T.BoxGeometry(...sides).rotateX(pitch).rotateZ(angle).translate(...center), c);
  }

  stem(c: number, from: Point, to: Point, radius: number, tip = radius, sides = 10) {
    const delta = new T.Vector3(...to).sub(new T.Vector3(...from));
    const mid = new T.Vector3(...from).addScaledVector(delta, .5);
    const shaft = new T.CylinderGeometry(tip,radius,delta.length(),sides);
    this.add(shaft.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,delta.normalize()))
      .translate(mid.x,mid.y,mid.z),c);
  }

  triangle(c: number, a: Point,b: Point,d: Point) {
    const tint = new T.Color(c);
    this.xyz.push(...a,...b,...d);
    for (let i=0;i<3;i++) this.rgb.push(tint.r,tint.g,tint.b);
  }

  finish(parent: T.Object3D) {
    const shape = new T.BufferGeometry();
    shape.setAttribute("position",new T.Float32BufferAttribute(this.xyz,3));
    shape.setAttribute("color",new T.Float32BufferAttribute(this.rgb,3));
    shape.computeVertexNormals();
    const material = new T.MeshStandardMaterial({
      vertexColors:true, flatShading:true, roughness:.74, metalness:.04, side:T.DoubleSide,
    });
    parent.add(new T.Mesh(shape,material));
  }
}

export function eyes(section: Section, x: number, y: number, z: number, radius: number) {
  for (const s of [-1,1]) {
    section.oval(0x2c1327,[s*x,y,z],[radius,radius*1.2,radius*.75]);
    section.oval(0xffffff,[s*x-radius*.18,y+radius*.38,z+radius*.65],[radius*.27,radius*.27,radius*.16]);
  }
}

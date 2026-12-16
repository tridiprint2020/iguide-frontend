import type { Group } from "three";
import { joint, Section, type Pose } from "./sculpt.ts";

const {sin,cos,abs,PI} = Math;
const brown = 0x58261b, ochre = 0xb65016, honey = 0xfa9c38;
const cream = 0xffdda0, carmine=0xad1044, orange=0xf14622, turquoise=0x058e93;

// El relieve se dibuja sobre la superficie de revolución, también por detrás.
export function mate(root: Group): Pose {
  const carving = new Section();
  const profile = [[.02,-.79],[.31,-.78],[.51,-.675],[.692,-.47],[.763,-.24],
    [.752,-.012],[.69,.153],[.578,.30],[.355,.484],[.314,.608],[.37,.643],
    [.366,.694],[.26,.753],[.134,.78],[0,.788]];
  for (let row=0; row<profile.length-1; row++) {
    const [r,y] = profile[row], [r2,y2] = profile[row+1];
    const rows = [2,3,5,7,8].includes(row) ? 8 : 1;
    function point(i:number,j:number):[number,number,number] {
      const angle=i*2*PI/96, radius=r+(r2-r)*j/rows;
      return [radius*sin(angle),y+(y2-y)*j/rows,radius*cos(angle)];
    }
    for (let i=0;i<96;i++) for (let j=0;j<rows;j++) {
      const mid = abs(i%12-5.5), band = abs(j-3.5);
      let tint = [0,1,9,11].includes(row) ? ochre : honey;
      if (row===2 || row===7) tint = j===0 || j===7 || mid+band<3.6 ?
        (mid+band<1.6 ? cream : brown) : honey;
      if (row===3 && (j===0 || j===7 || (j>2 && j<5 && mid<4) || mid<1)) tint=brown;
      if (row===5) tint = j <= abs(i%16-7.5)*.84 ? (i%2 ? ochre : 0xe5781d) : 0xffbe61;
      if (row===8 && abs(j-mid)<1) tint=brown;
      if (row===4 && i%6===0) tint=ochre;
      if (row===12 && i%4===0) tint=brown;
      carving.triangle(tint,point(i,j),point(i+1,j),point(i,j+1));
      carving.triangle(tint,point(i+1,j),point(i+1,j+1),point(i,j+1));
    }
  }
  carving.oval(ochre,[0,.829,0],[.145,.097,.145]);
  carving.stem(brown,[0,.638,0],[0,.651,0],.372,.372,48);
  carving.stem(ochre,[0,-.82,0],[0,-.768,0],.302,.33,48);
  carving.finish(root);
  return t=>root.rotation.set(.19+.075*sin(t*1.9),t*.46,.062*cos(t*1.4));
}

export function loom(root: Group): Pose {
  const wood = new Section();
  for (const s of [-1,1]) {
    for (const z of [-.48,.52]) {
      const h = z<0 ? 1.57 : .95;
      wood.box(ochre,[s*.695,h/2-.77,z],[.12,h,.14]);
      wood.box(honey,[s*.695,-.766,z],[.18,.083,.195]);
    }
    wood.box(0x913709,[s*.695,-.618,0],[.1,.129,1.108]);
    wood.box(ochre,[s*.695,0,.01],[.096,.095,1.093]);
    wood.stem(honey,[s*.69,.017,.26],[s*.69,.565,-.49],.039);
    wood.box(honey,[s*.38,-.574,0],[.104,.065,.973],.125);
    wood.stem(cream,[s*.33,.498,-.2],[s*.33,.685,-.48],.018);
  }
  for (const [y,z] of [[.685,-.48],[.039,-.48],[.03,.52],[-.62,-.45]]) {
    wood.stem(honey,[-.83,y,z],[.83,y,z],.08);
    for(const s of [-1,1]) wood.stem(brown,[s*.753,y,z],[s*.85,y,z],.051);
  }
  wood.stem(ochre,[-.564,.503,-.2],[.564,.503,-.2],.046);
  for(let k=-12;k<=12;k++) {
    const x = k*.04;
    wood.stem(cream,[x,.492,-.2],[x,.13,-.175],.008,.008,5);
    wood.stem(cream,[x,.13,-.175],[x,.125,.524],.009,.009,5);
  }
  // Trama de algodón que gira sobre el rodillo frontal.
  const bands=[carmine,orange,carmine,turquoise,cream,carmine,orange,carmine];
  for(let j=0;j<8;j++) wood.box(bands[j],[0,.134,j*.061+.08],[.99,.022,.061]);
  wood.box(carmine,[0,-.046,.599],[.991,.394,.054]);
  for(let j=0;j<11;j++) for (let i=-14;i<=14;i++) {
    const d=abs(i)+abs(j-5);
    const color=j===0 || j===10 ? turquoise : j===1 || j===9 ? orange :
      d<=1 ? turquoise : d<=4 ? 0xffb116 :
      abs(abs(i)-10)+abs(j-5)<=2 ? cream : (j===5 || i%7===0 ? orange : carmine);
    wood.box(color,[i*.034,.125-j*.034,.634],[.034,.034,.022]);
  }
  wood.finish(root);
  const shuttle = joint(root,0,.189,.235);
  const thread = new Section();
  thread.oval(ochre,[0,0,0],[.203,.043,.064]);
  thread.oval(0xffb748,[0,.026,0],[.188,.035,.065]);
  thread.stem(carmine,[-.109,.053,0],[.109,.053,0],.033);
  thread.finish(shuttle);
  return t=>{
    root.rotation.set(.31,.45+.24*sin(t*.78),0);
    shuttle.position.x=.299*sin(t*2.4);
    shuttle.rotation.z=.052*cos(2.4*t);
  };
}

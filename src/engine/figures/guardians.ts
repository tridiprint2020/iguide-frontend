import type { Group } from "three";
import { Section, joint, eyes, type Pose } from "./sculpt.ts";

const cream = 0xffe5bb, dark = 0x301f32, gold = 0xffbe48;
const { sin,cos } = Math;

export function mammal(root: Group, fox: boolean): Pose {
  const fur = fox ? 0xd9531e : 0xab603b;
  const light = fox ? 0xff882a : 0xd78d54;
  const head = joint(root,0,fox ? .29 : .44,.28);
  const body = new Section(), face = new Section();
  body.oval(fur,[0,-.2,-.06],[.35,.5,.46],0,-.38);
  body.oval(light,[0,-.06,.2],[.31,.45,.3],0,.28);
  body.oval(cream,[0,-.085,.402],[.21,.305,.129]);
  if (!fox) body.stem(light,[0,.02,.2],[0,.43,.29],.245,.195);
  const ears: Group[] = [];
  for (const s of [-1,1]) {
    body.oval(fur,[s*.26,-.46,-.2],[.195,.245,.31]);
    body.stem(fur,[s*.155,-.19,.28],[s*.165,-.69,.35],.105,.072);
    body.oval(dark,[s*.17,-.697,.38],[.105,.079,.148]);
    body.oval(dark,[s*.34,-.69,-.07],[.111,.078,.17]);
    const ear = joint(head,s*.26,.2,-.04);
    ears.push(ear);
    const blade = new Section();
    if (fox) {
      blade.stem(dark,[0,0,0],[s*.122,.435,-.08],.228,.016,4);
      blade.triangle(0xff9377,[-.115,.02,.119],[.115,.02,.119],[s*.104,.35,-.028]);
      face.oval(cream,[s*.251,-.117,.169],[.228,.115,.163],s*.25);
      face.oval(light,[s*.215,.145,.274],[.083,.026,.036],s*-.33);
    } else {
      blade.oval(fur,[s*.124,.08,0],[.223,.103,.073],s*.52);
      blade.oval(0xffbc95,[s*.145,.092,.045],[.142,.062,.04],s*.52);
      // La taruka tiene astas bifurcadas.
      face.stem(0x583232,[s*.125,.208,-.066],[s*.213,.51,-.133],.049,.032);
      face.stem(0x79402b,[s*.213,.50,-.133],[s*.31,.786,-.185],.036,.009);
      face.stem(0x935138,[s*.204,.46,-.112],[s*.119,.68,.021],.034,.008);
      face.oval(cream,[s*.183,.077,.267],[.097,.035,.039],-s*.25);
    }
    blade.finish(ear);
  }
  body.oval(0x008c91,[0,.071,.218],[.33,.091,.327]);
  body.box(gold,[0,.006,.553],[.127,.127,.038],0,.785);
  body.box(0xbe1342,[0,.006,.577],[.073,.073,.018],0,.785);
  body.finish(root);
  face.oval(light,[0,0,0],fox ? [.447,.364,.357] : [.356,.35,.335]);
  face.oval(cream,[0,-.162,.30],[.186,.131,.18]);
  face.oval(dark,[0,-.135,.445],[.087,.059,.05]);
  eyes(face,fox ? .19 : .165,.005,.315,fox ? .067 : .065);
  face.finish(head);
  const tail = joint(root,.09,-.47,-.38);
  const brush = new Section();
  if (fox) {
    brush.stem(fur,[0,0,0],[.38,.066,-.15],.085,.18);
    brush.oval(fur,[.462,.185,-.14],[.216,.35,.194],-.62);
    brush.stem(light,[.618,.37,-.138],[.714,.59,-.135],.204,.142);
    brush.stem(cream,[.714,.59,-.135],[.64,.875,-.098],.145,.012);
  } else brush.oval(cream,[0,0,-.12],[.118,.124,.15]);
  brush.finish(tail);
  return t => {
    head.rotation.set(.085*sin(2.3*t),.235*sin(1.37*t),.088*cos(1.93*t));
    ears[0].rotation.z = .2*Math.pow(Math.max(0,sin(3.6*t)),14);
    ears[1].rotation.z = -.14*Math.pow(Math.max(0,sin(3.6*t-.6)),14);
    tail.rotation.z = .153*sin(2.6*t);
    tail.rotation.y = .275*sin(2.6*t-.45);
    root.rotation.y = fox ? -.25 : .25;
  };
}

export function bird(root: Group, humming: boolean): Pose {
  const ink = 0x222641, green=0x00877f, blue=0x224c95;
  const body = new Section();
  const wings = [-1,1].map(side => {
    const pivot = joint(root,side*.109,.018,0);
    const part = new Section();
    const length = humming ? .744 : 1.045;
    part.oval(humming ? green : ink,[side*length*.43,.003,.01],[length*.49,.07,.224]);
    for (let f=0; f<9; f++) {
      const x = side*length*(.36+f*.071);
      const tint = humming ? [0x27c7b5,green,blue,0x343378][Math.floor(f/2.5)] : (f%2 ? 0x252139 : 0x393f57);
      part.oval(tint,[x,f*.004,.14-f*.037],[.085,.035,.32-f*.012],0,0);
    }
    if (!humming) part.oval(0xfffcde,[side*.469,.046,.028],[.341,.042,.167]);
    else part.oval(0x64e4b1,[side*.239,.053,.016],[.23,.026,.075]);
    part.finish(pivot);
    return pivot;
  });
  if (humming) {
    body.oval(green,[0,-.029,.02],[.193,.219,.397],0,-.69);
    body.oval(0x87fbd8,[0,-.112,.158],[.148,.12,.244],0,-.72);
    body.oval(0x036979,[0,.216,.222],[.197,.195,.19]);
    body.oval(0x26d7b3,[0,.32,.237],[.16,.099,.14]);
    body.oval(0xc41a8c,[0,.111,.339],[.151,.14,.108]);
    body.oval(0xfa5799,[0,.159,.381],[.117,.073,.082]);
    body.stem(dark,[0,.221,.362],[0,.34,1.01],.032,.003);
    for(const s of [-1,1]) {
      body.oval(blue,[s*.064,-.39,-.311],[.059,.06,.305],s*.15,-.755);
      body.oval(0x19cfcd,[s*.09,-.571,-.518],[.045,.042,.079],0,-.755);
      body.oval(cream,[s*.145,.213,.287],[.059,.061,.068]);
    }
    eyes(body,.148,.226,.321,.046);
  } else {
    body.oval(ink,[0,-.052,-.04],[.211,.208,.436]);
    body.oval(0xfff5db,[0,.093,.264],[.237,.164,.176]);
    body.oval(0xab3155,[0,.169,.377],[.15,.161,.158]);
    body.oval(0xe34a3b,[0,.316,.382],[.052,.076,.10]);
    body.oval(gold,[0,.11,.533],[.107,.085,.124]);
    body.stem(0xf69c28,[0,.094,.594],[0,-.015,.608],.06,.01);
    eyes(body,.092,.206,.496,.038);
    for(let s=-2;s<=2;s++) body.oval(ink,[s*.06,-.093,-.512],[.087,.035,.25],0,-.22);
  }
  body.finish(root);
  return t => {
    const flap = humming ? .37+.63*sin(24*t) : .15+.22*sin(2.31*t);
    wings[0].rotation.z = -flap;
    wings[1].rotation.z = flap;
    root.rotation.set(humming ? .04 : .36, (humming ? .91 : -.32)+.19*sin(t*1.81), .097*sin(2.1*t));
    root.position.y = .061*sin(3.8*t);
  };
}

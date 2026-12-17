import assert from "node:assert/strict";
import {test} from "node:test";
import {brandRect, brandSideFor, drawBrand} from "../src/engine/photoBrand.ts";

const brand={image:{},width:520,height:305};

test("La marca mide lo mismo en vertical, horizontal y cuadrada, y nunca sale de la foto",()=>{
  for (const [w,h] of [[1080,1440],[1440,1080],[720,720],[540,720],[1920,1080]]) {
    for (const side of ["left","right"]) {
      const {box,logo}=brandRect(w,h,brand,side);
      const short=Math.min(w,h);
      assert.equal(logo.width,Math.round(short*.26));
      assert.ok(box.x>=0 && box.y>=0 && box.x+box.width<=w && box.y+box.height<=h,`${w}x${h} ${side}`);
      assert.ok(Math.abs(logo.width/logo.height-520/305)<.02);
    }
  }
  assert.equal(brandSideFor(.76),"left");
  assert.equal(brandSideFor(.5),"right");
});

test("Sin la imagen del logo, la captura sigue sin dibujar nada encima",()=>{
  const calls=[];
  const ctx=new Proxy({},{get:(_,k)=>(...a)=>calls.push(k),set:()=>true});
  drawBrand(ctx,1000,1000,undefined);
  drawBrand(ctx,1000,1000,{image:{},width:0,height:0});
  assert.equal(calls.length,0);
});

test("Sin roundRect (navegadores antiguos) la pastilla se dibuja como rectángulo",()=>{
  const calls=[];
  const ctx={save(){},restore(){},fillStyle:"",fillRect:(...a)=>calls.push(["rect",...a]),drawImage:(...a)=>calls.push(["draw",a[1],a[2]])};
  drawBrand(ctx,1000,800,brand,"right");
  assert.equal(calls[0][0],"rect");
  assert.equal(calls[1][0],"draw");
});

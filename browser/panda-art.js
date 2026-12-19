/* Original red-panda sprite pack. 17 isolated hand-rendered poses, actual
   emulated state drives selection; authored timing never changes game physics. */
(function(root){
'use strict';
const CLIPS={
 idle:{frames:[0],fps:1,loop:true},
 walk:{frames:[1,2,3,4],fps:10,loop:true},
 run:{frames:[5,6,7,8],fps:15,loop:true},
 jump:{frames:[9,10,10],fps:30,loop:false},
 fall:{frames:[11],fps:1,loop:true},
 land:{frames:[12,12,0],fps:28,loop:false},
 crouch:{frames:[9,13],fps:18,loop:false},
 attack:{frames:[9,14,14,14,0],fps:20,loop:false},
 hurt:{frames:[15,15,0],fps:18,loop:false},
 celebrate:{frames:[16],fps:1,loop:true}
};
function frameAt(id,seconds){const c=CLIPS[id]||CLIPS.idle,i=Math.floor(Math.max(0,Number(seconds)||0)*c.fps);return c.frames[c.loop?i%c.frames.length:Math.min(i,c.frames.length-1)]}
function geometry(id,seconds){const t=Math.max(0,Number(seconds)||0);let dy=0,stretch=1;if(id==='idle'){stretch=1+0.013*Math.sin(t*3.2)}else if(id==='fall'){stretch=1+0.015*Math.sin(t*8)}else if(id==='celebrate'){dy=-2*Math.abs(Math.sin(t*12));stretch=1+.016*Math.sin(t*12)}return {dy,stretch}}
let cached=null;
function load(){if(!cached)cached=new Promise((resolve,reject)=>{const a=new Image();a.onload=()=>{if(a.naturalWidth!==640||a.naturalHeight!==512){reject(Error('Ungültiger Panda-Spritebogen'));return}resolve(a)};a.onerror=()=>reject(Error('Panda-Grafik konnte nicht dekodiert werden'));a.src=PANDA_ATLAS_URI});return cached}
function draw(g,atlas,id,seconds,w,h){const tile=frameAt(id,seconds),p=geometry(id,seconds);g.save();g.translate(0,h*(1-p.stretch+p.dy/128));g.scale(1,p.stretch);g.drawImage(atlas,tile%5*128,Math.floor(tile/5)*128,128,128,0,0,w,h);g.restore();return tile}
const api={CLIPS,frameAt,geometry,load,draw,tileCount:17};
if(typeof module!=='undefined')module.exports=api;else root.PandaArt=api;
})(typeof globalThis!=='undefined'?globalThis:this);

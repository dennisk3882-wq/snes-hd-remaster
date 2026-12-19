/* Optional local OAM replacement profile for the user's matching ROM.
   This contains only observed metadata and selectors, no ROM/game assets. */
(function(root){
'use strict';
const PROFILE=Object.freeze({
 ids:['b5be1dba3012b6811a5660fbf2981cb23cdd1e48f845a42df00f0f55b19f0392','524288-3261891902-374939826'],
 headerlessSize:524288,a:68,b:69,tileA:0,tileB:2,palette:0,w:16,h:16,dx:0,dy:16
});
async function identify(bytes,hash){
 const v=bytes.length===PROFILE.headerlessSize+512?bytes.subarray(512):bytes;
 if(v.length!==PROFILE.headerlessSize)return null;
 return PROFILE.ids.includes(await hash(v))?PROFILE:null;
}
function configure(m,p,enabled){m._figure_clear();if(!enabled)return false;if(!m._figure_pair||!m._figure_pair(p.a,p.b,p.tileA,p.tileB,p.palette,p.w,p.h,p.dx,p.dy))return false;m._figure_enable(1);return true}
const sign=v=>v<128?v:v-256;
function geometry(objects,p,ram){
 const a=objects.find(o=>o.slot===p.a&&o.suppressed),b=objects.find(o=>o.slot===p.b&&o.suppressed);if(!a&&!b)return null;
 const x=a?a.x:b.x-p.dx,y=a?a.y:b.y-p.dy,o=a||b;
 // Size is a rendering preference only; anchor feet to the native two-part sprite.
 const size=ram&&ram.length>0x7d&&ram[0x19]>0?32:21,cx=x+p.w/2,foot=y+p.dy+p.h;
 return {x:Math.round(cx-size/2),y:foot-size,w:size,h:size,priority:o.priority,flags:(o.flags^1)&3};
}
function state(ram,prev,frame,geometry){
 if(!ram||ram.length<0x80)return 'idle';
 const vx=sign(ram[0x7b]),vy=sign(ram[0x7d]),air=!!ram[0x72];
 if(air)return vy<0?'jump':'fall';
 if(ram[0x73])return 'crouch';
 if(prev==='jump'||prev==='fall')return 'land';
 if(prev==='land'&&geometry&&frame-geometry.lastTransition<6)return 'land';
 if(Math.abs(vx)>34)return 'run';if(Math.abs(vx)>1)return 'walk';return 'idle';
}
const api={PROFILE,identify,configure,geometry,state};if(typeof module!=='undefined')module.exports=api;else root.LocalFigure=api;
})(typeof globalThis!=='undefined'?globalThis:this);

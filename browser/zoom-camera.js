/* View-only camera: all geometry stays in the unmodified native frame.
   Zoom never changes the emulator, collision boxes, or game timing. */
(function(root){
'use strict';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const LEVELS=[1,1.25,1.5,1.75,2,2.5,3];
function calculate({sw,sh,vw,vh,zoom=1,target=null,follow=true,overview=false,previous=null,dt=1/60}){
 if(![sw,sh,vw,vh].every(v=>Number.isFinite(v)&&v>0))return null;
 const fit=Math.min(vw/sw,vh/sh),cover=Math.max(vw/sw,vh/sh),requested=zoom==='fill'?cover/fit:clamp(Number(zoom)||1,1,3);
 // A known tracked figure may disappear in a title/map/transition. Preserve
 // the whole original screen instead of zooming onto an unrelated sprite.
 const hasTarget=target&&[target.x,target.y,target.w,target.h].every(Number.isFinite)&&target.w>0&&target.h>0;
 const actual=follow&&overview&&!hasTarget?1:requested,scale=fit*actual;
 const cw=Math.min(sw,vw/scale),ch=Math.min(sh,vh/scale),dw=cw*scale,dh=ch*scale;
 const cx=hasTarget&&follow?target.x+target.w/2+(target.flags&1?-1:1)*Math.min(cw*.12,20):sw/2;
 const cy=hasTarget&&follow?target.y+target.h*.52:sh/2;
 let x=clamp(cx-cw/2,0,Math.max(0,sw-cw)),y=clamp(cy-ch*.55,0,Math.max(0,sh-ch));
 if(hasTarget&&follow&&previous&&previous.sw===sw&&previous.sh===sh&&Math.abs(previous.cw-cw)<.001&&Math.abs(previous.ch-ch)<.001){
   const jump=Math.abs(x-previous.x)>cw*.42||Math.abs(y-previous.y)>ch*.42;
   if(!jump){const k=1-Math.exp(-clamp(dt,.001,.12)*15);x=previous.x+(x-previous.x)*k;y=previous.y+(y-previous.y)*k}
 }
 if(hasTarget&&follow){
   // Smooth motion, but never let the tracked character disappear at the edge.
   const marginX=Math.min(cw*.09,8),marginY=Math.min(ch*.09,8);
   if(target.w+2*marginX<cw)x=clamp(x,target.x+target.w+marginX-cw,target.x-marginX);
   if(target.h+2*marginY<ch)y=clamp(y,target.y+target.h+marginY-ch,target.y-marginY);
 }
 x=clamp(x,0,Math.max(0,sw-cw));y=clamp(y,0,Math.max(0,sh-ch));
 return {sw,sh,x,y,cw,ch,dx:(vw-dw)/2,dy:(vh-dh)/2,dw,dh,scale,zoom:actual,requested,tracking:!!(hasTarget&&follow)};
}
function next(current,direction){const n=Number(current)||1;if(direction>0)return LEVELS.find(v=>v>n+.0001)??LEVELS.at(-1);return LEVELS.findLast(v=>v<n-.0001)??LEVELS[0]}
const api={calculate,next,LEVELS};if(typeof module!=='undefined')module.exports=api;else root.ZoomCamera=api;
})(typeof globalThis!=='undefined'?globalThis:this);

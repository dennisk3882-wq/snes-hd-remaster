/* Generic, game-independent 8×8 fingerprint matcher and own 32×32 textures. */
(function(root){
'use strict';
const SIZE=8,TEX=32,MAX=32,BASE=16777619,POW=(()=>{let p=1;for(let i=1;i<SIZE;i++)p=Math.imul(p,BASE);return p})(),u=x=>x>>>0;
function rowHash(src,i){let h=0;for(let x=0;x<SIZE;x++)h=u(Math.imul(h,BASE)+src[i+x]+1);return h}
function fullHash(src,w,x,y){let a=2166136261,b=0x9e3779b9;for(let j=0;j<SIZE;j++)for(let i=0;i<SIZE;i++){let p=src[(y+j)*w+x+i];a=Math.imul(a^p,16777619);b=u(Math.imul(b,2246822519)+p+1)}return [u(a),u(b)]}
function fingerprint(src,w,h,x,y,format,layer=0){
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+SIZE>w||y+SIZE>h)return null;
 const colors=new Set();let best=-1,anchor=0;for(let row=0;row<SIZE;row++){const rowColors=new Set();let changes=0,prev=-1;for(let col=0;col<SIZE;col++){const v=src[(y+row)*w+x+col];colors.add(v);rowColors.add(v);if(col&&v!==prev)changes++;prev=v}const score=rowColors.size*8+changes;if(score>best){best=score;anchor=row}}
 if(colors.size<2)return null;const [a,b]=fullHash(src,w,x,y);
 return {a,b,anchor,hash:rowHash(src,(y+anchor)*w+x),format,layer};
}
function key(sig){return [sig.format,sig.layer||0,sig.a,sig.b].join(':')}
function matchSingle(src,w,h,format,rules){
 if(!rules.length||w<SIZE||h<SIZE)return [];
 const table=new Map();for(let i=0;i<rules.length;i++){const sig=rules[i].sig;if(sig.format!==format)continue;const list=table.get(sig.hash)||[];list.push([sig,i]);table.set(sig.hash,list)}
 if(!table.size)return [];
 const hits=[],used=new Uint8Array(w*h),limit=4096;
 function check(rh,x,row){const list=table.get(rh);if(!list)return;for(const [sig,index] of list){const y=row-sig.anchor;if(y<0||y+SIZE>h)continue;if(used[y*w+x])continue;const [a,b]=fullHash(src,w,x,y);if(a!==sig.a||b!==sig.b)continue;let overlaps=false;for(let j=0;j<SIZE&&!overlaps;j++)for(let i=0;i<SIZE;i++)if(used[(y+j)*w+x+i]){overlaps=true;break}if(overlaps)continue;for(let j=0;j<SIZE;j++)used.fill(1,(y+j)*w+x,(y+j)*w+x+SIZE);hits.push({x,y,index});if(hits.length>=limit)return}}
 for(let y=0;y<h;y++){const p=y*w;let rh=rowHash(src,p);check(rh,0,y);for(let x=1;x<=w-SIZE;x++){rh=u(Math.imul(u(rh-Math.imul(src[p+x-1]+1,POW)),BASE)+src[p+x+SIZE-1]+1);check(rh,x,y);if(hits.length>=limit)return hits}}
 return hits;
}
function project(src,tags,layer){if(!layer)return src;if(!tags||tags.length<src.length)return null;const out=new Uint32Array(src.length);for(let i=0;i<src.length;i++)out[i]=tags[i]===layer?src[i]:65536;return out}
function scopedFingerprint(src,tags,w,h,x,y,format,layer=0){const view=project(src,tags,layer);return view?fingerprint(view,w,h,x,y,format,layer):null}
function match(src,w,h,format,rules,tags=null){
 const groups=new Map();rules.forEach((r,index)=>{const l=r.sig.layer||0,items=groups.get(l)||[];items.push({r,index});groups.set(l,items)});
 const hits=[];for(const [layer,items] of [...groups].sort((a,b)=>a[0]-b[0])){const view=project(src,tags,layer);if(!view)continue;for(const hit of matchSingle(view,w,h,format,items.map(x=>x.r)))hits.push({x:hit.x,y:hit.y,index:items[hit.index].index,layer})}return hits
}
function encode(pixels){let binary='';for(const p of pixels)binary+=String.fromCharCode(p);return btoa(binary)}
function decode(encoded){if(typeof encoded!=='string'||encoded.length!==5464||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw Error('Ungültige Texturdaten');const raw=atob(encoded);if(raw.length!==TEX*TEX*4)throw Error('Textur muss 32 × 32 Pixel groß sein');const out=Uint8ClampedArray.from(raw,c=>c.charCodeAt(0));if(!out.some((v,i)=>i%4===3&&v))throw Error('Textur ist vollständig transparent');return out}
function validate(pack,romId){
 if(!pack||pack.version!==1||pack.romId!==romId||!Array.isArray(pack.rules)||pack.rules.length>MAX)throw Error('Projekt passt nicht zu dieser ROM oder hat ein unbekanntes Format');
 const result=[],keys=new Set();for(const r of pack.rules){const s=r?.sig;if(!s||![s.hash,s.a,s.b].every(v=>Number.isInteger(v)&&v>=0&&v<=0xffffffff)||!Number.isInteger(s.anchor)||s.anchor<0||s.anchor>=SIZE||![0,2].includes(s.format)||!Number.isInteger(s.layer??0)||(s.layer??0)<0||(s.layer??0)>5||typeof r.name!=='string'||r.name.length<1||r.name.length>80||keys.has(key(s)))throw Error('Ungültiger oder doppelter Motiveintrag');decode(r.pixels);keys.add(key(s));result.push({sig:{a:s.a,b:s.b,hash:s.hash,anchor:s.anchor,format:s.format,layer:s.layer||0},name:r.name,pixels:r.pixels})}return result;
}
async function identify(bytes){
 if(globalThis.crypto?.subtle){const d=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(d)].map(v=>v.toString(16).padStart(2,'0')).join('')}
 let a=2166136261,b=0x9e3779b9;for(const v of bytes){a=Math.imul(a^v,16777619);b=Math.imul(b^v,2246822519)}return [bytes.length,u(a),u(b)].join('-')
}
const api={SIZE,TEX,MAX,fingerprint,scopedFingerprint,project,key,match,encode,decode,validate,identify};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TextureEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);

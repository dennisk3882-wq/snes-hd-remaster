const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const d=path.resolve(process.argv[2]||'dist'),create=require(path.join(d,'snes.js')),layers=require(path.join(d,'layer-demo.js')),D=require(path.join(d,'figure-demo.js')),T=require(path.join(d,'textures.js')),wasm=fs.readFileSync(path.join(d,'snes.wasm'));
async function boot(rom){const m=await create({wasmBinary:wasm}),p=m._malloc(rom.length);m.HEAPU8.set(rom,p);A.equal(m._boot(p,rom.length),1);for(let i=0;i<180;i++)m._frame(0);return m}
const pixels=m=>m.HEAPU16.slice(m._framebuffer()>>>1,(m._framebuffer()>>>1)+m._width()*m._height());
const tags=m=>m.HEAPU8.slice(m._provenance_layers(),m._provenance_layers()+m._width()*m._height());
const obj=(m,slot=0)=>Array.from(m.HEAP32.subarray((m._provenance_objects()>>>2)+slot*10,(m._provenance_objects()>>>2)+slot*10+10));
(async()=>{
 const m=await boot(layers()),t=tags(m),counts=Array(6).fill(0);for(const v of t)if(v<=5)counts[v]++;A(counts.every(x=>x>0),counts);A.equal(m._capture_layers(),7);A.deepEqual(tags(m),t);const src=pixels(m),w=m._width(),h=m._height();
 for(let i=1;i<=5;i++){const f=m.HEAPU16.slice(m._layer_buffer(i+1)>>>1,(m._layer_buffer(i+1)>>>1)+w*h);A(t.every((v,p)=>v!==i||src[p]===f[p]),'native tag mismatch '+i)}
 // Select an actual visible BG1 pattern. Its matching is scoped and independent
 // of the other layer's background values.
 let first=t.findIndex(v=>v===1);let x=Math.max(0,first%w-2),y=Math.floor(first/w);let s=T.scopedFingerprint(src,t,w,h,x,y,2,1);A(s);A(T.match(src,w,h,2,[{sig:s}],t).length>0);m._shutdown();
 console.log('PASS: native per-pixel provenance agrees with each isolated PPU view; scoped texture matching');
 const a=await boot(D.figureDemo()),initial=obj(a);A.equal(initial[0],1);A.equal(initial[3],32);A.equal(initial[4],32);A.equal(initial[5],0);const before=pixels(a);
 a._figure_slot(0);for(const tile of D.tileIds)a._figure_allow(tile);a._figure_enable(1);a._frame(0);A.equal(obj(a)[9],1);const after=pixels(a);A(before.some((v,i)=>v!==after[i]));const hidden=after,saved=obj(a);A.equal(a._capture_layers(),7);A.deepEqual(pixels(a),hidden);A.deepEqual(obj(a),saved);
 // Actual controller reads, native OAM pose indices and real movement.
 let seen=new Set([obj(a)[5]]);const step=(keys,n)=>{for(let i=0;i<n;i++){a._frame(keys);let o=obj(a);if(o[0]){seen.add(o[5]);A.equal(o[9],1)}}};
 step(128,12);A(obj(a)[1]>initial[1]);step(128|2,12);step(64,8);A(obj(a)[8]&1);step(0,4);step(1,2);step(0,40);step(32,8);step(0,3);step(256,5);step(0,20);step(512,5);step(0,15);step(2048,5);step(0,35);
 A.deepEqual([...seen].sort((a,b)=>a-b),[...D.tileIds].sort((a,b)=>a-b),'missing native pose '+[...seen]);
 a._figure_clear();a._figure_slot(0);a._figure_allow(0);a._figure_enable(1);step(0,2);a._frame(128);a._frame(128);A.equal(obj(a)[5],4);A.equal(obj(a)[9],0,'unmapped native pose must remain visible');a._figure_enable(0);a._shutdown();
 console.log('PASS: all ten native figure poses, movement, facing, selective suppression, inspector isolation, unmapped-pose fallback');
})().catch(err=>{console.error(err);process.exit(1)});

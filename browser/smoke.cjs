const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const d=path.resolve(process.argv[2]||'dist');
const createSNES=require(path.join(d,'snes.js')),demo=require(path.join(d,'demo.js'));
(async()=>{
 const m=await createSNES({wasmBinary:fs.readFileSync(path.join(d,'snes.wasm'))});
 const rom=demo();const p=m._malloc(rom.length);m.HEAPU8.set(rom,p);
 assert.equal(m._boot(p,rom.length),1);
 for(let i=0;i<180;i++)m._frame(0);
 const w=m._width(),h=m._height(),format=m._pixel_format();
 assert.equal(w,256);assert.equal(h,224);assert([1,2].includes(format));
 const copy=()=>m.HEAPU16.slice(m._framebuffer()>>>1,(m._framebuffer()>>>1)+w*h);
 const before=copy();assert(new Set(before).size>1);
 for(let i=0;i<40;i++)m._frame(1<<7);
 const copyAfter=copy();assert(before.some((p,i)=>p!==copyAfter[i]));
 if(m._fps){assert(m._fps()>49&&m._fps()<61);assert(m._sample_rate()>30000);assert(m._audio_count()>0);m._shutdown();}
 console.log('PASS: ROM boot, framebuffer, palette, controller, timing and audio when provided.');
})().catch(err=>{console.error(err);process.exit(1)});

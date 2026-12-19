const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const d=path.resolve(process.argv[2]||'dist'),create=require(path.join(d,'snes.js')),demo=require(path.join(d,'demo.js')),layerDemo=require(path.join(d,'layer-demo.js'));
const wasm=fs.readFileSync(path.join(d,'snes.wasm'));
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function buf(m){const w=m._width(),h=m._height(),p=m._framebuffer()>>>1;return m.HEAPU16.slice(p,p+w*h)}
function view(m,i){const w=m._layer_width(i),h=m._layer_height(i),p=m._layer_buffer(i)>>>1;assert(w>0&&h>0);return m.HEAPU16.slice(p,p+w*h)}
async function boot(rom){const m=await create({wasmBinary:wasm});const p=m._malloc(rom.length);m.HEAPU8.set(rom,p);assert.equal(m._boot(p,rom.length),1);for(let i=0;i<160;i++)m._frame(0);return m}
(async()=>{
 const m=await boot(layerDemo()),before=buf(m),audio=m._audio_count();
 assert.equal(m._capture_layers(),7);assert(same(buf(m),before));assert.equal(m._audio_count(),audio);assert.equal(m._get_layers(),31);
 const all=view(m,0),bg=view(m,1);assert(same(all,before));assert.equal(new Set(bg).size,1);
 const hashes=new Set();for(let i=2;i<7;i++){const f=view(m,i);assert(f.some((v,j)=>v!==bg[j]),'layer '+i+' empty');assert(new Set(f).size<7,'unexpected colors across isolated layers');hashes.add(Buffer.from(f.buffer).toString('base64'))}
 assert.equal(hashes.size,5,'layers must be distinct');
 for(let i=0;i<5;i++){m._set_layers(1<<i);m._frame(0);assert(same(buf(m),view(m,i+2)),'live filter '+i+' differs from isolated render')}
 m._set_layers(31);m._frame(0);assert(same(buf(m),all));m._shutdown();
 console.log('PASS: independent native BG1–BG4 and OBJ views, backdrop, composite, live masks, untouched framebuffer/audio');
 const a=await boot(demo()),b=await boot(demo());
 // Two independent emulators must remain in the same game state following
 // repeated inspector captures at a deterministic sequence of frames.
 for(const keys of [0,1<<7,1<<7,1<<6,0]){
  for(let i=0;i<12;i++){a._frame(keys);b._frame(keys)}
  assert(same(buf(a),buf(b)),'core baseline differs');assert.equal(a._capture_layers(),7);assert(same(buf(a),buf(b)),'inspector changed framebuffer');
 }
 for(let i=0;i<30;i++){a._frame(1<<7);b._frame(1<<7)}
 assert(same(buf(a),buf(b)),'inspector advanced or altered gameplay');
 a._shutdown();b._shutdown();console.log('PASS: repeated layer inspections preserve emulator gameplay state');
})().catch(err=>{console.error(err);process.exit(1)});

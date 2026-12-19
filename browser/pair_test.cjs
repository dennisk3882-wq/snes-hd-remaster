const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),d=path.resolve(process.argv[2]||'dist'),create=require(d+'/snes.js'),demo=require(d+'/layer-demo.js'),Local=require('./local-figure'),Rom=require('./local-rom');
(async()=>{
 const m=await create({wasmBinary:fs.readFileSync(d+'/snes.wasm')}),r=demo(),p=m._malloc(r.length);m.HEAPU8.set(r,p);assert.equal(m._boot(p,r.length),1);
 for(let i=0;i<180;i++)m._frame(0);
 const object=i=>Array.from(m.HEAP32.subarray((m._provenance_objects()>>>2)+i*10,(m._provenance_objects()>>>2)+i*10+10));
 const a=object(0),b=object(3);assert(a[0]&&b[0]);assert.equal(a[1],b[1]);assert.equal(b[2]-a[2],8);
 const raw=()=>m.HEAPU16.slice(m._framebuffer()>>>1,(m._framebuffer()>>>1)+m._width()*m._height()),orig=raw();
 assert.equal(m._figure_pair(0,3,1,1,0,8,8,0,8),1);m._figure_enable(1);m._frame(0);
 assert.equal(object(0)[9],1,'pair A');assert.equal(object(3)[9],1,'pair B');assert.equal(object(1)[9],0,'unrelated');assert(orig.some((x,i)=>x!==raw()[i]),'visual replacement');assert(m._work_ram_size()>=128);
 m._figure_clear();m._figure_pair(0,3,1,1,0,8,8,3,8);m._figure_enable(1);m._frame(0);assert.equal(object(0)[9],0,'geometry mismatch must fall back');assert.equal(object(3)[9],0);assert.deepEqual(raw(),orig);m._shutdown();
 const p0=Local.PROFILE,ram=new Uint8Array(128),geo=Local.geometry([{slot:p0.a,suppressed:true,x:20,y:80,priority:2,flags:1}],p0,ram);assert.deepEqual(geo,{x:18,y:91,w:21,h:21,priority:2,flags:0});
 assert.equal(Local.state(ram,'',0,{}),'idle');ram[0x7b]=20;assert.equal(Local.state(ram,'',0,{}),'walk');ram[0x7b]=45;assert.equal(Local.state(ram,'',0,{}),'run');ram[0x72]=1;ram[0x7d]=250;assert.equal(Local.state(ram,'',0,{}),'jump');ram[0x7d]=5;assert.equal(Local.state(ram,'',0,{}),'fall');
 assert.deepEqual((await Rom.unpack(r,'own.sfc')).bytes,r);assert.equal(await Local.identify(r,async()=>p0.ids[0]),null);
 console.log('PASS: grouped hardware sprites, exact geometry guard, unrelated object isolation, RAM metadata and local ROM profile');
})().catch(err=>{console.error(err);process.exit(1)});

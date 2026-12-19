const a=require('node:assert/strict'),E=require('./figure-engine.js'),D=require('./figure-demo.js');
a.equal(E.CLIPS.length,10);a.equal(D.tileIds.length,10);
for(const c of E.CLIPS){a(c.frames>=6);a.equal(E.frameIndex(c.id,0),0);a.equal(E.frameIndex(c.id,1/c.fps),1);a(E.frameIndex(c.id,10000)<c.frames);if(!c.loop)a.equal(E.frameIndex(c.id,10000),c.frames-1);for(let i=0;i<c.frames;i++)a(Object.values(E.pose(c.id,i)).every(v=>typeof v==='boolean'||Number.isFinite(v)));a.notDeepEqual(E.pose(c.id,0),E.pose(c.id,Math.floor(c.frames/2)))}
const t=new Uint8Array([0,1,5,255]),z=new Uint8Array([0,47,36,255]);a.deepEqual([...E.visibleMask(t,z,0,0,2,2,1,2,2)].filter((_,i)=>i%4===3),[255,0,0,0]);a.equal(E.visibleMask(t,z,-1,0,2,1,1,2,2)[3],0);
const p={version:1,romId:'a',slot:0,enabled:true,map:{0:'idle',4:'walk'},custom:{}};a.deepEqual(E.validate(p,'a'),p);a.throws(()=>E.validate(p,'b'));a.throws(()=>E.validate({...p,map:{0:'none'}},'a'));
console.log('PASS: ten animation clips, bounded frame timelines, native occlusion mask and project validation');

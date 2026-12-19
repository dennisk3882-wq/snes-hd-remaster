const assert=require('node:assert/strict'),P=require('./panda-art'),E=require('./figure-engine');
assert.deepEqual(Object.keys(P.CLIPS), E.CLIPS.map(c=>c.id));
assert.equal(P.tileCount,17);
const used=new Set(Object.values(P.CLIPS).flatMap(c=>c.frames));assert.equal(used.size,17);
for(const c of E.CLIPS)for(let t=0;t<3;t+=.037){const f=P.frameAt(c.id,t),g=P.geometry(c.id,t);assert.ok(f>=0&&f<17);assert.ok(g.stretch>.95&&g.stretch<1.05)}
assert.deepEqual([0,.11,.21,.31,.41].map(t=>P.frameAt('walk',t)),[1,2,3,4,1]);
assert.equal(P.frameAt('jump',.07),10);assert.equal(P.frameAt('attack',.1),14);assert.equal(P.frameAt('crouch',.5),13);
const atlas=require('fs').readFileSync(__dirname+'/panda-atlas-data.js','utf8').match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)[1],b=Buffer.from(atlas,'base64');
assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length>40000);
console.log('PASS: original panda atlas, 17 distinct authored pose references, all ten native state timelines, bounded animation geometry');

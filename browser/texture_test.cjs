const a=require('node:assert/strict'),t=require('./textures.js');
const w=63,h=40,frame=new Uint16Array(w*h),pattern=new Uint16Array(64);for(let y=0;y<8;y++)for(let x=0;x<8;x++)pattern[y*8+x]=x===y||x===7-y?0xffff:0x1234;
function stamp(x,y){for(let j=0;j<8;j++)frame.set(pattern.subarray(j*8,j*8+8),(y+j)*w+x)}
stamp(4,5);stamp(28,16);
const s=t.fingerprint(frame,w,h,4,5,2);a(s);a.equal(t.fingerprint(frame,w,h,10,26,2),null);a.equal(t.fingerprint(frame,w,h,60,37,2),null);
let hits=t.match(frame,w,h,2,[{sig:s}]);a.deepEqual(hits.map(({x,y})=>[x,y]),[[4,5],[28,16]]);
frame[5*w+4]^=1;a.deepEqual(t.match(frame,w,h,2,[{sig:s}]).map(({x,y})=>[x,y]),[[28,16]]);
a.equal(t.match(frame,w,h,1,[{sig:s}]).length,0);
const scoped=new Uint16Array(w*h),tags=new Uint8Array(w*h);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(5+y)*w+4+x,j=(16+y)*w+28+x;scoped[i]=scoped[j]=pattern[y*8+x];tags[i]=1;tags[j]=2}
const ss=t.scopedFingerprint(scoped,tags,w,h,4,5,2,1);a(ss);a.deepEqual(t.match(scoped,w,h,2,[{sig:ss}],tags).map(({x,y,layer})=>[x,y,layer]),[[4,5,1]]);
// A different background or overlapping other layer does not become a match.
a.equal(t.match(scoped,w,h,2,[{sig:ss}]).length,0);tags[5*w+4]=3;a.equal(t.match(scoped,w,h,2,[{sig:ss}],tags).length,0);

const p=new Uint8ClampedArray(4096);p[3]=255;const r={sig:s,name:'Original homebrew texture',pixels:t.encode(p)},pack={version:1,romId:'test',rules:[r]};a.deepEqual(t.decode(r.pixels),p);a.deepEqual(t.validate(pack,'test'),[r]);a.throws(()=>t.validate(pack,'other'));a.throws(()=>t.validate({...pack,rules:[r,r]},'test'));a.throws(()=>t.decode('x'));a.throws(()=>t.decode(t.encode(new Uint8ClampedArray(4096))));
(async()=>{a.equal(await t.identify(Uint8Array.of(1,2)),await t.identify(Uint8Array.of(1,2)));a.notEqual(await t.identify(Uint8Array.of(1,2)),await t.identify(Uint8Array.of(1,3)));console.log('PASS: shifted exact patterns, changed pixels, uniform/boundary rejection, format isolation, project validation, ROM isolation');})().catch(e=>{console.error(e);process.exit(1)});

/* Local ROM loader: raw SFC/SMC or a ZIP containing exactly one ROM.
   No selected bytes are transmitted, stored in the application, or exported. */
(function(root){
'use strict';
const LIMIT=16*1024*1024;
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
async function unpack(input,name='game.sfc'){
 const b=input instanceof Uint8Array?input:new Uint8Array(input),v=new DataView(b.buffer,b.byteOffset,b.byteLength),u16=o=>v.getUint16(o,true),u32=o=>v.getUint32(o,true);
 if(b.length<4||u32(0)!==0x04034b50){if(b.length<1024||b.length>LIMIT)throw Error('Ungültige ROM-Größe (1 KiB–16 MiB)');return {bytes:b,name}}
 let end=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){end=i;break}
 if(end<0||u16(end+4)||u16(end+6))throw Error('ZIP-Verzeichnis fehlt oder ist mehrteilig');
 const total=u16(end+10),len=u32(end+12),base=u32(end+16);if(total>256||base+len>end)throw Error('Ungültiges ZIP-Verzeichnis');
 const candidates=[];let p=base;for(let i=0;i<total;i++){if(p+46>base+len||u32(p)!==0x02014b50)throw Error('Ungültiger ZIP-Eintrag');const n=u16(p+28),x=u16(p+30),c=u16(p+32);if(p+46+n+x+c>base+len)throw Error('ZIP-Eintrag abgeschnitten');const fn=new TextDecoder().decode(b.subarray(p+46,p+46+n));if(/\.(sfc|smc)$/i.test(fn)&&!fn.endsWith('/'))candidates.push({name:fn.split(/[\\/]/).pop(),flags:u16(p+8),method:u16(p+10),crc:u32(p+16),packed:u32(p+20),size:u32(p+24),local:u32(p+42)});p+=46+n+x+c}
 if(candidates.length!==1)throw Error('ZIP muss genau eine .sfc- oder .smc-Datei enthalten');
 const q=candidates[0];if(q.flags&1||![0,8].includes(q.method)||q.size<1024||q.size>LIMIT||q.packed>LIMIT||q.local+30>base||u32(q.local)!==0x04034b50)throw Error('ROM im ZIP ist verschlüsselt, zu groß oder nicht unterstützt');
 const off=q.local+30+u16(q.local+26)+u16(q.local+28);if(off+q.packed>base)throw Error('ZIP-Daten abgeschnitten');
 const data=b.subarray(off,off+q.packed);let bytes;
 if(q.method===0)bytes=data.slice();else{
   if(typeof DecompressionStream==='undefined')throw Error('ZIP in diesem Browser nicht unterstützt. Bitte .sfc-Datei öffnen.');
   const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],n=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>q.size||n>LIMIT)throw Error('ZIP entpackt mehr Daten als angegeben');parts.push(value)}}catch(err){await reader.cancel();throw err}
   bytes=new Uint8Array(n);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length}
 }
 if(bytes.length!==q.size||crc32(bytes)!==q.crc)throw Error('ROM im ZIP ist beschädigt');return {bytes,name:q.name};
}
const api={unpack,crc32};if(typeof module!=='undefined')module.exports=api;else root.LocalRom=api;
})(typeof globalThis!=='undefined'?globalThis:this);

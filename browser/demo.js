// Original LoROM. BG1 scroll is controlled by automatic joypad reads.
function demo(){
  const rom=new Uint8Array(32768)
  let pc=0
  const emit=(...bytes)=>{rom.set(bytes,pc);pc+=bytes.length}
  const store=a=>emit(0x8d,a&255,a>>8)
  const write=(a,v)=>{emit(0xa9,v);store(a)}
  emit(0x78,0x18,0xfb,0xc2,0x10,0xa2,255,31,0x9a)
  write(0x2100,128)
  for(const a of [0x2105,0x2107,0x2121,0x212c,0x210e,0x210e,0x2130,0x2131,0x2116,0x2117]) write(a,0)
  write(0x210b,1)
  for(const b of [0x42,0x20,0xff,0x7f]) write(0x2122,b)
  write(0x2115,128)
  for(let i=0;i<1024;i++){
    write(0x2118,i===14*32+16?1:0)
    write(0x2119,0)
  }
  write(0x2116,0)
  write(0x2117,16)
  for(const b of [0,0,0,0,0,0,0,0,24,60,126,255,255,126,60,24]){
    write(0x2118,b)
    write(0x2119,0)
  }
  write(0x212c,1)
  write(0x4200,1)
  write(0x2100,15)
  write(0,0)
  const loop=pc
  emit(0xad,0x12,0x42,0x30,0xfb,0xad,0x12,0x42,0x10,0xfb)
  emit(0xa2,0,2,0xca,0xd0,0xfd)
  for(const [mask,op] of [[1,0xc6],[2,0xe6]]){
    emit(0xad,0x19,0x42,0x29,mask,0xf0,2,op,0)
  }
  emit(0xa5,0)
  store(0x210d)
  write(0x210d,0)
  emit(0x4c,loop&255,128+(loop>>8))
  pc=0x7fc0
  emit(...new TextEncoder().encode('LOCAL PAD TEST'.padEnd(21)),32,0,5,0,1,0,0,255,255,0,0)
  rom[0x7ffd]=128
  return rom
}

if(typeof module!=='undefined') module.exports=demo;

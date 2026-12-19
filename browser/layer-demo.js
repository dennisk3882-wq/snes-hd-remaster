/* Original homebrew LoROM: four mode-0 backgrounds and independent OBJ sprites.
   All graphics are generated geometric test motifs, not game artwork. */
function layerDemo(){
 const rom=new Uint8Array(32768);let pc=0;
 const emit=(...b)=>{rom.set(b,pc);pc+=b.length};
 const wr=(a,v)=>emit(0xa9,v&255,0x8d,a&255,a>>8);
 const vaddr=a=>{wr(0x2116,a&255);wr(0x2117,a>>8)};
 const word=(v)=>{wr(0x2118,v&255);wr(0x2119,v>>8)};
 const color=(i,c)=>{wr(0x2121,i);wr(0x2122,c&255);wr(0x2122,c>>8)};
 // Enter native mode, 8-bit A / 16-bit X, stack at $1fff.
 emit(0x78,0x18,0xfb,0xc2,0x10,0xa2,0xff,0x1f,0x9a);
 wr(0x2100,0x80);wr(0x2105,0);wr(0x2101,2);wr(0x2115,0x80);
 for(let i=0;i<4;i++){wr(0x2107+i,i*4);wr(0x210d+i*2,0);wr(0x210d+i*2,0);wr(0x210e+i*2,0);wr(0x210e+i*2,0)}
 wr(0x210b,0x11);wr(0x210c,0x11);
 wr(0x212c,0);wr(0x212d,0);wr(0x2130,0);wr(0x2131,0);
 // Explicitly clear all 64 KiB of VRAM.
 vaddr(0);emit(0xa2,0x00,0x80,0x9c,0x18,0x21,0x9c,0x19,0x21,0xca,0xd0,0xf7);
 // Set backdrop and one palette (three nontransparent entries) for each layer.
 color(0,0x0841);
 const palette=[[0x7fe0,0x52a0,0x7fff],[0x029f,0x01bf,0x7fff],[0x03e0,0x1e80,0x7fff],[0x7c1f,0x5015,0x7fff],[0x03ff,0x027f,0x7fff]];
 for(let i=0;i<5;i++)for(let j=0;j<3;j++)color(i*32+j+1,palette[i][j]);
 // 2bpp tiles at word $1000. Each tile has a different transparent motif.
 const shapes=[
  (x,y)=>Math.abs(x-3.5)+Math.abs(y-3.5)<4?(x===3||y===3?3:1):0,
  (x,y)=>x===y||x===7-y?3:(x>0&&x<7&&y>0&&y<7?1:0),
  (x,y)=>((x===1||x===6)&&(y>=1&&y<=6))||((y===1||y===6)&&(x>=1&&x<=6))?1:0,
  (x,y)=>(x+y)%4===0?1:((x+y)%4===1?2:0),
  (x,y)=>x===0||x===7||y===0||y===7?2:((x===3||y===3)?3:1)
 ];
 function tile(addr,fn,extended=false){vaddr(addr);for(let y=0;y<8;y++){let lo=0,hi=0;for(let x=0;x<8;x++){const c=fn(x,y);if(c&1)lo|=128>>x;if(c&2)hi|=128>>x}word(lo|(hi<<8))}if(extended)for(let y=0;y<8;y++)word(0)}
 for(let i=0;i<4;i++)tile(0x1000+(i+1)*8,shapes[i]);
 tile(0x4000+16,shapes[4],true);
 // Populate each independent tilemap. Regions slightly overlap.
 const origins=[[4,4],[12,7],[20,12],[9,17]];
 for(let l=0;l<4;l++){const [x0,y0]=origins[l];for(let y=0;y<5;y++){vaddr(l*0x400+(y0+y)*32+x0);for(let x=0;x<7;x++)word(l+1)}}
 // Initialize all OAM entries (unused sprites off-screen), then 3×3 test sprites.
 wr(0x2102,0);wr(0x2103,0);
 for(let i=0;i<128;i++){const on=i<9;wr(0x2104,on?112+(i%3)*8:0);wr(0x2104,on?98+Math.floor(i/3)*8:240);wr(0x2104,on?1:0);wr(0x2104,on?0x30:0)}
 for(let i=0;i<32;i++)wr(0x2104,0);
 wr(0x212c,0x1f);wr(0x4200,0);wr(0x2100,15);
 emit(0x80,0xfe);
 if(pc>=0x7fc0)throw Error('Layer demo too large');
 pc=0x7fc0;emit(...new TextEncoder().encode('LOCAL LAYER TEST'.padEnd(21)),32,0,5,0,1,0,0,255,255,0,0);rom[0x7ffd]=128;
 return rom;
}
if(typeof module!=='undefined')module.exports=layerDemo;

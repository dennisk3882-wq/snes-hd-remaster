/* Original SNES homebrew animation playground, no pre-existing game content.
   Real 65c816 movement and animation states are reflected through OAM tile IDs. */
(function(root){
 const states=['idle','walk','run','jump','fall','land','crouch','attack','hurt','celebrate'];
 const tileIds=[0,4,8,12,64,68,72,76,128,132];
 function figureDemo(){
 const r=new Uint8Array(32768);let pc=0;const labels={},fix=[];
 const e=(...b)=>{r.set(b,pc);pc+=b.length},wr=(a,v)=>e(0xa9,v&255,0x8d,a&255,a>>8),va=a=>{wr(0x2116,a&255);wr(0x2117,a>>8)},word=v=>{wr(0x2118,v);wr(0x2119,v>>8)},color=(i,c)=>{wr(0x2121,i);wr(0x2122,c);wr(0x2122,c>>8)};
 const label=n=>labels[n]=pc,jump=n=>{e(0x4c,0,0);fix.push([pc-2,n])},cond=(op,n)=>{e(({0xf0:0xd0,0xd0:0xf0,0x90:0xb0,0xb0:0x90,0x30:0x10,0x10:0x30})[op],3);jump(n)},lda=a=>e(0xa5,a),sta=a=>e(0x85,a),set=(a,v)=>e(0xa9,v,0x85,a),cmp=v=>e(0xc9,v),and=v=>e(0x29,v),zero=a=>e(0x64,a);
 e(0x78,0x18,0xfb,0xc2,0x10,0xa2,0xff,0x1f,0x9a);
 wr(0x2100,0x80);wr(0x2105,0);wr(0x2101,0xa2);wr(0x2115,0x80);
 for(let a=0x2107;a<=0x210a;a++)wr(a,0);
 for(let a=0x210d;a<=0x2114;a++){wr(a,0);wr(a,0)}
 wr(0x210b,1);wr(0x210c,0);wr(0x212c,0);wr(0x212d,0);wr(0x2130,0);wr(0x2131,0);
 va(0);e(0xa2,0,0x80,0x9c,0x18,0x21,0x9c,0x19,0x21,0xca,0xd0,0xf7);
 color(0,0x1442);color(1,0x2528);color(2,0x2def);color(3,0x3e73);color(129,0x7b40);color(130,0x3a6d);color(131,0x7fff);
 // Floor / distant grid, 2bpp tile. All original geometry.
 va(0x1008);for(let y=0;y<8;y++)word(y===0?0xffff:y===1?0xff:y===7?0xaaaa:0x5555);
 va(0x1010);for(let y=0;y<8;y++)word(y===0||y===7?0xff:0x81);
 for(let y=24;y<28;y++){va(y*32);for(let x=0;x<32;x++)word(1)}
 for(let y=8;y<24;y+=4){va(y*32);for(let x=0;x<32;x++)word(x%8===0?2:0)}
 // Simple, distinct 32×32 low-resolution original robot poses. 4bpp high
 // planes remain zero after the VRAM clear, so only two planes are emitted.
 function shade(x,y,st){
  const crouch=st===6||st===5,dy=crouch?4:0;
  if(y>=4+dy&&y<13+dy&&x>=10&&x<22)return (y===5+dy||x===10||x===21)?2:(y>=8+dy&&y<=9+dy&&x>=12&&x<20?3:1);
  if(y>=13+dy&&y<22+dy&&x>=9&&x<23)return (x===9||x===22||y===21+dy)?2:1;
  if(st===7&&y>=14&&y<=17&&x>=22&&x<31)return 3;
  if(st===9&&y>=5&&y<16&&(x>=4&&x<8||x>=24&&x<28))return 1;
  if(st!==9&&y>=14+dy&&y<22+dy&&(x>=5&&x<9||x>=23&&x<27))return 2;
  const stride=st===1?2:st===2?4:0;let footY=st===3||st===4?25:31;
  if(y>=22+dy&&y<footY&&(Math.abs(x-(12-stride))<=2||Math.abs(x-(20+stride))<=2))return y>=footY-3?3:2;
  return 0
 }
 for(let st=0;st<tileIds.length;st++)for(let ty=0;ty<4;ty++)for(let tx=0;tx<4;tx++){
  va(0x4000+(tileIds[st]+ty*16+tx)*16);
  for(let y=0;y<8;y++){let lo=0,hi=0;for(let x=0;x<8;x++){const c=shade(tx*8+x,ty*8+y,st);if(c&1)lo|=128>>x;if(c&2)hi|=128>>x}word(lo|(hi<<8))}
 }
 wr(0x2102,0);wr(0x2103,0);
 for(let i=0;i<128;i++){wr(0x2104,i?0:112);wr(0x2104,i?224:160);wr(0x2104,0);wr(0x2104,i?0:0x10)}
 for(let i=0;i<32;i++)wr(0x2104,0);
 // Hide unused 32px sprites at x=-256 (high-table position bit).
 wr(0x2102,0);wr(0x2103,1);for(let i=0;i<32;i++)wr(0x2104,i===0?0x54:0x55);
 wr(0x212c,0x11);wr(0x4200,1);wr(0x2100,15);
 const X=0,Y=1,V=2,S=3,F=4,PJ=5,LAND=6,ATK=7,PA=8,H=9,L=10,TMP=11,HURT=12,CHEER=13;
 set(X,112);set(Y,160);for(const a of [V,S,F,PJ,LAND,ATK,PA,H,L,TMP,HURT,CHEER])zero(a);
 // Main loop: one iteration per vblank. Auto-read joypad has settled.
 label('frame');e(0xad,0x12,0x42);cond(0x30,'frame');
 label('wait');e(0xad,0x12,0x42);cond(0x10,'wait');
 e(0xa2,0,2,0xca,0xd0,0xfd);e(0xad,0x19,0x42);sta(H);e(0xad,0x18,0x42);sta(L);
 zero(S);
 lda(H);and(1);cond(0xf0,'left');set(F,0);lda(X);cmp(212);cond(0xb0,'horizontalDone');e(0xe6,X);set(S,1);lda(H);and(64);cond(0xf0,'horizontalDone');lda(X);cmp(212);cond(0xb0,'horizontalDone');e(0xe6,X);set(S,2);jump('horizontalDone');
 label('left');lda(H);and(2);cond(0xf0,'horizontalDone');set(F,64);lda(X);cmp(12);cond(0x90,'horizontalDone');cond(0xf0,'horizontalDone');e(0xc6,X);set(S,1);lda(H);and(64);cond(0xf0,'horizontalDone');lda(X);cmp(12);cond(0xf0,'horizontalDone');e(0xc6,X);set(S,2);
 label('horizontalDone');
 // B jump, on rising edge while grounded.
 lda(H);and(128);sta(TMP);cond(0xf0,'jumpDone');lda(PJ);cond(0xd0,'jumpDone');lda(Y);cmp(160);cond(0xd0,'jumpDone');set(V,250);zero(LAND);
 label('jumpDone');lda(TMP);sta(PJ);
 lda(Y);cmp(160);cond(0xd0,'air');lda(V);cond(0xf0,'ground');
 label('air');lda(Y);e(0x18,0x65,V);sta(TMP);lda(V);cond(0x30,'stillAir');lda(TMP);cmp(160);cond(0x90,'stillAir');set(Y,160);zero(V);set(LAND,7);jump('ground');
 label('stillAir');lda(TMP);sta(Y);lda(V);cmp(7);cond(0xf0,'velocityDone');e(0xe6,V);label('velocityDone');lda(V);cond(0x30,'rise');set(S,4);jump('overrides');label('rise');set(S,3);jump('overrides');
 label('ground');lda(LAND);cond(0xf0,'down');e(0xc6,LAND);set(S,5);jump('overrides');
 label('down');lda(H);and(4);cond(0xf0,'overrides');set(S,6);
 label('overrides');
 // A attacks, X plays hit reaction, R celebrates.
 lda(L);and(128);sta(TMP);cond(0xf0,'attackEdge');lda(PA);cond(0xd0,'attackEdge');set(ATK,16);
 label('attackEdge');lda(TMP);sta(PA);lda(ATK);cond(0xf0,'hurt');e(0xc6,ATK);set(S,7);
 label('hurt');lda(L);and(64);cond(0xf0,'hurtTimer');set(HURT,10);
 label('hurtTimer');lda(HURT);cond(0xf0,'cheer');e(0xc6,HURT);set(S,8);
 label('cheer');lda(L);and(16);cond(0xf0,'cheerTimer');set(CHEER,30);
 label('cheerTimer');lda(CHEER);cond(0xf0,'render');e(0xc6,CHEER);set(S,9);
 label('render');wr(0x2102,0);wr(0x2103,0);lda(X);e(0x8d,4,0x21);lda(Y);e(0x8d,4,0x21);
 // Tile table indexes are actual native OAM tile IDs.
 e(0xe2,0x10);lda(S);e(0xaa,0xbd,0,0);fix.push([pc-2,'tileTable']);e(0x8d,4,0x21);lda(F);e(0x09,0x10,0x8d,4,0x21,0xc2,0x10);
 jump('frame');label('tileTable');e(...tileIds);
 for(const [pos,n] of fix){if(labels[n]===undefined)throw Error('Missing '+n);const a=0x8000+labels[n];r[pos]=a&255;r[pos+1]=a>>8}
 if(pc>=0x7fc0)throw Error('Figure demo too large: '+pc);
 pc=0x7fc0;e(...new TextEncoder().encode('LOCAL FIGURE TEST'.padEnd(21)),32,0,5,0,1,0,0,255,255,0,0);r[0x7ffd]=128;return r;
 }
 const api={figureDemo,states,tileIds};if(typeof module!=='undefined')module.exports=api;else{root.FigureDemo=api}
})(typeof globalThis!=='undefined'?globalThis:this);

/* Original articulated robot rig and game-independent OAM pose mapping.
   Frames are generated from authored poses, or supplied by the user as PNG sheets. */
(function(root){
'use strict';
const CLIPS=[
 {id:'idle',label:'Idle / Atmen',fps:10,frames:12,loop:true},
 {id:'walk',label:'Gehen',fps:12,frames:12,loop:true},
 {id:'run',label:'Rennen',fps:18,frames:12,loop:true},
 {id:'jump',label:'Absprung / Sprung',fps:14,frames:8,loop:false},
 {id:'fall',label:'Fallen',fps:12,frames:8,loop:true},
 {id:'land',label:'Landen',fps:16,frames:8,loop:false},
 {id:'crouch',label:'Ducken',fps:12,frames:8,loop:false},
 {id:'attack',label:'Angriff',fps:22,frames:9,loop:false},
 {id:'hurt',label:'Trefferreaktion',fps:16,frames:6,loop:false},
 {id:'celebrate',label:'Jubeln',fps:14,frames:12,loop:true}
];
const byId=Object.fromEntries(CLIPS.map(c=>[c.id,c]));
function frameIndex(id,seconds,count){const c=byId[id]||CLIPS[0],n=count||c.frames,i=Math.max(0,Math.floor(seconds*c.fps));return c.loop?i%n:Math.min(n-1,i)}
function pose(id,f,count){
 const n=count||byId[id]?.frames||12,t=f/Math.max(1,n-1),cycle=f/n*Math.PI*2,s=Math.sin(cycle),c=Math.cos(cycle);
 let p={bob:0,lean:0,la:8,ra:-8,ll:0,rl:0,lk:5,rk:5,armBend:16,head:0,blink:false,flash:false,stretch:1};
 if(id==='idle'){p.bob=-1.6*Math.sin(cycle);p.la=8+4*s;p.ra=-8-4*s;p.head=2*s;p.blink=f===n-2}
 if(id==='walk'){p.bob=-2*Math.abs(s);p.lean=5;p.la=-36*s;p.ra=36*s;p.ll=36*s;p.rl=-36*s;p.lk=16+23*Math.max(0,-s);p.rk=16+23*Math.max(0,s)}
 if(id==='run'){p.bob=-5*Math.abs(s);p.lean=15;p.la=-58*s;p.ra=58*s;p.ll=62*s;p.rl=-62*s;p.lk=30+40*Math.max(0,-s);p.rk=30+40*Math.max(0,s)}
 if(id==='jump'){p.bob=2-5*Math.sin(Math.PI*t);p.lean=-5;p.la=-65+38*t;p.ra=65-38*t;p.ll=-28;p.rl=30;p.lk=45;p.rk=34;p.stretch=1.04}
 if(id==='fall'){p.lean=5;p.bob=2*s;p.la=-55+8*s;p.ra=55-8*s;p.ll=10;p.rl=-12;p.lk=18;p.rk=14}
 if(id==='land'){p.bob=13*Math.sin(Math.PI*t);p.lean=12*Math.sin(Math.PI*t);p.la=30;p.ra=-30;p.ll=-18;p.rl=18;p.lk=48*Math.sin(Math.PI*t)+5;p.rk=p.lk;p.stretch=1-.09*Math.sin(Math.PI*t)}
 if(id==='crouch'){p.bob=13*Math.min(1,t*3);p.lean=16;p.ll=-27;p.rl=18;p.lk=48;p.rk=48;p.la=22;p.ra=-20;p.stretch=.9}
 if(id==='attack'){const swing=Math.sin(Math.PI*t);p.lean=22*swing;p.bob=3*swing;p.ra=-135+240*t;p.la=30-45*swing;p.ll=15;p.rl=-22;p.lk=18;p.rk=18;p.flash=t>.3&&t<.75}
 if(id==='hurt'){p.lean=-25*Math.sin(Math.PI*t);p.bob=-4*Math.sin(Math.PI*t);p.la=-60;p.ra=45;p.ll=20;p.rl=-30;p.head=-10;p.flash=f%2===0}
 if(id==='celebrate'){p.bob=-4-4*Math.abs(s);p.la=-155+12*s;p.ra=155-12*s;p.ll=16*s;p.rl=-16*s;p.lk=22;p.rk=22;p.head=5*s}
 return p
}
function drawRig(g,id,f,n){
 const p=pose(id,f,n),rad=a=>a*Math.PI/180;
 const rr=(x,y,w,h,r=5)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
 const fill=(x,y,w,h,r,a,b,stroke='#152737')=>{let gr=g.createLinearGradient(x,y,x+w,y+h);gr.addColorStop(0,a);gr.addColorStop(1,b);rr(x,y,w,h,r);g.fillStyle=gr;g.fill();g.strokeStyle=stroke;g.lineWidth=2;g.stroke()};
 const joint=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle='#213845';g.fill();g.strokeStyle='#7faeba';g.lineWidth=1.5;g.stroke()};
 const limb=(x,y,a,l1,l2,bend,arm,far)=>{g.save();g.translate(x,y);g.rotate(rad(a));joint(0,0,5);const light=far?'#648c98':'#a7d6df',dark=far?'#355968':'#426e7e';fill(-5,1,10,l1,4,light,dark);g.translate(0,l1);joint(0,1,4);g.rotate(rad(bend));fill(-5,1,10,l2,4,far?'#83a0a9':'#b8e4e6',dark);if(arm)fill(-6,l2-1,12,10,3,'#ecad61','#9d552b');else fill(-6,l2-1,16,9,3,'#d7e8e4','#4d7581');g.restore()};
 g.clearRect(0,0,128,128);g.save();g.translate(64,58+p.bob);g.rotate(rad(p.lean));g.scale(1,p.stretch);
 limb(-13,15,p.ll,16,16,p.lk,false,true);limb(-23,-10,p.la,15,12,p.armBend,true,true);
 // Layered torso, shoulder plates, illuminated power core.
 fill(-19,-18,38,38,9,'#a8c9cd','#3b6975');fill(-15,-12,30,27,6,'#264957','#172b37');fill(-9,-7,18,18,6,'#69e7e7','#2387a3','#5fe3e8');
 g.fillStyle='#ecffff';g.fillRect(-5,-4,4,10);g.fillStyle='#eea85e';g.fillRect(-18,10,36,4);joint(-14,17,3);joint(14,17,3);
 limb(13,15,p.rl,16,16,p.rk,false,false);limb(23,-10,p.ra,15,12,-p.armBend,true,false);
 // Distinct original helmet and visor, with blinking eye.
 g.save();g.translate(0,-27);g.rotate(rad(p.head));fill(-21,-17,42,30,10,'#c9e6e5','#67949f');fill(-17,-9,34,16,6,'#233c4d','#0d202f');
 g.fillStyle=p.blink?'#45818a':'#77f9ed';g.fillRect(1,-5,9,p.blink?2:6);g.fillStyle='#b9ffff';if(!p.blink)g.fillRect(2,-5,3,2);
 fill(-24,-5,7,10,3,'#ecab67','#8c522d');g.strokeStyle='#648995';g.lineWidth=3;g.beginPath();g.moveTo(-10,-16);g.lineTo(-14,-24);g.stroke();g.beginPath();g.arc(-14,-24,3,0,Math.PI*2);g.fillStyle='#f0bd73';g.fill();g.restore();
 if(p.flash&&id==='attack'){g.strokeStyle='#ffe2a0';g.lineWidth=5;g.beginPath();g.arc(19,-4,33,-1.2,.9);g.stroke();g.strokeStyle='#f5fbdb';g.lineWidth=2;g.stroke()}
 if(p.flash&&id==='hurt'){g.globalAlpha=.5;g.strokeStyle='#ffd9b2';g.lineWidth=3;g.strokeRect(-22,-45,44,65)}
 g.restore()
}
function visibleMask(layers,depth,x,y,w,h,priority,screenW,screenH){
 const mask=new Uint8ClampedArray(w*h*4),z=36+priority*4;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const sx=x+i,sy=y+j;if(sx<0||sy<0||sx>=screenW||sy>=screenH)continue;const p=sy*screenW+sx,d=depth[p],layer=layers[p];if(layer!==255&&layer!==5&&d<z){const k=(j*w+i)*4;mask[k]=mask[k+1]=mask[k+2]=mask[k+3]=255}}
 return mask
}
function validate(p,romId){
 if(!p||p.version!==1||p.romId!==romId||!Number.isInteger(p.slot)||p.slot<0||p.slot>127||typeof p.enabled!=='boolean'||!p.map||typeof p.map!=='object'||Array.isArray(p.map)||!p.custom||typeof p.custom!=='object'||Array.isArray(p.custom))throw Error('Ungültiges Figurenprojekt oder falsche ROM');
 const map={},custom={};for(const [k,v] of Object.entries(p.map)){const i=+k;if(!Number.isInteger(i)||i<0||i>511||String(i)!==k||!byId[v])throw Error('Ungültige Pose');map[i]=v}
 let total=0;for(const [k,v] of Object.entries(p.custom)){if(!byId[k]||typeof v!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v)||v.length>2_800_000)throw Error('Ungültiger Animationsbogen');total+=v.length;custom[k]=v}if(total>8_000_000)throw Error('Figurenprojekt zu groß');
 return {version:1,romId,slot:p.slot,enabled:p.enabled,map,custom}
}
const api={CLIPS,byId,frameIndex,pose,drawRig,visibleMask,validate};
if(typeof module!=='undefined')module.exports=api;else root.FigureEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);

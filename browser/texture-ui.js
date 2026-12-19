/* Local texture workspace. Source pixels are held only while the user selects
   a patch; saved projects contain fingerprints and user-authored textures. */
const textureUI=(()=>{
 const T=TextureEngine,panel=$('texturePanel'),drawing=$('textureDraw'),dctx=drawing.getContext('2d',{willReadFrequently:true}),preview=$('textureSource'),pctx=preview.getContext('2d'),marker=$('selection');
 const raw=document.createElement('canvas'),rawCtx=raw.getContext('2d',{alpha:false});
 let romId='',rules=[],tiles=[],selected=null,signature=null,nativeImage=null,drag=null,lastHits=-1,storageOK=true;
 const storageKey=()=> 'snes-own-textures-v1:'+romId;
 const message=(s,error=false)=>{$('textureStatus').textContent=s;$('textureStatus').classList.toggle('error',error)};
 const editorBytes=()=>dctx.getImageData(0,0,32,32).data;
 function makeTiles(){tiles=rules.map(r=>{const c=document.createElement('canvas');c.width=c.height=32;c.getContext('2d').putImageData(new ImageData(T.decode(r.pixels),32,32),0,0);return c});lastHits=-1;list()}
 function pack(){return {version:1,romId,rules}}
 function persist(){try{localStorage.setItem(storageKey(),JSON.stringify(pack()));storageOK=true}catch{storageOK=false}makeTiles()}
 function list(){
  $('textureCount').textContent=rules.length+' / '+T.MAX+' Texturen';
  const ul=$('textureList');ul.replaceChildren();
  rules.forEach((r,i)=>{
   const row=document.createElement('div');row.className='textureRow';
   const thumb=tiles[i];thumb.className='textureThumb';thumb.setAttribute('aria-hidden','true');
   const name=document.createElement('span');name.textContent=r.name+' · '+(['Gesamtbild','BG 1','BG 2','BG 3','BG 4','OBJ'][r.sig.layer||0]);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Entfernen';remove.setAttribute('aria-label','Entfernen: '+r.name);remove.onclick=()=>{rules.splice(i,1);persist();if(running)paint();message('Textur entfernt.')};
   row.append(thumb,name,remove);ul.append(row)
  });
  $('textureExport').disabled=!rules.length;$('textureClearAll').disabled=!rules.length
 }
 function clearDraft(){selected=null;signature=null;marker.hidden=true;pctx.clearRect(0,0,8,8);dctx.clearRect(0,0,32,32);$('textureName').value='';$('textureApply').disabled=true;for(const b of document.querySelectorAll('[data-nudge]'))b.disabled=true}
 function hide(){panel.hidden=true;marker.hidden=true;$('textureToggle').textContent='Grafikwerkstatt';clearDraft()}
 function beforeStart(){$('textureToggle').disabled=true;hide()}
 async function openRom(bytes){const id=await T.identify(bytes);if(id===romId)return;romId=id;rules=[];storageOK=true;try{const saved=localStorage.getItem(storageKey());if(saved)rules=T.validate(JSON.parse(saved),id)}catch{storageOK=false}makeTiles();clearDraft()}
 function afterStart(){$('textureToggle').disabled=false;if(rules.length){scale=4;$('scale').value='4'}lastHits=-1}
 function open(){if(!running)return;if(!paused)togglePause();layerUI.hide();figureUI.hide();panel.hidden=false;$('textureToggle').textContent='Werkstatt schließen';message('Tippe im pausierten Bild links oben auf ein 8 × 8-Motiv.');panel.scrollIntoView({block:'nearest',behavior:'smooth'})}
 $('textureToggle').onclick=()=>panel.hidden?open():hide();
 function tagsFor(w,h){return w===256&&m?._provenance_layers?m.HEAPU8.subarray(m._provenance_layers(),m._provenance_layers()+w*h):null}
 function frame(){if(!m||!m._width()||!m._height())return null;const w=m._width(),h=m._height(),p=m._framebuffer()>>>1;return {w,h,src:m.HEAPU16.subarray(p,p+w*h),format:m._pixel_format(),tags:tagsFor(w,h)}}
 function rgba(v,format){const green=format===2?63:31;return [((v>>(format===2?11:10))&31)*255/31,((v>>5)&green)*255/green,(v&31)*255/31,255]}
 function canvasArea(){const r=canvas.getBoundingClientRect(),ratio=Math.min(r.width/canvas.width,r.height/canvas.height),width=canvas.width*ratio,height=canvas.height*ratio;return {left:r.left+(r.width-width)/2,top:r.top+(r.height-height)/2,width,height}}
 function position(){if(panel.hidden||!paused||!selected){marker.hidden=true;return}const f=frame();if(!f)return;const r=canvasArea(),stage=canvas.parentElement.getBoundingClientRect();marker.style.left=(r.left-stage.left+selected.x/f.w*r.width)+'px';marker.style.top=(r.top-stage.top+selected.y/f.h*r.height)+'px';marker.style.width=(8/f.w*r.width)+'px';marker.style.height=(8/f.h*r.height)+'px';marker.hidden=false}
 new ResizeObserver(position).observe(canvas);
 function choose(x,y,keepDraft=false){
  if(panel.hidden||!paused)return;const f=frame();if(!f||f.w<8||f.h<8)return;
  x=Math.max(0,Math.min(f.w-8,Math.round(x)));y=Math.max(0,Math.min(f.h-8,Math.round(y)));
  selected={x,y};let layer=+$('textureScope').value;
  if(layer===-1){const counts=[0,0,0,0,0,0];if(f.tags)for(let j=0;j<8;j++)for(let i=0;i<8;i++){const t=f.tags[(y+j)*f.w+x+i];if(t>0&&t<=5)counts[t]++}layer=counts.indexOf(Math.max(...counts));}
  const sig=layer?T.scopedFingerprint(f.src,f.tags,f.w,f.h,x,y,f.format,layer):T.fingerprint(f.src,f.w,f.h,x,y,f.format);signature=sig;
  let im=pctx.createImageData(8,8);for(let j=0;j<8;j++)for(let i=0;i<8;i++){const k=(y+j)*f.w+x+i;if(!layer||f.tags?.[k]===layer)im.data.set(rgba(f.src[k],f.format),(j*8+i)*4)}pctx.putImageData(im,0,0);position();
  $('textureApply').disabled=!signature;for(const b of document.querySelectorAll('[data-nudge]'))b.disabled=false;const old=signature&&rules.find(r=>T.key(r.sig)===T.key(signature));
  if(!keepDraft){dctx.clearRect(0,0,32,32);$('textureName').value=old?.name||'Motiv '+(rules.length+1);if(old)dctx.putImageData(new ImageData(T.decode(old.pixels),32,32),0,0)}
  message(signature?'Motiv '+x+', '+y+' · '+(['Gesamtbild','BG 1','BG 2','BG 3','BG 4','OBJ'][layer])+' · '+(old?'vorhandene Textur bearbeiten':'eigene Textur zeichnen oder laden'):'Einfarbiges Motiv: bitte einen anderen Bereich wählen.',!signature)
 }
 canvas.addEventListener('pointerdown',e=>{if(panel.hidden||!paused)return;const f=frame(),r=canvasArea();if(!f||e.clientX<r.left||e.clientX>=r.left+r.width||e.clientY<r.top||e.clientY>=r.top+r.height)return;e.preventDefault();choose(Math.floor((e.clientX-r.left)*f.w/r.width),Math.floor((e.clientY-r.top)*f.h/r.height))});
 $('textureScope').onchange=()=>{if(selected)choose(selected.x,selected.y,true)};
 for(const b of document.querySelectorAll('[data-nudge]'))b.onclick=()=>{if(!selected)return;const [dx,dy]=b.dataset.nudge.split(',').map(Number);choose(selected.x+dx,selected.y+dy,true)};
 function point(e){const r=drawing.getBoundingClientRect();return [Math.max(0,Math.min(31,Math.floor((e.clientX-r.left)/r.width*32))),Math.max(0,Math.min(31,Math.floor((e.clientY-r.top)/r.height*32)))]}
 function dab(x,y){const n=+$('textureBrush').value;const left=x-Math.floor(n/2),top=y-Math.floor(n/2);if($('textureEraser').checked)dctx.clearRect(left,top,n,n);else{dctx.fillStyle=$('textureColor').value;dctx.fillRect(left,top,n,n)}}
 drawing.onpointerdown=e=>{e.preventDefault();drawing.setPointerCapture(e.pointerId);drag=point(e);dab(...drag)};
 drawing.onpointermove=e=>{if(!drag)return;const p=point(e),dx=p[0]-drag[0],dy=p[1]-drag[1],steps=Math.max(Math.abs(dx),Math.abs(dy),1);for(let j=1;j<=steps;j++)dab(Math.round(drag[0]+dx*j/steps),Math.round(drag[1]+dy*j/steps));drag=p};
 drawing.onpointerup=drawing.onpointercancel=drawing.onlostpointercapture=()=>{drag=null};
 $('textureBlank').onclick=()=>{dctx.clearRect(0,0,32,32)};
 $('textureExample').onclick=()=>{dctx.clearRect(0,0,32,32);const i=dctx.createImageData(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const dx=x-15.5,dy=y-15.5,d=Math.abs(dx)+Math.abs(dy);if(d>14.9)continue;const p=(y*32+x)*4,shine=Math.max(0,1-Math.hypot(dx+5,dy+5)/23);const edge=d>12.5;i.data[p]=edge?80:Math.round(45+120*shine);i.data[p+1]=edge?98:Math.round(80+155*shine);i.data[p+2]=edge?172:Math.round(170+85*shine);i.data[p+3]=255}dctx.putImageData(i,0,0);message('Neue, eigenständige Kristalltextur. Tippe auf Anwenden.')};
 $('texturePNG').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>2*1024*1024)throw Error('PNG maximal 2 MiB');const bytes=new Uint8Array(await f.slice(0,8).arrayBuffer());if(bytes.join(',')!=='137,80,78,71,13,10,26,10')throw Error('Bitte eine PNG-Datei wählen');const bitmap=await createImageBitmap(f);try{if(bitmap.width!==32||bitmap.height!==32)throw Error('PNG muss genau 32 × 32 Pixel groß sein');dctx.clearRect(0,0,32,32);dctx.drawImage(bitmap,0,0)}finally{bitmap.close()}message('Eigene PNG-Textur geladen.')}catch(err){message(err.message,true)}};
 $('textureApply').onclick=()=>{try{if(!signature)throw Error('Zuerst ein nicht einfarbiges Motiv wählen');const name=$('textureName').value.trim().slice(0,80)||'Motiv '+(rules.length+1),pixels=T.encode(editorBytes());T.decode(pixels);const index=rules.findIndex(r=>T.key(r.sig)===T.key(signature)),rule={sig:signature,name,pixels};if(index>=0)rules[index]=rule;else{if(rules.length>=T.MAX)throw Error('Maximal '+T.MAX+' Texturen');rules.push(rule)}persist();scale=4;$('scale').value='4';paint();message(storageOK?'Textur angewendet und lokal gespeichert.':'Textur angewendet. Bitte Projekt exportieren; lokaler Speicher ist nicht verfügbar.')}catch(err){message(err.message,true)}};
 $('textureExport').onclick=()=>{const blob=new Blob([JSON.stringify(pack(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='SNES-Texturprojekt.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);message('Projekt exportiert. Es enthält keine ROM oder Originalbilder.')};
 $('textureImport').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>1024*1024)throw Error('Projektdatei maximal 1 MiB');const incoming=T.validate(JSON.parse(await f.text()),romId);rules=incoming;persist();clearDraft();scale=4;$('scale').value='4';paint();message('Projekt geladen: '+rules.length+' Texturen.')}catch(err){message(err.message,true)}};
 $('textureClearAll').onclick=()=>{if(!confirm('Alle Texturen dieser ROM entfernen?'))return;rules=[];persist();clearDraft();paint();message('Alle Texturen entfernt.')};
 function render(src,w,h,format){
  if(raw.width!==w||raw.height!==h||!nativeImage){raw.width=w;raw.height=h;nativeImage=rawCtx.createImageData(w,h)}
  const data=nativeImage.data,shift=format===2?11:10,green=format===2?63:31;
  for(let i=0;i<src.length;i++){const v=src[i],j=i*4;data[j]=((v>>shift)&31)*255/31;data[j+1]=((v>>5)&green)*255/green;data[j+2]=(v&31)*255/31;data[j+3]=255}
  rawCtx.putImageData(nativeImage,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(raw,0,0,w*4,h*4);
  const tags=tagsFor(w,h),hits=T.match(src,w,h,format,rules,tags);
  for(const {x,y,index,layer} of hits){if(!layer){ctx.drawImage(tiles[index],x*4,y*4);continue}
   // Draw only the primary-layer pixels. Other visible planes stay untouched.
   ctx.save();ctx.beginPath();for(let j=0;j<8;j++){for(let i=0;i<8;){if(tags[(y+j)*w+x+i]!==layer){i++;continue}let end=i+1;while(end<8&&tags[(y+j)*w+x+end]===layer)end++;ctx.rect((x+i)*4,(y+j)*4,(end-i)*4,4);i=end}}ctx.clip();ctx.drawImage(tiles[index],x*4,y*4);ctx.restore()
  }
  if(lastHits!==hits.length){lastHits=hits.length;$('textureHits').textContent=hits.length+' Treffer'}
  position()
 }
 function normal(){if(lastHits!==0){lastHits=0;$('textureHits').textContent='Texturen aus'}position()}
 return {beforeStart,openRom,afterStart,hide,render,normal,position}
})();

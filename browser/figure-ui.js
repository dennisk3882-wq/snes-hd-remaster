/* Own animation workshop: bind native OAM tile IDs to authored animation clips.
   Only explicitly assigned sprite slots/poses are replaced. */
const figureUI=(()=>{
 const E=FigureEngine,D=FigureDemo,panel=$('figurePanel'),preview=$('figurePreview'),px=preview.getContext('2d'),status=$('figureStatus'),toggle=$('figureToggle');
 const stage=document.createElement('canvas'),sg=stage.getContext('2d'),maskCanvas=document.createElement('canvas'),mg=maskCanvas.getContext('2d');
 let project=null,sheets={},pandaAtlas=null,localProfile=null,localEnabled=false,localLast='',localStart=0,localLastTransition=0,storageOK=true,previewStart=0,lastPose='',poseStart=0,lastModule=null,lastShown='',previewRAF=0,originalCache=null;
 const note=(s,error=false)=>{status.textContent=s;status.classList.toggle('error',error)};
 const key=()=> 'snes-own-figure-v1:'+project.romId;
 const blank=id=>({version:1,romId:id,slot:0,enabled:false,map:{},custom:{}});
 for(const c of E.CLIPS){const opt=document.createElement('option');opt.value=c.id;opt.textContent=c.label;$('figureClip').append(opt)}
 function objects(){if(!m?._provenance_objects)return [];const p=m._provenance_objects()>>>2,a=m.HEAP32;const list=[];for(let slot=0;slot<128;slot++){const i=p+slot*10;if(!a[i])continue;list.push({slot,x:a[i+1],y:a[i+2],w:a[i+3],h:a[i+4],tile:a[i+5],palette:a[i+6],priority:a[i+7],flags:a[i+8],suppressed:!!a[i+9]})}return list}
 function refreshObjects(){const el=$('figureSlot');el.replaceChildren();if(!project)return;const obs=objects();for(const o of obs){const op=document.createElement('option');op.value=o.slot;op.textContent='OBJ '+o.slot+' · Tile '+o.tile+' · '+o.w+'×'+o.h;el.append(op)}if(!obs.some(o=>o.slot===project.slot)){const op=document.createElement('option');op.value=project.slot;op.textContent='OBJ '+project.slot+' · momentan nicht sichtbar';el.append(op)}el.value=String(project.slot);const current=obs.find(o=>o.slot===project.slot);if(current)$('figureTile').value=current.tile}
 function list(){if(!project)return;$('figureEnable').checked=project.enabled;const box=$('figureMappings');box.replaceChildren();const entries=Object.entries(project.map).sort((a,b)=>+a[0]-+b[0]);$('figureCount').textContent=entries.length+' Posen · '+Object.keys(project.custom).length+(Object.keys(project.custom).length===1?' eigener Bogen':' eigene Bögen');for(const [tile,id] of entries){const row=document.createElement('div');row.className='textureRow';const label=document.createElement('span');label.textContent='Tile '+tile+' → '+E.byId[id].label;const b=document.createElement('button');b.textContent='Entfernen';b.setAttribute('aria-label','Pose '+tile+' entfernen');b.onclick=()=>{delete project.map[tile];save();syncNative();note('Zuordnung entfernt; wirksam ab dem nächsten Spielbild.')};row.append(label,b);box.append(row)}$('figureExport').disabled=!entries.length&&!Object.keys(project.custom).length}
 function save(){try{localStorage.setItem(key(),JSON.stringify(project));storageOK=true}catch{storageOK=false}list()}
 function syncNative(){if(!m?._figure_clear||!project)return;if(localProfile&&localEnabled){LocalFigure.configure(m,localProfile,scale===4);return}m._figure_clear();m._figure_slot(project.slot);for(const n of Object.keys(project.map))m._figure_allow(+n);m._figure_enable(project.enabled&&scale===4&&Object.keys(project.map).length?1:0)}
 function hide(){panel.hidden=true;toggle.textContent='Figurenwerkstatt';cancelAnimationFrame(previewRAF);previewRAF=0}
 function beforeStart(){hide();localLast='';localStart=0;localLastTransition=0;$('pandaRomToggle').hidden=true;toggle.disabled=true;lastPose='';lastModule=null;lastShown='';originalCache=null;$('figureLive').hidden=true}
 async function decodeSheet(data){const img=await new Promise((resolve,reject)=>{const a=new Image();a.onload=()=>resolve(a);a.onerror=()=>reject(Error('PNG kann nicht geladen werden'));a.src=data});if(img.naturalHeight!==128||img.naturalWidth%128||img.naturalWidth<128||img.naturalWidth>2048)throw Error('PNG-Bogen: Höhe 128 px, Breite 128–2048 px in 128er-Schritten');return {img,count:img.naturalWidth/128}}
 async function prepare(p){const images={};for(const [id,uri] of Object.entries(p.custom))images[id]=await decodeSheet(uri);return images}
 async function openRom(bytes,name){pandaAtlas=await PandaArt.load();localProfile=await LocalFigure.identify(bytes,TextureEngine.identify);localEnabled=!!localProfile;const id=await TextureEngine.identify(bytes);if(project?.romId===id)return;project=blank(id);sheets={};storageOK=true;let restored=false;try{const raw=localStorage.getItem(key());if(raw){const p=E.validate(JSON.parse(raw),id),imgs=await prepare(p);project=p;sheets=imgs;restored=true}}catch{storageOK=false}
 if(!restored&&name==='Figurentest'&&id===await TextureEngine.identify(D.figureDemo())){project.enabled=true;project.slot=0;for(let i=0;i<D.tileIds.length;i++)project.map[D.tileIds[i]]=D.states[i];save()}list()}
 function afterStart(){toggle.disabled=!m?._provenance_objects;$('pandaRomToggle').hidden=!localProfile||!m?._figure_pair;$('pandaRomToggle').textContent='Panda in ROM: '+(localEnabled?'an':'aus');if(localProfile&&localEnabled){scale=4;$('scale').value='4'}if(project?.enabled&&Object.keys(project.map).length){scale=4;$('scale').value='4'}syncNative();refreshObjects()}
 function drawClip(g,id,seconds,x,y,w,h,flip=0){const own=sheets[id];g.save();g.translate(x+(flip&1?w:0),y+(flip&2?h:0));g.scale(flip&1?-1:1,flip&2?-1:1);let index;if(own){index=E.frameIndex(id,seconds,own.count);g.drawImage(own.img,index*128,0,128,128,0,0,w,h)}else{index=PandaArt.draw(g,pandaAtlas,id,seconds,w,h)}g.restore();return index}
 function previewLoop(t){if(panel.hidden)return;px.clearRect(0,0,128,128);const id=$('figureClip').value;drawClip(px,id,(t-previewStart)/1000,0,0,128,128);previewRAF=requestAnimationFrame(previewLoop)}
 function restartPreview(){previewStart=performance.now();if(!panel.hidden){px.clearRect(0,0,128,128);drawClip(px,$('figureClip').value,0,0,0,128,128);if(!previewRAF)previewRAF=requestAnimationFrame(previewLoop)}}
 function open(){if(!running||!m._width()){report('Bitte warte auf das erste Spielbild.');return}if(!paused)togglePause();textureUI.hide();layerUI.hide();panel.hidden=false;toggle.textContent='Figurenwerkstatt schließen';refreshObjects();list();restartPreview();panel.scrollIntoView({block:'nearest',behavior:'smooth'})}
 toggle.onclick=()=>panel.hidden?open():hide();$('pandaRomToggle').onclick=()=>{localEnabled=!localEnabled;$('pandaRomToggle').textContent='Panda in ROM: '+(localEnabled?'an':'aus');if(localEnabled){scale=4;$('scale').value='4'}syncNative();if(paused)note('Änderung wird beim Weiterspielen wirksam.')};$('figureRefresh').onclick=refreshObjects;
 $('figureClip').onchange=restartPreview;$('figurePreviewReset').onclick=restartPreview;
 $('figureSlot').onchange=()=>{const slot=+$('figureSlot').value;if(slot===project.slot)return;if(Object.keys(project.map).length&&!confirm('Anderen OAM-Slot wählen und bisherige Pose-Zuordnungen entfernen?')){refreshObjects();return}project.slot=slot;project.map={};project.enabled=false;save();syncNative();refreshObjects();note('OAM-Slot '+slot+' ausgewählt. Jetzt Posen zuordnen.')};
 $('figureEnable').onchange=()=>{project.enabled=$('figureEnable').checked;save();if(project.enabled){scale=4;$('scale').value='4'}syncNative();note('Einstellung wird ab dem nächsten Spielbild aktiv.')};
 $('figureMap').onclick=()=>{const v=$('figureTile').value,tile=Number(v),id=$('figureClip').value;if(!v||!Number.isInteger(tile)||tile<0||tile>511){note('Tile-ID muss zwischen 0 und 511 liegen.',true);return}project.map[tile]=id;project.enabled=true;save();scale=4;$('scale').value='4';syncNative();note(storageOK?'Pose gespeichert. Wirksam beim Weiterspielen.':'Pose übernommen. Projekt bitte exportieren; lokaler Speicher ist voll.');restartPreview()};
 $('figureSheet').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>2*1024*1024)throw Error('PNG-Bogen maximal 2 MiB');const bytes=new Uint8Array(await f.slice(0,8).arrayBuffer());if(bytes.join(',')!=='137,80,78,71,13,10,26,10')throw Error('Bitte PNG wählen');const uri=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)}),id=$('figureClip').value;const sheet=await decodeSheet(uri),test={...project,custom:{...project.custom,[id]:uri}};E.validate(test,project.romId);project.custom[id]=uri;sheets[id]=sheet;save();note(E.byId[id].label+': '+sheet.count+' eigene Bilder übernommen.');restartPreview()}catch(err){note(err.message||'PNG konnte nicht gelesen werden.',true)}};
 $('figureRemoveSheet').onclick=()=>{const id=$('figureClip').value;delete project.custom[id];delete sheets[id];save();restartPreview();note('Mitgelieferte Panda-Animation wieder aktiv.')};
 $('figureExport').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='SNES-Figurenprojekt.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);note('Projekt exportiert; keine ROM oder nativen Grafiken enthalten.')};
 $('figureImport').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>8500000)throw Error('Projekt zu groß');const p=E.validate(JSON.parse(await f.text()),project.romId),images=await prepare(p);project=p;sheets=images;save();if(project.enabled){scale=4;$('scale').value='4'}syncNative();refreshObjects();restartPreview();note('Figurenprojekt geladen.')}catch(err){note(err.message,true)}};
 function cameraInfo(){
   if(!m?._provenance_objects||!project)return {target:null,overview:false,hud:false};
   const obs=objects();
   if(localProfile){
     const p=localProfile,a=obs.find(v=>v.slot===p.a),b=obs.find(v=>v.slot===p.b);
     const equal=(v,t)=>v&&v.w===p.w&&v.h===p.h&&v.tile===t&&v.palette===p.palette;
     let group=obs;
     if(equal(a,p.tileA)&&equal(b,p.tileB)&&b.x-a.x===p.dx&&((b.y-a.y)&255)===(p.dy&255)&&a.priority===b.priority&&a.flags===b.flags)group=[{...a,suppressed:true},{...b,suppressed:true}];
     const ptr=m._work_ram?.(),len=m._work_ram_size?.()||0,ram=ptr&&len>=128?m.HEAPU8.subarray(ptr,ptr+len):null;
     return {target:LocalFigure.geometry(group,p,ram),overview:true,hud:true};
   }
   if(project.enabled&&Object.keys(project.map).length){const o=obs.find(v=>v.slot===project.slot&&project.map[v.tile]);return {target:o||null,overview:true,hud:false}}
   return {target:null,overview:false,hud:false}
 }
 function composite(w,h,o,id,seconds,builtIn){
  const W=o.w*4,H=o.h*4;
  if(stage.width!==W||stage.height!==H){stage.width=W;stage.height=H}
  const draw=(g,sw,sh)=>{if(builtIn){g.save();g.translate(o.flags&1?sw:0,o.flags&2?sh:0);g.scale(o.flags&1?-1:1,o.flags&2?-1:1);PandaArt.draw(g,pandaAtlas,id,seconds,sw,sh);g.restore()}else drawClip(g,id,seconds,0,0,sw,sh,o.flags)};
  sg.globalCompositeOperation='source-over';sg.clearRect(0,0,W,H);sg.imageSmoothingEnabled=true;draw(sg,W,H);
  const tags=m.HEAPU8.subarray(m._provenance_layers(),m._provenance_layers()+w*h),depth=m.HEAPU8.subarray(m._provenance_depth(),m._provenance_depth()+w*h),alpha=E.visibleMask(tags,depth,o.x,o.y,o.w,o.h,o.priority,w,h);
  if(maskCanvas.width!==o.w||maskCanvas.height!==o.h){maskCanvas.width=o.w;maskCanvas.height=o.h}
  mg.putImageData(new ImageData(alpha,o.w,o.h),0,0);sg.globalCompositeOperation='destination-in';sg.imageSmoothingEnabled=false;sg.drawImage(maskCanvas,0,0,W,H);sg.globalCompositeOperation='source-over';ctx.drawImage(stage,o.x*4,o.y*4);playView.overlay(o,draw,maskCanvas);
 }
 function renderLocal(w,h){
  if(!localProfile||!localEnabled||!m._work_ram)return false;
  const ptr=m._work_ram(),len=m._work_ram_size(),ram=ptr&&len>=128?m.HEAPU8.subarray(ptr,ptr+len):null,geo=LocalFigure.geometry(objects(),localProfile,ram);
  if(!geo){localLast='';$('figureLive').hidden=true;return true}
  const id=LocalFigure.state(ram,localLast,frameCount,{lastTransition:localLastTransition});
  if(id!==localLast){localLast=id;localStart=frameCount;localLastTransition=frameCount}
  composite(w,h,geo,id,Math.max(0,(frameCount-localStart)/Math.max(1,nativeHz)),true);
  const shown='Panda · '+E.byId[id].label+' · ROM';if(shown!==lastShown){lastShown=shown;$('figureLive').textContent=shown}$('figureLive').hidden=false;return true;
 }
 function render(w,h){
  if(w!==256||!project||!m?._provenance_depth){$('figureLive').hidden=true;return}
  if(renderLocal(w,h))return;
  const o=objects().find(x=>x.slot===project.slot&&x.suppressed);
  if(!o){$('figureLive').hidden=true;lastPose='';return}
  const id=project.map[o.tile]||lastPose||'idle';
  if(!E.byId[id])return;
  if(id!==lastPose||lastModule!==m){lastPose=id;poseStart=frameCount;lastModule=m}
  const seconds=Math.max(0,(frameCount-poseStart)/Math.max(1,nativeHz));composite(w,h,o,id,seconds,false);
  const shown=(sheets[id]?'Eigene Grafik':'Panda')+' · '+E.byId[id].label+' · OBJ '+o.slot+' · Tile '+o.tile;if(shown!==lastShown){lastShown=shown;$('figureLive').textContent=shown}$('figureLive').hidden=false
 }
 // If a paused frame had the native assigned sprite suppressed and the user
 // selects original-resolution mode, use a temporary unsuppressed preview.
 function originalSource(src,w,h,format){if(scale===4||!objects().some(x=>x.suppressed))return src;const k=frameCount;if(originalCache?.m===m&&originalCache.k===k)return originalCache.src;const ok=m._capture_layers();if(ok===7&&m._layer_width(0)===w&&m._layer_height(0)===h&&m._layer_format(0)===format){const p=m._layer_buffer(0)>>>1;originalCache={m,k,src:m.HEAPU16.slice(p,p+w*h)};return originalCache.src}return src}
 return {beforeStart,afterStart,openRom,hide,syncNative,render,originalSource,cameraInfo}
})();

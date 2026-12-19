/* Native PPU inspection. Preview frames are re-rendered from a temporary
   state snapshot; they never replace the user's paused gameplay frame. */
const layerUI=(()=>{
 const panel=$('layerPanel'),grid=$('layerGrid'),toggle=$('layerToggle'),status=$('layerStatus'),normal=$('layerNormal');
 const names=['Gesamtbild','Nur Hintergrundfarbe','BG 1','BG 2','BG 3','BG 4','Sprites · OBJ'];
 const checks=[...document.querySelectorAll('[data-layer]')];
 let busy=false,previewModule=null,mask=31;
 function message(text,error=false){status.textContent=text;status.classList.toggle('error',error)}
 function updateControls(){for(const c of checks)c.checked=!!(mask&(1<<+c.dataset.layer));normal.hidden=mask===31;normal.textContent='Alle Ebenen wiederherstellen';$('layerMaskStatus').hidden=mask===31;$('layerMaskStatus').textContent=mask?'Livefilter: '+checks.filter(c=>c.checked).map(c=>c.dataset.title).join(', '):'Livefilter: nur Hintergrundfarbe'}
 function clear(){grid.replaceChildren();previewModule=null}
 function hide(){panel.hidden=true;toggle.textContent='Ebenenmonitor';clear()}
 function beforeStart(){hide();toggle.disabled=true;mask=31;updateControls()}
 function afterStart(){toggle.disabled=!m?._capture_layers;mask=31;updateControls()}
 function read(slot){const w=m._layer_width(slot),h=m._layer_height(slot),f=m._layer_format(slot),p=m._layer_buffer(slot)>>>1;if(!w||!h||w>512||h>512)throw Error('Ungültige Ebenenauflösung');return {w,h,f,src:m.HEAPU16.slice(p,p+w*h)}}
 function draw(view,c){c.width=view.w;c.height=view.h;const x=c.getContext('2d',{alpha:false}),im=x.createImageData(view.w,view.h),a=im.data,g=view.f===2?63:31,shift=view.f===2?11:10;for(let i=0;i<view.src.length;i++){const p=view.src[i],j=i*4;a[j]=((p>>shift)&31)*255/31;a[j+1]=((p>>5)&g)*255/g;a[j+2]=(p&31)*255/31;a[j+3]=255}x.putImageData(im,0,0)}
 function addCard(v,i,backdrop){
  const card=document.createElement('article');card.className='layerCard';
  const heading=document.createElement('h3');heading.textContent=names[i];
  const canvas=document.createElement('canvas');canvas.dataset.layerView=String(i);canvas.setAttribute('aria-label',names[i]);draw(v,canvas);
  const info=document.createElement('p');let count=0;if(v.w===backdrop.w&&v.h===backdrop.h){for(let j=0;j<v.src.length;j++)if(v.src[j]!==backdrop.src[j])count++;info.textContent=i===1?'Referenz ohne BG/OBJ':count?'Bildanteile sichtbar · '+v.w+'×'+v.h:'Keine Abweichung vom Hintergrund';info.dataset.visible=count?'1':'0'}else info.textContent=v.w+'×'+v.h+' · andere Auflösung';
  const btn=document.createElement('button');btn.textContent=i===0?'Alle auswählen':i===1?'Keine auswählen':'Nur '+names[i]+' auswählen';btn.onclick=()=>{const chosen=i===0?31:i===1?0:1<<(i-2);for(const cb of checks)cb.checked=!!(chosen&(1<<+cb.dataset.layer));message('Livefilter ausgewählt. Zum Anwenden unten bestätigen.')};
  card.append(heading,canvas,info,btn);grid.append(card)
 }
 async function capture(){
  if(!running||!paused||busy||panel.hidden)return;
  if(!m._width()){message('Noch kein vollständiges Bild. Starte das Spiel kurz und pausiere erneut.',true);return}
  busy=true;$('layerRefresh').disabled=true;message('Erzeuge sieben native PPU-Ansichten…');const current=m;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  try{if(panel.hidden||!running||!paused||m!==current)return;const result=m._capture_layers();
   if(result===-2){running=false;cancelAnimationFrame(raf);$('pause').disabled=true;report('Zustand konnte nicht wiederhergestellt werden. Bitte Neustart wählen.',true);throw Error('Wiederherstellung fehlgeschlagen: Neustart erforderlich.')}
   if(result!==7)throw Error('Ebenenvorschau für diesen Zustand nicht verfügbar.');
   const views=Array.from({length:7},(_,i)=>read(i));grid.replaceChildren();for(let i=0;i<7;i++)addCard(views[i],i,views[1]);previewModule=m;
   message('7 Ansichten · Spielzustand und Livebild unverändert. Vorschau des nächsten emulierten Bildes.')
  }catch(e){clear();message(e.message,true)}
  finally{busy=false;$('layerRefresh').disabled=false}
 }
 function open(){if(!running||!m._width()){report('Bitte warte auf das erste Spielbild.');return}if(!paused)togglePause();textureUI.hide();figureUI.hide();panel.hidden=false;toggle.textContent='Ebenenmonitor schließen';updateControls();panel.scrollIntoView({block:'nearest',behavior:'smooth'});capture()}
 toggle.onclick=()=>panel.hidden?open():hide();$('layerRefresh').onclick=capture;
 $('layerApply').onclick=()=>{if(!running)return;mask=checks.reduce((a,c)=>a|(c.checked?1<<+c.dataset.layer:0),0);m._set_layers(mask);updateControls();message('Filter gespeichert. Er wird beim Weiterspielen im Livebild aktiv.')};
 normal.onclick=()=>{if(!running)return;mask=31;m._set_layers(31);updateControls();if(!panel.hidden)message('Alle Ebenen werden beim nächsten Bild wieder angezeigt.')};
 return {beforeStart,afterStart,hide}
})();

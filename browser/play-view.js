/* Immersive camera compositor: background uses the native x4 composite;
   HD figures are painted again directly from the original atlas at view resolution. */
const playView=(()=>{
 const play=$('play'),stageEl=$('playStage'),out=$('zoomScreen'),g=out.getContext('2d',{alpha:false}),hud=$('zoomHud'),hg=hud.getContext('2d',{alpha:false}),toolbar=$('zoomToolbar'),sprite=document.createElement('canvas'),sg=sprite.getContext('2d');
 let active=false,zoom=null,previous=null,current=null,lastTime=0,pixel=1,follow=true,touch=true,hadFullscreen=false,resizeFrame=0,buttonKey="";
 const syncButtons=()=>{const q=current?.requested??(zoom==='fill'?null:zoom),bkey=[q,zoom,follow,touch,paused,running].join('|');if(bkey===buttonKey)return;buttonKey=bkey;$('zoomLevel').textContent=zoom==='fill'?'Füllen':(q||1).toLocaleString('de-DE',{maximumFractionDigits:2})+'×';$('zoomLevel').title='Auf vollständiges Bild zurücksetzen';$('zoomMinus').disabled=q!==null&&q<=1;$('zoomPlus').disabled=q!==null&&q>=3;$('zoomFollow').setAttribute('aria-pressed',String(follow));$('zoomTouch').setAttribute('aria-pressed',String(touch));$('zoomPause').textContent=paused?'Weiter':'Pause';$('zoomPause').disabled=!running};
 function resetCamera(){previous=null;current=null;lastTime=0}
 function refresh(){if(!active)return;if(running&&m?._width())paint();else syncButtons()}
 function change(z){zoom=z;resetCamera();refresh();syncButtons()}
 async function enter(){if(active){await exit();return}if(!running){report('Bitte zuerst ein Spiel oder eine ROM starten.');return}
  active=true;zoom=zoom??(window.innerWidth>window.innerHeight?'fill':1.5);play.classList.add('immersive');document.body.classList.add('immersive-active');toolbar.hidden=false;out.hidden=false;play.classList.toggle('no-touch',!touch);resetCamera();syncButtons();refresh();
  try{if(play.requestFullscreen){await play.requestFullscreen({navigationUI:'hide'});hadFullscreen=document.fullscreenElement===play}}catch{hadFullscreen=false}
  scheduleResize();$('zoomExit').focus({preventScroll:true});
 }
 function closeMode(){if(!active)return;active=false;play.classList.remove('immersive','no-touch');document.body.classList.remove('immersive-active');toolbar.hidden=true;hud.hidden=true;out.hidden=true;hadFullscreen=false;resetCamera();clearKeys();$('full').focus({preventScroll:true})}
 async function exit(){closeMode();if(document.fullscreenElement===play){try{await document.exitFullscreen()}catch{}}}
 document.addEventListener('fullscreenchange',()=>{if(active&&document.fullscreenElement===play){hadFullscreen=true;scheduleResize()}else if(active&&hadFullscreen){closeMode()}});
 function scheduleResize(){if(!active||resizeFrame)return;resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resetCamera();refresh()})}
 window.addEventListener('resize',scheduleResize);window.visualViewport?.addEventListener('resize',scheduleResize);
 window.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();exit()}else if(e.key==='+'||e.key==='='){e.preventDefault();change(ZoomCamera.next(current?.requested??zoom,1))}else if(e.key==='-'){e.preventDefault();change(ZoomCamera.next(current?.requested??zoom,-1))}});
 $('full').onclick=enter;$('zoomExit').onclick=exit;
 $('zoomMinus').onclick=()=>change(ZoomCamera.next(current?.requested??zoom,-1));$('zoomPlus').onclick=()=>change(ZoomCamera.next(current?.requested??zoom,1));$('zoomLevel').onclick=()=>change(1);$('zoomFill').onclick=()=>change('fill');
 $('zoomFollow').onclick=()=>{follow=!follow;resetCamera();syncButtons();refresh()};$('zoomTouch').onclick=()=>{touch=!touch;clearKeys();play.classList.toggle('no-touch',!touch);syncButtons()};$('zoomPause').onclick=()=>{if(running)togglePause();syncButtons()};
 function drawBase(source,w,h){
  if(!active)return;
  const r=stageEl.getBoundingClientRect();if(r.width<2||r.height<2)return;
  const vw=r.width,vh=r.height;pixel=Math.min(2.5,window.devicePixelRatio||1);const pw=Math.max(1,Math.round(vw*pixel)),ph=Math.max(1,Math.round(vh*pixel));
  if(out.width!==pw||out.height!==ph){out.width=pw;out.height=ph;previous=null}
  const camera=figureUI.cameraInfo(),t=performance.now(),dt=lastTime?(t-lastTime)/1000:1/60;lastTime=t;
  current=ZoomCamera.calculate({sw:w,sh:h,vw,vh,zoom:zoom??1,target:camera.target,follow,overview:camera.overview,previous,dt});previous=current;if(!current)return;
  const c=current,sx=source.width/w,sy=source.height/h;g.setTransform(pixel,0,0,pixel,0,0);g.fillStyle='#080b10';g.fillRect(0,0,vw,vh);g.imageSmoothingEnabled=false;
  g.drawImage(source,c.x*sx,c.y*sy,c.cw*sx,c.ch*sy,c.dx,c.dy,c.dw,c.dh);
  // A compact live copy of the user's original HUD, only if the
  // tracked ROM's upper status bar would otherwise be cropped out.
  const showHud=camera.hud&&camera.target&&c.y>4&&c.zoom>1.05;hud.hidden=!showHud;
  if(showHud){hud.style.top=(toolbar.offsetTop+toolbar.offsetHeight+5)+'px';const hw=512,hh=Math.round(32*hw/w);if(hud.width!==hw||hud.height!==hh){hud.width=hw;hud.height=hh}hg.imageSmoothingEnabled=false;hg.drawImage(source,0,0,source.width,32*sy,0,0,hw,hh)}
  out.dataset.zoom=c.zoom.toFixed(3);out.dataset.crop=[c.x,c.y,c.cw,c.ch].map(x=>x.toFixed(2)).join(',');out.dataset.tracking=String(c.tracking);syncButtons();
 }
 function overlay(o,draw,mask){
  if(!active||!current)return;const c=current,x=c.dx+(o.x-c.x)*c.scale,y=c.dy+(o.y-c.y)*c.scale,w=o.w*c.scale,h=o.h*c.scale;
  if(x+w<c.dx||x>c.dx+c.dw||y+h<c.dy||y>c.dy+c.dh)return;
  // Render from the real HD asset into the presentation resolution. No
  // intermediate 4x downsampling of the character is used in this view.
  const sw=Math.max(1,Math.min(768,Math.round(w*pixel))),sh=Math.max(1,Math.min(768,Math.round(h*pixel)));
  if(sprite.width!==sw||sprite.height!==sh){sprite.width=sw;sprite.height=sh}
  sg.setTransform(1,0,0,1,0,0);sg.globalCompositeOperation='source-over';sg.clearRect(0,0,sw,sh);sg.imageSmoothingEnabled=true;sg.imageSmoothingQuality='high';draw(sg,sw,sh);
  sg.globalCompositeOperation='destination-in';sg.imageSmoothingEnabled=false;sg.drawImage(mask,0,0,sw,sh);sg.globalCompositeOperation='source-over';
  g.save();g.beginPath();g.rect(c.dx,c.dy,c.dw,c.dh);g.clip();g.imageSmoothingEnabled=true;g.drawImage(sprite,x,y,w,h);g.restore();
 }
 return {enter,exit,drawBase,overlay,resetCamera,syncButtons,isActive:()=>active};
})();

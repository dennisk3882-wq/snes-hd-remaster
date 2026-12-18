let depthBuffer=0, depthStride=0
let playerCore, skipDisplay=false
const $=id=>document.getElementById(id)
const screenCanvas=document.querySelector('canvas'), ctx=screenCanvas.getContext('2d')
const raw=document.createElement('canvas'), view=raw.getContext('2d')
const patterns=[], active=new Map(), buttons=[]
let pixels,selected,paused=false, audio, nextSound=0, testing=false
const names=['B','Y','Select','Start','↑','↓','←','→','A','X','L','R']
const codes=['KeyZ','KeyA','ShiftLeft','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyX','KeyS','KeyQ','KeyW']
function update(){
  const mask=[...active.values()].reduce((v,i)=>v|(1<<i),0)
  buttons.forEach((b,i)=>b.classList.toggle('on',!!(mask&(1<<i))))
  return mask
}
for(const i of [10,4,11,1,9,8,6,5,7,2,3,0]){
  const b=buttons[i]=document.createElement('button')
  b.textContent=names[i]
  $('pad').append(b)
  b.onpointerdown=e=>{
    b.setPointerCapture(e.pointerId)
    active.set(e.pointerId,i)
    update()
  }
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{active.delete(e.pointerId);update()}
}
onkeydown=e=>{
  if(codes.includes(e.code)&&!e.target.matches('input')){
    e.preventDefault()
    active.set(e.code,codes.indexOf(e.code));update()
  }
}
onkeyup=e=>{active.delete(e.code);update()}
onblur=()=>{active.clear();update()}
function sample(x,y){
  const data=new Uint32Array(pixels.data.buffer)
  return Array.from({length:64},(_,i)=>data[(y+(i>>3))*raw.width+x+(i&7)])
}
function draw(){
  const {width:w,height:h}=raw
  ctx.imageSmoothingEnabled=false
  const outdoors=playerCore && $("hd").checked && landscape(ctx,playerCore,depthBuffer,depthStride,pixels)
  const enhanced=playerCore && $("hd").checked && w===256
  if(!outdoors && enhanced) artwork(ctx,pixels,playerCore,depthBuffer,depthStride)
  else if(!outdoors)
    ctx.drawImage(raw,0,0,w*4,h*4)
  const data=new Uint32Array(pixels.data.buffer)
  let hits=$('hd').checked && !testing ? meadow(ctx,data,w,h)+pipes(ctx,data,w,h) : 0
  if(outdoors && playerCore.HEAPU8[playerCore._workRam()+0x100]===20) goldBlocks(ctx,data,w,h,playerCore,depthBuffer,depthStride)
  if(enhanced){
    portrait(ctx,data,w,h,playerCore,depthBuffer,depthStride)
    coinFaces(ctx,data,w,h,playerCore)
    enemyDetails(ctx,data,w,h,playerCore,depthBuffer,depthStride)
  }
  if($('hd').checked) for(const [tile,img] of patterns){
    const anchor=tile.findIndex(c=>c!==tile[0])
    if(anchor<0)continue
    for(let y=0;y<=h-8;y++) scan:for(let x=0;x<=w-8;x++){
      const start=y*w+x
      if(data[start]!==tile[0]||data[start+(anchor>>3)*w+(anchor&7)]!==tile[anchor])continue
      for(let i=1;i<64;i++)if(data[start+(i>>3)*w+(i&7)]!==tile[i])continue scan
      ctx.drawImage(img,x*4,y*4)
      hits++
    }
  }
  if(playerCore && $("hd").checked) lightScene(ctx,playerCore,data,w,h,outdoors)
  $('hits').textContent=hits+' Treffer'
}
function frame(heap,p,w,h,stride,depth){
  if(skipDisplay)return
  depthBuffer=depth
  depthStride=stride
  if(raw.width!==w||raw.height!==h||!pixels){
    raw.width=w;raw.height=h
    screenCanvas.width=w*4;screenCanvas.height=h*4
    pixels=view.createImageData(w,h)
  }
  const d=pixels.data
  for(let y=0,k=0;y<h;y++,p+=stride)for(let x=0;x<w;x++){
    const c=heap[p+x]
    d[k++]=(c>>11)*255/31;d[k++]=((c>>5)&63)*255/63;d[k++]=(c&31)*255/31;d[k++]=255
  }
  view.putImageData(pixels,0,0)
  if(testing&&!patterns.length){
    const i=d.findIndex((v,i)=>i%4===0&&v===255)
    if(i>=0){
      const gem=document.createElement('canvas')
      gem.width=gem.height=32
      const g=gem.getContext('2d')
      g.fillStyle='rgb('+d.slice(0,3).join(',')+')';g.fillRect(0,0,32,32)
      g.translate(16,16);g.rotate(Math.PI/4)
      for(const [r,color] of [[11,'#22bdae'],[8,'#85fff4'],[4,'white']]){
        g.fillStyle=color;g.fillRect(-r,-r,r*2,r*2)
      }
      patterns.push([sample((i/4)%w-3,Math.floor(i/4/w)),gem])
    }
  }
  draw()
}
screenCanvas.onclick=e=>{
  if(!paused||!pixels)return
  const x=Math.floor(e.offsetX*raw.width/screenCanvas.clientWidth)
  const y=Math.floor(e.offsetY*raw.height/screenCanvas.clientHeight)
  if(x>raw.width-8||y>raw.height-8)return
  selected=sample(x,y)
  $('texture').disabled=new Set(selected).size===1
  draw();ctx.strokeStyle='yellow';ctx.strokeRect(x*4,y*4,32,32)
}
$('texture').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  const img=await createImageBitmap(file)
  if(img.width!==32||img.height!==32)return $('info').textContent='32×32 erforderlich'
  patterns.push([selected,img]);draw()
}
$('hd').onchange=()=>pixels&&draw()
$('reset').onclick=()=>location.reload()
$('pause').onclick=()=>{
  paused=!paused
  $('pause').textContent=paused?'Weiter':'Pause'
  if(paused)audio.suspend()
  else audio.resume()
}
function sound(heap,p,n,rate){
  if(!n||nextSound>audio.currentTime+.18)return
  const buf=audio.createBuffer(2,n,Math.round(rate))
  for(let c=0;c<2;c++){
    const channel=buf.getChannelData(c)
    for(let i=0;i<n;i++)channel[i]=heap[p+i*2+c]/32768
  }
  const src=audio.createBufferSource()
  src.buffer=buf;src.connect(audio.destination)
  nextSound=Math.max(audio.currentTime+.025,nextSound)
  src.start(nextSound);nextSound+=buf.duration
}
async function start(file){
  $('launch').hidden=true
  try{
    audio=new AudioContext()
    await audio.resume()
    testing=!file
    if(file&&(!file.size||file.size>0x1000200))throw Error('Ungültige Dateigröße')
    const bytes=file?new Uint8Array(await file.arrayBuffer()):demo()
    const core=await Snes({frame,sound})
    const ptr=core._malloc(bytes.length)
    core.HEAPU8.set(bytes,ptr)
    const fps=core._boot(ptr,bytes.length)
    const header=bytes.length%32768===512?512:0
    if(new TextDecoder().decode(bytes.slice(header+0x7fc0,header+0x7fd0))==="SUPER MARIOWORLD") playerCore=core
    core._free(ptr)
    if(!fps)throw Error('ROM konnte nicht geladen werden')
    if(!testing)await connectSaves(core,bytes)
    document.body.classList.add("running")
    $('pause').disabled=false
    $('info').textContent=(testing?'Spieltest':'Lokale ROM')+' · '+fps.toFixed(2)+' Hz'
    let due=performance.now()
    function loop(now){
      if(paused||document.hidden)due=now
      else{
        due=Math.max(due,now-50)
        while(due<=now){
          due+=1000/fps
          skipDisplay=due<=now
          core._tick(update())
        }
      }
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }catch(err){$('launch').hidden=false;$('rom').value='';$('info').textContent=err.message+' · Neu zum Wiederholen'}
}
$('demo').onclick=()=>start()
$('rom').onchange=e=>e.target.files[0]&&start(e.target.files[0])

function pauseGame(){
  active.clear()
  update()
  if(!paused && !$('pause').disabled) $('pause').click()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()})

async function importSelection(kind){
  const res=await fetch('/selection',{cache:'no-store'})
  if(!res.ok)return
  const blob=await res.blob()
  if(kind==='rom') return start(blob)
  return $('texture').onchange({target:{files:[blob]}})
}

// Store only cartridge SRAM. No ROM bytes or file handles are persisted.
async function connectSaves(core,bytes){
  const n=core._saveSize(), ptr=core._saveRam()
  if(!ptr || !n || n>524288)return
  try{
    const digest=await crypto.subtle.digest('SHA-256',bytes)
    const key='sram:'+btoa(String.fromCharCode(...new Uint8Array(digest)))
    let previous=localStorage.getItem(key)
    if(previous){
      const restored=Uint8Array.from(atob(previous),c=>c.charCodeAt(0))
      if(restored.length===n)core.HEAPU8.set(restored,ptr)
    }
    function sync(){
      let data=''
      for(let i=0;i<n;i+=8192){
        data+=String.fromCharCode(...core.HEAPU8.subarray(ptr+i,ptr+Math.min(i+8192,n)))
      }
      const encoded=btoa(data)
      if(encoded===previous)return
      try{
        localStorage.setItem(key,encoded)
        previous=encoded
      }catch{ $('reset').textContent='Speicher voll' }
    }
    setInterval(sync,2000)
    addEventListener('pagehide',sync)
    document.addEventListener('visibilitychange',sync)
    $('reset').onclick=()=>{sync();location.reload()}
  }catch{ $('reset').textContent='Ohne Speicher' }
}

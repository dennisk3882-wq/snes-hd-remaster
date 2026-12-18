// The pinned Snes9x core writes depth 1 for the backdrop and 43 for low
// priority BG1. Only use these values on the two verified outdoor maps.
const landscape = (() => {
  const panorama = new Image(), leaves = new Image()
  panorama.src='lagoon.png'
  leaves.src='leaves.png'
  const cutout=document.createElement('canvas')
  const foreground=cutout.getContext('2d')
  let time=0, lastFrame=0, layer
  return function paint(ctx,core,depth,stride,pixels) {
    const {width:w,height:h}=pixels
    if(!depth || w!==256 || h!==224 || !panorama.naturalWidth || !leaves.naturalWidth)return false
    const mem=core.HEAPU8
    const ram=core._workRam()
    const level=mem[ram+0x13bf]
    if(mem[ram+0x100]!==20 || (level!==41 && level!==42) || mem[ram+0x1493])return false
    const word=i=>mem[ram+i]+256*mem[ram+i+1]
    const scroll=word(0x1a), elevation=word(0x1c)
    const counter=mem[ram+0x14]
    time+=Math.min(4,(counter-lastFrame+256)%256)
    lastFrame=counter

    if(cutout.width!==w || cutout.height!==h) {
      cutout.width=w
      cutout.height=h
      layer=foreground.createImageData(w,h)
    }
    layer.data.fill(0)
    const rgb=new Uint32Array(pixels.data.buffer)
    const dst=new Uint32Array(layer.data.buffer)
    let background=0, daylight=0, signature=0
    const shrubs=new Path2D()
    for(let y=0;y<h;y++){
      let run=-1
      for(let x=0;x<=w;x++){
        const i=y*w+x
        const z=x<w?mem[depth+y*stride+x]:0
        if(z===1){
          background++
          if(level===42 ? (rgb[i]===0xff006921 || rgb[i]===0xff007942) : (rgb[i]===0xffbd6100 || rgb[i]===0xffd6b673))signature++
          if(rgb[i]!==0xff000000)daylight++
        }else if(x<w)dst[i]=rgb[i]
        const leaf=z===43 && (rgb[i]===0xff00ce00 || rgb[i]===0xff008600 || rgb[i]===0xff105900 || rgb[i]===0xff00ff00)
        if(leaf && run<0) run=x
        if(!leaf && run>=0){
          if(x-run>=3)shrubs.rect(run*4,y*4,(x-run)*4,4)
          run=-1
        }
      }
    }
    if(signature<500 || background<2000 || daylight<background*.9)return false
    foreground.putImageData(layer,0,0)
    ctx.save()
    ctx.imageSmoothingEnabled=true
    // The panorama moves more slowly than the playable terrain.
    const u=Math.min(1,scroll/6300)
    const left=level===42 ? 480+210*u : 20+610*u
    const top=Math.max(0,Math.min(60,30+(elevation-192)*.18))
    ctx.drawImage(panorama,-left,-top,1920,960)
    const light=ctx.createLinearGradient(0,0,0,896)
    light.addColorStop(0,'rgba(9,33,66,.42)')
    light.addColorStop(.22,'rgba(6,64,100,.04)')
    light.addColorStop(.8,'rgba(224,251,255,.13)')
    light.addColorStop(1,'rgba(0,60,55,.26)')
    ctx.fillStyle=light
    ctx.fillRect(0,0,1024,896)

    // Procedural glints on the water and pollen drifting at an intermediate depth.
    ctx.fillStyle='#fff9cc'
    for(let j=0;j<90;j++){
      const sparkle=j<58
      const x=((j*317+time*(sparkle?.08:.36)-scroll*(sparkle?.18:.65))%1040+1040)%1040
      const y=sparkle ? 680-top+(j*73)%200 : 340+Math.sin(j*39+time*.018)*84+(j*163)%350
      ctx.globalAlpha=(.5+.5*Math.sin(time*(sparkle?.094:.037)+j*41))**3*.9
      if(sparkle)ctx.fillRect(x,y,5+j%14,1.8)
      else{
        ctx.beginPath()
        ctx.arc(x,y,1+j%3,0,Math.PI*2)
        ctx.fill()
      }
    }
    ctx.globalAlpha=1
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(cutout,0,0,1024,896)
    ctx.clip(shrubs)
    ctx.imageSmoothingEnabled=true
    for(let y=-(elevation%128)*4;y<896;y+=512)
      for(let x=-(scroll%128)*4;x<1024;x+=512)
        ctx.drawImage(leaves,x,y,512,512)
    ctx.restore()
    return true
  }
})()

// Turn blocks retain the original outline and disappear when the game spins them.
function goldBlocks(ctx,p,w,h,core,depth,stride) {
  const black=0xff000000, gold=0xff21dfff, bronze=0xff3aa6de
  const mem=core.HEAPU8
  const phase=mem[core._workRam()+0x14]/256
  for(let y=32;y<=h-16;y++){
    for(let x=0;x<=w-16;x++){
      const i=y*w+x
      if(p[i+2]!==black || p[i+13]!==black || p[i+5*w]!==black ||
         p[i+5*w+15]!==black || p[i+14*w+5]!==bronze ||
         p[i+15*w+9]!==black || p[i+8*w+8]!==gold)continue
      let visible=true
      for(let j=1;j<15 && visible;j++){
        for(let k=1;k<15;k++){
          if(mem[depth+(y+j)*stride+x+k]!==43){visible=false;break}
        }
      }
      if(!visible)continue
      ctx.save()
      ctx.translate(x*4,y*4)
      const face=ctx.createLinearGradient(0,0,22,64)
      const shine=.42+.14*Math.sin(phase*Math.PI*8)
      for(const [t,color] of [[0,'#fffada'],[.18,'#ffec73'],[shine,'#ffca14'],[.84,'#ed8306'],[1,'#96430a']])face.addColorStop(t,color)
      ctx.fillStyle=face
      ctx.strokeStyle='#642604'
      ctx.lineWidth=3
      ctx.beginPath()
      ctx.roundRect(1.5,1.5,61,61,11)
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle='#fff7bd'
      ctx.beginPath()
      ctx.moveTo(6,23)
      ctx.quadraticCurveTo(3,5,16,6)
      ctx.lineTo(42,6)
      ctx.stroke()
      for(const pos of [21,40]){
        ctx.fillStyle='#ffed85'
        ctx.beginPath()
        ctx.roundRect(pos,22,6,19,3)
        ctx.fill()
        ctx.fillStyle='#652407'
        ctx.beginPath()
        ctx.roundRect(pos,20,6,18,3)
        ctx.fill()
      }
      ctx.restore()
      x+=15
    }
  }
}

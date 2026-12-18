// Local screen-space lighting. Read only the original game's player and camera coordinates.
function lightScene(ctx,core,frame,w,h,outdoors) {
  const base=core._workRam()
  if(!base || w!==256)return
  const ram=core.HEAPU8.subarray(base,base+0x20000)
  if(ram[0x100]!==0x14 || ram[0x1493] || ram[0x13d4])return
  const word=i=>ram[i]+256*ram[i+1]
  const relative=(obj,cam)=>(word(obj)-word(cam)<<16)>>16
  const x=relative(0x94,0x1a)+8, foot=relative(0x96,0x1c)+31
  if(x<0 || x>=w || foot<0 || foot>=h)return
  const height=ram[0x19]?28:16
  // Find the next visible turf surface while airborne.
  let floor=foot
  if(ram[0x72]){
    for(;floor<h-2;floor++){
      const i=floor*w+x
      if(frame[i]===0xff000000 && frame[i+w]===0xff00ce00 && frame[i+2*w]===0xff00ce00)break
    }
  }
  ctx.save()
  ctx.scale(4,4)
  if(outdoors)landingDust(ctx,ram,x,foot,word(0x1a),word(0x1c))
  if(floor<h-2){
    const jump=Math.min(1,(floor-foot)/80)
    ctx.save()
    ctx.translate(x+2+jump*5,floor+1)
    ctx.scale(11-4*jump,2.4+jump)
    const shade=ctx.createRadialGradient(0,0,0,0,0,1)
    shade.addColorStop(0,'rgba(24,12,35,'+(.56-.36*jump)+')')
    shade.addColorStop(1,'rgba(24,12,35,0)')
    ctx.fillStyle=shade
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  // Sample the character before compositing the tinted reflection.
  for(const pipe of visiblePipes){
    const dx=x-pipe.x-16
    if(Math.abs(dx)>65 || Math.abs(dx)<15 || foot<pipe.y-6 || foot-height>pipe.y+pipe.depth)continue
    ctx.save()
    ctx.beginPath()
    ctx.rect(pipe.x+2,pipe.y+3,28,pipe.depth-3)
    ctx.clip()
    ctx.globalAlpha=.32*(1-Math.abs(dx)/65)
    ctx.translate(pipe.x+16+dx*.22,foot-height*.82)
    ctx.scale(-1,1)
    ctx.drawImage(ctx.canvas,(x-8)*4,(foot-height)*4,64,height*4,-4,0,8,height*.84)
    ctx.restore()
  }
  const warmth=ctx.createRadialGradient(x-4,foot-height+3,0,x-4,foot-height+3,15)
  warmth.addColorStop(0,'rgba(255,215,140,.19)')
  warmth.addColorStop(1,'rgba(255,215,140,0)')
  ctx.globalCompositeOperation='screen'
  ctx.fillStyle=warmth
  ctx.fillRect(x-19,foot-height-12,30,30)
  ctx.restore()
}

// Integrate landing dust in world space with the emulated frame counter.
const landingDust = (() => {
  let previous, airborne=false
  const grains=[]
  return (ctx,ram,x,foot,cameraX,cameraY)=>{
    const tick=ram[0x14]
    if(tick!==previous){
      if(((tick-previous)&255)>5){
        grains.length=0
        airborne=false
      }
      previous=tick
      for(let i=grains.length-1;i>=0;i--){
        const p=grains[i]
        p.x+=p.dx
        p.y+=p.dy
        p.dy+=.045
        if(++p.age>=18)grains.splice(i,1)
      }
      if(airborne && !ram[0x72] && !ram[0x75] && !ram[0x74]){
        for(let i=0;i<10;i++){
          grains.push({x:x+cameraX,y:foot+cameraY-1,age:0,
            dx:(i%2?1:-1)*(.35+i*.09),dy:-.45-.18*(i%4)})
        }
      }
      airborne=!!ram[0x72]
    }
    ctx.save()
    ctx.fillStyle='#ffedaf'
    for(const p of grains){
      ctx.globalAlpha=.72*(1-p.age/18)
      ctx.beginPath()
      ctx.arc(p.x-cameraX,p.y-cameraY,.45+p.age*.058,0,Math.PI*2)
      ctx.fill()
    }
    ctx.restore()
  }
})()

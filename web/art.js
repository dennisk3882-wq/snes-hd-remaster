// Reconstruct diagonals at double density before the final display pass.
// The emulator's native buffer remains untouched for texture recognition.
const artwork=(()=>{
  const surface=document.createElement('canvas')
  const brush=surface.getContext('2d')
  let image,output
  function tint(c,amount){
    const channel=v=>Math.min(255,Math.max(0,v+amount))
    return (255<<24)|(channel(c>>16&255)<<16)|(channel(c>>8&255)<<8)|channel(c&255)
  }
  return (ctx,pixels,core,depth,stride,transparent=false)=>{
    const {width:w,height:h}=pixels
    if(!image || surface.width!==2*w || surface.height!==2*h){
      surface.width=2*w
      surface.height=2*h
      image=brush.createImageData(2*w,2*h)
      output=new Uint32Array(image.data.buffer)
    }
    const p=new Uint32Array(pixels.data.buffer)
    const mem=core.HEAPU8
    const base=core._workRam()
    const mode=mem[base+0x100]
    const map=mode===14
    const t=mem[base+0x14]
    const wave=map?Array.from({length:256},(_,i)=>Math.round(9*Math.sin((i+t)*Math.PI/16))):null
    for(let y=0;y<h;y++){
      let k=y*4*w
      const north=y?w:0,south=y<h-1?w:0
      for(let x=0;x<w;x++,k+=2){
        const i=y*w+x
        const c=p[i], a=p[i-north], b=p[i+south], l=x?p[i-1]:c, r=x<w-1?p[i+1]:c
        const z=depth?mem[depth+y*stride+x]:0
        if(transparent && z===1){
          output[k]=output[k+1]=output[k+w*2]=output[k+w*2+1]=0
          continue
        }
        let tl=c,tr=c,bl=c,br=c
        if(a!==b && l!==r){
          if(a===l)tl=a
          if(a===r)tr=a
          if(b===l)bl=b
          if(b===r)br=b
        }
        // Mode 1 object priorities are 36, 40, 44 and 48.
        if(depth && z>=36 && z<=48 && !(z&3) && (c&0xffffff)){
          const highlight=(a!==c?19:0)+(l!==c?10:0)
          const shade=(b!==c?22:0)+(r!==c?9:0)
          if(tl===c)tl=tint(c,highlight)
          if(tr===c)tr=tint(c,highlight*.6-shade*.3)
          if(bl===c)bl=tint(c,highlight*.25-shade*.6)
          if(br===c)br=tint(c,-shade)
        }else if(map){
          // Keep the map paths and landmark symbols in their original places.
          let fill
          if(c===0xffff5900)fill=tint(0xffcd8520,wave[(x+3*y)&255])
          if(c===0xff21d742)fill=tint(0xff46bf68,((x*13+y*23)%11)-5)
          if(c===0xffadcede)fill=tint(0xffa6d9fc,-Math.round(30*y/h))
          if(fill!==undefined){
            if(tl===c)tl=fill
            if(tr===c)tr=fill
            if(bl===c)bl=fill
            if(br===c)br=fill
          }
        }
        output[k]=tl
        output[k+1]=tr
        output[k+w*2]=bl
        output[k+w*2+1]=br
      }
    }
    brush.putImageData(image,0,0)
    ctx.save()
    ctx.imageSmoothingEnabled=true
    ctx.drawImage(surface,0,0,w*4,h*4)
    ctx.restore()
  }
})()

// Match the visible red cap and eye line in either facing direction.
// Unrecognized poses (including power-ups and partial occlusion) keep the
// enhanced original frame. Hands, feet and animation always follow the ROM.
// Follow the displayed sprite, including the offset during a jump or tongue attack.
function riderArt(g,p,w,h,mem,depth,stride,cx,cy,ram){
  const mounted=ram[0x187a], power=ram[25], fire=power===3
  const cap=fire?0xff4a494a:0xff000052, white=0xffffffff, black=0xff000000
  const layer=(x,y)=>mem[depth+y*stride+x]
  let head=false, mount=false
  for(let y=Math.max(32,cy-41);y<=Math.min(h-15,cy+18);y++){
    for(let x=Math.max(12,cx-30);x<Math.min(w-12,cx+30);x++){
      const i=y*w+x
      if(p[i]!==cap && (!mounted || (p[i+1]!==black && p[i-1]!==black)))continue
      const z=layer(x,y)
      if(z<36 || z>48 || (z&3))continue
      for(const d of [1,-1]){
        if((power || mounted) && !head && p[i]===cap && p[i+w]===0xff73dfff &&
           p[i-2*d]===cap && (mounted || p[i+d]===cap) && (p[i+2*w-d]===0xff3aa6de || (mounted && p[i+2*w-d]===0xff73dfff && p[i+2*w]===white)) &&
           p[i+4*w+3*d]===black && layer(x,y+8)===z){
          g.save()
          g.translate((x+.5)*4,y*4)
          g.scale(d*4,4)
          if(power===2 && !mounted){
            // Preserve the animated cape silhouette and its existing creases.
            const silk=g.createLinearGradient(-18,6,-6,25)
            silk.addColorStop(0,'#fff6a3')
            silk.addColorStop(.48,'#ffc22e')
            silk.addColorStop(1,'#da5710')
            for(let v=4;v<28 && y+v<h;v++)for(let u=-22;u<-3;u++){
              const px=x+d*u
              if(px<0 || px>=w || layer(px,y+v)!==z)continue
              const c=p[i+v*w+u*d]
              if(c!==0xff00ffff && c!==0xff6b71ff)continue
              g.fillStyle=c===0xff00ffff?silk:'#ea6932'
              g.fillRect(u-.5,v,1,1)
            }
          }
          if(!mounted){
            let count=0,sx=0,sy=0
            for(let v=15;v<23 && y+v<h;v++)for(let u=-7;u<=7;u++){
              if(p[i+v*w+u*d]===white && layer(x+u*d,y+v)===z){
                count++;sx+=u;sy+=v
              }
            }
            if(count>=6 && layer(x,y+20)===z){
              blob(g,-1.7,17,5,4.6,fire?'#fff':'#ff6549',fire?'#aaa5bd':'#980923')
              blob(g,-1,20.7,5,4,fire?'#ff633a':'#5acfff',fire?'#990620':'#142f87')
              for(const u of [-3,1])blob(g,u,19,.78,.8,'#fffccc','#d68c0c')
              blob(g,sx/count,sy/count,2.95,2.8,'#fff','#b1cae1')
            }
          }
          g.scale(1,mounted?1.06:1.16)
          drawHead(g,fire)
          g.restore()
          head=true
        }
        // Upright Yoshi. Sample the nose so different Yoshi colours stay distinct.
        if(!mounted || mount || p[i-d]!==black || p[i+2*d]!==black ||
           p[i+w+d]!==white || p[i+w+2*d]!==white || p[i+3*w]!==white ||
           p[i+4*w+3*d]!==black || p[i+4*w+5*d]!==p[i] ||
           p[i+7*w+5*d]!==p[i] || layer(x+5*d,y+7)!==z)continue
        const c=p[i], shade=k=>'rgb('+[0,8,16].map(b=>Math.round(((c>>>b)&255)*k)).join(',')+')'
        g.save()
        g.translate((x+.5)*4,y*4)
        g.scale(d*4,4)
        saddle(g,p,i,w,d,x,y,h,fire)
        blob(g,2,7,4.5,5.6,shade(1),shade(.55))
        for(const u of [.1,2.1]){
          blob(g,u,3.8,1.58,3.55,'#fff','#cce3ef')
          blob(g,u+.45,4,.65,1.64,'#524441','#15152a')
          blob(g,u+.62,3.25,.25,.42,'#fff','#fff')
        }
        blob(g,3.5,10,4.3,3,'#fff','#dfd8bd')
        blob(g,5.85,8.35,5.05,4.7,shade(1.35),shade(.66))
        for(const u of [6.8,8.6])blob(g,u,7,.28,.54,'#66412a','#311917')
        g.restore()
        mount=true
      }
    }
  }
  return head
}

function portrait(ctx,p,w,h,core,depth,stride){
  const mem=core.HEAPU8, base=core._workRam()
  const ram=mem.subarray(base,base+0x20000)
  if(!depth || ram[0x100]!==20 || ram[0xdb3])return
  const screen=(pos,cam)=>((ram[pos]+256*ram[pos+1]-ram[cam]-256*ram[cam+1])<<16)>>16
  const cx=screen(0x94,0x1a)+8, cy=screen(0x96,0x1c)+12
  if(ram[25] || ram[0x187a]){
    const hit=riderArt(ctx,p,w,h,mem,depth,stride,cx,cy,ram)
    if(hit || ram[25])return hit
  }
  for(let y=Math.max(0,cy-20);y<=Math.min(h-13,cy+20);y++){
    for(let x=Math.max(8,cx-16);x<=Math.min(w-9,cx+16);x++){
      const i=y*w+x
      if(p[i]!==0xff000052 || p[i-1]!==p[i] || p[i+1]!==p[i] || p[i+2]!==p[i])continue
      const z=mem[depth+y*stride+x]
      if(z<36 || z>48 || (z&3) || mem[depth+(y+8)*stride+x]!==z)continue
      if(p[i-2]!==p[i] && p[i+3]!==p[i]){
        const front=p[i+w]===0xff73dfff && p[i+w+1]===0xff73dfff && p[i+4*w]===0xff000000
        const back=p[i+w]===0xff7341ff && p[i+4*w]===0xff7341ff && [0xff000000,0xff000052].includes(p[i+8*w])
        if(!front && !back)continue
        ctx.save()
        ctx.translate((x+1)*4,y*4)
        ctx.scale(4,4)
        drawSpin(ctx,front)
        ctx.restore()
        return true
      }
      const dir=p[i+w+1]===0xff73dfff?1:-1
      if(p[i+w+dir]!==0xff73dfff || p[i+w-dir]!==0xff7341ff ||
          p[i+4*w+5*dir]!==0xff000000)continue
      const longPose=p[i+7*w+3*dir]!==0xffc5d7ff
      if(longPose && p[i+9*w+3*dir]!==0xffc5d7ff)continue
      ctx.save()
      ctx.translate((x+.5)*4,y*4)
      ctx.scale(dir*4,4)
      if(longPose)ctx.scale(1,1.15)
      else drawSuit(ctx,p,i,w,dir,y,h)
      drawHead(ctx)
      ctx.restore()
      return true
    }
  }
}

function drawHead(g,fire=false){
  const ink='#411c23'
  const grad=(top,bottom,y1,y2)=>{
    const f=g.createLinearGradient(0,y1,0,y2)
    f.addColorStop(0,top)
    f.addColorStop(1,bottom)
    return f
  }
  function oval(x,y,a,b,color,stroke=false){
    g.beginPath()
    g.ellipse(x,y,a,b,0,0,Math.PI*2)
    g.fillStyle=color
    g.fill()
    if(stroke){g.strokeStyle=ink;g.lineWidth=.42;g.stroke()}
  }
  const skin=grad('#fff1cd','#ed8847',5,12)
  oval(-3,7.6,5.1,4.2,'#50231a',true)
  oval(-.6,7.6,5.5,4.8,skin,true)
  oval(-5.4,8,1.9,2,skin,true)
  oval(-5.5,8,.95,1,'#e4784a')
  oval(-3.9,6.6,.95,1.9,'#5a2515')
  for(const x of [.1,2.7]){
    oval(x,6.65,1.22,2.12,'#fffefa')
    oval(x+.28,6.8,.72,1.55,'#135292')
    oval(x+.39,6.98,.49,1.12,'#221831')
    oval(x+.5,6.15,.25,.35,'white')
  }
  oval(.9,10.45,1.7,.85,'#78191b')
  oval(1.15,10.8,.89,.34,'#f4776f')
  for(const [x,y,a,b] of [[-1.6,9,1.65,.88],[.1,9.5,1.7,1],[2,9.5,1.6,.9],[3.6,9,1.4,.86]])
    oval(x,y,a,b,'#36181b')
  oval(4.2,8.05,2.68,1.84,grad('#ffe7bd','#ed7946',6.6,9.8),true)
  oval(4.7,7.24,.88,.36,'#ffefd0')
  const red=fire?grad('#ffffff','#b9c9de',0,4):grad('#ff7055','#bc0021',0,4)
  oval(-1.9,3.0,5.58,2.93,red,true)
  oval(-.1,2.2,3.76,2.56,red,true)
  oval(1,2,1.84,1.73,'#fff9de')
  g.strokeStyle='#e81922'
  g.lineWidth=.48
  g.stroke(new Path2D('M0 2.85 L.3 1.18 L1 2.18 L1.7 1.18 L2 2.85'))
  oval(1.6,4.44,5.25,.84,red,true)
  oval(-3.6,1.46,1.36,.27,fire?'white':'#ff9985')
}

function coinFaces(ctx,p,w,h,core){
  const ram=core._workRam()
  if(core.HEAPU8[ram+0x100]!==20)return
  const black=0xff000000, white=0xfffff7ef, yellow=0xff00ffff
  for(let y=32;y<=h-16;y++){
    for(let x=3;x<w-4;x++){
      const i=y*w+x
      if(p[i]!==black || p[i+1]!==black || p[i+w]!==white ||
         p[i+15*w]!==black || p[i+8*w-3]!==black || p[i+8*w+4]!==black ||
         p[i+8*w]!==yellow)continue
      ctx.save()
      ctx.translate((x+1)*4,(y+8)*4)
      const g=ctx.createLinearGradient(-14,-28,14,28)
      for(const [at,c] of [[0,'#ffec6e'],[.25,'#fffbc1'],[.36,'#ffc01b'],[.78,'#ef8405'],[1,'#ffde45']])g.addColorStop(at,c)
      ctx.beginPath()
      ctx.ellipse(0,0,15,31,0,0,Math.PI*2)
      ctx.fillStyle=g
      ctx.fill()
      ctx.strokeStyle='#76360e'
      ctx.lineWidth=2
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(0,0,10,25,0,0,Math.PI*2)
      ctx.strokeStyle='#c68108'
      ctx.stroke()
      ctx.fillStyle='#fff6a6'
      ctx.fillRect(-2,-14,4,27)
      ctx.restore()
    }
  }
}

// Use the original gloves and boots as joints, so alternate running frames
// keep their exact stride instead of playing an independent animation.
function drawSuit(g,p,i,w,dir,y,h){
  if(y+19>=h)return
  let denim=0, glove=0, gx=0, gy=0
  for(let dy=12;dy<17;dy++)for(let dx=-7;dx<=2;dx++){
    const c=p[i+dy*w+dx*dir]
    if(c===0xff8c3121 || c===0xff9c8642)denim++
    if(dx<0 && c===0xffffffff){gx+=dx;gy+=dy;glove++}
  }
  if(denim<4)return
  blob(g,-1.7,14,4.2,3.8,'#ff4245','#a20022')
  blob(g,-.25,14.7,3.4,3.1,'#44b9ff','#12398b')
  blob(g,-1.6,13.7,.7,.7,'#ffffb3','#e79813')
  blob(g,1.9,13.7,.6,.65,'#ffffb3','#e79813')
  if(glove>=3)blob(g,gx/glove,gy/glove,2.25,2.18,'#ffffff','#b0c9e6')
  // Only replace the paired boots in the standing pose.
  if(p[i+18*w]===0xff73dfff && p[i+18*w+2*dir]===0xff73dfff){
    blob(g,1.25,18.05,2.1,1.52,'#d58b39','#532019')
    blob(g,-2.55,18,2.93,1.64,'#de9447','#522116')
  }
}
function blob(g,x,y,w,h,top,bottom){
  const color=g.createRadialGradient(x-.35*w,y-.55*h,0,x,y,Math.max(w,h))
  color.addColorStop(0,top)
  color.addColorStop(1,bottom)
  g.fillStyle=color
  g.strokeStyle='#371820'
  g.lineWidth=.4
  g.beginPath()
  g.ellipse(x,y,w,h,0,0,Math.PI*2)
  g.fill()
  g.stroke()
}

function enemyDetails(g,p,w,h,core,depth,stride){
  const mem=core.HEAPU8
  if(!depth || mem[core._workRam()+0x100]!==20)return
  const orange=0xff008eff, dark=0xff0028bd, snow=0xffffffff
  for(let y=37;y<h-6;y++){
    for(let x=6;x<w-6;x++){
      const i=y*w+x
      if(p[i]===snow && x+11<w && y+10<h && p[i-2]===0xff0059ff &&
         p[i-1]===0xff0000b5 && p[i+4*w+3]===0xff0000b5 &&
         p[i+8*w+3]===0xff00a6ff && p[i+2*w+9]===0xff000000 &&
         p[i+9*w+3]===0xff000000 && mem[depth+(y+4)*stride+x+3]===mem[depth+y*stride+x])berry(g,x+3,y+4)
      if(p[i]===0xff0000ff && p[i+1]===snow && x>=8 && x<=w-8 && y+8<h &&
          p[i-w]===0xff000000 && p[i-8*w-5]===snow && p[i-8*w+6]===snow &&
          p[i+5*w]===0xff000000 && p[i+6*w-5]===0xff00ff00 && p[i+6*w+6]===0xff00ff00)plant(g,x+1,y+.5)
      if(x>=8 && x<w-8 && y+9<h && p[i]===0xff0000ff && p[i+1]===0xff0000ff &&
          p[i-w]===0xff000000 && p[i-6*w]===0xff00008c && p[i+3*w]===snow &&
          p[i+5*w]===0xff000000 && p[i+8*w]===snow && p[i+9*w]===0xff000000){
        g.save()
        g.translate((x+1)*4,(y+1)*4)
        g.scale(4,4)
        shell(g,0,0,7.2)
        g.restore()
      }
      if(p[i]!==orange || p[i+1]!==orange || p[i-w]!==snow || p[i-4*w]!==snow)continue
      const z=mem[depth+y*stride+x]
      if(z<36 || z>48 || (z&3))continue
      const d=p[i+2*w]===dark && p[i+2*w-1]===dark ? 1 : -1
      if(p[i+2*w]!==dark || p[i+2*w-d]!==dark ||
          p[i+2*w+2*d]!==orange || p[i-3*d]!==orange ||
          p[i+5*w-d]!==dark || mem[depth+(y+3)*stride+x]!==z)continue
      g.save()
      g.translate((x+.5)*4,(y+.5)*4)
      g.scale(d*4,4)
      turtleBody(g,p,i,w,d,y,h,x)
      blob(g,.75,-.8,4.22,4.6,'#ffe85a','#e57308')
      blob(g,-.15,-3.65,2.34,3.75,'#ffffff','#ffd6ab')
      blob(g,-.85,-3.6,.76,1.89,'#343a60','#160c20')
      blob(g,-1,-4.55,.33,.41,'white','#ffffff')
      blob(g,-2.16,-.52,1.05,.55,"#ffb451","#ee6b2b")
      blob(g,-1.2,3.5,2.81,1.95,'#fff5b4','#ef8531')
      blob(g,-1.15,1.57,3.91,2.6,'#ffdf45','#ee7704')
      blob(g,-2.6,1,.28,.45,'#8e4112','#622015')
      g.restore()
    }
  }
}

function shell(g,x,y,r){
  blob(g,x,y+.8,r,r*.91,'#fffada','#b9b8cb')
  blob(g,x,y,r-.5,r*.84,'#ff7461','#960323')
  g.strokeStyle='#711127'
  g.lineWidth=.4
  g.beginPath()
  for(let j=0;j<=6;j++){
    const angle=Math.PI*j/3
    g.lineTo(x+Math.cos(angle)*r*.53,y+Math.sin(angle)*r*.47)
  }
  g.stroke()
  for(let j=0;j<6;j++){
    const angle=Math.PI*j/3
    g.beginPath()
    g.moveTo(x+Math.cos(angle)*r*.53,y+Math.sin(angle)*r*.47)
    g.lineTo(x+Math.cos(angle)*(r-.55),y+Math.sin(angle)*r*.82)
    g.stroke()
  }
  g.fillStyle='#ffdad2'
  g.beginPath()
  g.ellipse(x-r*.32,y-r*.46,r*.2,r*.08,-.52,0,Math.PI*2)
  g.fill()
}
function turtleBody(g,p,i,w,d,y,h,x){
  if(y+17>=h || x<12 || x>=w-12)return
  let left=13,right=0,top=18,bottom=0
  for(let dy=3;dy<14;dy++)for(let dx=1;dx<=11;dx++){
    const color=p[i+dy*w+dx*d]
    if(color===0xff0000ff || color===0xff0000bd || color===0xff00008c){
      left=Math.min(left,dx)
      right=Math.max(right,dx)
      top=Math.min(top,dy)
      bottom=Math.max(bottom,dy)
    }
  }
  if(right-left<4)return
  // Follow each foot separately in walking frames.
  for(const start of [-3,4]){
    let count=0,sx=0,sy=0
    for(let dx=start;dx<start+7;dx++)for(let dy=13;dy<=18 && y+dy<h;dy++){
      if(p[i+dy*w+dx*d]!==0xff0000ff)continue
      count++;sx+=dx;sy+=dy
    }
    if(count>1){
      blob(g,sx/count,sy/count+1,3.14,1.25,"#fff4c5","#ad6129")
      blob(g,sx/count,sy/count-.35,3.1,1.98,"#ff6045","#b00822")
      blob(g,sx/count-.85,sy/count-1,.72,.28,"#fff4db","#ff9f87")
    }
  }
  blob(g,2.35,9.6,4.2,5.75,'#fff6ac','#e68a17')
  shell(g,(left+right)/2,(top+bottom)/2,5.8)
  blob(g,1.8,9.75,2.27,3.54,'#ffdb54','#d35706')
  blob(g,.75,12,2.15,1.85,'#ffe773','#f38807')
}
function plant(g,x,y){
  g.save()
  g.translate(x*4,y*4)
  g.scale(4,4)
  for(const d of [-1,1]){
    g.save()
    g.scale(d,1)
    blob(g,3.8,7.3,4,1.55,'#8ffa26','#007631')
    blob(g,3.4,.15,4.15,4.72,'#ff4f38','#a80020')
    blob(g,5.2,.7,1.05,1.14,'#ffffff','#dddce8')
    blob(g,2.65,2.2,.82,.86,'#ffffff','#fff0e4')
    g.lineCap='round'
    g.beginPath()
    g.moveTo(0,-.8)
    g.quadraticCurveTo(3.2,-2.2,5.85,-7.2)
    g.strokeStyle='#351525'
    g.lineWidth=4.8
    g.stroke()
    g.strokeStyle='#fff9ee'
    g.lineWidth=3.8
    g.stroke()
    g.restore()
  }
  g.restore()
}

function drawSpin(g,front){
  blob(g,0,7.8,6.1,3.8,'#743115','#321824')
  for(const x of [-5.8,5.8])blob(g,x,7.6,1.5,1.8,'#ffecba','#f18b53')
  if(!front){
    blob(g,0,4,6.3,4.2,'#ff6656','#bf0020')
    blob(g,0,6.9,1.6,.64,'#692311','#440a18')
    return
  }
  blob(g,0,7.6,5.8,4.2,'#fff6d8','#ed8945')
  for(const x of [-2,2]){
    blob(g,x,6.6,1.36,2,'#ffffff','#dce9ff')
    blob(g,x,6.8,.67,1.35,'#4083ae','#0a152a')
    blob(g,x,9.3,2.4,.95,'#452227','#2f1619')
  }
  blob(g,0,8.2,2.55,1.65,'#ffe9bd','#f58758')
  blob(g,0,2.9,6.1,3.2,'#ff6656','#b40525')
  blob(g,0,2,1.96,1.9,'#ffffff','#fff1ce')
  g.strokeStyle='#e81922'
  g.stroke(new Path2D('M-1 2.85 L-.7 1.18 L0 2.18 L.7 1.18 L1 2.85'))
  blob(g,0,4.34,5.45,.91,'#ff5448','#980e21')
}

// Fit the saddle pose to the visible denim, including the vertical bob.
function saddle(g,p,i,w,d,x,y,h,fire){
  if(fire || x<20 || x>=w-20 || y+33>=h)return
  let n=0,sx=0,sy=0
  for(let v=8;v<=20;v++)for(let u=-17;u<=-2;u++){
    const c=p[i+v*w+d*u]
    if(c!==0xff8c3121 && c!==0xff9c8642 && c!==0xffcedf84)continue
    n++;sx+=u;sy+=v
  }
  if(n<26)return
  const a=sx/n,b=sy/n
  if(p[i+7*w+5*d]===0xff00ffff){
    for(const start of [-16,-8]){
      let m=0,fx=0,fy=0
      for(let v=22;v<32;v++)for(let u=start;u<start+8;u++){
        if(p[i+v*w+d*u]===0xff0028bd){m++;fx+=u;fy+=v}
      }
      if(m>=5){
        blob(g,fx/m,fy/m+1,3.8,2,'#ffb648','#863111')
        blob(g,fx/m,fy/m-.3,3.65,2.38,'#ff7839','#aa1419')
      }
    }
    blob(g,-7,19,6.6,6.8,'#ffff94','#d39303')
    blob(g,-5,20,4.7,5.4,'#fffefa','#e5c394')
    blob(g,-1.7,14,2.35,6.8,'#fff958','#d38b00')
  }
  blob(g,a,b-3.8,5.8,5.9,'#ff6957','#9e082b')
  blob(g,a-1,b,5.75,5.1,'#44caff','#163485')
  blob(g,a+3,b+1.3,4,3.6,'#49bbfc','#182e81')
  blob(g,a+4.4,b+4,3.12,1.98,'#ffb252','#652310')
  blob(g,a-1.6,b-4.1,2.72,3.6,'#ff5344','#af0622')
  blob(g,a+.3,b-1.85,2.48,2.25,'white','#acc8e2')
}

function berry(g,x,y){
  g.save()
  g.translate(x*4,y*4)
  g.scale(4,4)
  blob(g,0,0,7.15,5.95,'#ff6039','#860022')
  const glaze=g.createRadialGradient(-2,-2,0,0,0,6.6)
  glaze.addColorStop(0,'#ffb07a')
  glaze.addColorStop(.42,'#ff3623')
  glaze.addColorStop(.83,'#c40026')
  glaze.addColorStop(1,'#ff8431')
  g.fillStyle=glaze
  g.beginPath()
  g.ellipse(0,0,6.8,5.62,0,0,Math.PI*2)
  g.fill()
  g.fillStyle='#ffede0'
  g.beginPath()
  g.ellipse(-3.55,-2.15,1.53,.68,-.63,0,Math.PI*2)
  g.fill()
  g.strokeStyle='#553715'
  g.lineWidth=.85
  g.stroke(new Path2D('M0 -3 Q-.4 -6 1 -7.5'))
  g.fillStyle='#86d726'
  const leaf=new Path2D('M0 -4 Q1 -8 6 -7 Q4 -3 0 -4')
  g.lineWidth=.38
  g.fill(leaf)
  g.stroke(leaf)
  g.restore()
}

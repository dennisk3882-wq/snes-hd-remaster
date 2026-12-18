// Painted at display resolution. Source coordinates remain in SNES pixels.
const visiblePipes=[]
const pipes = (() => {
  const rgb = (r,g,b) => (0xff000000 | b<<16 | g<<8 | r) >>> 0
  const white=rgb(239,247,255), black=rgb(0,0,0)
  const palettes = new Map()
  function material(hue,saturation,mid,light,dark) {
    const sheet=document.createElement('canvas')
    sheet.width=128
    sheet.height=256*4
    const g=sheet.getContext('2d')
    g.scale(4,4)
    const color=l=>'hsl('+hue+' '+saturation+'% '+l+'%)'
    function cylinder(x,y,w,h,r) {
      const shine=g.createLinearGradient(x,0,x+w,0)
      for (const [pos,l] of [[0,16],[.025,46],[.07,36],[.21,56],[.245,86],
          [.28,74],[.33,55],[.55,40],[.8,23],[.93,17],[.97,33],[1,11]]) {
        shine.addColorStop(pos,color(l))
      }
      g.fillStyle=shine
      g.beginPath()
      g.roundRect(x,y,w,h,r)
      g.fill()
    }
    cylinder(1,13,30,243,0)
    const shadow=g.createLinearGradient(0,15,0,22)
    shadow.addColorStop(0,'#000c')
    shadow.addColorStop(1,'#0000')
    g.fillStyle=shadow
    g.fillRect(1,15,30,7)
    cylinder(0,1.8,32,14.2,1.5)
    g.lineWidth=.4
    g.strokeStyle='#ffffff88'
    g.beginPath()
    g.moveTo(1,15)
    g.quadraticCurveTo(13,16,30.5,15)
    g.stroke()
    function oval(rx,ry,fill) {
      g.fillStyle=fill
      g.beginPath()
      g.ellipse(16,2.2,rx,ry,0,0,Math.PI*2)
      g.fill()
    }
    const rim=g.createLinearGradient(0,0,32,0)
    rim.addColorStop(0,color(55))
    rim.addColorStop(.24,'white')
    rim.addColorStop(.64,color(67))
    rim.addColorStop(1,color(32))
    oval(16,2.2,rim)
    oval(13.6,1.55,color(9))
    oval(12.8,.95,color(5))
    palettes.set(mid,{sheet,light,dark,colors:new Set([black,white,mid,light,dark])})
  }
  material(110,92,rgb(0,206,0),rgb(0,255,0),rgb(0,134,0))
  material(46,100,rgb(255,223,33),rgb(255,255,0),rgb(222,166,58))
  material(235,63,rgb(107,105,181),rgb(132,134,206),rgb(74,73,140))
  material(211,8,rgb(197,198,197),rgb(230,231,230),rgb(156,158,156))

  return (ctx,p,w,h)=>{
    let hits=0
    visiblePipes.length=0
    const drawn=new Set()
    for(let i=0;i<p.length;i++){
      let x=i%w, y=Math.floor(i/w), mat
      if(p[i]===white && p[i-1]!==white && p[i+2]===white) {
        mat=palettes.get(p[i-4])
        if(!mat || p[i-2]!==mat.light || p[i-6]!==mat.dark || p[i+3]!==mat.light)continue
        x-=7
        if(x<0 || x+10>=w)continue
      } else if (x<24 && (mat=palettes.get(p[i])) && p[i-1]===mat.dark &&
                 p[i+1]===mat.dark && p[i+5]===mat.dark && p[i+6]===black) {
        // Right-hand reflection when the main highlight leaves the viewport.
        x-=24
        if(x>=0 || x+23<0)continue
      } else continue
      const stripe=x<0?24:7
      while(y>0 && p[(y-1)*w+x+stripe]===p[i])y--
      if (x<0 && p[(y-1)*w+x+stripe]===mat.light)y--
      if(y<1 || p[(y-1)*w+x+stripe]!==black)continue
      if(x>=0 && p[y*w+x+5]!==white)continue
      y--
      if(drawn.has(x+y*w))continue
      drawn.add(x+y*w)
      const width=Math.min(32,w-x)
      let depth=0
      for(;y+depth<h;depth++){
        const shaft=depth>=16
        const base=(y+depth)*w+x
        if(shaft) {
          const visible=x>=0
            ? p[base+1]===black && p[base+9]===white && p[base+8]===mat.light && p[base+4]===mat.dark
            : p[base+30]===black && p[base+26]===mat.dark && p[base+25]===mat.dark
          if(!visible)break
        }
        const left=Math.max(-x,shaft?1:0), end=Math.min(width,shaft?31:32)
        // Skip over any non-material pixels, e.g. a character passing in front.
        for(let a=left;a<end;){
          if(!mat.colors.has(p[base+a])){a++;continue}
          let b=a+1
          while(b<end && mat.colors.has(p[base+b]))b++
          ctx.drawImage(mat.sheet,a*4,depth*4,(b-a)*4,4,(x+a)*4,(y+depth)*4,(b-a)*4,4)
          a=b
        }
      }
      visiblePipes.push({x,y,depth})
      hits++
      // Only process the first unobstructed band of the rim.
      i+=Math.max(0,width-stripe-1)
    }
    return hits
  }
})()

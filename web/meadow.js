// Match the flat grass edge in the original framebuffer. Never write to SNES memory.
const meadow = (() => {
  const image = new Image()
  image.src = 'meadow.png'
  const atlas = document.createElement('canvas')
  atlas.width = 512
  atlas.height = 192
  const brush = atlas.getContext('2d')
  image.onload = () => {
    brush.imageSmoothingQuality = 'high'
    brush.drawImage(image, 0, 0, 256, 192)
    brush.setTransform(-1,0,0,1,512,0)
    brush.drawImage(image, 0, 0, 256, 192)
    brush.resetTransform()
  }
  const rgba = (r,g,b) => (0xff000000 | b<<16 | g<<8 | r) >>> 0
  const green = rgba(0,206,0), edge = rgba(0,121,74), black = rgba(0,0,0)
  const shadow = rgba(123,105,25), soil = rgba(206,158,90), stone = rgba(230,198,82)
  const turf = new Set([green,edge,black,shadow,soil])
  let offset = 0

  // Exposed soil below ledges and behind decorations can be disconnected
  // from the horizontal grass strip. Clip the stone material to those runs.
  function relief(ctx,p,w,h,origin) {
    const isDirt = c => c===soil || c===stone
    const mask = new Path2D()
    for (let y=32; y<h; y++) {
      for (let x=0; x<w;) {
        if (!isDirt(p[y*w+x])) { x++; continue }
        const start=x
        while (x<w && isDirt(p[y*w+x])) x++
        if (x-start>=3) mask.rect(start*4,y*4,(x-start)*4,4)
      }
    }
    ctx.save()
    ctx.clip(mask)
    for (let y=origin%38; y<h; y+=38)
      for (let x=offset-128; x<w; x+=128)
        ctx.drawImage(atlas,0,40,512,152,x*4,y*4,512,152)
    ctx.restore()

    // Trace an outlined turf cross-section inward towards its soil.
    // Vertical samples catch diagonal ramps, horizontal samples catch risers.
    for (let y=32; y<h; y++) {
      for (let x=0; x<w; x++) {
        const i=y*w+x
        if (p[i]!==green) continue
        for (const step of [w,1,-1]) {
          if (p[i-step]!==black || p[i+step]!==green) continue
          if (step!==w && (x===0 || x===w-1)) continue
          let d=2, hasEdge=false, hasShade=false
          const limit=step===w ? h-y : step===1 ? w-x : x+1
          while (d<limit && d<26) {
            const c=p[i+d*step]
            if (isDirt(c) || !turf.has(c) || (c===black && !hasEdge)) break
            if (c===edge) hasEdge=true
            if (c===shadow) hasShade=true
            d++
          }
          if (d>=limit || !hasEdge || !hasShade || !isDirt(p[i+d*step])) continue
          if (step===w) {
            ctx.drawImage(atlas,((x-offset+128)%128)*4,0,4,32,x*4,y*4,4,d*4)
          } else {
            ctx.save()
            ctx.translate((step===1?x:x+1)*4,y*4)
            ctx.transform(0,1,step,0,0,0)
            ctx.drawImage(atlas,(y%128)*4,0,4,32,0,0,4,d*4)
            ctx.restore()
          }
        }
      }
    }
  }

  return function paint(ctx,data,w,h) {
    if (!image.complete || !image.naturalWidth || w !== 256) return 0
    let count = 0
    for (let y=0; y+8<=h; y++) {
      const row = y*w
      // An asymmetric sequence of dark green scallops identifies the scroll phase.
      let anchor = -1
      for (let x=0; x<=w-16; x++) {
        const i = row+2*w+x
        if (data[i]!==edge || data[i+1]!==green || data[i+7]!==green ||
            data[i+8]!==edge || data[i+10]!==edge || data[i+11]!==green ||
            data[i+14]!==edge || data[i+15]!==edge || data[i+3*w+4]!==black ||
            data[i+4*w+2]!==shadow || data[i+5*w]!==soil) continue
        anchor = x
        break
      }
      if (anchor<0) continue
      // Unwrap the repeating 16px pattern to keep the 128px material world-aligned.
      offset = (offset + ((anchor-offset+136)%16)-8 + 128)%128
      if (!count) relief(ctx,data,w,h,y%16)
      let start = 0, depth = 0
      for (let x=0; x<=w; x++) {
        const i = row+x
        let d = 0
        if (x<w && data[i]===green && data[i+w]===green &&
            data[i+7*w]===soil && (data[i+5*w]===black || data[i+5*w]===shadow)) {
          while (d<7 && turf.has(data[i+d*w])) d++
          if (d<7) d=0
          else d=8
        }
        // Draw only uninterrupted runs. Stop at sprites, borders and text.
        if (d===depth) continue
        if (depth) {
          for (let left=start; left<x;) {
            const u=(left-offset+128)%128
            const width=Math.min(x-left,128-u)
            ctx.drawImage(atlas,u*4,0,width*4,32,left*4,y*4,width*4,32)
            left+=width
          }
          count++
        }
        start=x
        depth=d
      }
      y+=7
    }
    return count
  }
})()

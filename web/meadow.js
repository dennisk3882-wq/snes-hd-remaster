// Match the flat grass edge in the original framebuffer. Never write to SNES memory.
const meadow = (() => {
  const image = new Image()
  image.src = 'meadow.png'
  const atlas = document.createElement('canvas')
  atlas.width = 256
  atlas.height = 192
  const brush = atlas.getContext('2d')
  image.onload = () => {
    brush.imageSmoothingQuality = 'high'
    brush.drawImage(image, 0, 0, 256, 192)
  }
  const rgba = (r,g,b) => (0xff000000 | b<<16 | g<<8 | r) >>> 0
  const green = rgba(0,206,0), edge = rgba(0,121,74), black = rgba(0,0,0)
  const shadow = rgba(123,105,25), soil = rgba(206,158,90), stone = rgba(230,198,82)
  const turf = new Set([green,edge,black,shadow,soil])
  let offset = 0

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
      // Unwrap the repeating 16px pattern to keep the 64px material world-aligned.
      offset = (offset + ((anchor-offset+72)%16)-8 + 64)%64
      let start = 0, depth = 0
      for (let x=0; x<=w; x++) {
        const i = row+x
        let d = 0
        if (x<w && data[i]===green && data[i+w]===green &&
            data[i+7*w]===soil && (data[i+5*w]===black || data[i+5*w]===shadow)) {
          while (d<7 && turf.has(data[i+d*w])) d++
          if (d<7) d=0
          else while (y+d<h && (data[i+d*w]===soil || data[i+d*w]===stone)) d++
        }
        // Draw only uninterrupted runs. Stop at sprites, borders and text.
        if (d===depth) continue
        if (depth) {
          for (let left=start; left<x;) {
            const u=(left-offset+64)%64
            const width=Math.min(x-left,64-u)
            for (let top=0; top<depth;) {
              const v=top===0?0:8
              const height=Math.min(depth-top,48-v)
              ctx.drawImage(atlas,u*4,v*4,width*4,height*4,left*4,(y+top)*4,width*4,height*4)
              top+=height
            }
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

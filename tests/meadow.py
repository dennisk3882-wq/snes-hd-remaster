"""Offline regression test with a user-supplied European SFC and a built web directory."""
import base64
import hashlib
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1])
rom = Path(sys.argv[2]).read_bytes()
assert hashlib.sha256(rom).hexdigest() == 'b5be1dba3012b6811a5660fbf2981cb23cdd1e48f845a42df00f0f55b19f0392'

# Start, select file, confirm one player, dismiss intro, go right and jump.
steps = [(330,0),(6,8),(80,0),(6,8),(60,0),(6,8),(620,0),(10,1),
         (260,0),(30,128),(65,0),(10,1),(180,0),(55,128),(65,0),(6,1),
         (190,0),(42,128),(45,384),(45,128),(40,128),(48,384),(13,130)] + [(47,387),(14,130)]*22

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()

    def local(route):
        name = route.request.url.split('/')[-1]
        if route.request.method == 'GET' and name in {
            'index.html','app.js','style.css','demo.js','core.js','core.wasm',
            'pipes.js','art.js','scenery.js','lagoon.png','leaves.png','light.js','meadow.js','meadow.png'
        }:
            route.fulfill(path=root/name)
        else:
            route.abort()

    page.route('**/*', local)
    page.goto('http://localhost/index.html')
    page.evaluate("""async b => {
        window.core = await Snes({frame, sound:()=>{}})
        const bytes = Uint8Array.from(atob(b), c=>c.charCodeAt(0))
        const ptr = core._malloc(bytes.length)
        core.HEAPU8.set(bytes,ptr)
        if (!core._boot(ptr,bytes.length)) throw Error('Boot failed')
        core._free(ptr)
        playerCore=core
    }""", base64.b64encode(rom).decode())
    for i, step in enumerate(steps):
        matched = page.evaluate("""([n,k])=>{
            const render=portrait
            let count=0
            portrait=(...args)=>{if(render(...args))count++}
            try{for(let j=0;j<n;j++)core._tick(k)}
            finally{portrait=render}
            return count
        }""", step)
        if i in (17,18):
            assert matched == step[0], (i,matched,step[0])
        if 16 <= i <= 22:
            # Every column of the continuous bottom platform must be replaced.
            assert page.evaluate("""()=>{
                const sample = () => ctx.getImageData(0,193*4,1024,1).data
                const hd = sample()
                $('hd').checked=false
                draw()
                const original = sample()
                const native=new Uint32Array(pixels.data.buffer)
                const rendered=new Uint32Array(ctx.getImageData(0,0,1024,896).data.buffer)
                if(!native.every((v,i)=>rendered[(i>>8)*4096+(i%256)*4]===v))return false
                $('hd').checked=true
                draw()
                return hd.every((v,i)=>i%16!==0 || v!==original[i])
            }"""), i
        # Compare actual rendered pixels with the source at known positions.
        checks = {
            3: [(50,50,True)],
            14: [(1,4,True)],
            16: [(25,174,True)],
            21: [(115,126,True), (175,122,True), (228,182,True)],
            38: [(185,153,True), (200,179,True)],
            49: [(17,156,True), (55,173,True), (193,190,True), (80,80,True)],
            61: [(40,170,True)],
            65: [(65,63,True), (249,151,True), (185,70,True), (18,174,True), (63,151,True), (62,180,True)]
        }
        for x,y,replaced in checks.get(i, []):
            changed = page.evaluate("""([x,y])=>{
                const src=view.getImageData(x,y,1,1).data
                const dst=ctx.getImageData(4*x,4*y,1,1).data
                return src.some((v,i)=>v!==dst[i])
            }""",[x,y])
            assert changed == replaced, (i,x,y)
    print('Title, map, player, enemies, coin, ground, foliage and pipes passed')
    browser.close()

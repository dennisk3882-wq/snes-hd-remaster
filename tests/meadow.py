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
         (190,0),(42,128),(45,384),(45,128),(40,128),(48,384),(55,128)]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()

    def local(route):
        name = route.request.url.split('/')[-1]
        if route.request.method == 'GET' and name in {
            'index.html','app.js','style.css','demo.js','core.js','core.wasm',
            'meadow.js','meadow.png'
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
    }""", base64.b64encode(rom).decode())
    for i, step in enumerate(steps):
        page.evaluate('([n,k])=>{for(let j=0;j<n;j++)core._tick(k)}', step)
        if i >= 16:
            # Every column of the continuous bottom platform must be replaced.
            assert page.evaluate("""()=>{
                const sample = () => ctx.getImageData(0,193*4,1024,1).data
                const hd = sample()
                $('hd').checked=false
                draw()
                const original = sample()
                $('hd').checked=true
                draw()
                return hd.every((v,i)=>i%16!==0 || v!==original[i])
            }"""), i
    print('Seven terrain checks passed')
    browser.close()

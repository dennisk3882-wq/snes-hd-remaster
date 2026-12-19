"""Bundle the compiled player into a single, offline HTML file."""
from pathlib import Path
import base64, html, sys
d=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
target=d/'SNES-Offline-Player.html'
s=(d/'index.html').read_text()
assert '@@LICENSE@@' in s
s=s.replace('@@LICENSE@@',html.escape((d/'LICENSE.txt').read_text()))
(d/'index.html').write_text(s)
for filename in ('snes.js','demo.js','layer-demo.js','figure-demo.js','figure-engine.js','panda-atlas-data.js','panda-art.js','local-rom.js','local-figure.js','textures.js','texture-ui.js','layer-ui.js','figure-ui.js','zoom-camera.js','play-view.js'):
    tag=f'<script src="{filename}"></script>'
    assert tag in s
    script=(d/filename).read_text().replace('</script','<\\/script')
    if filename=='snes.js':
        data=base64.b64encode((d/'snes.wasm').read_bytes()).decode('ascii')
        script=f'window.__embeddedWasm=Uint8Array.from(atob("{data}"),c=>c.charCodeAt(0));\n'+script
    s=s.replace(tag,'<script>'+script+'</script>')
target.write_text(s)
print(target, target.stat().st_size)

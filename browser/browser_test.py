from playwright.sync_api import sync_playwright
from pathlib import Path
import shutil, json, base64, tempfile
def shot(p):
 return p.locator('#screen').evaluate("c=>{const a=new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);let h=2166136261;for(const x of a)h=Math.imul(h^x,16777619);return [h,new Set(a).size] }")
with sync_playwright() as pw:
 chrome=shutil.which('google-chrome') or shutil.which('chromium')
 browser=pw.chromium.launch(**({'executable_path':chrome} if chrome else {}), args=['--no-sandbox'])
 for size in [(1080,760),(412,915),(915,412)]:
  context=browser.new_context(viewport=dict(width=size[0],height=size[1]),has_touch=True,is_mobile=size[0]<650)
  p=context.new_page()
  errors=[]; requests=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.on('request',lambda r: requests.append(r.url) if not r.url.startswith('file:') else None)
  p.goto(Path('dist/SNES-Offline-Player.html').resolve().as_uri())
  p.locator('#demo').click()
  p.wait_for_function("document.querySelector('#status').textContent.includes('Läuft')")
  p.wait_for_timeout(2200)
  assert shot(p)[1]>1
  a=shot(p)
  p.keyboard.down('ArrowRight');p.wait_for_timeout(700);p.keyboard.up('ArrowRight')
  assert a!=shot(p),'keyboard movement failed'
  p.locator('#pause').click();p.wait_for_timeout(200)
  a=shot(p);p.wait_for_timeout(300);assert a==shot(p)
  p.locator('#scale').select_option('2')
  assert p.locator('#screen').evaluate('c=>c.width')==512
  p.locator('#pause').click()
  a=shot(p)
  # pointercapture needs real pointer events; use mouse for multi-platform validation
  b=p.locator('[data-key="6"]').bounding_box()
  p.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);p.mouse.down();p.wait_for_timeout(800);p.mouse.up()
  assert a!=shot(p),'touch button movement failed'
  p.locator('#reset').click();p.wait_for_function("document.querySelector('#status').textContent.includes('Läuft')")
  assert not requests,requests
  assert not errors,errors
  p.wait_for_timeout(1700)
  p.locator('#scale').select_option('1')
  p.locator('#textureToggle').click()
  assert p.locator('#texturePanel').is_visible()
  assert 'Pausiert' in p.locator('#status').inner_text()
  screen=p.locator('#screen');screen.scroll_into_view_if_needed()
  box=screen.bounding_box()
  motif=screen.evaluate('''c=>{const{width:w,height:h}=c,a=new Uint32Array(c.getContext('2d').getImageData(0,0,w,h).data.buffer),bg=a[0];let x=w,y=h;for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(a[j*w+i]!==bg){x=Math.min(x,i);y=Math.min(y,j)}return{x,y,w,h}}''')
  assert motif['x']<motif['w'] and motif['y']<motif['h'],motif
  ratio=min(box['width']/motif['w'],box['height']/motif['h'])
  pos={'x':(box['width']-motif['w']*ratio)/2+(motif['x']+.5)*ratio,'y':(box['height']-motif['h']*ratio)/2+(motif['y']+.5)*ratio}
  screen.click(position=pos)
  assert p.locator('#textureApply').is_enabled(),p.locator('#textureStatus').inner_text()
  p.locator('#textureExample').click()
  p.locator('#textureName').fill('Kristall-Test')
  p.locator('#textureApply').click()
  assert p.locator('#scale').input_value()=='4'
  assert p.locator('#textureCount').inner_text().startswith('1 /')
  assert p.locator('#textureHits').inner_text()=='1 Treffer'
  assert shot(p)[1]>2
  # The editor uses a separately-authored texture; no source pixels are exported.
  with p.expect_download() as dl:
   p.locator('#textureExport').click()
  filename=dl.value.path()
  pack=json.loads(Path(filename).read_text())
  assert len(pack['rules'])==1 and set(pack['rules'][0])=={'sig','name','pixels'}
  assert len(pack['rules'][0]['pixels'])==5464
  p.get_by_role('button',name='Entfernen: Kristall-Test').click()
  assert p.locator('#textureCount').inner_text().startswith('0 /')
  p.locator('#textureImport').set_input_files(filename)
  p.wait_for_function("document.querySelector('#textureCount').textContent.startsWith('1 /')")
  assert p.locator('#textureHits').inner_text()=='1 Treffer'
  # Local project should survive a restart of the same ROM.
  p.locator('#textureToggle').click()
  p.locator('#pause').click()
  p.keyboard.down('ArrowRight');p.wait_for_timeout(500);p.keyboard.up('ArrowRight')
  assert p.locator('#textureHits').inner_text()=='1 Treffer'
  p.locator('#reset').click()
  p.wait_for_function("document.querySelector('#status').textContent.includes('Läuft')")
  p.wait_for_timeout(1000)
  assert p.locator('#textureHits').inner_text()=='1 Treffer'
  p.locator('#textureToggle').click()
  assert p.locator('#textureCount').inner_text().startswith('1 /')
  # Validate actual PNG loading and brush drawing on an isolated generated fixture.
  data=p.evaluate('''()=>{let c=document.createElement('canvas');c.width=c.height=32;let x=c.getContext('2d');x.fillStyle='#ff3399';x.fillRect(4,4,24,24);return c.toDataURL('image/png').split(',')[1]}''')
  with tempfile.NamedTemporaryFile(suffix='.png') as fixture:
   fixture.write(base64.b64decode(data));fixture.flush()
   p.locator('#texturePNG').set_input_files(fixture.name)
   p.wait_for_function("document.querySelector('#textureStatus').textContent.includes('PNG-Textur geladen')")
  assert p.locator('#textureDraw').evaluate("c=>c.getContext('2d').getImageData(12,12,1,1).data[0]")==255
  p.locator('#textureColor').fill('#00ff00')
  p.locator('#textureDraw').click(position={'x':5,'y':5})
  assert p.locator('#textureDraw').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,32,32).data).some((v,i,a)=>i%4===0&&v===0&&a[i+1]===255&&a[i+2]===0&&a[i+3]===255)")
  assert not requests,requests
  assert not errors,errors
  p.screenshot(path=f'dist/player-{size[0]}.png',full_page=True)
  print('PASS',size,'boot / movement / pause / scale / touch / reset / offline / texture matching / drawing / PNG / export-import / same-ROM restart')
  p.locator('#layerDemo').click()
  p.wait_for_function("document.querySelector('#status').textContent.includes('Ebenentest') && document.querySelector('#status').textContent.includes('Läuft')")
  p.wait_for_timeout(2400)
  p.locator('#scale').select_option('1')
  assert shot(p)[1]>5
  p.locator('#layerToggle').click()
  p.wait_for_function("document.querySelector('#layerStatus').textContent.startsWith('7 Ansichten')")
  assert p.locator('[data-layer-view]').count()==7
  def digest(loc):
   return loc.evaluate("c=>{const a=new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);let h=2166136261;for(const x of a)h=Math.imul(h^x,16777619);return [h,new Set(a).size]}")
  all_view=digest(p.locator('[data-layer-view="0"]'))
  assert digest(p.locator('[data-layer-view="1"]'))[1]==1
  native_layers=[digest(p.locator(f'[data-layer-view="{i}"]')) for i in range(2,7)]
  assert all(x[1]>1 for x in native_layers),native_layers
  assert len(set(x[0] for x in native_layers))==5
  before=shot(p)
  p.locator('#layerRefresh').click()
  p.wait_for_function("document.querySelector('#layerStatus').textContent.startsWith('7 Ansichten')")
  assert shot(p)==before
  p.screenshot(path=f'dist/layers-{size[0]}.png',full_page=True)
  p.get_by_role('button',name='Nur BG 1 auswählen',exact=True).click()
  p.locator('#layerApply').click()
  p.locator('#pause').click();p.wait_for_timeout(350)
  assert shot(p)==native_layers[0],(shot(p),native_layers[0])
  p.locator('#layerNormal').click();p.wait_for_timeout(350)
  assert shot(p)==all_view,(shot(p),all_view)
  assert not requests,requests
  assert not errors,errors
  print('PASS',size,'native BG1–BG4 / OBJ / backdrop / safe refresh / live isolation / restore all')
  p.locator('#figureDemoBtn').click()
  p.wait_for_function("document.querySelector('#status').textContent.includes('Figurentest') && document.querySelector('#status').textContent.includes('Läuft')")
  p.wait_for_function("!document.querySelector('#figureLive').hidden && document.querySelector('#figureLive').textContent.includes('Idle')",timeout=20000)
  assert p.locator('#scale').input_value()=='4'
  # Verify the embedded original art is decoded, freestanding, and has 17
  # non-identical visual frames rather than a static placeholder.
  atlas=p.evaluate('''async()=>{const im=await PandaArt.load(), c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),out=[];for(let i=0;i<17;i++){g.clearRect(0,0,128,128);g.drawImage(im,i%5*128,Math.floor(i/5)*128,128,128,0,0,128,128);const a=g.getImageData(0,0,128,128).data;let opaque=0,clear=0,hash=2166136261;for(let j=0;j<a.length;j+=4){if(a[j+3]>200)opaque++;if(a[j+3]===0)clear++;for(let k=0;k<4;k++)hash=Math.imul(hash^a[j+k],16777619)}out.push({opaque,clear,hash})}return out}''')
  assert len(set(x['hash'] for x in atlas))==17
  assert all(x['opaque']>1500 and x['clear']>3000 for x in atlas),atlas
  assert 'Panda' in p.locator('#figureLive').inner_text()
  # Pixel colors of the actual emulated screen must include the HD panda.
  assert shot(p)[1]>500
  p.screenshot(path=f'dist/panda-{size[0]}.png',full_page=True)
  p.keyboard.down('ArrowRight')
  p.wait_for_function("document.querySelector('#figureLive').textContent.includes('Gehen')")
  p.keyboard.down('a')
  p.wait_for_function("document.querySelector('#figureLive').textContent.includes('Rennen')")
  p.keyboard.up('a');p.keyboard.up('ArrowRight')
  p.wait_for_function("document.querySelector('#figureLive').textContent.includes('Idle')")
  p.keyboard.down('z')
  p.wait_for_function("document.querySelector('#figureLive').textContent.includes('Absprung')")
  p.keyboard.up('z');p.wait_for_timeout(600)
  p.keyboard.down('ArrowDown')
  p.wait_for_function("document.querySelector('#figureLive').textContent.includes('Ducken')")
  p.keyboard.up('ArrowDown')
  p.keyboard.down('x')
  p.wait_for_function("document.querySelector('#figureLive').textContent.includes('Angriff')")
  p.keyboard.up('x');p.wait_for_timeout(400)
  p.locator('#figureToggle').click()
  assert p.locator('#figureCount').inner_text().startswith('10 Posen')
  p.wait_for_function("()=>{const c=document.querySelector('#figurePreview');return new Set(new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)).size>10}")
  p.screenshot(path=f'dist/figures-{size[0]}.png',full_page=True)
  with p.expect_download() as dl2:
   p.locator('#figureExport').click()
  pack2=json.loads(Path(dl2.value.path()).read_text())
  assert len(pack2['map'])==10 and pack2['slot']==0
  # Original PNG sprite-sheet fixture: two frames at 128×128.
  data2=p.evaluate("""()=>{let c=document.createElement('canvas');c.width=256;c.height=128;let x=c.getContext('2d');x.fillStyle='#ff3399';x.fillRect(22,16,80,96);x.fillStyle='#33ee99';x.fillRect(128+22,16,80,96);return c.toDataURL('image/png').split(',')[1]}""")
  with tempfile.NamedTemporaryFile(suffix='.png') as fixture2:
   fixture2.write(base64.b64decode(data2));fixture2.flush()
   p.locator('#figureSheet').set_input_files(fixture2.name)
   p.wait_for_function("document.querySelector('#figureStatus').textContent.includes('2 eigene Bilder')")
  assert p.locator('#figureCount').inner_text().endswith('1 eigener Bogen')
  p.locator('#figureImport').set_input_files(dl2.value.path())
  p.wait_for_function("document.querySelector('#figureStatus').textContent.includes('Figurenprojekt geladen')")
  assert p.locator('#figureCount').inner_text().startswith('10 Posen')
  p.locator('#figureToggle').click();p.locator('#pause').click()
  # Fullscreen presentation keeps the native canvas/game state intact; camera
  # draws the HD sprite directly from the atlas at the view resolution.
  p.locator('#full').click()
  p.wait_for_function("document.querySelector('#play').classList.contains('immersive') && document.querySelector('#zoomScreen').dataset.tracking==='true'")
  assert p.locator('#zoomScreen').is_visible() and p.locator('#zoomExit').is_visible()
  p.locator('#zoomLevel').click()
  p.wait_for_function("document.querySelector('#zoomScreen').dataset.zoom==='1.000'")
  crop=[float(v) for v in p.locator('#zoomScreen').get_attribute('data-crop').split(',')]
  assert crop[2:]==[256.0,224.0],crop
  for _ in range(6):p.locator('#zoomPlus').click()
  p.wait_for_function("document.querySelector('#zoomScreen').dataset.zoom==='3.000'")
  crop=[float(v) for v in p.locator('#zoomScreen').get_attribute('data-crop').split(',')]
  assert crop[2]<256 and crop[3]<224,crop
  assert p.locator('#zoomScreen').evaluate("c=>new Set(new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)).size")>500
  p.keyboard.down('ArrowLeft');p.wait_for_timeout(450);p.keyboard.up('ArrowLeft')
  p.wait_for_function("Math.abs(Number(document.querySelector('#zoomScreen').dataset.crop.split(',')[0])-"+str(crop[0])+")>2")
  p.locator('#zoomPause').click();p.wait_for_function("document.querySelector('#zoomPause').textContent==='Weiter'")
  frame=p.evaluate('frameCount')
  p.locator('#zoomMinus').click()
  p.wait_for_function("document.querySelector('#zoomScreen').dataset.zoom==='2.500'")
  assert p.evaluate('frameCount')==frame
  p.locator('#zoomFill').click()
  box=p.locator('#zoomScreen').bounding_box();stagebox=p.locator('#playStage').bounding_box()
  assert abs(box['width']-stagebox['width'])<2 and abs(box['height']-stagebox['height'])<2
  p.locator('#zoomTouch').click();assert p.locator('[data-key="7"]').is_hidden()
  p.locator('#zoomTouch').click();assert p.locator('[data-key="7"]').is_visible()
  p.locator('#zoomFollow').click();p.wait_for_function("document.querySelector('#zoomScreen').dataset.tracking==='false'")
  p.locator('#zoomFollow').click();p.wait_for_function("document.querySelector('#zoomScreen').dataset.tracking==='true'")
  p.locator('#zoomPause').click()
  p.screenshot(path=f'dist/zoom-{size[0]}.png')
  p.locator('#zoomExit').click();p.wait_for_function("!document.querySelector('#play').classList.contains('immersive')")
  assert p.locator('#screen').is_visible() and p.locator('#zoomScreen').is_hidden()
  assert 'Läuft' in p.locator('#status').inner_text()
  print('PASS',size,'immersive full viewport, 1x overview, up to 3x crop, movement tracking, pause zoom, touch visibility and exit')
  p.locator('#scale').select_option('1');p.wait_for_timeout(350)
  assert p.locator('#figureLive').is_hidden()
  assert not requests,requests
  assert not errors,errors
  print('PASS',size,'17 isolated panda frames, native figure idle / walk / run / jump / crouch / attack, 10 pose bindings, PNG animation sheet, export-import and original-mode fallback')


  context.close()
 browser.close()

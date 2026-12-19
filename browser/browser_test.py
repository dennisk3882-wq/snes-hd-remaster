from playwright.sync_api import sync_playwright
from pathlib import Path
import shutil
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
  p.screenshot(path=f'dist/player-{size[0]}.png')
  print('PASS',size,'boot / movement / pause / scale / touch-style button / reset / offline')
  context.close()
 browser.close()

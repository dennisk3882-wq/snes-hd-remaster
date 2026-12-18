from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('shutil').which('chromium'),args=['--no-sandbox'])
 p=b.new_page(has_touch=True,viewport={'width':390,'height':844})
 p.on('console',lambda msg:print(msg.text[:240]))
 p.on('pageerror',lambda err: print(err))
 p.goto('http://127.0.0.1:8123')
 p.click('#demo')
 p.wait_for_timeout(1300)
 print(p.locator('body').inner_text()[:200])
 def pos():
  return p.evaluate("""()=>{let i=pixels.data.findIndex((v,i)=>i%4===0&&v===255);return [i/4%raw.width,Math.floor(i/4/raw.width),patterns.length]}""")
 print(pos())
 initial=pos()[0]
 p.keyboard.down('ArrowRight')
 p.wait_for_timeout(300)
 p.keyboard.up('ArrowRight')
 print(pos())
 before=pos()[0]
 assert before>initial
 box=p.get_by_role('button',name='←').bounding_box()
 client=p.context.new_cdp_session(p)
 client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+10,'y':box['y']+10}]})
 p.wait_for_timeout(300)
 client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 print(pos())
 assert pos()[0]<before
 p.click('#pause')
 assert p.inner_text('#hits')=='1 Treffer'
 a=p.locator('canvas').screenshot()
 p.uncheck('#hd')
 assert a!=p.locator('canvas').screenshot()
 print('HD OK')

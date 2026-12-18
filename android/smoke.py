"""Exercise the actual Android WebView with the bundled homebrew demo."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET


def adb(*args):
    return subprocess.check_output(['adb', *args], text=True)


def button(text):
    for _ in range(12):
        adb('shell', 'uiautomator', 'dump', '/sdcard/controls.xml')
        document = ET.fromstring(adb('exec-out', 'cat', '/sdcard/controls.xml'))
        for el in document.iter('node'):
            if el.get('text')=='Got it':
                x,y,r,b=map(int,re.findall(r'[0-9]+',el.get('bounds')))
                adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
                break
            if text in (el.get('text'), el.get('content-desc')):
                x, y, right, bottom = map(int, re.findall(r'\d+', el.get('bounds')))
                print('Found', text)
                return str((x+right)//2), str((y+bottom)//2)
        time.sleep(1)
    print([el.get('text') for el in document.iter('node')])
    print(adb('logcat', '-d', '-s', 'AndroidRuntime:E', 'chromium:E')[-2000:])
    raise RuntimeError(text)


print(adb('install', 'test.apk'))
print(adb('shell', 'am', 'start', '-W', '-n', 'de.sneshd.player/.Player'))
time.sleep(5)
adb('shell', 'input', 'tap', *button('Spieltest starten'))
time.sleep(4)
adb('shell', 'input', 'tap', *button('Pause'))
button('Weiter')
print('Android launch, WebAssembly boot and pause passed')

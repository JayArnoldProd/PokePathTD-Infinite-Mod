"""Use a disposable browser and only the local D1 preview. No real game profiles."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import zipfile,mimetypes,urllib.parse,urllib.request,urllib.error,json,sys,time
root=Path('release_build/live')
api='https://path-td-league.jayarnold.chatgpt.site/api/league'
r=Path('context/forecast_182')
r.mkdir(exist_ok=True,parents=True)
def run(browser,mode,win,tamper=False):
 pkg=root/('Path-'+mode+'-1.8.2'+('-Windows.zip' if win else '.apk'))
 z=zipfile.ZipFile(pkg)
 prefix='resources/app/' if win else 'assets/'
 errors=[]; requests=[]
 def asset(route):
  req=route.request
  if req.url.startswith(api):
   body=req.post_data
   if req.method=='OPTIONS':return route.fulfill(status=204,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"*"})
   u=urllib.request.Request('http://127.0.0.1:18735/api/league'+req.url[len(api):],data=body.encode() if body else None,headers={'Content-Type':'text/plain'})
   try:h=urllib.request.urlopen(u,timeout=30)
   except urllib.error.HTTPError as e:h=e
   content=h.read()
   if body:
    v=json.loads(body)
    assert all(k not in v for k in ('data','save','player','name','gold','tick','elapsed','kills','waveResult'))
    requests.append(v['action'])
    print(mode,win,v['action'],h.status,json.loads(content).get('error',''),flush=True)
   return route.fulfill(status=h.status,body=content,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'})
  req=urllib.parse.urlparse(route.request.url)
  name=prefix+urllib.parse.unquote(req.path).lstrip('/')
  if req.hostname!='game.invalid' or name not in z.namelist():return route.fulfill(status=404)
  data=z.read(name)
  if tamper and name.endswith('/Pokemon.js'):data+=b'\n// playtest modification\n'
  kind=mimetypes.guess_type(name)[0] or "application/octet-stream"
  if name.endswith('.js'):kind="text/javascript"
  route.fulfill(status=200,body=data,content_type=kind)
 p=browser.new_page(viewport={'width':1180,'height':680},has_touch=True)
 p.set_default_timeout(60000)
 p.on('pageerror',lambda err: (errors.append(str(err)),print('PAGE ERROR',str(err)[:130],flush=True)))
 p.on('console',lambda msg: print('error',msg.text[:145],flush=True) if msg.type=='error' else None)
 p.route('**/*',asset)
 def online():
  p.locator('#open').tap()
  if mode=='INFINITE':p.locator('#switch').tap()
  p.locator('#online').tap()
 def init():
  p.locator('.new-game-start-button').tap()
  p.wait_for_timeout(1200)
  p.reload()
  p.locator('#open').wait_for()
 try:
  p.goto('https://game.invalid/index.html')
  init()
  online()
  p.locator('#join').tap()
  p.locator('#join').tap()
  if tamper:
   p.get_by_text('Install the current',exact=False).wait_for(timeout=13000)
   print('PASS reject modified client',flush=True)
   return
  p.locator('[data-start="0"]').tap()
  p.locator('.arena').wait_for(timeout=35000)
  p.locator('#pack').tap()
  p.locator('[data-panel="dex"]').tap()
  assert p.locator('.entry').count()==285
  p.locator('#lookup').fill('ditto')
  assert p.locator('.entry:visible').count()==1
  p.locator('[data-panel="shop"]').tap()
  assert p.locator('.entry').count()==207
  p.locator('#lookup').fill('protein')
  p.locator('.entry:visible').first.tap()
  assert p.locator('#purchase').is_disabled()
  p.locator('#pack').tap()
  p.locator('#guide').tap()
  p.screenshot(path=str(r/('routes-'+mode+str(win)+'.png')))
  p.locator('#return').tap()
  assert p.locator('#course option').count()==56
  p.locator('#fight').tap()
  p.get_by_text('Live battle',exact=False).wait_for(timeout=22000)
  def place(x,y):
   rect=p.locator('canvas.map').bounding_box()
   p.touchscreen.tap(rect['x']+rect['width']*x/720,rect['y']+rect['height']*y/624)
   p.locator('#buy:enabled').wait_for(timeout=12000)
  place(252,132)
  p.get_by_text('1/6 towers',exact=True).wait_for(timeout=8000)
  p.locator('#focus').select_option(index=1)
  p.locator('#buy:enabled').wait_for(timeout=12000)
  p.locator('#remove').tap()
  p.get_by_text('0/6 towers',exact=True).wait_for(timeout=8000)
  place(252,132)
  p.locator('#buy').tap()
  p.get_by_text('Lv. 2',exact=False).first.wait_for(timeout=12000)
  p.screenshot(path=str(r/('live-'+mode+str(win)+'.png')))
  p.locator('#speed').select_option('5' if mode=='Vanilla' else '10')
  p.get_by_text('Wave 1 cleared',exact=False).wait_for(timeout=41000)
  p.locator('#hatch').tap()
  p.locator('[data-i="1"]').wait_for(timeout=12000)
  assert requests.count('order')>=5 and 'sync' in requests
  p.locator('#back').tap()
  p.locator('tbody tr').first.wait_for(timeout=15000)
  assert 'battle' in requests
  p.locator('#erase').tap()
  p.locator('#join').tap()
  p.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('path.verified.'))")
  assert not errors
  print('PASS verified UI',mode,win,flush=True)
 except:
  print('FAIL',mode,win,errors,p.locator('section').last.inner_text(timeout=2000)[-340:],flush=True)
  p.screenshot(path=str(r/('failed-verified-'+mode+str(win)+'.png')))
  raise
 finally:
  p.close();z.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=pw.chromium.executable_path,headless=True,args=['--mute-audio','--autoplay-policy=no-user-gesture-required'])
 for name in [n for n in sys.argv[1:] if not n.startswith('--')] or ['t','v','i','w','wi']:
  run(b,'INFINITE' if 'i' in name else 'Vanilla','w' in name,'t' in name)
 b.close()

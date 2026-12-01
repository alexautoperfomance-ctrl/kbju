# e2e брендов v1.22.3 (на основе e2e_ai): ИИ-разбор, «Добавить»/«Добавить всё», приём, фолбэк (сервер заблокирован / таймаут), микрофон → ИИ; скриншоты 430x932 светлая/тёмная
import asyncio,json,sys,datetime,time
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; LIVE='github.io' in URL; OUT='/workspace/kbju-fix/v1223/'; __import__('os').makedirs(OUT,exist_ok=True)
TZ=datetime.timezone(datetime.timedelta(hours=7)); R=[]
def chk(c,m): R.append((bool(c),m)); print(('ok   ' if c else 'FAIL ')+m)
SEED=json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'e2e_ai_seed.json')))
FAKE='''window.__chunks=[];window.__KBJU_NOREC=1;class FakeSR{constructor(){}start(){const t=window.__chunks.shift();this._a=true;if(t!=null){setTimeout(()=>this._a&&this.onresult&&this.onresult({resultIndex:0,results:[Object.assign([{transcript:t}],{isFinal:true})]}),150)}this._t=setTimeout(()=>this._end(),300)}_end(){if(!this._a)return;this._a=false;setTimeout(()=>this.onend&&this.onend(),10)}stop(){this._end()}abort(){this._end()}};window.webkitSpeechRecognition=FakeSR;window.SpeechRecognition=FakeSR;'''
async def items(pg): return await pg.eval_on_selector_all('#vres .pi','e=>e.map(p=>({n:p.querySelector(".nm").childNodes[0].textContent.trim(),ai:!!p.querySelector(".aitag"),g:(p.querySelector("[data-ig]")||{}).value,k:p.querySelector(".top b").textContent,meal:(p.querySelector("[data-imeal]")||{}).value,fix:(p.querySelector(".ifix")||{}).textContent||""}))')
async def parse(pg,t,wait=12000):
  await pg.click('#fab'); await pg.wait_for_selector('#vt'); await pg.fill('#vt',t); t0=time.time(); await pg.click('#vparse')
  await pg.wait_for_selector('#vres .pi',timeout=wait); await pg.wait_for_timeout(150); return await items(pg), time.time()-t0
async def ctx(b,scheme='light',mode='proxy'):
  c=await b.new_context(viewport={'width':430,'height':932},device_scale_factor=3,locale='ru-RU',timezone_id='Asia/Novosibirsk',color_scheme=scheme,has_touch=True,is_mobile=True)
  await c.add_init_script(FAKE); await c.add_init_script('if(!localStorage.getItem("kbju.v1"))localStorage.setItem("kbju.v1",'+json.dumps(json.dumps(SEED))+')')
  async def proxy(route):
    if mode=='block': return await route.abort('connectionrefused')
    if mode=='slow': await asyncio.sleep(8)
    try:
      r=await route.fetch(); await route.fulfill(status=r.status,body=await r.body(),headers={'content-type':'application/json','access-control-allow-origin':'*'})
    except Exception: pass
  if not LIVE or mode!='proxy': await c.route('**/kbju-api/parse',proxy)
  pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
  await pg.clock.set_fixed_time(datetime.datetime(2026,12,1,13,0,tzinfo=TZ)); await pg.goto(URL); await pg.wait_for_selector('#nav button'); return c,pg,errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for mode in ['proxy','block']:
      c,pg,errs=await ctx(b,'light',mode); src='ИИ' if mode=='proxy' else 'локально'
      if mode=='proxy': chk('v1.22.3' in await pg.inner_text('#ver'),'версия 1.22.3')
      for q,fl in [('Пудинг hyper high caramel 200','карамел'),('пудинг хайпер карамель','карамел'),('протеиновый пудинг карамель','карамел'),('high protein пудинг',''),('пудинг эрманн хай протеин','')]:
        it,dt=await parse(pg,q,20000); print(it)
        ok=len(it)==1 and ('hyper' in it[0]['n'].lower() or 'high protein' in it[0]['n'].lower()) and it[0]['g']=='200' and it[0]['k'].startswith('160') and fl in it[0]['n'].lower()
        chk(ok,f'{src}: «{q}» → {it[0]["n"] if it else "—"}, {it[0]["g"] if it else ""} г, {it[0]["k"] if it else ""} ккал ({dt:.1f} с)')
        if q.startswith('Пудинг hyper'): await pg.screenshot(path=OUT+f'{mode}-pudding.png')
        await pg.click('#sheet [data-close]'); await pg.wait_for_timeout(200)
      it,dt=await parse(pg,'чудо йогурт клубника',20000); chk(len(it)==1 and 'чудо' in it[0]['n'].lower(),f'{src}: «чудо йогурт клубника» → {it[0]["n"] if it else "—"}'); await pg.click('#sheet [data-close]')
      it,dt=await parse(pg,'гречка 200 г',20000); chk(len(it)==1 and 'греч' in it[0]['n'].lower() and it[0]['g']=='200',f'{src}: без бренда как раньше → {it[0]["n"] if it else "—"}'); await pg.click('#sheet [data-close]')
      chk(not errs,f'{src}: нет ошибок JS {errs}'); await c.close()
    await b.close()
  print(f"\n{len(R)} checks, {sum(1 for x in R if not x[0])} failed")
asyncio.run(main())

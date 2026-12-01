# e2e ИИ-пути v1.22.3: ИИ-разбор, «Добавить»/«Добавить всё», приём, фолбэк (сервер заблокирован / таймаут), микрофон → ИИ; скриншоты 430x932 светлая/тёмная
import asyncio,json,sys,datetime,time
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; LIVE='github.io' in URL; OUT='/workspace/kbju-fix/v120/'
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
    for scheme in ['light','dark']:
      c,pg,errs=await ctx(b,scheme)
      chk('v1.22.3' in await pg.inner_text('#ver'),scheme+': версия 1.22.3')
      it,dt=await parse(pg,'Гречка 277 г, курица на гриле 115 г филе, банка кола добра 0 33')
      print(it); chk(len(it)==3 and all(x['ai'] for x in it) and [x['g'] for x in it]==['277','115','330'],f'{scheme}: ИИ — 3 позиции 277/115/330 ({dt:.1f} с)')
      await pg.screenshot(path=OUT+f'after-{scheme}-5-ai-items.png')
      if scheme=='light':
        await pg.select_option('#vres .pi:nth-child(1) [data-imeal]','ужин')
        await pg.click('#vres .pi:nth-child(1) [data-iadd]'); await pg.wait_for_timeout(250)
        chk(len(await items(pg))==2,'«＋ Добавить» одной строки (гречка → ужин)')
        await pg.select_option('#vall','завтрак'); await pg.click('[data-vsave]'); await pg.wait_for_timeout(300)
        d=await pg.evaluate('JSON.parse(localStorage.getItem("kbju.v1")).days["2026-12-01"].map(e=>[e.name,e.meal,e.g,Math.round(e.k)])'); print(d)
        chk(['гречка','ужин',277] in [x[:3] for x in d] and any(x[0]=='Добрый Кола' and x[1]=='завтрак' and x[2]==330 for x in d) and len(d)==8,'«Добавить всё» + «всё → завтрак»; старые 5 записей на месте')
        it,dt=await parse(pg,'капучино с пакетиком сахара'); print(it)
        chk(len(it)==2 and 'капучино' in it[0]['n'].lower() and 'сахар' in it[1]['n'].lower(),f'«капучино с пакетиком сахара» → 2 позиции ({dt:.1f} с)')
        await pg.click('#sheet [data-close]'); await pg.wait_for_timeout(200)
        # микрофон → ИИ
        await pg.evaluate('window.__chunks=["гречка 200 грамм","кола добрый ноль тридцать три"]')
        await pg.click('#fab'); await pg.wait_for_selector('#mic'); await pg.click('#mic'); await pg.wait_for_timeout(1500); await pg.click('#mic')
        await pg.wait_for_function('document.querySelectorAll("#vres .pi").length>=2',timeout=12000); it=await items(pg); print(it)
        chk(len(it)==2 and all(x['ai'] for x in it) and it[1]['g']=='330','микрофон → ИИ: гречка 200 + кола 330 мл')
        await pg.click('#sheet [data-close]')
      await pg.screenshot(path=OUT+f'after-{scheme}-6-diary-ai.png')
      chk(not errs,scheme+': нет ошибок JS '+str(errs)); await c.close()
    # фолбэк: сервер недоступен
    c,pg,errs=await ctx(b,'light','block'); it,dt=await parse(pg,'Гречка 277 г, курица на гриле 115 г филе, банка кола добра 0 33'); print(it)
    chk(len(it)==3 and not any(x['ai'] for x in it) and [x['g'] for x in it]==['277','115','330'] and dt<3,f'сервер заблокирован → локальный разбор, 3 позиции ({dt:.1f} с)'); await c.close()
    c,pg,errs=await ctx(b,'light','slow'); it,dt=await parse(pg,'гречка 277гп',15000); print(it)
    chk(len(it)==1 and not it[0]['ai'] and it[0]['g']=='277' and 5.5<dt<8,f'ИИ не ответил за 6 с → локальный разбор ({dt:.1f} с)'); await c.close()
    # ИИ выключен в настройках
    c,pg,errs=await ctx(b,'light'); await pg.click('[data-tab="more"]'); await pg.uncheck('#sai'); it,dt=await parse(pg,'гречка 200 г'); chk(len(it)==1 and not it[0]['ai'],'тумблер «ИИ-разбор» выкл → локально'); await c.close()
    await b.close()
  print(f"\n{len(R)} checks, {sum(1 for x in R if not x[0])} failed")
asyncio.run(main())

# Linux-WebKit в Playwright не превращает tap по <div> в click (на iPhone .it кликается: cursor:pointer), поэтому для строк продукта в WebKit — click
# v1.22.2: вода / «+» / удаление / граммы не прыгают наверх. python3 tests/scroll.py [URL]; Chromium + WebKit, iPhone 15 Pro Max
import asyncio,json,sys,os,datetime
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18437/'
SEED=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'seed_scroll.json'))); TZ=datetime.timezone(datetime.timedelta(hours=7))
OUT=os.environ.get('KBJU_SHOTS','/workspace/kbju-fix/v1211/'); os.makedirs(OUT,exist_ok=True); FAIL=0
def chk(c,m):
  global FAIL; print(('ok   ' if c else 'FAIL ')+m); FAIL+=0 if c else 1
async def run(p,bt,name):
  b=await bt.launch(**({'executable_path':'/usr/bin/google-chrome','args':['--no-sandbox']} if name=='chromium' else {}))
  c=await b.new_context(**p.devices['iPhone 15 Pro Max'],locale='ru-RU',timezone_id='Asia/Novosibirsk')
  await c.add_init_script('if(!sessionStorage.getItem("s")){sessionStorage.setItem("s",1);localStorage.setItem("kbju.v1",'+json.dumps(json.dumps(SEED))+')};window.__KBJU_NOAI=1')
  pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
  await pg.clock.set_fixed_time(datetime.datetime(2026,12,1,13,0,tzinfo=TZ)); await pg.goto(URL); await pg.wait_for_selector('#nav button'); await pg.wait_for_timeout(1500)
  chk('v1.22.2' in await pg.inner_text('#ver'),f'{name}: версия 1.22.2')
  # раскрываем много ячеек: месяц в календаре + витамины
  await pg.click('[data-caltog]'); await pg.wait_for_timeout(300)
  if not await pg.evaluate("document.querySelector('details[data-k=d_micro]').open"): await pg.click('details[data-k=d_micro] summary'); await pg.wait_for_timeout(900)
  H=await pg.evaluate('document.documentElement.scrollHeight'); print(name,'высота страницы',H)
  wat=lambda: pg.evaluate("JSON.parse(localStorage.getItem('kbju.v1')).water['2026-12-01']||0")
  async def at(sel):  # прокрутить так, чтобы элемент был в середине экрана
    await pg.evaluate(f"(()=>{{const e=document.querySelector('{sel}');scrollTo(0,e.getBoundingClientRect().top+scrollY-innerHeight/2)}})()"); await pg.wait_for_timeout(400); return await pg.evaluate('scrollY')
  y0=await at('[data-water="250"]'); w0=await wat(); chk(y0>1000,f'{name}: прокручено вниз к воде (scrollY={y0})')
  ys=[]
  for i in range(3):
    await pg.tap('[data-water="250"]'); await pg.wait_for_timeout(250); ys.append(await pg.evaluate('scrollY'))
  w1=await wat(); chk(all(y==y0 for y in ys),f'{name}: 3 нажатия «+250» — страница стоит на месте {ys} (было {y0})'); chk(w1-w0==750,f'{name}: воды +750 мл ({w0}→{w1})')
  txt=await pg.inner_text('.water'); chk(str(w1) in txt.replace('\u202f','').replace(' ',''),f'{name}: виджет воды показывает {w1}')
  await pg.screenshot(path=f'{OUT}{name}-water.png')
  await pg.tap('[data-water="-250"]'); await pg.wait_for_timeout(250); chk(await pg.evaluate('scrollY')==y0 and await wat()==w1-250,f'{name}: «−250» тоже без прыжка')
  # граммы в карточке продукта
  y=await at('.it[data-edit]'); await (pg.click('.it[data-edit]') if name=='webkit' else pg.tap('.it[data-edit]')); await pg.wait_for_selector('#dg'); await pg.fill('#dg','321'); await pg.tap('[data-esave]'); await pg.wait_for_timeout(500)
  chk(await pg.evaluate('scrollY')==y,f'{name}: изменение граммов — без прыжка ({y})')
  # удаление продукта
  y=await at('.it[data-edit]'); await (pg.click('.it[data-edit]') if name=='webkit' else pg.tap('.it[data-edit]')); await pg.wait_for_selector('[data-edel]'); await pg.tap('[data-edel]'); await pg.wait_for_timeout(500)
  chk(await pg.evaluate('scrollY')==y,f'{name}: удаление — без прыжка ({y})')
  # «+» на приёме → добавить
  y=await at('[data-addm="ужин"]'); await pg.tap('[data-addm="ужин"]'); await pg.wait_for_selector('#vt'); await pg.fill('#vt','банан 100 г'); await pg.tap('#vparse'); await pg.wait_for_selector('#vres .pi'); await pg.tap('[data-vsave]'); await pg.wait_for_timeout(600)
  chk(abs(await pg.evaluate('scrollY')-y)<=1,f'{name}: «+» на ужине и «Добавить» — без прыжка ({y} → {await pg.evaluate("scrollY")})')
  # «+» и закрыть
  y=await at('[data-addm="обед"]'); await pg.tap('[data-addm="обед"]'); await pg.wait_for_selector('#vt'); await pg.tap('#sheet [data-close]'); await pg.wait_for_timeout(500)
  chk(await pg.evaluate('scrollY')==y,f'{name}: открыть/закрыть «+» — без прыжка')
  # смена вкладки по-прежнему открывается сверху
  await pg.tap('#nav button:nth-child(3)'); await pg.wait_for_timeout(400); chk(await pg.evaluate('scrollY')==0,f'{name}: другая вкладка открывается сверху')
  chk(not errs,f'{name}: нет ошибок JS {errs[:2]}'); await b.close()
async def main():
  async with async_playwright() as p:
    await run(p,p.chromium,'chromium'); await run(p,p.webkit,'webkit')
  print('FAILED' if FAIL else 'ALL OK',FAIL); sys.exit(1 if FAIL else 0)
asyncio.run(main())

# v1.23 e2e: продукт по фото через живой /product-photo, раздел «Продукты», граммы/1 шт, дневник и рецепт.
# python3 tests/products_e2e.py [URL]
import asyncio,sys,os,datetime
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18439/'
OUT=os.environ.get('KBJU_SHOTS','/workspace/kbju_shots/products/')
IMG=os.environ.get('KBJU_IMG','/workspace/kbju_shots/products/samples/')
os.makedirs(OUT,exist_ok=True)
TZ=datetime.timezone(datetime.timedelta(hours=7)); FAIL=[]
def chk(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c: FAIL.append(m)
async def proxy(route):
  r=await route.fetch(headers={**route.request.headers,'origin':'https://alexautoperfomance-ctrl.github.io'})
  await route.fulfill(status=r.status,body=await r.body(),headers={'content-type':'application/json','access-control-allow-origin':'*'})
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,locale='ru-RU',timezone_id='Asia/Novosibirsk',color_scheme='light',has_touch=True,is_mobile=True)
    await c.route('**/kbju-api/**',proxy)
    await c.add_init_script('localStorage.setItem("kbju.v1",JSON.stringify({days:{},water:{},recipes:[],custom:[],used:{},goals:{k:2200,p:140,f:70,c:240,w:2000},prof:{sex:"m",w:80,h:180,a:35,act:1.375,goal:"keep"},set:{water:true},v:1}))')
    pg=await c.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e)))
    await pg.clock.set_fixed_time(datetime.datetime(2026,12,3,13,0,tzinfo=TZ))
    await pg.goto(URL); await pg.wait_for_selector('#nav button')
    ver=await pg.inner_text('#ver'); print('ver',ver); chk('v1.23.0' in ver,'версия 1.23.0')
    await pg.click('[data-tab=recipes]'); await pg.wait_for_selector('.rseg')
    chk(await pg.locator('.rsg').count()==2, 'переключатель Рецепты/Продукты')
    await pg.click('[data-rsec=products]'); await pg.wait_for_selector('.rempty, .pgrid')
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=OUT+'1-products-empty.png')
    syrok=os.path.join(IMG,'syrok_front.jpg')
    chk(os.path.isfile(syrok),'фото сырка на диске')
    await pg.set_input_files('#pfin',syrok)
    await pg.wait_for_selector('#phst',timeout=15000)
    st=''
    for i in range(90):
      await pg.wait_for_timeout(1000)
      st=await pg.inner_text('#phst')
      if not st.startswith('⏳') and await pg.input_value('#phn'):
        break
    print('status:',st)
    await pg.screenshot(path=OUT+'2-photo-result.png')
    name=await pg.input_value('#phn'); kcal=await pg.input_value('#phk'); brand=await pg.input_value('#phbr'); pc=await pg.input_value('#phpc')
    print('card',name,brand,kcal,pc)
    chk('Александр' in name or 'александр' in name.lower(), 'название сырка: '+name)
    chk(abs(float(kcal or 0)-420)<40, 'ккал около 420: '+str(kcal))
    chk(await pg.locator('[data-phg]').count()>=1, 'есть кнопки граммов')
    btn=pg.locator('#sbody2 .pch, #sbody .pch').filter(has_text='1 шт')
    if await btn.count():
      await btn.first.click()
      await pg.wait_for_timeout(200)
    g=await pg.input_value('#phg')
    print('grams',g)
    await pg.screenshot(path=OUT+'3-grams.png')
    await pg.click('[data-phsave="db"]')
    await pg.wait_for_timeout(2800)
    await pg.screenshot(path=OUT+'4-products-list.png')
    S=await pg.evaluate('window.__kbju.S')
    chk(len(S['custom'])>=1, 'сохранён в custom')
    chk(any('Александр' in (c['n'] or '') for c in S['custom']), 'имя в базе')
    # открыть карточку и добавить 1 шт в дневник
    await pg.locator('[data-pfopen]').first.click()
    await pg.wait_for_selector('#pfn')
    btn=pg.locator('#sbody .pch').filter(has_text='1 шт')
    if await btn.count(): await btn.first.click()
    await pg.screenshot(path=OUT+'5-product-card.png')
    await pg.click('[data-pfsave="day"]')
    await pg.wait_for_timeout(2800)
    await pg.screenshot(path=OUT+'6-diary.png')
    S=await pg.evaluate('window.__kbju.S')
    days=list(S['days'].values())
    ent=(days[0][-1] if days and days[0] else {})
    print('entry',ent)
    chk(bool(ent) and 'Александр' in str(ent.get('name','')), 'запись в дневнике')
    chk(ent.get('g',0) in (40,50,100) or 30<=ent.get('g',0)<=60, 'граммовка штуки: '+str(ent.get('g')))
    # рецепт + ингредиент из своих продуктов
    await pg.click('[data-tab=recipes]'); await pg.click('[data-rsec=recipes]')
    await pg.click('[data-newrec="1"]')
    await pg.wait_for_selector('#rn')
    await pg.fill('#rn','Десерт с сырком')
    await pg.click('[data-radd]')
    await pg.wait_for_selector('#pq')
    await pg.fill('#pq','сырок александров')
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=OUT+'7-recipe-picker.png')
    html=await pg.inner_html('#pres')
    chk('мой продукт' in html or 'Александр' in html, 'в пикере свой продукт')
    if await pg.locator('[data-pf]').count():
      await pg.click('[data-pf]')
      await pg.wait_for_timeout(300)
    await pg.click('[data-rsave]')
    await pg.wait_for_timeout(400)
    S=await pg.evaluate('window.__kbju.S')
    rec=S['recipes'][-1] if S['recipes'] else {}
    print('recipe', rec.get('name'), rec.get('ings'))
    chk(bool(rec.get('ings')) and any('Александр' in i.get('n','') for i in rec['ings']), 'сырок в ингредиентах рецепта')
    # голос/текст находит сохранённый
    parsed=await pg.evaluate("window.__kbju.parse('сырок александров').map(x=>({n:x.food&&x.food.n,g:x.g,own:x.food&&x.food.own}))")
    print('parse',parsed)
    chk(parsed and parsed[0].get('own') and 'Александр' in (parsed[0].get('n') or ''), 'разбор фразы находит свой продукт')
    chk(not errs, 'ошибок JS: '+'; '.join(errs[:3]))
    await b.close()
  if FAIL:
    print('FAILED',len(FAIL)); raise SystemExit(1)
  print('all ok')
asyncio.run(main())

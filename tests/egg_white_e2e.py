# v1.24 e2e: яйцо варёное без желтка в рецепте, пустой пикер, фото с автозаполнением КБЖУ/состава/веса и кнопками ½ / 1 шт / вся упаковка.
# python3 tests/egg_white_e2e.py [URL]
import asyncio,sys,os,json,datetime
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18441/'
OUT=os.environ.get('KBJU_SHOTS','/workspace/kbju_shots/egg_white/')
IMG=os.path.join(OUT,'dummy.jpg')
os.makedirs(OUT,exist_ok=True)
TZ=datetime.timezone(datetime.timedelta(hours=7)); FAIL=[]
def chk(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c: FAIL.append(m)

FAKE=json.dumps({
  'product':{
    'name':'Сырок творожный с изюмом Творожная сказка','brand':'Творожная сказка','flavor':'изюм',
    'barcode':'4604500034660','kcal100':0,'p100':0,'f100':0,'c100':0,'net_g':50,'piece_g':50,
    'source':'label','source_label':'','url':'','aliases':['сырок сказка'],
    'ingredients':'творог, изюм, сахар, масло сливочное','note':'','packaged':True
  },'ms':10,'usd':0
},ensure_ascii=False)

async def proxy(route):
  if '/product-photo' in route.request.url:
    await route.fulfill(status=200,body=FAKE.encode(),headers={'content-type':'application/json','access-control-allow-origin':'*'})
    return
  r=await route.fetch(headers={**route.request.headers,'origin':'https://alexautoperfomance-ctrl.github.io'})
  await route.fulfill(status=r.status,body=await r.body(),headers={'content-type':'application/json','access-control-allow-origin':'*'})

SEED={
  'days':{},'water':{},'custom':[],'used':{},
  'goals':{'k':2200,'p':140,'f':70,'c':240,'w':2000},
  'prof':{'sex':'m','w':80,'h':180,'a':35,'act':1.375,'goal':'keep'},
  'set':{'water':True},'v':1,
  'recipes':[{
    'id':'salad1','name':'мой салат','cat':'salad','meth':'raw','servings':1,'yield':200,'yw':True,
    'ings':[
      {'n':'огурец','g':100,'k':15,'p':0.8,'f':0.1,'c':2.5},
      {'n':'помидор','g':100,'k':20,'p':1.1,'f':0.2,'c':3.8}
    ]
  }]
}

async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,locale='ru-RU',timezone_id='Asia/Novosibirsk',color_scheme='light',has_touch=True,is_mobile=True)
    await c.route('**/kbju-api/**',proxy)
    await c.add_init_script('localStorage.setItem("kbju.v1",%s)'%json.dumps(json.dumps(SEED,ensure_ascii=False)))
    pg=await c.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e)))
    await pg.clock.set_fixed_time(datetime.datetime(2026,12,3,13,0,tzinfo=TZ))
    await pg.goto(URL); await pg.wait_for_selector('#nav button')
    ver=await pg.inner_text('#ver'); print('ver',ver); chk('v1.24.0' in ver,'версия 1.24.0')

    # разбор «3 белка» / «яйцо вареное без желтка»
    parsed=await pg.evaluate("()=>({a:window.__kbju.parse('3 белка'),b:window.__kbju.parse('яйцо вареное без желтка'),c:window.__kbju.parse('белок')})")
    def food(x):
      it=(x or [None])[0] or {}
      return ((it.get('food') or {}).get('n'), it.get('g'))
    print('parse',food(parsed['a']),food(parsed['b']),food(parsed['c']))
    chk(food(parsed['a'])[0] and 'без желтка' in food(parsed['a'])[0] and food(parsed['a'])[1]==99, '3 белка = 99 г: %s'%[food(parsed['a'])])
    chk(food(parsed['b'])[0] and 'без желтка' in food(parsed['b'])[0] and food(parsed['b'])[1]==33, 'яйцо варёное без желтка = 33 г')
    chk(food(parsed['c'])[0] and 'без желтка' in food(parsed['c'])[0], 'белок → яичный белок')

    # открыть существующий салат, добавить белок 66 г
    await pg.click('[data-tab=recipes]')
    await pg.wait_for_selector('.rcard, [data-redit], [data-rsec]')
    # карточка рецепта
    card=pg.locator('.rcard, [data-ropen], button').filter(has_text='мой салат')
    if await pg.locator('[data-rsec=recipes]').count():
      await pg.click('[data-rsec=recipes]')
    await pg.wait_for_timeout(300)
    # click recipe
    rec=pg.locator('text=мой салат')
    chk(await rec.count()>0, 'рецепт «мой салат» на вкладке')
    await rec.first.click()
    await pg.wait_for_timeout(400)
    if await pg.locator('[data-redit]').count():
      await pg.click('[data-redit]')
    await pg.wait_for_selector('#rn')
    await pg.screenshot(path=OUT+'1-salad-edit.png')
    before=await pg.inner_text('#rheadnut')
    print('before',before.replace('\n',' | '))
    await pg.click('[data-radd]')
    await pg.wait_for_selector('#pq')
    await pg.fill('#pq','белок')
    await pg.wait_for_timeout(400)
    await pg.screenshot(path=OUT+'2-picker-belok.png')
    hit=pg.locator('#pres .res').filter(has_text='без желтка')
    chk(await hit.count()>0, 'в пикере есть «яйцо варёное без желтка»')
    await hit.first.click()
    await pg.wait_for_selector('#rn')
    # последняя строка — белок, граммы по умолчанию 33; ставим 66
    last=pg.locator('input[data-rg]').last
    await last.fill('66')
    await last.dispatch_event('input')
    await pg.wait_for_timeout(300)
    after=await pg.inner_text('#rheadnut')
    print('after 66g',after.replace('\n',' | '))
    line=await pg.locator('[data-rik]').last.inner_text()
    print('line',line)
    # 66 г × 52 ккал/100 = 34 ккал на строке; итог на 100 г должен вырасти
    chk('34' in line, 'строка белка ~34 ккал: '+line)
    chk(after!=before, 'итоги рецепта обновились')
    await pg.screenshot(path=OUT+'3-salad-plus-white.png')
    if await pg.locator('[data-rsave]').count():
      await pg.click('[data-rsave]')
      await pg.wait_for_timeout(800)
    S=await pg.evaluate('window.__kbju.S')
    recs=S.get('recipes') or []
    salad=next((r for r in recs if 'салат' in (r.get('name') or '')), recs[-1] if recs else {})
    names=[i['n'] for i in salad.get('ings') or []]
    print('saved ings',salad.get('ings'))
    chk(any('без желтка' in n or 'белок' in n for n in names), 'белок сохранён в рецепте')
    chk(any(abs((i.get('g') or 0)-66)<1 and ('белок' in i['n'] or 'желтка' in i['n']) for i in salad.get('ings') or []), '66 г сохранены')

    async def close_sheets():
      for _ in range(4):
        btn=pg.locator('#sheet.sheet.on [data-close], #sheet.sheet.on [data-close2], #sheet2.sheet.on [data-close], #sheet2.sheet.on [data-close2], #sheet2 [data-phclose], .sheet.on .sh .x').first
        if await pg.locator('#sheet.sheet.on, #sheet2.sheet.on, .sheet.on').count()==0: return
        if await btn.count():
          try: await btn.click(timeout=2000,force=True)
          except Exception: break
          await pg.wait_for_timeout(250)
        else:
          await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    # пустой пикер: свой продукт
    await close_sheets()
    await pg.click('[data-tab=recipes]')
    if await pg.locator('[data-rsec=recipes]').count():
      await pg.click('[data-rsec=recipes]')
    await rec.first.click()
    await pg.wait_for_timeout(300)
    if await pg.locator('[data-redit]').count():
      await pg.click('[data-redit]')
    await pg.wait_for_selector('#rn')
    await pg.click('[data-radd]')
    await pg.wait_for_selector('#pq')
    await pg.fill('#pq','zzqxneverfood123')
    await pg.wait_for_timeout(400)
    empty=await pg.inner_text('#pres')
    print('empty picker',empty[:200].replace('\n',' | '))
    chk('Свой продукт' in empty or 'свой продукт' in empty.lower(), 'пустое состояние предлагает свой продукт')
    chk('интернете' in empty.lower() or 'КБЖУ' in empty, 'пустое состояние предлагает поиск КБЖУ')
    chk('фото' in empty.lower() or await pg.locator('#pkfin').count()>0, 'пустое состояние предлагает фото')
    await pg.screenshot(path=OUT+'4-picker-empty.png')
    await pg.click('[data-custom]')
    await pg.wait_for_selector('#cn')
    chk(await pg.locator('[data-cweb]').count()>0, 'форма: найти КБЖУ в интернете')
    await pg.fill('#cn','Тестовый продукт салата')
    await pg.fill('#ck','80'); await pg.fill('#cp','10'); await pg.fill('#cf','2'); await pg.fill('#cc','5')
    await pg.fill('#cpc','40')
    await pg.click('[data-csave]')
    await pg.wait_for_timeout(600)
    await pg.screenshot(path=OUT+'5-custom-added.png')
    S=await pg.evaluate('window.__kbju.S')
    chk(any('Тестовый продукт' in (c.get('n') or '') for c in S.get('custom') or []), 'свой продукт в «Продуктах»')
    if await pg.locator('#rn').count():
      txt=await pg.inner_text('#sbody')
      chk('Тестовый продукт' in txt, 'свой продукт добавлен в рецепт')

    # фото: автозаполнение типовыми КБЖУ, состав, кнопки
    await close_sheets()
    await pg.click('[data-tab=recipes]')
    if await pg.locator('[data-rsec=products]').count():
      await pg.click('[data-rsec=products]')
    await pg.wait_for_selector('#pfin, .rbig')
    chk(os.path.isfile(IMG),'dummy jpg')
    await pg.set_input_files('#pfin',IMG)
    await pg.wait_for_selector('#phst',timeout=15000)
    for i in range(20):
      st=await pg.inner_text('#phst')
      n=await pg.input_value('#phn')
      if n and not st.startswith('⏳'):
        break
      await pg.wait_for_timeout(300)
    name=await pg.input_value('#phn'); kcal=await pg.input_value('#phk'); p=await pg.input_value('#php')
    pc=await pg.input_value('#phpc'); net=await pg.input_value('#phnet'); ing=await pg.input_value('#phing') if await pg.locator('#phing').count() else ''
    print('photo card',name,kcal,p,pc,net,ing[:40] if ing else '')
    chk('Сказка' in name or 'сырок' in name.lower(), 'имя с фото/ответа: '+name)
    chk(abs(float(kcal or 0)-290)<1, 'типичные ккал 290: '+str(kcal))
    chk(abs(float(p or 0)-8)<0.2, 'типичные Б 8: '+str(p))
    chk(abs(float(pc or 0)-50)<1, 'вес штуки 50 г: '+str(pc))
    chk('творог' in (ing or '').lower() and 'изюм' in (ing or '').lower(), 'состав на карточке: '+str(ing))
    labels=await pg.locator('#sbody2 .pch, #sbody .pch').all_inner_texts()
    print('gram buttons',labels)
    for need in ('½','1 шт','вся упаковка','50 г','100 г'):
      chk(any(need==x.strip() for x in labels), 'кнопка «%s»'%need)
    # ½ → 25 г
    half=pg.locator('#sbody2 .pch, #sbody .pch').filter(has_text='½')
    if await half.count():
      await half.first.click(); await pg.wait_for_timeout(200)
    g=await pg.input_value('#phg')
    print('half grams',g)
    chk(abs(float(g or 0)-25)<1, '½ от 50 г = 25: '+str(g))
    await pg.screenshot(path=OUT+'6-photo-typical.png')
    await pg.click('[data-phsave="db"]')
    await pg.wait_for_timeout(1500)
    S=await pg.evaluate('window.__kbju.S')
    row=next((c for c in (S.get('custom') or []) if 'сказка' in (c.get('n') or '').lower() or 'Сказка' in (c.get('n') or '')),None)
    print('saved product',row)
    chk(bool(row), 'сырок сохранён в продукты')
    if row:
      chk('творог' in (row.get('ing') or '').lower(), 'состав сохранён с продуктом')
      chk(abs((row.get('k') or 0)-290)<1, 'КБЖУ сохранены')
    await close_sheets()
    if await pg.locator('[data-rsec=products]').count():
      try: await pg.click('[data-rsec=products]',timeout=4000)
      except Exception: await pg.click('[data-rsec=products]',force=True)
    await pg.wait_for_timeout(400)
    await pg.screenshot(path=OUT+'7-products-saved.png')
    if errs:
      print('page errors:',errs)
      chk(False,'js errors: '+'; '.join(errs[:3]))
  if FAIL:
    print('FAILED',len(FAIL));
    for x in FAIL: print(' -',x)
    sys.exit(1)
  print('ALL OK')

asyncio.run(main())

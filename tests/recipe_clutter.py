# v1.22.1: «просто скинул фото» с мусором вокруг — одно касание → рецепт сохранён, обложка вырезана по блюду (без текста/интерфейса/предметов).
# python3 tests/recipe_clutter.py [URL]; iPhone-ширина 430; скриншоты KBJU_SHOTS (/workspace/kbju-fix/v122/)
import asyncio,json,sys,os,base64,io,datetime
from PIL import Image,ImageDraw
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18437/'; LIVE='github.io' in URL
OUT=os.environ.get('KBJU_SHOTS','/workspace/kbju-fix/v122/'); IMG=os.path.join(os.path.dirname(os.path.abspath(__file__)),'recipe_img')+'/'; FAIL=[]
def chk(c,m): print(('ok   ' if c else 'FAIL ')+m); (None if c else FAIL.append(m))
# где на самом деле блюдо (разметка вручную, доли кадра) и что точно не должно попасть в обложку
CASES=[('clutter_borsch.jpg','борщ','Супы',[0.31,0.27,0.97,0.75]),('screenshot_caesar_post.jpg','цезар','Салаты',[0.0,0.14,1.0,0.61])]
def inside(c,b,tol=.03): return c[0]>=b[0]-tol and c[1]>=b[1]-tol and c[2]<=b[2]+tol and c[3]<=b[3]+tol
async def proxy(route):
  r=await route.fetch(headers={**route.request.headers,'origin':'https://alexautoperfomance-ctrl.github.io'})
  await route.fulfill(status=r.status,body=await r.body(),headers={'content-type':'application/json','access-control-allow-origin':'*'})
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':430,'height':932},device_scale_factor=3,locale='ru-RU',timezone_id='Asia/Novosibirsk',has_touch=True,is_mobile=True)
    if not LIVE: await c.route('**/kbju-api/**',proxy)
    await c.add_init_script('if(!sessionStorage.getItem("s")){sessionStorage.setItem("s",1);localStorage.setItem("kbju.v1",JSON.stringify({days:{},water:{},recipes:[],custom:[],used:{},set:{water:true},v:1}))}')
    pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    await pg.clock.set_fixed_time(datetime.datetime(2026,12,1,13,0,tzinfo=datetime.timezone(datetime.timedelta(hours=7)))); await pg.goto(URL); await pg.wait_for_selector('#nav button')
    chk('v1.22.1' in await pg.inner_text('#ver'),'версия 1.22.1')
    for i,(f,exp,cat,dish) in enumerate(CASES):
      await pg.click('[data-tab=diary]') if i else None; await pg.click('[data-tab=recipes]'); await pg.wait_for_selector('#rpin',state='attached')
      await pg.set_input_files('#rpin',IMG+f); await pg.wait_for_selector('.rscan'); await pg.wait_for_timeout(600); await pg.screenshot(path=f'{OUT}clutter-{i+1}a-progress.png')
      await pg.wait_for_selector('#rn',timeout=90000); await pg.wait_for_timeout(500)
      r=await pg.evaluate("({name:document.querySelector('#rn').value,cat:(document.querySelector('.rsel .rch.on')||{}).textContent,n:document.querySelectorAll('#sbody .it.ri').length,saved:!!document.querySelector('.rsaved'),crop:RCP.state.lastCrop,rec:window.__kbju.S.recipes.slice(-1)[0]})")
      await pg.screenshot(path=f'{OUT}clutter-{i+1}b-recipe.png')
      rc=r['rec']; cr=r['crop']['rect']
      chk(exp in r['name'].lower() and cat in (r['cat'] or '') and r['n']>=4 and r['saved'] and rc and rc.get('img','').startswith('data:image/jpeg'),f'{f}: одно фото → сохранён «{r["name"]}» [{r["cat"]}], {r["n"]} ингр., обложка {len(rc.get("img",""))//1024} КБ')
      chk(r['crop']['how']=='dish' and inside(cr,dish),f'{f}: обложка внутри блюда {dish} → обрезка {[round(x,3) for x in cr]} (рамка ИИ {r["crop"]["ai"]})')
      # до/после
      im=Image.open(IMG+f).convert('RGB'); W,H=im.size; d=ImageDraw.Draw(im); lw=max(4,W//150); ai=r['crop']['ai'] or [0,0,1,1]
      d.rectangle([ai[0]*W,ai[1]*H,ai[2]*W,ai[3]*H],outline=(230,40,40),width=lw); d.rectangle([cr[0]*W,cr[1]*H,cr[2]*W,cr[3]*H],outline=(20,200,90),width=lw)
      im.thumbnail((800,1000)); im.save(f'{OUT}before-crop-{f.rsplit(".",1)[0]}.png')
      Image.open(io.BytesIO(base64.b64decode(rc['img'].split(',')[1]))).save(f'{OUT}after-crop-{f.rsplit(".",1)[0]}.png')
      await pg.click('#sheet [data-close]'); await pg.wait_for_timeout(300)
    await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}clutter-3-grid.png')
    st=await pg.evaluate('window.__kbju.S'); chk(len(st['recipes'])==2 and all(x.get('img') for x in st['recipes']) and not any(k in x for x in st['recipes'] for k in ('_auto','_ai','_new')),f'в «Рецептах» {len(st["recipes"])} рецепта с обложками')
    # добавить в обед из окна «+»
    await pg.click('[data-tab=diary]'); await pg.click('[data-addm="обед"]'); await pg.wait_for_selector('.vrc'); await pg.click('.vrc'); await pg.wait_for_selector('#vres .pi'); await pg.click('[data-iadd="0"]'); await pg.wait_for_timeout(400)
    st=await pg.evaluate('window.__kbju.S'); e=st['days'].get('2026-12-01',[]); chk(len(e)==1 and e[0]['src']=='recipe' and e[0]['k']>0,f'рецепт добавлен в обед: {e[0]["name"] if e else "-"} {e[0]["g"] if e else ""} г, {e[0]["k"] if e else ""} ккал')
    await pg.screenshot(path=f'{OUT}clutter-4-diary.png')
    chk(not errs,f'нет ошибок JS {errs[:2]}'); await b.close()
  print('ALL OK' if not FAIL else f'FAILED {len(FAIL)}'); sys.exit(1 if FAIL else 0)
asyncio.run(main())

# v1.22 e2e: рецепт по фото (настоящий /recipe-photo на Tokyo), категории, обложки, выбор рецепта при добавлении еды, КБЖУ порции.
# python3 tests/recipes.py [URL]  — локально запросы к Tokyo идут через прокси Playwright (CORS); скриншоты в KBJU_SHOTS (/workspace/kbju-fix/v122/)
import asyncio,json,sys,os,datetime
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18437/'; LIVE='github.io' in URL
OUT=os.environ.get('KBJU_SHOTS','/workspace/kbju-fix/v122/'); IMG=os.environ.get('KBJU_IMG',os.path.join(os.path.dirname(os.path.abspath(__file__)),'recipe_img')+'/'); os.makedirs(OUT,exist_ok=True)
TZ=datetime.timezone(datetime.timedelta(hours=7)); FAIL=[]; LOGS=[]
def chk(c,m): print(('ok   ' if c else 'FAIL ')+m); (None if c else FAIL.append(m))
async def proxy(route):
  r=await route.fetch(headers={**route.request.headers,'origin':'https://alexautoperfomance-ctrl.github.io'})
  await route.fulfill(status=r.status,body=await r.body(),headers={'content-type':'application/json','access-control-allow-origin':'*'})
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for sc in (['light','dark'] if not os.environ.get('ONE') else ['light']):
      c=await b.new_context(viewport={'width':430,'height':932},device_scale_factor=3,locale='ru-RU',timezone_id='Asia/Novosibirsk',color_scheme=sc,has_touch=True,is_mobile=True)
      if not LIVE: await c.route('**/kbju-api/**',proxy)
      await c.add_init_script('if(!sessionStorage.getItem("s")){sessionStorage.setItem("s",1);localStorage.setItem("kbju.v1",JSON.stringify({days:{},water:{},recipes:[],custom:[],used:{},goals:{k:2200,p:140,f:70,c:240,w:2000},prof:{sex:"m",w:80,h:180,a:35,act:1.375,goal:"keep"},set:{water:true},v:1}))}')
      pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: m.type=='warning' and '[kbju]' in m.text and LOGS.append(m.text))
      await pg.clock.set_fixed_time(datetime.datetime(2026,12,1,13,0,tzinfo=TZ)); await pg.goto(URL); await pg.wait_for_selector('#nav button')
      S=lambda: pg.evaluate("window.__kbju.S")
      if sc=='light': chk('v1.22.3' in await pg.inner_text('#ver'),'версия 1.22.3')
      # пустая вкладка
      await pg.click('[data-tab=recipes]'); await pg.wait_for_selector('.rempty'); await pg.wait_for_timeout(700); await pg.screenshot(path=f'{OUT}{sc}-1-recipes-empty.png')
      async def from_photo(files,hint=None,by_name=False,auto=False):
        if by_name:
          await pg.click('[data-rbyname]'); await pg.wait_for_selector('#rphint')
          if files: await pg.set_input_files('#rpadd',[IMG+f for f in files])
        else:
          await pg.set_input_files('#rpin',[IMG+f for f in files])
          if auto: return
          await pg.wait_for_selector('#rpgo')
        if hint: await pg.fill('#rphint',hint)
        return
      async def recognize(auto=False):
        if not auto: await pg.click('#rpgo')
        await pg.wait_for_selector('.rvb',timeout=90000); await pg.wait_for_timeout(300)
        V=await pg.evaluate("({saved:!!document.querySelector('.rsaved'),btns:[...document.querySelectorAll('.rvb .btn')].map(b=>b.textContent.trim()),save:!!document.querySelector('[data-rsave]')})")
        chk(V['saved'] and V['btns']==['🍽 Съесть','✏️ Изменить','🗑 Удалить'] and not V['save'],f'{sc}: после фото — просмотр: {V["btns"]}, «Сохранить» нет')
        await pg.click('[data-redit]'); await pg.wait_for_selector('#rn')
        chk(await pg.locator('#rsavebtn').is_hidden(),f'{sc}: правка без изменений — «Сохранить» скрыта'); await pg.wait_for_timeout(400)
        return await pg.evaluate("({name:document.querySelector('#rn').value,ings:[...document.querySelectorAll('#sbody .it.ri')].map(e=>e.innerText.replace(/\\n/g,' | ')),cat:(document.querySelector('.rsel .rch.on')||{}).textContent,img:!!document.querySelector('.rcovwrap img'),steps:document.querySelector('#rst').value.split('\\n').length,note:(document.querySelector('.rnote')||{textContent:''}).textContent})")
      # 1) страница кулинарной книги (плов)
      await from_photo(['t3_cookbook_plov.jpg'],auto=True); await pg.wait_for_selector('.rscan'); await pg.wait_for_timeout(700); await pg.screenshot(path=f'{OUT}{sc}-2-photo-progress.png')
      r=await recognize(True); chk(len((await S())['recipes'])==1,f'{sc}: одно фото → рецепт сохранён сам, без кнопок'); print(sc,'plov:',r)
      chk('плов' in r['name'].lower() and len(r['ings'])>=7 and r['img'] and 'Вторые' in (r['cat'] or '') and r['steps']>=5,f'{sc}: книга → «{r["name"]}», {len(r["ings"])} ингр., категория {r["cat"]}, обложка из фото, {r["steps"]} шагов')
      await pg.screenshot(path=f'{OUT}{sc}-3-recipe-preview.png')
      await pg.evaluate("document.querySelector('#sheet .sbody, #sbody').scrollTop=99999"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}{sc}-3b-recipe-preview-bottom.png')
      # правка: граммы риса 300→320, удалить зиру, шаг
      rows=await pg.evaluate("[...document.querySelectorAll('#sbody .it.ri')].map(e=>e.innerText)")
      ri=[i for i,t in enumerate(rows) if 'рис' in t.lower()][0]; await pg.fill(f'[data-rg="{ri}"]','320')
      zi=[i for i,t in enumerate(rows) if 'зира' in t.lower()]
      if zi: await pg.click(f'[data-rdel="{zi[0]}"]'); await pg.wait_for_timeout(200)
      await pg.fill('#rn','Плов с курицей'); await pg.evaluate("document.querySelector('#rst').value+='\\nПодавать с салатом из свежих овощей.'")
      chk(await pg.locator('#rsavebtn').is_visible(),f'{sc}: после правки появилась «Сохранить»'); await pg.click('[data-rsave]'); await pg.wait_for_selector('.rvb'); await pg.wait_for_timeout(300)
      st=await S(); pl=[x for x in st['recipes'] if x['name']=='Плов с курицей'][0]
      chk(pl.get('img','').startswith('data:image/jpeg') and pl['cat']=='main' and any('рис' in i['n'] and i['g']==320 for i in pl['ings']) and not any('зира' in i['n'] for i in pl['ings']) and pl['steps'][-1].startswith('Подавать') and '_ai' not in pl and '_new' not in pl and '_auto' not in pl and len(st['recipes'])==1,
          f'{sc}: {[(i["n"],i["g"]) for i in pl["ings"]]} cat={pl["cat"]} keys={sorted(pl)} сохранён: обложка {len(pl.get("img",""))//1024} КБ, рис 320 г, без зиры, шаги {len(pl["steps"])}, {pl["servings"]} порц.')
      # 2) печатный список, 3) рукописный, 4) фото блюда + название, 5) только название
      for files,hint,byn,exp,cat in [(['t1_printed_syrniki.jpg'],None,False,'сырник','Завтраки'),(['t2_handwritten_borsch.jpg'],None,False,'борщ','Супы'),(['dish_caesar.jpg'],'Цезарь с курицей',True,'цезар','Салаты'),([],'Оливье',True,'оливье','Салаты')]:
        await from_photo(files,hint,byn,auto=not byn); r=await recognize(auto=not byn); print(sc,exp,':',r['name'],r['cat'],len(r['ings']),'img',r['img'],'|',r['note'][:80])
        chk(exp in r['name'].lower() and cat in (r['cat'] or '') and len(r['ings'])>=4 and (r['img']==(exp=='цезар')),f'{sc}: {files or "название"} → «{r["name"]}» [{r["cat"]}] {len(r["ings"])} ингр., обложка {r["img"]}')
        if exp=='борщ': await pg.screenshot(path=f'{OUT}{sc}-3c-handwritten-preview.png')
        await pg.click('#sheet [data-close]'); await pg.wait_for_timeout(400)
      await pg.wait_for_selector('.rgrid'); await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{OUT}{sc}-4-recipes-grid.png')
      n=await pg.locator('.rcard').count(); await pg.click('.rhead ~ .rchips [data-rcat=salad]'); await pg.wait_for_timeout(300)
      names=await pg.eval_on_selector_all('.rcard .rcn','e=>e.map(x=>x.textContent)'); chk(n==5 and len(names)==2 and all(('Цезарь' in x or 'Оливье' in x) for x in names),f'{sc}: 5 рецептов, фильтр «Салаты» → {names}')
      await pg.screenshot(path=f'{OUT}{sc}-4b-recipes-salads.png'); await pg.click('[data-rcat=all]')
      # выбор рецепта при добавлении еды (обед «+»)
      await pg.click('[data-tab=diary]'); await pg.wait_for_timeout(300); await pg.click('[data-addm="обед"]'); await pg.wait_for_selector('.vrec .vrc')
      await pg.screenshot(path=f'{OUT}{sc}-5-add-sheet-recipes.png')
      await pg.click('.vrec [data-rvcat=main]'); await pg.wait_for_timeout(200); vis=await pg.eval_on_selector_all('.vrc .rcn','e=>e.map(x=>x.textContent)'); chk(vis==['Плов с курицей'],f'{sc}: в окне добавления категория «Вторые» → {vis}')
      await pg.click('.vrc[data-ruse]'); await pg.wait_for_selector('#vres .pi'); await pg.click('[data-iporc="0:1.5"]'); await pg.wait_for_timeout(200)
      it=await pg.evaluate("(()=>{const r=window.__kbju.S.recipes.find(x=>x.name==='Плов с курицей'), n=recipeNut(r), po=Math.round(n.y/Math.max(1,r.servings)); const g=+document.querySelector('[data-ig=\"0\"]').value; return {po,g,k100:n.k,kc:+document.querySelector('#vres .pi .top b').textContent.split(' ')[0]}})()")
      chk(abs(it['g']-1.5*it['po'])<=1 and abs(it['kc']-it['k100']*it['g']/100)<=1.5,f'{sc}: 1½ порции = {it["g"]} г (порция {it["po"]} г), {it["kc"]} ккал = {it["k100"]:.0f}×{it["g"]}/100')
      await pg.screenshot(path=f'{OUT}{sc}-6-recipe-portion.png')
      await pg.click('[data-iadd="0"]'); await pg.wait_for_timeout(400)
      st=await S(); e=[x for x in st['days'].get('2026-12-01',[]) if x['name']=='Плов с курицей']
      chk(len(e)==1 and e[0]['meal']=='обед' and abs(e[0]['k']-it['kc'])<=1 and e[0]['src']=='recipe',f'{sc}: в дневнике: {e[0]["name"] if e else "-"} {e[0]["g"] if e else ""} г {e[0]["k"] if e else ""} ккал → обед')
      # голос/текст с названием рецепта → локально, по порциям
      await pg.click('[data-addm="ужин"]'); await pg.wait_for_selector('#vt'); await pg.fill('#vt','сырники 2 порции'); await pg.click('#vparse'); await pg.wait_for_selector('#vres .pi')
      t=await pg.evaluate("(()=>{const r=window.__kbju.S.recipes.find(x=>/Сырник/.test(x.name)), n=recipeNut(r); return {n:document.querySelector('#vres .pi .nm').textContent, g:+document.querySelector('[data-ig=\"0\"]').value, po:Math.round(n.y/Math.max(1,r.servings)), ai:!!document.querySelector('#vres .aitag')}})()")
      chk('ырник' in t['n'] and abs(t['g']-2*t['po'])<=1 and not t['ai'],f'{sc}: «сырники 2 порции» → мой рецепт {t["g"]} г (2×{t["po"]}), без ИИ')
      await pg.click('[data-vsave]'); await pg.wait_for_timeout(400)
      await pg.evaluate("(()=>{const m=document.querySelector('.meal.m1, .mealc');if(m)scrollTo(0,m.getBoundingClientRect().top+scrollY-120)})()"); await pg.wait_for_timeout(400); await pg.screenshot(path=f'{OUT}{sc}-7-diary-with-recipes.png')
      # «Съесть» из карточки рецепта, перезагрузка — данные на месте
      await pg.click('[data-tab=recipes]'); await pg.click('.rcard'); await pg.wait_for_selector('[data-userec]'); await pg.click('[data-userec]'); await pg.wait_for_selector('#vres .pi .porc'); chk(True,f'{sc}: «🍽 Съесть» из рецепта → окно с порцией'); await pg.click('#sheet [data-close]')
      # v1.22.3: просмотр сохранённого рецепта (салат) → три кнопки; правка → «Сохранить» только после изменений; удаление с подтверждением
      O2=os.environ.get('KBJU_SHOTS2','/workspace/kbju-fix/v1222/'); os.makedirs(O2,exist_ok=True)
      await pg.click('[data-tab=recipes]'); await pg.wait_for_timeout(300); await pg.click('.rcard:has-text("Цезарь")'); await pg.wait_for_selector('.rvb'); await pg.wait_for_timeout(500)
      btns=await pg.eval_on_selector_all('#sbody .btn','e=>e.map(b=>b.textContent.trim())'); chk(btns==['🍽 Съесть','✏️ Изменить','🗑 Удалить'],f'{sc}: открыл сохранённый салат — кнопки {btns}')
      await pg.screenshot(path=f'{O2}{sc}-1-view.png'); await pg.evaluate("document.querySelector('#sbody').closest('.sheet').querySelector('#sbody').scrollTop=99999; document.querySelectorAll('.sheet *').forEach(e=>{if(e.scrollHeight>e.clientHeight+50)e.scrollTop=99999})"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{O2}{sc}-1b-view-bottom.png')
      await pg.click('[data-redit]'); await pg.wait_for_selector('#rn'); await pg.wait_for_timeout(400)
      eb=await pg.evaluate("[...document.querySelectorAll('.rsrow .btn')].filter(b=>!b.hidden).map(b=>b.textContent.trim())"); chk(eb==['← Назад'] and await pg.locator('[data-rremove]').count()==0 and await pg.locator('[data-userec]').count()==0,f'{sc}: «Изменить» без правок — только {eb}')
      await pg.screenshot(path=f'{O2}{sc}-2-edit.png'); await pg.fill('[data-rg="0"]','230'); await pg.wait_for_timeout(200)
      eb=await pg.evaluate("[...document.querySelectorAll('.rsrow .btn')].filter(b=>!b.hidden).map(b=>b.textContent.trim())"); chk(eb==['Сохранить','Отмена'],f'{sc}: изменил граммы — {eb}')
      await pg.evaluate("document.querySelector('.rsrow').scrollIntoView({block:'end'})"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{O2}{sc}-3-edit-changed.png')
      await pg.fill('[data-rg="0"]',str(await pg.evaluate("Math.round(window.__kbju.S.recipes.find(r=>/Цезарь/.test(r.name)).ings[0].g)"))); await pg.wait_for_timeout(200)
      chk(await pg.locator('#rsavebtn').is_hidden(),f'{sc}: вернул как было — «Сохранить» снова скрыта')
      await pg.fill('[data-rg="0"]','230'); await pg.click('[data-rsave]'); await pg.wait_for_selector('.rvb'); st=await S(); cz=[r for r in st['recipes'] if 'Цезарь' in r['name']][0]
      chk(cz['ings'][0]['g']==230,f'{sc}: сохранил → снова просмотр, {cz["ings"][0]["n"]} 230 г')
      pg.once('dialog',lambda d: asyncio.ensure_future(d.dismiss())); await pg.click('[data-rremove]'); await pg.wait_for_timeout(300); chk(len((await S())['recipes'])==5,f'{sc}: «Удалить» → «Отмена» — рецепт на месте')
      pg.once('dialog',lambda d: asyncio.ensure_future(d.accept())); await pg.click('[data-rremove]'); await pg.wait_for_timeout(400); st=await S(); chk(len(st['recipes'])==4 and not any('Цезарь' in r['name'] for r in st['recipes']),f'{sc}: «Удалить» с подтверждением — удалён')
      # вернуть салат для проверки перезагрузки
      st['recipes'].append(cz); await pg.evaluate("r=>{window.__kbju.S.recipes.push(r); localStorage.setItem('kbju.v1',JSON.stringify(window.__kbju.S))}",cz)
      await pg.reload(); await pg.wait_for_selector('#nav button'); st=await S(); chk(len(st['recipes'])==5 and sum(1 for x in st['recipes'] if x.get('img'))==2,f'{sc}: после перезагрузки 5 рецептов, 2 с обложками; размер данных {len(json.dumps(st))//1024} КБ')
      chk(not errs,f'{sc}: нет ошибок JS {errs[:2]}'); await c.close()
    await b.close()
  print('ALL OK' if not FAIL else f'FAILED {len(FAIL)}',LOGS[:3]); sys.exit(1 if FAIL else 0)
asyncio.run(main())

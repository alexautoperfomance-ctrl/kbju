# e2e v1.19.0: разбор фраз, «Добавить»/«Добавить всё», приём по времени, предохранители, непрерывный микрофон, iOS-PWA
import asyncio,json,datetime,sys
from playwright.async_api import async_playwright
URL='http://127.0.0.1:18437/'; OUT='/workspace/kbju-fix/shots/'
TZ=datetime.timezone(datetime.timedelta(hours=7))
def at(h,m=0): return datetime.datetime(2026,12,1,h,m,tzinfo=TZ)
SEED={"days":{"2026-11-30":[{"id":"old1","meal":"обед","name":"борщ","g":300,"k":171,"p":8,"f":9,"c":15,"k100":57,"p100":2.7,"f100":3,"c100":5},{"id":"old2","meal":"ужин","name":"гречка","g":200,"k":220,"p":8.4,"f":2.2,"c":42.6,"k100":110,"p100":4.2,"f100":1.1,"c100":21.3}]},"water":{"2026-11-30":1500},"recipes":[{"id":"r1","name":"мой плов","syn":[],"yield":1000,"servings":4,"ings":[{"n":"рис","g":300,"k":119,"p":2.5,"f":0.4,"c":26.3}]}],"custom":[],"used":{"гречка":3},"goals":{"k":2300,"p":150,"f":70,"c":250,"w":2000},"prof":{"sex":"m","w":90,"h":185,"a":40,"act":1.375,"goal":"keep"},"set":{"water":True},"v":1}
FAKE='''window.__sr={created:0,started:0}; window.__chunks=[]; window.__srErr=null;
window.__KBJU_NOREC=1;class FakeSR{constructor(){window.__sr.created++}
 start(){window.__sr.started++; this._alive=true; if(window.__srErr){ const e=window.__srErr; setTimeout(()=>{this.onerror&&this.onerror({error:e}); this._alive=false; this.onend&&this.onend()},30); return }
  const t=window.__chunks.shift(); if(t==null){ this._t=setTimeout(()=>{this.onerror&&this.onerror({error:'no-speech'}); this._end()},700); return }
  setTimeout(()=>this._alive&&this.onresult&&this.onresult({results:[Object.assign([{transcript:t.slice(0,Math.ceil(t.length/2))}],{isFinal:false})]}),80);
  setTimeout(()=>this._alive&&this.onresult&&this.onresult({results:[Object.assign([{transcript:t}],{isFinal:true})]}),200);
  this._t=setTimeout(()=>this._end(),320) }
 _end(){ if(!this._alive)return; this._alive=false; clearTimeout(this._t); setTimeout(()=>this.onend&&this.onend(),10) }
 stop(){ this._end() } abort(){ this._end() }}
window.webkitSpeechRecognition=FakeSR; window.SpeechRecognition=FakeSR;'''
PHR=['гречка 277гп, кула добра 0 33, капучина 400мд','Гречка 277 г, курица на гриле 115 г филе, банка кола добра 0 33','курица 115 г грудка','говядина 200 г отварная','Гречка варена 277гр\nКола добрый 0.33 банка\nКапучино 400мл в Блэк Вуд','Гречка варена 277гр Кола добрый 0.33 банка Капучино 400мл в Блэк Вуд','Кола добрый 0,33 банка, капучино 300 мл','кола 0,5 бутылка','Капучино в Блэк Вуд 400 мл','гречка вареная 270 грамм','Гречка вареная 270 г.','порция гречки 277 грамм, банка кока-колы добрый 0.33',
 'Порция гречки 277 г, банка Кока-Колы «Добрый» 0,33.','порция гречки 277 грамм банка кока колы добрый 0,33',
 'гречка двести семьдесят семь грамм и добрый кола триста тридцать мл','гречка 277 грамм кока кола добрый ноль тридцать три',
 'пол-литра доброго колы','2 яйца','3 ломтика хлеба и 2 ложки сметаны','свиная шея жареная 250 грамм','куриная грудка запеченная 180 г плюс огурец',
 '2 порции гречки по 150 грамм','200 грамм творога 5% ложка меда','два банана','на завтрак 2 яйца и кофе с молоком, на обед гречка 250 г и котлета',
 'лимонад 0,33','лимонад 33 литра','бутылка лимонада 1,5 литра','кола ноль пять','сок апельсиновый 0,2 л','банка пепси','стакан сока яблочного']
async def rows(pg):
  return await pg.evaluate('''()=>[...document.querySelectorAll('#vres .pi')].map(p=>({n:(p.querySelector('.nm')||{}).textContent.replace(' ▾','').trim(),
   g:(p.querySelector('[data-ig]')||{}).value,u:(p.querySelector('.ctl .row .mu:last-child')||{}).textContent,k:(p.querySelector('.top b')||{}).textContent,
   bju:[...p.querySelectorAll('.chip.cP,.chip.cF,.chip.cC')].map(x=>x.textContent).join(' '),meal:(p.querySelector('[data-imeal]')||{}).value,
   add:!!p.querySelector('[data-iadd]'),del:!!p.querySelector('[data-idel]'),warn:(p.querySelector('.iwarn:not([hidden])')||{textContent:''}).textContent}))''')
async def parse(pg,t):
  await pg.click('#fab'); await pg.wait_for_selector('#vt'); await pg.fill('#vt',t); await pg.click('#vparse'); await pg.wait_for_timeout(250); return await rows(pg)
async def close(pg): await pg.click('#sheet [data-close]'); await pg.wait_for_timeout(150)
def LS(pg): return pg.evaluate("JSON.parse(localStorage.getItem('kbju.v1'))")
async def main():
  res={'phrases':[],'checks':[]}; errs=[]
  def chk(c,m): res['checks'].append([bool(c),m]); print(('ok  ' if c else 'FAIL')+' '+m)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':440,'height':956},device_scale_factor=3,locale='ru-RU',timezone_id='Asia/Novosibirsk',has_touch=True,is_mobile=True)
    await c.route('**/kbju-api/**',lambda r: r.abort('connectionrefused')); await c.add_init_script(FAKE); await c.add_init_script('if(!localStorage.getItem("kbju.v1"))localStorage.setItem("kbju.v1",'+json.dumps(json.dumps(SEED))+')')
    pg=await c.new_page(); pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    await pg.clock.set_fixed_time(at(13,0)); await pg.goto(URL); await pg.wait_for_selector('#nav button')
    chk('v1.22.2' in await pg.inner_text('#ver'),'версия 1.22.2')
    for t in PHR:
      r=await parse(pg,t); res['phrases'].append([t,r]); print(t,'=>',[(x['n'],x['g'],x['u'],x['k'],x['meal'],x['warn']) for x in r])
      if t.startswith('гречка 277гп'):
        await pg.screenshot(path=OUT+'12-v1192-typos.png'); fx=await pg.eval_on_selector_all('.ifix','e=>e.map(x=>x.textContent)'); res['fix']=fx; print('fix:',fx)
      if t.startswith('Гречка 277 г, курица'): await pg.screenshot(path=OUT+'11-v1192-file.png')
      if t.startswith('Гречка варена 277гр\n'): await pg.screenshot(path=OUT+'9-v1191-three-lines.png')
      if t.startswith('Гречка варена 277гр Кола'): await pg.screenshot(path=OUT+'10-v1191-one-line.png')
      if t.startswith('порция гречки 277 грамм, банка'): await pg.screenshot(path=OUT+'1-two-items.png')
      if t.startswith('гречка 277 грамм кока'): await pg.screenshot(path=OUT+'2-dictation-no-commas.png')
      await close(pg)
    P=dict((t,r) for t,r in res['phrases'])
    chk([(x['n'],x['g'],x['k']) for x in P[PHR[1]]]==[('гречка','277','305 ккал'),('куриная грудка на гриле','115','171 ккал'),('Добрый Кола','330','139 ккал')],'его строка с «филе»: '+str([(x['n'],x['g'],x['k']) for x in P[PHR[1]]]))
    chk([(x['n'],x['g']) for x in P[PHR[0]]]==[('гречка','277'),('Добрый Кола','330'),('капучино','400')] and any('гп→г' in f for f in res.get('fix',[])) and any('мд→мл' in f for f in res.get('fix',[])),'опечатки: '+str(res.get('fix')))
    for t in PHR[4:6]: chk([(x['n'],x['g'],x['u'],x['k']) for x in P[t]]==[('гречка','277','г','305 ккал'),('Добрый Кола','330','мл','139 ккал'),('капучино','400','мл','180 ккал')],'его ввод '+('3 строки' if '\n' in t else '1 строка')+': '+str([(x['n'],x['g'],x['k']) for x in P[t]]))
    r=P['порция гречки 277 грамм, банка кока-колы добрый 0.33']; chk(len(r)==2 and r[0]['g']=='277' and r[1]['n']=='Добрый Кола' and r[1]['g']=='330' and r[1]['u']=='мл' and r[1]['k']=='139 ккал','гречка 277 г + Добрый Кола 330 мл 139 ккал')
    chk(all(x['add'] and x['del'] for t,rr in res['phrases'] for x in rr if x['n'] and '❓' not in x['n']),'у каждой строки «Добавить» и ✕')
    chk(all(x['meal']=='обед' for x in P['гречка вареная 270 грамм']),'13:00 → обед')
    chk(P['лимонад 33 литра'][0]['g']=='330','«лимонад 33 литра» → 330 мл (защита от потерянной запятой)')
    chk(all(int(x['k'].split()[0])<3000 for t,rr in res['phrases'] for x in rr if x['k']),'ни одной позиции > 3000 ккал')
    # --- добавить одну, потом всё
    before=await LS(pg)
    await parse(pg,'порция гречки 277 грамм, банка кока-колы добрый 0.33'); await pg.click('[data-iadd="0"]'); await pg.wait_for_timeout(250)
    s=await LS(pg); today=s['days'].get('2026-12-01',[]); r=await rows(pg)
    chk(len(today)==1 and today[0]['name']=='гречка' and today[0]['g']==277 and today[0]['meal']=='обед' and len(r)==1 and r[0]['n']=='Добрый Кола','«Добавить» одной: гречка 277 г в обед, кола осталась в списке')
    await pg.screenshot(path=OUT+'3-after-add-one.png')
    await pg.click('[data-vsave]'); await pg.wait_for_timeout(300); s=await LS(pg); today=s['days'].get('2026-12-01',[])
    chk(len(today)==2 and today[1]['name']=='Добрый Кола' and today[1]['g']==330 and today[1]['k']==139,'«Добавить всё»: кола 330 мл 139 ккал')
    await pg.screenshot(path=OUT+'4-diary.png')
    # --- «всё →» ужин
    await parse(pg,'2 яйца и банан'); await pg.select_option('#vall','ужин'); await pg.wait_for_timeout(150); r=await rows(pg)
    chk(all(x['meal']=='ужин' for x in r),'«всё → ужин» переключил все строки'); await pg.click('[data-vsave]'); await pg.wait_for_timeout(250)
    s=await LS(pg); chk([x['meal'] for x in s['days']['2026-12-01'][2:]]==['ужин','ужин'],'записаны в ужин')
    # --- приём по времени
    for h,m,exp in [(8,30,'завтрак'),(19,30,'ужин'),(23,30,'перекус'),(17,0,'перекус'),(12,0,'обед')]:
      await pg.clock.set_fixed_time(at(h,m)); r=await parse(pg,'гречка 200 г'); chk(r[0]['meal']==exp,f'{h:02d}:{m:02d} → {exp} (получено {r[0]["meal"]})'); await close(pg)
    await pg.clock.set_fixed_time(at(13,0))
    # --- предохранитель: ручной ввод 40000 мл колы
    await parse(pg,'банка колы'); await pg.fill('[data-ig="0"]','40000'); await pg.dispatch_event('[data-ig="0"]','input'); await pg.wait_for_timeout(150); r=await rows(pg)
    chk('3000' in r[0]['warn'] or 'проверь количество' in r[0]['warn'],'40000 мл → предупреждение: '+r[0]['warn']); await pg.screenshot(path=OUT+'5-warn-3000.png')
    pg.once('dialog',lambda d: asyncio.ensure_future(d.dismiss())); await pg.click('[data-iadd="0"]'); await pg.wait_for_timeout(200)
    s=await LS(pg); chk(len(s['days']['2026-12-01'])==4,'отказ в подтверждении — не записано'); await close(pg)
    # --- непрерывный микрофон: 3 фразы с паузами (пустые сессии между ними), стоп → отдельные позиции
    await pg.click('#fab'); await pg.wait_for_selector('#mic')
    await pg.evaluate("window.__chunks=['порция гречки 277 грамм',null,null,'банка кока-колы добрый 0,33',null,'и два яйца']")
    await pg.click('#mic'); await pg.wait_for_timeout(7000)
    on='on' in (await pg.get_attribute('#mic','class') or ''); vt=await pg.input_value('#vt'); st=await pg.evaluate('window.__sr')
    chk(on and 'гречки' in vt and 'добрый' in vt and 'яйца' in vt,f'микрофон слушает 7 с через паузы, сессий {st["started"]}: «{vt}»')
    await pg.screenshot(path=OUT+'6-mic-listening.png')
    await pg.click('#mic'); await pg.wait_for_selector('#vres .pi'); await pg.wait_for_timeout(200); r=await rows(pg)
    chk([(x['n'],x['g']) for x in r]==[('гречка','277'),('Добрый Кола','330'),('яйцо','100')],'после стопа — 3 позиции: '+str([(x['n'],x['g']) for x in r]))
    await pg.screenshot(path=OUT+'7-mic-parsed.png'); await close(pg)
    # --- старые данные целы
    s=await LS(pg); chk(s['days']['2026-11-30']==SEED['days']['2026-11-30'] and s['recipes']==SEED['recipes'] and s['water']==SEED['water'] and s['goals']==SEED['goals'],'старые данные (30.11, рецепт, вода, цели) не тронуты')
    await c.close()
    # --- iPhone, приложение с экрана «Домой»: распознавание запрещено iOS
    UA='Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
    c=await b.new_context(viewport={'width':440,'height':956},device_scale_factor=3,locale='ru-RU',timezone_id='Asia/Novosibirsk',user_agent=UA,has_touch=True,is_mobile=True)
    await c.add_init_script(FAKE+";window.__srErr='service-not-allowed';Object.defineProperty(navigator,'standalone',{get:()=>true});")
    await c.add_init_script('if(!localStorage.getItem("kbju.v1"))localStorage.setItem("kbju.v1",'+json.dumps(json.dumps(SEED))+')')
    pg=await c.new_page(); pg.on('pageerror',lambda e: errs.append(str(e)))
    await pg.clock.set_fixed_time(at(13,0)); await pg.goto(URL); await pg.wait_for_selector('#nav button')
    await pg.click('#fab'); await pg.wait_for_selector('#mic'); await pg.click('#mic'); await pg.wait_for_timeout(500)
    foc=await pg.evaluate("document.activeElement&&document.activeElement.id"); st=await pg.inner_text('#mst')
    s=await LS(pg); chk(foc=='vt' and s['set'].get('srNo')==1 and 'клавиатур' in st,'iOS-PWA: отказ iOS → фокус в поле, подсказка «🎤 на клавиатуре», запомнено: '+st)
    await close(pg); await pg.click('#fab'); await pg.wait_for_selector('#vt')
    chk(await pg.locator('#mic').count()==0 and await pg.locator('.kbdh').count()==1,'iOS-PWA: дальше сразу режим клавиатуры (большое поле)')
    await pg.fill('#vt','Порция гречки 277 г, банка Кока-Колы «Добрый» 0,33.'); await pg.click('#vparse'); await pg.wait_for_selector('#vres .pi',timeout=8000); await pg.wait_for_timeout(150)
    await pg.screenshot(path=OUT+'8-iphone-pwa-keyboard-mode.png'); r=await rows(pg); chk([(x['n'],x['g']) for x in r]==[('гречка','277'),('Добрый Кола','330')],'iOS-PWA: текст с клавиатуры разобран')
    await c.close(); await b.close()
  errs=[e for e in errs if 'ERR_CONNECTION_REFUSED' not in e]; chk(not errs,'ошибок в консоли нет: '+str(errs[:3]))
  json.dump(res,open('/workspace/kbju-fix/e2e_result.json','w'),ensure_ascii=False,indent=1)
  bad=[m for o,m in res['checks'] if not o]; print('\n%d checks, %d failed'%(len(res['checks']),len(bad)))
asyncio.run(main())

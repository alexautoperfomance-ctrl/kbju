# Реальная запись в Chromium: фейковый микрофон играет WAV (тишина 0,8 с → фраза 6,5 с → тишина 5 с).
# Проверяем: авто-стоп по паузе, отправка на /transcribe, текст в поле, авто-разбор (ИИ из того же ответа), кнопка стоп, повтор после ошибки, отказ в доступе.
import asyncio,json,sys,datetime,time
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; LIVE='github.io' in URL
import os,subprocess
# настоящий MediaRecorder в Chrome с фейковым микрофоном: 0,8 с тишины + фраза (xAI TTS) + 5 с тишины
WAV='/tmp/kbju_t1pad.wav'; OUT=os.environ.get('KBJU_SHOTS','/workspace/kbju-fix/v121/'); R=[]
if not os.path.exists(WAV):
  src=os.path.join(os.path.dirname(os.path.abspath(__file__)),'audio','t1.mp3')
  subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-t','0.8','-i','anullsrc=r=48000:cl=mono','-i',src,'-f','lavfi','-t','5','-i','anullsrc=r=48000:cl=mono',
   '-filter_complex','[1:a]aresample=48000,aformat=channel_layouts=mono[s];[0:a][s][2:a]concat=n=3:v=0:a=1','-ac','1','-ar','48000','-sample_fmt','s16',WAV],check=True)
TZ=datetime.timezone(datetime.timedelta(hours=7)); SEED=json.load(open(OUT+'seed.json'))
def chk(c,m): R.append((bool(c),m)); print(('ok   ' if c else 'FAIL ')+m, flush=True)
async def ctx(b,mode='proxy',perm=True,scheme='light'):
  c=await b.new_context(viewport={'width':430,'height':932},device_scale_factor=2,locale='ru-RU',timezone_id='Asia/Novosibirsk',has_touch=True,is_mobile=True,color_scheme=scheme,
    permissions=['microphone'] if perm else [])
  await c.add_init_script('if(!localStorage.getItem("kbju.v1"))localStorage.setItem("kbju.v1",'+json.dumps(json.dumps(SEED))+');window.__reqs=[];')
  if not perm: await c.add_init_script("navigator.mediaDevices.getUserMedia=()=>Promise.reject(Object.assign(new Error('denied'),{name:'NotAllowedError'}))")
  async def proxy(route):
    if mode=='stt-fail' and '/transcribe' in route.request.url: return await route.abort('connectionrefused')
    try:
      r=await route.fetch(timeout=30000); await route.fulfill(status=r.status,body=await r.body(),headers={'content-type':'application/json','access-control-allow-origin':'*'})
    except Exception as e: print('proxy err',e)
  if not LIVE or mode!='proxy': await c.route('**/kbju-api/**',proxy)
  pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
  pg.on('request',lambda r: '/kbju-api/' in r.url and print('  →',r.method,r.url.split('?')[0].split('/')[-1],flush=True))
  await pg.goto(URL); await pg.wait_for_selector('#nav button'); return c,pg,errs
async def items(pg): return await pg.eval_on_selector_all('#vres .pi','e=>e.map(p=>[p.querySelector(".nm").childNodes[0].textContent.trim(),(p.querySelector("[data-ig]")||{}).value,!!p.querySelector(".aitag")])')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+WAV+'%noloop','--autoplay-policy=no-user-gesture-required'])
    # 1) авто-стоп по паузе + разбор
    c,pg,errs=await ctx(b)
    await pg.click('#fab'); await pg.wait_for_selector('#mic'); t0=time.time(); await pg.click('#mic')
    await pg.wait_for_timeout(1500); chk(await pg.evaluate("document.querySelector('#mic').classList.contains('on')"),'запись идёт (кнопка красная)')
    await pg.screenshot(path=OUT+'after-mic-recording.png')
    await pg.wait_for_function("!document.querySelector('#mic').classList.contains('on')",timeout=20000); t_stop=time.time()-t0
    chk(7<t_stop<12,f'авто-стоп после паузы через {t_stop:.1f} с (фраза кончилась на ~7,3 с)')
    await pg.wait_for_selector('#vres .pi',timeout=20000); t_res=time.time()-t0
    txt=await pg.input_value('#vt'); it=await items(pg); print(txt,it)
    chk('115' in txt and '277' in txt and txt.lower().count('курица')==1,'текст в поле, без повторов: '+txt)
    chk(len(it)==3 and it[0][1]=='115' and it[1][1]=='277' and it[2][1]=='330' and all(x[2] for x in it),f'авто-разбор: 3 позиции 115/277/330 (ИИ), результат через {t_res-t_stop:.1f} с после стопа')
    chk(await pg.evaluate("!document.querySelector('#mic').classList.contains('on')&&!document.querySelector('#mic').classList.contains('busy')"),'кнопка вернулась в исходное состояние')
    chk(not errs,'нет ошибок JS '+str(errs)); await c.close()
    # 2) кнопка стоп во время речи
    c,pg,errs=await ctx(b); await pg.click('#fab'); await pg.wait_for_selector('#mic'); await pg.click('#mic'); await pg.wait_for_timeout(3500); t0=time.time(); await pg.click('#mic')
    await pg.wait_for_function("!document.querySelector('#mic').classList.contains('on')",timeout=3000); chk(time.time()-t0<1,'стоп вторым нажатием — мгновенно')
    await pg.wait_for_function("document.querySelector('#vt').value.length>3",timeout=15000); print(await pg.input_value('#vt')); chk('курица' in (await pg.input_value('#vt')).lower(),'записанное до стопа распознано'); await c.close()
    # 3) сервер распознавания недоступен → понятное сообщение, кнопка снова работает
    c,pg,errs=await ctx(b,'stt-fail'); await pg.click('#fab'); await pg.wait_for_selector('#mic'); await pg.click('#mic'); await pg.wait_for_timeout(2500); await pg.click('#mic')
    await pg.wait_for_function("!document.querySelector('#mic').classList.contains('busy')",timeout=15000); st=await pg.inner_text('#mst'); print(st)
    chk('Не удалось распознать' in st,'ошибка сети → сообщение: '+st)
    await pg.click('#mic'); await pg.wait_for_timeout(500); chk(await pg.evaluate("document.querySelector('#mic').classList.contains('on')"),'после ошибки следующее нажатие снова пишет'); await pg.click('#mic'); await c.close()
    # 4) нет доступа к микрофону
    c,pg,errs=await ctx(b,'proxy',perm=False); await pg.click('#fab'); await pg.wait_for_selector('#mic'); await pg.click('#mic'); await pg.wait_for_timeout(800); st=await pg.inner_text('#mst'); print(st)
    chk('доступа' in st and not await pg.evaluate("document.querySelector('#mic').classList.contains('on')"),'отказ в доступе → подсказка, не зависает'); await c.close()
    # 5) закрыли окно во время записи — всё сброшено
    c,pg,errs=await ctx(b); await pg.click('#fab'); await pg.wait_for_selector('#mic'); await pg.click('#mic'); await pg.wait_for_timeout(1200); await pg.click('#sheet [data-close]'); await pg.wait_for_timeout(300)
    await pg.click('#fab'); await pg.wait_for_selector('#mic'); chk(not await pg.evaluate("document.querySelector('#mic').classList.contains('on')"),'закрытие окна отменяет запись'); await c.close()
    await b.close()
  print(f"\n{len(R)} checks, {sum(1 for x in R if not x[0])} failed")
asyncio.run(main())

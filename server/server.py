#!/usr/bin/env python3
# tb-kbju-parse — ИИ-разбор фраз дневника КБЖУ (xAI). Отдельный сервис, 127.0.0.1:8791, наружу через Caddy /kbju-api/*.
import json, time, threading, collections, http.client, ssl, os, re, hashlib, sys, urllib.request, urllib.parse, urllib.error
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
D=os.path.dirname(os.path.abspath(__file__))
KEY=open(os.path.join(D,'secret','xai_key')).read().strip()
TOKEN=open(os.path.join(D,'secret','app_token')).read().strip()
PROMPT=open(os.path.join(D,'prompt.txt'),encoding='utf-8').read()
MODEL=os.environ.get('KBJU_MODEL','grok-4.20-0309-non-reasoning')
ORIGINS={'https://alexautoperfomance-ctrl.github.io'}
RL_IP=int(os.environ.get('KBJU_RL_IP','30')); RL_ALL=900  # запросов в минуту: на IP / всего
SCHEMA={"type":"object","additionalProperties":False,"required":["items"],"properties":{"items":{"type":"array","items":{"type":"object","additionalProperties":False,
 "required":["name","amount","unit","pcs","kcal100","p100","f100","c100","meal","default_portion","fixed","said"],
 "properties":{"name":{"type":"string"},"amount":{"type":"number"},"unit":{"type":"string","enum":["g","ml"]},"pcs":{"type":["number","null"]},
  "kcal100":{"type":"number"},"p100":{"type":"number"},"f100":{"type":"number"},"c100":{"type":"number"},
  "meal":{"type":["string","null"],"enum":["завтрак","обед","ужин","перекус",None]},"default_portion":{"type":"boolean"},"fixed":{"type":"string"},"said":{"type":"string"}}}}}}
LOG=open(os.path.join(D,'parse.log'),'a',buffering=1)
def log(**k): LOG.write(json.dumps(dict(t=time.strftime('%Y-%m-%d %H:%M:%S'),**k),ensure_ascii=False)+'\n')
hits=collections.defaultdict(collections.deque); allh=collections.deque(); lock=threading.Lock()
def limited(ip):
  now=time.time()
  with lock:
    for q in (hits[ip],allh):
      while q and q[0]<now-60: q.popleft()
    if len(hits[ip])>=RL_IP or len(allh)>=RL_ALL: return True
    hits[ip].append(now); allh.append(now); return False
cache=collections.OrderedDict(); CMAX=1000
tl=threading.local(); CTX=ssl.create_default_context()
def xai(text):
  body=json.dumps({"model":MODEL,"temperature":0,"messages":[{"role":"system","content":PROMPT},{"role":"user","content":text}],
    "response_format":{"type":"json_schema","json_schema":{"name":"food_items","strict":True,"schema":SCHEMA}}},ensure_ascii=False).encode()
  for attempt in (0,1):
    c=getattr(tl,'c',None)
    if c is None: c=tl.c=http.client.HTTPSConnection('api.x.ai',timeout=15,context=CTX)
    try:
      c.request('POST','/v1/chat/completions',body,{'Authorization':'Bearer '+KEY,'Content-Type':'application/json'})
      r=c.getresponse(); raw=r.read()
      if r.status!=200: raise RuntimeError('xai %d %s'%(r.status,raw[:200]))
      j=json.loads(raw); return json.loads(j['choices'][0]['message']['content']), j.get('usage',{})
    except (http.client.HTTPException,OSError) as e:
      try: c.close()
      except Exception: pass
      tl.c=None
      if attempt: raise
def clean(items):
  out=[]
  for it in items[:12]:
    try:
      a=float(it['amount']); k=float(it['kcal100'])
      if not (0<a<=5000) or not (0<=k<=950): continue
      out.append({**it,'amount':round(a,1),'kcal100':round(k,1),'p100':round(float(it['p100']),1),'f100':round(float(it['f100']),1),'c100':round(float(it['c100']),1)})
    except Exception: continue
  return out
def parse_text(text,ip):
  key=hashlib.sha1(text.lower().encode()).hexdigest(); t0=time.time()
  with lock: hit=cache.get(key)
  if hit is not None:
    log(ip=ip,ms=0,cache=1,n=len(hit)); return hit,0,True
  res,u=xai(text); items=clean(res.get('items',[])); ms=int((time.time()-t0)*1000)
  with lock:
    cache[key]=items
    while len(cache)>CMAX: cache.popitem(last=False)
  log(ip=ip,ms=ms,n=len(items),pt=u.get('prompt_tokens'),ct=u.get('completion_tokens'),cached_pt=(u.get('prompt_tokens_details') or {}).get('cached_tokens'),usd=round((u.get('cost_in_usd_ticks') or 0)/1e10,6),text=text[:200])
  return items,ms,False
# v1.21: распознавание речи — xAI Speech-to-Text (POST /v1/stt, grok-voice-transcribe-2.0), русский, числа цифрами (format=true)
KEYTERMS=['гречка','Добрый Кола','капучино','грамм','миллилитров','творог','куриная грудка','овсянка','сырники','кефир']
EXT={'mp4':'m4a','m4a':'m4a','aac':'aac','webm':'webm','ogg':'ogg','wav':'wav','mpeg':'mp3','mp3':'mp3'}
def stt(audio,ext):
  b='----kbju'+hashlib.md5(audio[:64]+str(time.time()).encode()).hexdigest()
  parts=[]
  for k,v in [('model','grok-voice-transcribe-2.0'),('language','ru'),('format','true')]+[('keyterm',t) for t in KEYTERMS]:
    parts.append(('--%s\r\nContent-Disposition: form-data; name="%s"\r\n\r\n%s\r\n'%(b,k,v)).encode())
  parts.append(('--%s\r\nContent-Disposition: form-data; name="file"; filename="rec.%s"\r\nContent-Type: application/octet-stream\r\n\r\n'%(b,ext)).encode()+audio+('\r\n--%s--\r\n'%b).encode())
  body=b''.join(parts)
  for attempt in (0,1):
    c=getattr(tl,'s',None)
    if c is None: c=tl.s=http.client.HTTPSConnection('api.x.ai',timeout=20,context=CTX)
    try:
      c.request('POST','/v1/stt',body,{'Authorization':'Bearer '+KEY,'Content-Type':'multipart/form-data; boundary='+b})
      r=c.getresponse(); raw=r.read()
      if r.status!=200: raise RuntimeError('stt %d %s'%(r.status,raw[:200]))
      return json.loads(raw)
    except (http.client.HTTPException,OSError):
      try: c.close()
      except Exception: pass
      tl.s=None
      if attempt: raise
# v1.22: рецепт по фото — vision-модель xAI (те же ключ/токен/CORS/лимиты), структурированный JSON
RPROMPT=open(os.path.join(D,'recipe_prompt.txt'),encoding='utf-8').read()
RMODEL=os.environ.get('KBJU_RMODEL',MODEL)
RCAT=["salad","soup","main","side","bake","breakfast","dessert","drink","snack","sauce","other"]
RSCHEMA={"type":"object","additionalProperties":False,"required":["name","category","kind","servings","servings_estimated","yield_g","method","ingredients","steps","steps_generated","dish_photo_index","dish_box","note"],
 "properties":{"name":{"type":"string"},"category":{"type":"string","enum":RCAT},"kind":{"type":"string","enum":["list","cookbook","screenshot","ingredients","dish","name","other"]},
  "servings":{"type":"number"},"servings_estimated":{"type":"boolean"},"yield_g":{"type":"number"},"method":{"type":"string","enum":["raw","boil","soup","stew","fry","bake","grill","steam"]},
  "ingredients":{"type":"array","items":{"type":"object","additionalProperties":False,"required":["name","amount","unit","estimated","said","kcal100","p100","f100","c100"],
   "properties":{"name":{"type":"string"},"amount":{"type":"number"},"unit":{"type":"string","enum":["g","ml"]},"estimated":{"type":"boolean"},"said":{"type":"string"},
    "kcal100":{"type":"number"},"p100":{"type":"number"},"f100":{"type":"number"},"c100":{"type":"number"}}}},
  "steps":{"type":"array","items":{"type":"string"}},"steps_generated":{"type":"boolean"},"dish_photo_index":{"type":"number"},"dish_box":{"type":"array","items":{"type":"number"}},"note":{"type":"string"}}}
rhits=collections.defaultdict(collections.deque)
def rlimited(ip,n=8):
  now=time.time()
  with lock:
    q=rhits[ip]
    while q and q[0]<now-60: q.popleft()
    if len(q)>=n: return True
    q.append(now); return False
IMGRE=re.compile(r'^data:image/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$')
def recipe_ai(images,hint):
  content=[{"type":"image_url","image_url":{"url":u,"detail":"high"}} for u in images]
  content.append({"type":"text","text":("Фото: %d. "%len(images) if images else "Фото нет. ")+("Подсказка пользователя (название/уточнение): «%s»."%hint if hint else "Подсказки нет.")})
  body=json.dumps({"model":RMODEL,"temperature":0,"messages":[{"role":"system","content":RPROMPT},{"role":"user","content":content}],
    "response_format":{"type":"json_schema","json_schema":{"name":"recipe","strict":True,"schema":RSCHEMA}}},ensure_ascii=False).encode()
  for attempt in (0,1):
    c=http.client.HTTPSConnection('api.x.ai',timeout=90,context=CTX)
    try:
      c.request('POST','/v1/chat/completions',body,{'Authorization':'Bearer '+KEY,'Content-Type':'application/json'})
      r=c.getresponse(); raw=r.read()
      if r.status!=200: raise RuntimeError('xai %d %s'%(r.status,raw[:200]))
      j=json.loads(raw); return json.loads(j['choices'][0]['message']['content']), j.get('usage',{})
    except (http.client.HTTPException,OSError):
      if attempt: raise
    finally:
      try: c.close()
      except Exception: pass
def box(b):
  try:
    x0,y0,x1,y1=[min(1,max(0,float(v))) for v in b][:4]
    return [round(x0,3),round(y0,3),round(x1,3),round(y1,3)] if x1-x0>.08 and y1-y0>.08 else [0,0,1,1]
  except Exception: return [0,0,1,1]
def rclean(r,nimg):
  ings=[]
  for it in (r.get('ingredients') or [])[:40]:
    try:
      a=float(it['amount']); k=float(it['kcal100']); nm=re.sub(r'\s+',' ',str(it['name'])).strip()[:60]
      if not nm or not (0<a<=20000) or not (0<=k<=950): continue
      ings.append({'name':nm,'amount':round(a,1),'unit':it['unit'] if it['unit'] in ('g','ml') else 'g','estimated':bool(it['estimated']),'said':str(it['said'])[:120],
        'kcal100':round(k,1),'p100':round(max(0,float(it['p100'])),1),'f100':round(max(0,float(it['f100'])),1),'c100':round(max(0,float(it['c100'])),1)})
    except Exception: continue
  sv=r.get('servings') or 1
  try: sv=max(1,min(50,int(round(float(sv)))))
  except Exception: sv=1
  di=int(r.get('dish_photo_index',-1) if isinstance(r.get('dish_photo_index',-1),(int,float)) else -1)
  return {'name':re.sub(r'\s+',' ',str(r.get('name') or '')).strip()[:80] or 'Рецепт','category':r.get('category') if r.get('category') in RCAT else 'other','kind':r.get('kind') or 'other',
    'servings':sv,'servings_estimated':bool(r.get('servings_estimated')),'yield_g':max(0,round(float(r.get('yield_g') or 0))),'method':r.get('method') or 'raw','ingredients':ings,
    'steps':[re.sub(r'\s+',' ',str(x)).strip()[:200] for x in (r.get('steps') or []) if str(x).strip()][:14],'steps_generated':bool(r.get('steps_generated')),
    'dish_photo_index':di if 0<=di<nimg else -1,'dish_box':box(r.get('dish_box')),'note':str(r.get('note') or '')[:200]}
# v1.23: продукт по фото — vision + Open Food Facts + поиск в интернете
PPROMPT=open(os.path.join(D,'product_prompt.txt'),encoding='utf-8').read()
PMODEL=os.environ.get('KBJU_PMODEL',RMODEL)
PSCHEMA={"type":"object","additionalProperties":False,"required":["name","brand","flavor","barcode","net_g","piece_g","packaged","label_visible","kcal100","p100","f100","c100","query","aliases","ingredients","note"],
 "properties":{"name":{"type":"string"},"brand":{"type":"string"},"flavor":{"type":"string"},"barcode":{"type":"string"},
  "net_g":{"type":"number"},"piece_g":{"type":"number"},"packaged":{"type":"boolean"},"label_visible":{"type":"boolean"},
  "kcal100":{"type":"number"},"p100":{"type":"number"},"f100":{"type":"number"},"c100":{"type":"number"},
  "query":{"type":"string"},"aliases":{"type":"array","items":{"type":"string"}},"ingredients":{"type":"string"},"note":{"type":"string"}}}
OFF_FIELDS='code,product_name,product_name_ru,brands,nutriments,serving_quantity,quantity,product_quantity,product_quantity_unit,url,link,image_url,ingredients_text,ingredients_text_ru,ingredients_text_en'
UA={'User-Agent':'KBJU/1.24 (nutrition diary; https://alexautoperfomance-ctrl.github.io/kbju/)'}
def http_get(url,timeout=7,tries=2):
  last=None
  for i in range(tries):
    try:
      req=urllib.request.Request(url,headers=UA)
      with urllib.request.urlopen(req,timeout=timeout) as r:
        return r.read()
    except Exception as e:
      last=e
      if i+1<tries: time.sleep(0.4)
  raise last
def off_map(p):
  if not p: return None
  n=p.get('nutriments') or {}
  k=n.get('energy-kcal_100g')
  if k is None:
    kj=n.get('energy-kj_100g') or n.get('energy_100g')
    k=(kj/4.184) if kj else None
  try: k=float(k) if k is not None else None
  except Exception: k=None
  def mac(key):
    try:
      v=n.get(key)
      return round(float(v),1) if v is not None else None
    except Exception: return None
  br=p.get('brands') or ''
  if isinstance(br,list): br=', '.join(br)
  br=re.sub(r'\s+',' ',str(br)).strip()
  nm=(p.get('product_name_ru') or p.get('product_name') or '').strip()
  if br and br.split(',')[0].strip() and br.split(',')[0].strip().lower() not in nm.lower():
    nm=(nm+' '+br.split(',')[0].strip()).strip()
  pq=p.get('product_quantity') or p.get('serving_quantity')
  try: pq=float(pq) if pq not in (None,'') else 0
  except Exception: pq=0
  unit=str(p.get('product_quantity_unit') or '')
  if unit.lower() in ('kg','l') and pq and pq<=10: pq*=1000
  url=p.get('url') or p.get('link') or ('https://world.openfoodfacts.org/product/'+str(p.get('code') or ''))
  if not nm and k is None: return None
  ing=p.get('ingredients_text_ru') or p.get('ingredients_text') or p.get('ingredients_text_en') or ''
  ing=re.sub(r'\s+',' ',str(ing)).strip()[:800]
  return {'name':re.sub(r'\s+',' ',nm)[:80],'brand':br.split(',')[0].strip()[:40],'barcode':str(p.get('code') or ''),
    'kcal100':round(k,1) if k is not None and 0<=k<=950 else None,
    'p100':mac('proteins_100g'),'f100':mac('fat_100g'),'c100':mac('carbohydrates_100g'),
    'net_g':int(pq) if 5<=pq<=5000 else 0,'url':url,'source':'off','ingredients':ing}
def off_by_code(code):
  code=re.sub(r'\D','',str(code or ''))
  if len(code)<8: return None
  for host in ('world.openfoodfacts.org','ru.openfoodfacts.org'):
    try:
      j=json.loads(http_get('https://%s/api/v2/product/%s.json?fields=%s'%(host,urllib.parse.quote(code),OFF_FIELDS),6))
      if j.get('status')==1: return off_map(j.get('product'))
    except Exception: continue
  return None
def off_queries(*parts):
  raw=[]
  for p in parts:
    s=re.sub(r'\s+',' ',str(p or '')).strip()
    if s: raw.append(s)
    s2=re.sub(r'[."«»()]',' ',s)
    s2=re.sub(r'\s+',' ',s2).strip()
    if s2 and s2 not in raw: raw.append(s2)
  # короткие варианты: без слишком длинного хвоста
  extra=[]
  for s in list(raw):
    w=s.split()
    if len(w)>5: extra.append(' '.join(w[:5]))
    if len(w)>3: extra.append(' '.join(w[:3]))
  for s in extra:
    if s not in raw: raw.append(s)
  out=[]
  for s in raw:
    if len(s)>=3 and s.lower() not in [x.lower() for x in out]: out.append(s[:80])
  return out[:8]
def off_search(q,*more,pred=None):
  out=[]; seen=set()
  for qq in off_queries(q,*more):
    for host in ('ru.openfoodfacts.org','world.openfoodfacts.org'):
      try:
        url='https://%s/cgi/search.pl?%s'%(host,urllib.parse.urlencode({'search_terms':qq,'search_simple':1,'action':'process','json':1,'page_size':8,'fields':OFF_FIELDS}))
        j=json.loads(http_get(url,8,tries=2))
        hit=False
        for p in (j.get('products') or []):
          m=off_map(p)
          if not m: continue
          if pred and not pred(m): continue
          key=m.get('barcode') or (m.get('name'),m.get('kcal100'))
          if key in seen: continue
          seen.add(key); out.append(m); hit=True
        if hit: return out[:8]
      except Exception: continue
  return out[:8]
def web_snippets(q):
  q=re.sub(r'\s+',' ',str(q or '')).strip()
  if len(q)<3: return []
  snippets=[]
  try:
    url='https://html.duckduckgo.com/html/?'+urllib.parse.urlencode({'q':q+' КБЖУ на 100 г калорийность белки жиры углеводы'})
    raw=http_get(url,8).decode('utf-8','replace')
    raw=re.sub(r'<script[\s\S]*?</script>',' ',raw,flags=re.I)
    raw=re.sub(r'<style[\s\S]*?</style>',' ',raw,flags=re.I)
    text=re.sub(r'<[^>]+>',' ',raw)
    text=re.sub(r'&\w+;',' ',text)
    text=re.sub(r'\s+',' ',text)
    # окна вокруг упоминаний КБЖУ
    for m in re.finditer(r'.{0,80}(?:ккал|kcal|белк|жир(?:ы|а)|углевод|пищев\w*\s+ценност).{0,80}',text,re.I):
      s=m.group(0).strip()
      if s not in snippets: snippets.append(s)
      if len(snippets)>=6: break
  except Exception:
    pass
  return snippets
def nutr_ok(k,p,f,c):
  try:
    k=float(k); vals=[float(x) for x in (p,f,c) if x is not None]
    if not (0<=k<=950): return False
    if any(v<0 or v>100 for v in vals): return False
    return k>0 or len(vals)>=2
  except Exception:
    return False
# типичные КБЖУ на 100 г, если этикетка/OFF/поиск не дали цифр. Первое совпадение (более узкое — выше).
TYPICALS=(
  (('сырок','глазирован'), 407, 8.5, 27.8, 32, 45, 45, 'типичные значения для глазированного сырка, примерно'),
  (('сырок','изюм'), 290, 8, 19, 23, 50, 50, 'типичные значения для творожного сырка, примерно'),
  (('сырок','творож'), 290, 8, 19, 23, 50, 50, 'типичные значения для творожного сырка, примерно'),
  (('сырок',), 400, 8.5, 27, 32, 45, 45, 'типичные значения для сырка, примерно'),
  (('скир',), 60, 10, 0.2, 4, 150, 150, 'типичные значения для скира, примерно'),
  (('skyr',), 60, 10, 0.2, 4, 150, 150, 'типичные значения для скира, примерно'),
  (('греческий','йогурт'), 73, 10, 2, 3.9, 150, 150, 'типичные значения для греческого йогурта, примерно'),
  (('йогурт',), 84, 2.8, 2.5, 13, 125, 125, 'типичные значения для йогурта, примерно'),
  (('творог',), 159, 16, 9, 3, 0, 180, 'типичные значения для творога, примерно'),
  (('кефир',), 51, 3, 2.5, 4, 0, 200, 'типичные значения для кефира, примерно'),
  (('молоко',), 60, 3.2, 3.2, 4.7, 0, 200, 'типичные значения для молока, примерно'),
  (('протеинов','батончик'), 350, 30, 10, 35, 50, 50, 'типичные значения для протеинового батончика, примерно'),
  (('protein','bar'), 350, 30, 10, 35, 50, 50, 'типичные значения для протеинового батончика, примерно'),
  (('батончик',), 480, 6, 24, 60, 50, 50, 'типичные значения для батончика, примерно'),
  (('шоколад',), 540, 7, 34, 52, 0, 80, 'типичные значения для шоколада, примерно'),
  (('чипсы',), 520, 6, 32, 53, 0, 150, 'типичные значения для чипсов, примерно'),
  (('печенье',), 480, 7, 20, 68, 12, 0, 'типичные значения для печенья, примерно'),
  (('хлеб',), 250, 8, 3, 48, 30, 0, 'типичные значения для хлеба, примерно'),
  (('сок',), 45, 0.3, 0.1, 11, 0, 200, 'типичные значения для сока, примерно'),
)
def _blob(*parts):
  return re.sub(r'\s+',' ',' '.join(str(x or '') for x in parts).lower().replace('ё','е'))
def typial_of(*parts):
  blob=_blob(*parts)
  if len(blob)<3: return None
  for keys,k,p,f,c,pc,net,lab in TYPICALS:
    if all(x in blob for x in keys):
      return {'kcal100':k,'p100':p,'f100':f,'c100':c,'piece_g':pc,'net_g':net,'source':'typical','source_label':lab}
  return None
def ping(s):
  return re.sub(r'\s+',' ',str(s or '')).strip()[:800]
def off_fits(vis,off):
  if not off or not vis: return True
  def norm(s): return re.sub(r'\s+',' ',str(s or '').lower().replace('ё','е').replace('.', ' '))
  vn=norm(' '.join(str(vis.get(k) or '') for k in ('name','brand','flavor','query')))
  on=norm(' '.join(str(off.get(k) or '') for k in ('name','brand')))
  def has(*ws):
    return any(w in vn for w in ws), any(w in on for w in ws)
  # семейство/линейка не должна подменяться
  for a,b in ((('skyr','скир','био-скир','bio-skyr'),('skyr','скир','био-скир','bio-skyr')),
              (('сырок','глазирован'),('сырок','глазирован')),
              (('high-pro','highpro','хай-про','хайпро'),('high-pro','highpro','хай-про','хайпро'))):
    inv,ino=has(*a)
    if inv and not ino: return False
  # вкус: если назван достаточно характерный, он должен встречаться
  fl=norm(vis.get('flavor') or '')
  if len(fl)>=4 and fl not in on and not any(tok in on for tok in fl.split('-') if len(tok)>=4):
    # не рубим, если OFF без вкуса в названии, но бренд тот же и семейство совпало — оставляем, если нет чужого вкуса
    pass
  # явный чужой вкус
  flavors=['ваниль','шоколад','клубника-киви','киви','арбуз','черника','голубик','манго','карамель','вишня']
  vf=[x for x in flavors if x in vn]
  of=[x for x in flavors if x in on]
  if vf and of and not set(vf)&set(of):
    # «клубника» общее — если vis киви, off арбуз
    if not any(x in of for x in vf) and not any(x in on for x in vf):
      return False
  return True
def product_ai(images,hint,barcode):
  extra=[]
  if barcode: extra.append('Штрихкод с клиента (камера): %s.'%barcode)
  if hint: extra.append('Подсказка пользователя: «%s».'%hint)
  content=[{"type":"image_url","image_url":{"url":u,"detail":"high"}} for u in images]
  content.append({"type":"text","text":("Фото: %d. "%len(images) if images else "Фото нет. ")+(' '.join(extra) if extra else 'Подсказки нет.')})
  body=json.dumps({"model":PMODEL,"temperature":0,"messages":[{"role":"system","content":PPROMPT},{"role":"user","content":content}],
    "response_format":{"type":"json_schema","json_schema":{"name":"product","strict":True,"schema":PSCHEMA}}},ensure_ascii=False).encode()
  for attempt in (0,1):
    c=http.client.HTTPSConnection('api.x.ai',timeout=90,context=CTX)
    try:
      c.request('POST','/v1/chat/completions',body,{'Authorization':'Bearer '+KEY,'Content-Type':'application/json'})
      r=c.getresponse(); raw=r.read()
      if r.status!=200: raise RuntimeError('xai %d %s'%(r.status,raw[:200]))
      j=json.loads(raw); return json.loads(j['choices'][0]['message']['content']), j.get('usage',{})
    except (http.client.HTTPException,OSError):
      if attempt: raise
    finally:
      try: c.close()
      except Exception: pass
def product_fill_ai(name,brand,snips,off):
  # если этикетки нет и OFF не дал КБЖУ — спрашиваем модель по названию и сниппетам (без выдуманного штрихкода)
  bits=[]
  if name: bits.append('Продукт: %s%s.'%(name,(' («%s»)'%brand) if brand else ''))
  if off:
    bits.append('Open Food Facts: '+json.dumps({k:off.get(k) for k in ('name','brand','kcal100','p100','f100','c100','net_g','url')},ensure_ascii=False))
  if snips: bits.append('Фрагменты из поиска:\n- '+'\n- '.join(snips[:6]))
  bits.append('Верни КБЖУ на 100 г именно этого товара (официальные/типичные значения этой позиции). Если не уверен — нули и note.')
  schema={"type":"object","additionalProperties":False,"required":["kcal100","p100","f100","c100","net_g","piece_g","url","ingredients","note"],
    "properties":{"kcal100":{"type":"number"},"p100":{"type":"number"},"f100":{"type":"number"},"c100":{"type":"number"},
     "net_g":{"type":"number"},"piece_g":{"type":"number"},"url":{"type":"string"},"ingredients":{"type":"string"},"note":{"type":"string"}}}
  body=json.dumps({"model":PMODEL,"temperature":0,"messages":[{"role":"system","content":"Ты помощник дневника КБЖУ. Верни только JSON. Цифры — на 100 г. Не выдумывай ссылки: url только если это известная страница продукта, иначе пустая строка."},{"role":"user","content":'\n'.join(bits)}],
    "response_format":{"type":"json_schema","json_schema":{"name":"nutr","strict":True,"schema":schema}}},ensure_ascii=False).encode()
  c=http.client.HTTPSConnection('api.x.ai',timeout=40,context=CTX)
  try:
    c.request('POST','/v1/chat/completions',body,{'Authorization':'Bearer '+KEY,'Content-Type':'application/json'})
    r=c.getresponse(); raw=r.read()
    if r.status!=200: raise RuntimeError('xai %d %s'%(r.status,raw[:200]))
    j=json.loads(raw); return json.loads(j['choices'][0]['message']['content']), j.get('usage',{})
  finally:
    try: c.close()
    except Exception: pass
def pnum(v,lo,hi):
  try:
    x=float(v); return x if lo<=x<=hi else 0
  except Exception: return 0
def pclean(vis,barcode,off,web,fill):
  name=re.sub(r'\s+',' ',str((vis or {}).get('name') or '')).strip()[:100]
  brand=re.sub(r'\s+',' ',str((vis or {}).get('brand') or '')).strip()[:40]
  flavor=re.sub(r'\s+',' ',str((vis or {}).get('flavor') or '')).strip()[:40]
  code=re.sub(r'\D','',str(barcode or (vis or {}).get('barcode') or (off or {}).get('barcode') or ''))
  if off:
    if not name: name=off.get('name') or ''
    if not brand: brand=off.get('brand') or ''
    if off.get('name') and brand and brand.lower() not in name.lower() and len(name)<50:
      pass
    if off.get('name') and (not name or len(off['name'])>len(name)+4):
      # если OFF дал более полное имя того же товара — берём его, сохраняя вкус
      on=off['name']
      if not name or name.lower() in on.lower() or on.lower().startswith(name.lower()[:8]):
        name=on
  aliases=[]
  for a in ((vis or {}).get('aliases') or [])+( [brand,flavor, (brand+' '+name).strip()] if brand or flavor else [] ):
    a=re.sub(r'\s+',' ',str(a or '')).strip()[:60]
    if a and a.lower() not in [x.lower() for x in aliases] and a.lower()!=name.lower(): aliases.append(a)
  net=int(pnum((vis or {}).get('net_g'),5,5000) or (off or {}).get('net_g') or (fill or {}).get('net_g') or 0)
  piece=int(pnum((vis or {}).get('piece_g'),5,800) or 0)
  if not piece and net and net<=200: piece=net
  label=bool((vis or {}).get('label_visible'))
  lk,lp,lf,lc=pnum((vis or {}).get('kcal100'),0,950),pnum((vis or {}).get('p100'),0,100),pnum((vis or {}).get('f100'),0,100),pnum((vis or {}).get('c100'),0,100)
  src='ai'; url=''; src_label='оценка'
  k=p=f=c=0
  if label and nutr_ok(lk,lp,lf,lc):
    k,p,f,c=round(lk,1),round(lp,1),round(lf,1),round(lc,1); src='label'; src_label='этикетка на фото'
  elif off and nutr_ok(off.get('kcal100'),off.get('p100'),off.get('f100'),off.get('c100')):
    k,p,f,c=off['kcal100'],off.get('p100') or 0,off.get('f100') or 0,off.get('c100') or 0
    src='off'; src_label='Open Food Facts'; url=off.get('url') or ''
  elif fill and nutr_ok(fill.get('kcal100'),fill.get('p100'),fill.get('f100'),fill.get('c100')):
    k,p,f,c=round(float(fill['kcal100']),1),round(float(fill.get('p100') or 0),1),round(float(fill.get('f100') or 0),1),round(float(fill.get('c100') or 0),1)
    src='web'; src_label='поиск в интернете'; url=str(fill.get('url') or '')[:200]
  elif label and (lk or lp or lf or lc):
    k,p,f,c=round(lk,1),round(lp,1),round(lf,1),round(lc,1); src='label'; src_label='этикетка на фото (неполная)'
  note=str((vis or {}).get('note') or '')[:200]
  if fill and fill.get('note') and src!='label': note=(note+' '+str(fill.get('note'))).strip()[:200]
  if not url and off and off.get('url'): url=off['url']
  if not name: name='Продукт'
  # если вкус виден и не вошёл в имя
  if flavor and flavor.lower() not in name.lower() and len(name)+len(flavor)<70:
    name=(name+' '+flavor).strip()
  ing=ping((vis or {}).get('ingredients') or '') or ping((off or {}).get('ingredients') or '') or ping((fill or {}).get('ingredients') or '')
  if not (k or p or f or c):
    typ=typial_of(name,brand,flavor,(vis or {}).get('query') or '')
    if typ:
      k,p,f,c=typ['kcal100'],typ['p100'],typ['f100'],typ['c100']
      if not piece and typ.get('piece_g'): piece=int(typ['piece_g'])
      if not net and typ.get('net_g'): net=int(typ['net_g'])
      src='typical'; src_label=typ['source_label']
      note=(note+' КБЖУ типичные для этой категории, сверь с упаковкой.').strip()[:200]
  return {'name':name,'brand':brand,'flavor':flavor,'barcode':code,'kcal100':k,'p100':p,'f100':f,'c100':c,
    'net_g':net,'piece_g':piece,'source':src,'source_label':src_label,'url':url,'aliases':aliases[:6],'ingredients':ing,
    'note':note,'packaged':bool((vis or {}).get('packaged'))}

class H(BaseHTTPRequestHandler):
  server_version='kbju-parse'; sys_version=''
  def log_message(self,*a): pass
  def cors(self):
    o=self.headers.get('Origin','')
    if o in ORIGINS: self.send_header('Access-Control-Allow-Origin',o); self.send_header('Vary','Origin')
  def reply(self,code,obj):
    b=json.dumps(obj,ensure_ascii=False).encode(); self.send_response(code); self.cors()
    self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
  def do_OPTIONS(self):
    self.send_response(204); self.cors(); self.send_header('Access-Control-Allow-Methods','POST, GET, OPTIONS'); self.send_header('Access-Control-Allow-Headers','Content-Type'); self.send_header('Access-Control-Max-Age','86400'); self.end_headers()
  def transcribe(self):
    # тело — сырое аудио (Content-Type text/plain — без preflight); ?t=токен&fmt=mp4|webm|ogg|wav&parse=1
    from urllib.parse import urlparse,parse_qs
    q={k:v[0] for k,v in parse_qs(urlparse(self.path).query).items()}
    ip=(self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[0].strip()
    if q.get('t')!=TOKEN: return self.reply(403,{'error':'forbidden'})
    try: n=int(self.headers.get('Content-Length') or 0)
    except Exception: n=0
    if n<200: return self.reply(400,{'error':'empty audio'})
    if n>8000000: return self.reply(413,{'error':'too long'})
    if limited(ip): return self.reply(429,{'error':'rate limit'})
    audio=self.rfile.read(n); ext=EXT.get((q.get('fmt') or 'mp4').lower(),'m4a'); t0=time.time()
    try: r=stt(audio,ext)
    except Exception as e:
      log(ip=ip,stt_err=str(e)[:200]); return self.reply(502,{'error':'stt failed'})
    text=re.sub(r'\s+',' ',str(r.get('text') or '')).strip(); dur=float(r.get('duration') or 0); ms_stt=int((time.time()-t0)*1000)
    log(ip=ip,stt_ms=ms_stt,dur=dur,bytes=n,ext=ext,usd=round(dur/3600*0.10,6),text=text[:200])
    out={'text':text,'duration':dur,'ms_stt':ms_stt}
    if q.get('parse')=='1' and text:
      try: items,ms,cached=parse_text(text[:600],ip); out.update(items=items,ms_parse=ms,model=MODEL)
      except Exception as e: log(ip=ip,err=str(e)[:200])
    self.reply(200,out)
  def recipe_photo(self):
    # тело — JSON {token, images:[dataURL jpeg/png/webp ≤4], hint}; Content-Type text/plain (без preflight)
    ip=(self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[0].strip()
    try: n=int(self.headers.get('Content-Length') or 0)
    except Exception: n=0
    if n>16000000: return self.reply(413,{'error':'too big'})
    try: req=json.loads(self.rfile.read(n) or b'{}')
    except Exception: return self.reply(400,{'error':'bad json'})
    if req.get('token')!=TOKEN: return self.reply(403,{'error':'forbidden'})
    imgs=[u for u in (req.get('images') or []) if isinstance(u,str)][:4]; hint=re.sub(r'\s+',' ',str(req.get('hint') or '')).strip()[:200]
    if any(not IMGRE.match(u) for u in imgs): return self.reply(400,{'error':'bad image'})
    if not imgs and not hint: return self.reply(400,{'error':'empty'})
    if limited(ip) or rlimited(ip): return self.reply(429,{'error':'rate limit'})
    t0=time.time()
    try: r,u=recipe_ai(imgs,hint)
    except Exception as e:
      log(ip=ip,recipe_err=str(e)[:200]); return self.reply(502,{'error':'llm failed'})
    out=rclean(r,len(imgs)); ms=int((time.time()-t0)*1000); usd=round((u.get('cost_in_usd_ticks') or 0)/1e10,6)
    log(ip=ip,recipe_ms=ms,imgs=len(imgs),kb=n//1024,pt=u.get('prompt_tokens'),ct=u.get('completion_tokens'),usd=usd,name=out['name'],n=len(out['ingredients']),hint=hint[:80])
    self.reply(200,{'recipe':out,'model':RMODEL,'ms':ms,'usd':usd})
  def product_photo(self):
    # тело — JSON {token, images:[dataURL], hint, barcode}; Content-Type text/plain (без preflight)
    ip=(self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[0].strip()
    try: n=int(self.headers.get('Content-Length') or 0)
    except Exception: n=0
    if n>16000000: return self.reply(413,{'error':'too big'})
    try: req=json.loads(self.rfile.read(n) or b'{}')
    except Exception: return self.reply(400,{'error':'bad json'})
    if req.get('token')!=TOKEN: return self.reply(403,{'error':'forbidden'})
    imgs=[u for u in (req.get('images') or []) if isinstance(u,str)][:2]; hint=re.sub(r'\s+',' ',str(req.get('hint') or '')).strip()[:200]
    barcode=re.sub(r'\D','',str(req.get('barcode') or ''))
    if any(not IMGRE.match(u) for u in imgs): return self.reply(400,{'error':'bad image'})
    if not imgs and not hint and not barcode: return self.reply(400,{'error':'empty'})
    if limited(ip) or rlimited(ip): return self.reply(429,{'error':'rate limit'})
    t0=time.time(); usage={}; vis={}; off=None; fill=None; snips=[]
    try:
      if imgs or hint:
        vis,usage=product_ai(imgs,hint,barcode)
      code=barcode or re.sub(r'\D','',str(vis.get('barcode') or ''))
      if code:
        off=off_by_code(code)
        if off and not off_fits(vis,off): off=None
      q=str(vis.get('query') or '').strip() or ' '.join(x for x in (vis.get('brand'),vis.get('name'),vis.get('flavor')) if x).strip() or hint
      if not off:
        found=off_search(q, vis.get('brand'), (str(vis.get('brand') or '')+' '+str(vis.get('flavor') or '')).strip(), vis.get('name'),
                         (str(vis.get('brand') or '')+' '+str(vis.get('name') or '')).strip(), hint, pred=lambda x: off_fits(vis,x))
        off=next((x for x in found if nutr_ok(x.get('kcal100'),x.get('p100'),x.get('f100'),x.get('c100'))), found[0] if found else None)
      label=bool(vis.get('label_visible')) and nutr_ok(vis.get('kcal100'),vis.get('p100'),vis.get('f100'),vis.get('c100'))
      if not label and not (off and nutr_ok(off.get('kcal100'),off.get('p100'),off.get('f100'),off.get('c100'))):
        if q:
          snips=web_snippets(q)
          try:
            fill,u2=product_fill_ai(vis.get('name') or q,vis.get('brand') or '',snips,off)
            # сложить стоимость
            for k in ('cost_in_usd_ticks','prompt_tokens','completion_tokens'):
              if k in (u2 or {}): usage[k]= (usage.get(k) or 0)+(u2.get(k) or 0)
          except Exception as e:
            log(ip=ip,product_fill_err=str(e)[:200])
      out=pclean(vis,code,off,snips,fill)
    except Exception as e:
      log(ip=ip,product_err=str(e)[:200])
      # не оставляем пустую форму: если есть имя/подсказка — типичные значения категории
      vis=vis or ({'name':hint} if hint else {})
      if not (vis.get('name') or hint or barcode):
        return self.reply(502,{'error':'llm failed'})
      try:
        if barcode and not off: off=off_by_code(barcode)
        out=pclean(vis,barcode,off,snips,fill)
      except Exception:
        return self.reply(502,{'error':'llm failed'})
      if not nutr_ok(out.get('kcal100'),out.get('p100'),out.get('f100'),out.get('c100')):
        return self.reply(502,{'error':'llm failed'})
    ms=int((time.time()-t0)*1000); usd=round((usage.get('cost_in_usd_ticks') or 0)/1e10,6)
    log(ip=ip,product_ms=ms,imgs=len(imgs),kb=n//1024,pt=usage.get('prompt_tokens'),ct=usage.get('completion_tokens'),usd=usd,name=out['name'],src=out['source'],code=out.get('barcode') or '',hint=hint[:80],k=out.get('kcal100'),p=out.get('p100'),f=out.get('f100'),c=out.get('c100'),ing=bool(out.get('ingredients')),net=out.get('net_g') or 0,pc=out.get('piece_g') or 0)
    self.reply(200,{'product':out,'model':PMODEL,'ms':ms,'usd':usd})
  def do_GET(self):
    if self.path.split('?')[0]=='/health': return self.reply(200,{'ok':True,'model':MODEL})
    self.reply(404,{'error':'not found'})
  def do_POST(self):
    if self.path.split('?')[0]=='/transcribe': return self.transcribe()
    if self.path.split('?')[0]=='/recipe-photo': return self.recipe_photo()
    if self.path.split('?')[0]=='/product-photo': return self.product_photo()
    if self.path.split('?')[0]!='/parse': return self.reply(404,{'error':'not found'})
    ip=(self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[0].strip()
    try:
      n=int(self.headers.get('Content-Length') or 0)
      if n>4000: return self.reply(413,{'error':'too long'})
      req=json.loads(self.rfile.read(n) or b'{}')
    except Exception: return self.reply(400,{'error':'bad json'})
    if req.get('token')!=TOKEN: return self.reply(403,{'error':'forbidden'})
    if limited(ip): return self.reply(429,{'error':'rate limit'})
    text=re.sub(r'[ \t]+',' ',str(req.get('text',''))).strip()[:600]
    if not text: return self.reply(400,{'error':'empty'})
    try: items,ms,cached=parse_text(text,ip)
    except Exception as e:
      log(ip=ip,err=str(e)[:200]); return self.reply(502,{'error':'llm failed'})
    self.reply(200,{'items':items,'model':MODEL,'ms':ms,'cached':cached})
if __name__=='__main__':
  s=ThreadingHTTPServer(('127.0.0.1',8791),H); s.daemon_threads=True; print('kbju-parse on 127.0.0.1:8791',MODEL,flush=True); s.serve_forever()

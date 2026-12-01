#!/usr/bin/env python3
# tb-kbju-parse — ИИ-разбор фраз дневника КБЖУ (xAI). Отдельный сервис, 127.0.0.1:8791, наружу через Caddy /kbju-api/*.
import json, time, threading, collections, http.client, ssl, os, re, hashlib, sys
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
  def do_GET(self):
    if self.path.split('?')[0]=='/health': return self.reply(200,{'ok':True,'model':MODEL})
    self.reply(404,{'error':'not found'})
  def do_POST(self):
    if self.path.split('?')[0]=='/transcribe': return self.transcribe()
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

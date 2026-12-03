# Проверка /kbju-api/product-photo. python3 tests/product_api.py [img ...]
import sys,json,base64,io,time,urllib.request,re,os
from PIL import Image
AI=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','ai.js')).read()
URL=re.search(r"url:'([^']+)'",AI).group(1).replace('/parse','/product-photo'); TOK=re.search(r"token:'([^']+)'",AI).group(1)
def du(p):
  im=Image.open(p).convert('RGB'); im.thumbnail((1600,1600)); b=io.BytesIO(); im.save(b,'JPEG',quality=85); return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
def call(imgs,hint='',barcode=''):
  body=json.dumps({'token':TOK,'images':[du(p) for p in imgs],'hint':hint,'barcode':barcode}).encode(); t=time.time()
  r=urllib.request.Request(URL,data=body,headers={'Content-Type':'text/plain','Origin':'https://alexautoperfomance-ctrl.github.io'})
  j=json.load(urllib.request.urlopen(r,timeout=120)); j['wall']=round(time.time()-t,1); j['kb']=len(body)//1024; return j
if __name__=='__main__':
  args=sys.argv[1:]; hint=''; barcode=''
  while args and (args[0].startswith('hint=') or args[0].startswith('barcode=')):
    if args[0].startswith('hint='): hint=args.pop(0)[5:]
    else: barcode=args.pop(0)[8:]
  j=call(args,hint,barcode); p=j['product']
  print(f"== {args} hint={hint!r} barcode={barcode!r}")
  print(f"   {p['name']} | бренд={p.get('brand')!r} | вкус={p.get('flavor')!r} | код={p.get('barcode') or '—'}")
  print(f"   {p['kcal100']} ккал / Б {p['p100']} Ж {p['f100']} У {p['c100']} · нетто {p.get('net_g') or '—'} г · 1 шт {p.get('piece_g') or '—'} г")
  print(f"   источник: {p.get('source_label') or p.get('source')} | {p.get('url') or 'без ссылки'}")
  print(f"   aliases: {p.get('aliases')} | note: {p.get('note') or '—'}")
  print(f"   {j['ms']} мс · ${j.get('usd')} · {j['kb']} КБ · {j.get('model')}")

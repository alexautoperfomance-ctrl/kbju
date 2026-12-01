# Проверка /kbju-api/recipe-photo на тестовых фото (как клиент: JPEG ≤1600 px). python3 tests/recipe_api.py [img ...]
import sys,json,base64,io,time,urllib.request,re,os
from PIL import Image
AI=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','ai.js')).read()
URL=re.search(r"url:'([^']+)'",AI).group(1).replace('/parse','/recipe-photo'); TOK=re.search(r"token:'([^']+)'",AI).group(1)
def du(p):
  im=Image.open(p).convert('RGB'); im.thumbnail((1600,1600)); b=io.BytesIO(); im.save(b,'JPEG',quality=85); return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
def call(imgs,hint=''):
  body=json.dumps({'token':TOK,'images':[du(p) for p in imgs],'hint':hint}).encode(); t=time.time()
  r=urllib.request.Request(URL,data=body,headers={'Content-Type':'text/plain','Origin':'https://alexautoperfomance-ctrl.github.io'})
  j=json.load(urllib.request.urlopen(r,timeout=120)); j['wall']=round(time.time()-t,1); j['kb']=len(body)//1024; return j
if __name__=='__main__':
  args=sys.argv[1:]; hint=''
  if args and args[0].startswith('hint='): hint=args.pop(0)[5:]
  j=call(args,hint); r=j['recipe']
  print(f"== {args} hint={hint!r}: {r['name']} [{r['category']}/{r['kind']}/{r['method']}] {r['servings']} порц{'(оценка)' if r['servings_estimated'] else ''} выход {r['yield_g']} · обложка #{r['dish_photo_index']} · {j['ms']} мс · ${j['usd']} · {j['kb']} КБ")
  for i in r['ingredients']: print(f"   {i['name']:<28} {i['amount']:>6} {i['unit']} {'≈' if i['estimated'] else ' '} {i['kcal100']:>5} ккал | «{i['said']}»")
  for s in r['steps']: print('   -',s)
  if r['note']: print('   note:',r['note'])

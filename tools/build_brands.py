# v1.22.3: бренды — товары магазинов (cdata/<store>-NNN.json) с брендом в названии собираются в cdata/br-<slug>.json,
# индекс брендов — cdata/bidx.js (self.BRAND_IDX). Без пересборки исходного снимка: читает уже отгруженные шарды.
# В браузере шард бренда грузится лениво, когда бренд (или «протеиновый»/«high protein») назван во фразе.
import json,glob,re,os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','cdata')+'/'
# s, название, rx алиасов во фразе (после KP.canon), rx товаров (по названию, нижний регистр), слабый (не бренд — только если общая база не нашла), исключить
# молочные бренды (Простоквашино, Домик в деревне, Савушкин, Агуша…) намеренно не здесь: prep() их убирает — молочка считается по общей базе
B=[
 ('ehrmann','Ehrmann',[r'ehrmann',r'hyper',r'эрмигурт',r'grand dessert',r'гранд дес+ерт',r'alpenland',r'альпенланд'],
  r'ehrmann|эрманн?(?=[\s)»",.]|$)|hyper|эрмигурт|grand dessert|гранд дес+ерт|alpenland|альпенланд',0,r'эрманс'),
 ('protein','High Protein',[r'протеин'],r'high protein|протеин|высокобелк|hyper',1,r''),
 ('danone','Danone',[r'danone',r'активиа',r'актимель',r'actimel',r'растишка'],r'danone|данон|активиа|activia|актимель|actimel|растишк',0,r''),
 ('chudo','Чудо',[r'чудо'],r'(^|[\s«"])чудо([\s»",.]|$)',0,r''),
 ('pobeda','Победа',[r'победа вкуса',r'победа',r'charged'],r'победа вкуса|тм победа|charged|чаржед|«победа»',0,r'водка|настойк'),
 ('teos','Teos',[r'teos'],r'teos|теос',0,r''),
 ('epica','Epica',[r'epica'],r'epica|эпика',0,r''),
 ('exponenta','Exponenta',[r'exponenta'],r'exponenta|экспонента',0,r''),
 ('bombbar','BombBar',[r'bombbar'],r'bombbar|бомб+ар',0,r''),
]
rows=[]
for f in sorted(glob.glob(D+'*-0*.json')):
  d=json.load(open(f,encoding='utf8'))
  for r in d.get('rows',[]): rows.append(r)
for f in glob.glob(D+'br-*.json'): os.remove(f)
def key(n): return re.sub(r'\s+',' ',re.sub(r'[«»"().,!]',' ',n.lower().replace('ё','е'))).strip()
idx=[]
for s,name,al,inc,weak,exc in B:
  seen={}; out=[]; pop={}
  sel=[r for r in rows if re.search(inc,r[0].lower().replace('ё','е')) and not (exc and re.search(exc,r[0].lower().replace('ё','е'))) and not r[6]&2]   # только ккал — не берём
  for r in sel: pop[tuple(r[1:6])]=pop.get(tuple(r[1:6]),0)+1   # одинаковая этикетка в разных магазинах — один популярный товар
  for r in sel:
    k=key(r[0])
    if k in seen: continue
    seen[k]=1; out.append(list(r[:7])+[pop[tuple(r[1:6])]])
  fn='br-'+s+'.json'; json.dump({'rows':out},open(D+fn,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
  idx.append({'s':'br-'+s,'n':name,'sh':name,'k':'s','b':1,'w':weak,'f':[fn],'c':len(out),'rx':al})
  print(s,len(out),os.path.getsize(D+fn)//1024,'KB')
open(D+'bidx.js','w',encoding='utf8').write('// Индекс брендов (товары магазинов с брендом в названии). Сгенерировано tools/build_brands.py\nself.BRAND_IDX='+json.dumps(idx,ensure_ascii=False,separators=(',',':'))+';\n')

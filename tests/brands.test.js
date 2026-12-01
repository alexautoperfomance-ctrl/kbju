// node tests/brands.test.js — v1.22.3: бренды (cdata/br-*.json) и латиница: «пудинг hyper high caramel» = пудинг Ehrmann Hyper High Protein карамель 80/10/1.5/6.4
global.self=global; require('../db.js'); const P=require('./chains_node.js'); const AIP=require('../ai.js'); const ix=P.makeIndex(self.FOODS,[]);
let ok=0,bad=0; const as=(c,m)=>{ if(c){ok++;console.log('ok  ',m)}else{bad++;console.log('FAIL',m)} };
const HYP={'карамель':[80,10,1.5,6.4],'ваниль':[80,10,1.5,6.1],'шоколад':[80,10,1.5,6.0]};
const C=[ // фраза, вкус (null — любой Hyper), граммы
 ['пудинг hyper high caramel 200','карамель',200],['Пудинг hyper high caramel 200','карамель',200],['пудинг хайпер карамель','карамель',200],['протеиновый пудинг карамель','карамель',200],
 ['high protein пудинг',null,200],['пудинг эрманн хай протеин',null,200],['пудинг Ehrmann high protein ваниль','ваниль',200],['пудинг hyper vanilla','ваниль',200],['пудинг хайпер ванильный','ваниль',200],
 ['пудинг хай протеин шоколад','шоколад',200],['пудинг hyper chocolate','шоколад',200],['шоколадный протеиновый пудинг','шоколад',200],['пудинг эрманн хай протеин карамельный','карамель',200],
 ['2 пудинга hyper карамель','карамель',400],['пудинг hyper карамель 1 штука','карамель',200],['пудинг гипер протеин ваниль 150 г','ваниль',150]];
for(const [q,fl,g] of C){ const r=P.parse(q,{index:ix,meal:'перекус'}); const x=r[0], f=x&&x.food, v=fl?HYP[fl]:null;
  const good=r.length===1&&f&&/hyper|high protein|гипер/i.test(f.n)&&f.k===80&&f.p===10&&f.f===1.5&&(!v||f.c===v[3])&&(!fl||P.canon(f.n).includes(fl))&&Math.round(x.g)===g;
  as(good,`«${q}» → ${r.map(y=>y.food?y.food.n+' '+Math.round(y.g)+' г '+y.food.k+'/'+y.food.p+'/'+y.food.f+'/'+y.food.c:'—').join(' | ')}`) }
// ИИ-разбор (как на скриншоте: ИИ назвал «Пудинг Hyper High Caramel» и угадал 145 ккал) → товар с этикетки
{ const L=[{name:'Пудинг Hyper High Caramel',amount:200,unit:'g',pcs:null,kcal100:145,p100:3,f100:4.5,c100:22,meal:null,default_portion:false,fixed:'',said:'Пудинг hyper high caramel 200'},
   {name:'Протеиновый пудинг карамельный',amount:150,unit:'g',pcs:1,kcal100:120,p100:8,f100:3,c100:15,meal:null,default_portion:false,fixed:'',said:'протеиновый пудинг карамель одну штуку'},
   {name:'Гречка варёная',amount:200,unit:'g',pcs:null,kcal100:110,p100:4.2,f100:1.1,c100:21.3,meal:null,default_portion:false,fixed:'',said:'гречка 200'}];
  const r=AIP.toItems(P,ix,L,'перекус');
  as(r[0].food.k===80&&r[0].food.c===6.4&&r[0].g===200&&Math.round(r[0].k)===160&&Math.round(r[0].p)===20,`ИИ: «${L[0].name}» → ${r[0].food.n}, ${r[0].g} г = ${Math.round(r[0].k)} ккал, Б ${Math.round(r[0].p)}`);
  as(r[1].food.k===80&&r[1].food.c===6.4&&r[1].g===200,`ИИ: 1 шт протеинового пудинга → ${r[1].food.n} ${r[1].g} г (стаканчик)`);
  as(r[2].food.n==='гречка варёная'||/гречк/.test(r[2].food.n),`ИИ: без бренда — как раньше: ${r[2].food.n}`) }
// другие бренды и общая база не сломаны
const R=[['чудо йогурт клубника',/чудо/i,/йогурт/i],['danone йогурт',/danone|данон/i,/йогурт/i],['активиа йогурт',/активиа/i,/йогурт/i],['растишка',/растишк/i,null],
 ['charged победа вкуса молочный',/charged|чаржед/i,/молочн/i],['шоколад победа вкуса горький',/победа/i,/горьк/i],['экспонента скир',/экспонента|exponenta/i,/скир/i],
 ['бомббар батончик',/bombbar|бомб+ар/i,/батончик/i],['теос коктейль ваниль',/теос|teos/i,/ванил/i]];
for(const [q,b,t] of R){ const r=P.parse(q,{index:ix,meal:'обед'}), f=r[0]&&r[0].food; as(r.length===1&&f&&b.test(f.n)&&(!t||t.test(f.n))&&f.k>0&&f.p!=null,`«${q}» → ${f?f.n+' '+f.k+'/'+f.p+'/'+f.f+'/'+f.c:'—'}`) }
const G=[['протеиновый батончик','протеиновый батончик'],['протеиновый коктейль','протеиновый коктейль'],['йогурт','йогурт'],['пудинг','пудинг молочный ванильный'],['шоколад молочный','шоколад молочный'],['творог 5%',null],['кефир','кефир'],['простоквашино кефир','кефир'],['савушкин творог','творог']];
for(const [q,n] of G){ const r=P.parse(q,{index:ix,meal:'обед'}), f=r[0]&&r[0].food; as(f&&f.src!=='chain'&&(!n||f.n===n),`без бренда — общая база: «${q}» → ${f&&f.n}`) }
{ const r=P.parse('гречка 200, пудинг hyper карамель и кофе',{index:ix,meal:'обед'}); as(r.length===3&&r[1].food.k===80&&r[0].food.src!=='chain'&&r[2].food.src!=='chain',`смешанная фраза: ${r.map(x=>x.food.n).join(' | ')}`) }
as(P.chainNeeds('пудинг хайпер карамель').map(m=>m.s).join()==='',`в node всё загружено`);
console.log(`\n${ok+bad} checks, ${bad} failed`); process.exit(bad?1:0)

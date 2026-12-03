// Разбор русской речи/текста о еде → продукты, количества, приёмы пищи. Общий для голоса и клавиатуры.
(function(G){
'use strict';
const ONES={ноль:0,один:1,одна:1,одно:1,одну:1,одного:1,одной:1,раз:1,два:2,две:2,двух:2,три:3,трех:3,четыре:4,четырех:4,пять:5,пяти:5,шесть:6,шести:6,семь:7,семи:7,восемь:8,восьми:8,девять:9,девяти:9,
 десять:10,десяти:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,семнадцать:17,восемнадцать:18,девятнадцать:19,
 двадцать:20,двадцати:20,тридцать:30,тридцати:30,сорок:40,сорока:40,пятьдесят:50,пятидесяти:50,шестьдесят:60,семьдесят:70,восемьдесят:80,девяносто:90,
 сто:100,ста:100,двести:200,двухсот:200,триста:300,трехсот:300,четыреста:400,четырехсот:400,пятьсот:500,пятисот:500,шестьсот:600,семьсот:700,восемьсот:800,девятьсот:900,
 тысяча:1000,тысячу:1000,тысячи:1000,полтора:1.5,полторы:1.5,полутора:1.5,половина:.5,половину:.5,половинка:.5,половинку:.5,половинки:.5,пол:.5,
 пара:2,пару:2,парочку:2,парочка:2,пары:2,четверть:.25,треть:.33,несколько:2,пяток:5,десяток:10,дюжина:12};
const MEALS=[[/^(завтрак\S*|позавтракал\S*|утр(ом|о))$/,'завтрак'],[/^(обед\S*|пообедал\S*|ланч\S*|днем)$/,'обед'],[/^(ужин\S*|поужинал\S*|вечер(ом)?)$/,'ужин'],[/^(перекус\S*|перекусил\S*|полдник\S*|второй\s?завтрак)$/,'перекус']];
// единицы: [регэксп, тип, граммы]
const UTYPO=/^(гп|грм|грам|грамов|гм|гра|грма|грмм|мд|мили|милли|млл|милилитр\S*)$/;
const UNITS=[[/^(г|гр|грамм\S*|граммов|гп|грм|грам|грамов|гм|гра|грма|грмм)$/,'g',1],[/^(кг|кило|килограмм\S*)$/,'g',1000],[/^(мл|миллилитр\S*|мд|мили|милли|млл|милилитр\S*)$/,'g',1],[/^(л|литр\S*|литра)$/,'g',1000],
 [/^(шт|штук\S*|штуч\S*)$/,'pc'],[/^стакан\S*$/,'g',250],[/^(кружк\S*|кружек|кружечк\S*)$/,'g',300],[/^(чашк\S*|чашек|чашечк\S*)$/,'g',200],
 [/^(ложк\S*|ложек|ложечк\S*|ложечек)$/,'spoon'],[/^порци\S*$/,'po'],[/^(тарелк\S*|тарелок|тарелочк\S*|миск\S*|мисок)$/,'g',300],
 [/^(кус|кусок|куска|куски|кусков|кусочек|кусочка|кусочков|кусочки)$/,'pcs'],[/^(ломтик\S*|ломт\S*|слайс\S*)$/,'slice'],
 [/^(банк\S*|банок|баночк\S*)$/,'can'],[/^(бутылк\S*|бутылок|бутылочк\S*)$/,'g',500],[/^(пачк\S*|пачек|упаковк\S*|упаковок|пакет\S*)$/,'pack'],
 [/^(горст\S*)$/,'g',30],[/^(щепот\S*)$/,'g',1],[/^(зубчик\S*|зубчиков)$/,'g',5],[/^половник\S*$/,'g',100],[/^плитк\S*$/,'g',100],
 [/^(бокал\S*|фужер\S*)$/,'g',150],[/^(рюмк\S*|рюмок|стопк\S*|стопок)$/,'g',50],[/^шот\S*$/,'g',40],[/^(ковш\S*)$/,'g',250],[/^(батон|батона|батоны|батонов|батоном)$/,'g',400],[/^(буханк\S*)$/,'g',600]];
const SIZE={большой:1.4,большая:1.4,большое:1.4,большую:1.4,большие:1.4,больших:1.4,огромный:1.7,огромная:1.7,огромную:1.7,маленький:.7,маленькая:.7,маленькое:.7,маленькую:.7,маленьких:.7,небольшой:.75,небольшая:.75,небольшую:.75,средний:1,средняя:1,среднюю:1,полный:1,полную:1};
const FILLER=new Set('я мы съел съела съели поел поела поели скушал скушала покушал покушала ел ела пил пила выпил выпила выпили сегодня был была были было потом затем еще также а ну вот так типа примерно около где-то где то еще и ещё плюс кроме того сначала после это у меня мне взял взяла заказал заказала купил купила купили брал брала приготовил приготовила сделал сделала перекусил'.split(' '));
const MEAS=/^(гп|грм|грамов|гм|гра|грма|грмм|мд|мили|милли|млл|милилитр\S*|г|гр|грам|грамм\S*|граммов|кг|кило|килограмм\S*|мл|миллилитр\S*|л|литр\S*)$/;
const STOP=new Set('и с со в во на по из для к ко от до за под при о об а же'.split(' '));
const SPOON_TSP=/^(чайн\S*|ч)$/, SPOON_TBSP=/^(столов\S*|ст)$/;
const IRR={мой:'мой',моя:'мой',мое:'мой',мои:'мой',моего:'мой',моей:'мой',мою:'мой',моих:'мой',моим:'мой',моему:'мой',яиц:'яйц',яичк:'яйц',яичка:'яйц',яички:'яйц',чая:'чай',чаю:'чай',чаем:'чай',чаек:'чай',чайку:'чай',чайка:'чай',щей:'щи',щами:'щи',огурчик:'огурц',огурчика:'огурц',огурчики:'огурц',огурец:'огурц',
 помидорк:'помидор',помидорку:'помидор',помидорки:'помидор',яблочко:'яблок',яблочка:'яблок',яблочки:'яблок',морковку:'морков',морковка:'морков',морковки:'морков',морковь:'морков',моркови:'морков',хлебушек:'хлеб',хлебушка:'хлеб',
 супчик:'суп',супчика:'суп',кофеек:'коф',кофейку:'коф',кофейка:'коф',кофе:'коф',картошечку:'картошк',картошечки:'картошк',пюрешка:'пюр',пюрешку:'пюр',пюре:'пюр',салатик:'салат',салатика:'салат',
 кашу:'каш',каши:'каш',кашка:'каш',кашки:'каш',кашку:'каш',творожок:'творог',творожка:'творог',сырок:'сырок',сырка:'сырок',сырочек:'сырок',котлеток:'котлет',котлетку:'котлет',курочку:'куриц',курочка:'куриц',курочки:'куриц',
 пельмешки:'пельмен',пельмешек:'пельмен',шаверму:'шаверм',шаурму:'шаурм',овсянку:'овсянк',гречу:'греч',гречу:'греч',лук:'лук',лука:'лук',луком:'лук',мясо:'мяс',мяса:'мяс',мясом:'мяс',рыбу:'рыб',рыбы:'рыб',рыбой:'рыб',
 сала:'сал',салом:'сал',сало:'сал',масло:'масл',масла:'масл',маслом:'масл',маслица:'масл',сахара:'сахар',сахаром:'сахар',сахарку:'сахар',меду:'мед',медку:'мед',медом:'мед',молочка:'молок',молочком:'молок',кефирчик:'кефир',кефирчика:'кефир'};
const ENDS=['иями','ями','ами','ией','иям','ием','иях','ого','его','ому','ему','ыми','ими','ая','яя','ое','ее','ые','ие','ый','ий','ой','ей','ую','юю','ом','ем','ам','ям','ах','ях','ов','ев','ью','ы','и','а','я','у','ю','е','о','ь','й'];
function stem(w){ if(IRR[w])return IRR[w]; if(/\d/.test(w)||w.length<=3)return w;
  for(const e of ENDS) if(w.endsWith(e)&&w.length-e.length>=3){w=w.slice(0,-e.length);break}
  w=w.replace(/(е|о)чк$/,'к'); return IRR[w]||w }
function norm(s){ return (' '+String(s).toLowerCase().replace(/ё/g,'е')+' ')
  .replace(/(\d)\s*(g|gr)(?=[\s.,;]|$)/g,'$1 г').replace(/(\d)\s*ml(?=[\s.,;]|$)/g,'$1 мл').replace(/(\d)\s*l(?=[\s.,;]|$)/g,'$1 л')
  .replace(/(\d\s*(?:г|гр|грам|кг|мл|л|шт|ст|ч))\.(?=[\s,;]|$)/g,'$1 ').replace(/([а-яa-z]{3,})\.(?=\s|$)/g,'$1 , ')
  .replace(/(^|\s)пол-(?=[а-я])/g,'$1пол ').replace(/(^|\s)пол\s*-\s*литр/g,'$1пол литр').replace(/(^|\s)кока-кол/g,'$1кока кол').replace(/(^|\s)(добр\S*)-кол/g,'$1$2 кол')
  .replace(/(?:диаметр\S*\s+|круг\S*\s+)?(\d{2})\s*(?:см|сантиметр\S*)(?=[\s.,;]|$)/g,' диам$1 ').replace(/(?:на\s+)?тонк\S*\s+тест\S*/g,' тонкоетесто ').replace(/(?:на\s+)?(?:традиционн\S*|пышн\S*|толст\S*)\s+тест\S*/g,' ').replace(/(\s)круг(?=\s)/g,'$1').replace(/макаронс\S*/g,'макаруны').replace(/(^|\s)(4|четыр\S*)\s+сыр\S*/g,(m,a,o,i,str)=>!/^\d/.test(o)||/пицц|додо|денс|доминос|dodo|domino/.test(str)?a+'четыресыра':m).replace(/(трайфл\S*|трифл\S*)\s+в\s+стаканчик\S*/g,'$1').replace(/(^|\s)0\s*,\s+(\d)/g,'$10.$2').replace(/(\d)[,.](\d)/g,'$1.$2').replace(/(\d)\s*(процент\S*|%)/g,'$1% ')
  .replace(/(\d)(г|гр|кг|мл|л|шт)(?=[\s.,;]|$)/g,'$1 $2').replace(/(\d)(гп|грм|грам|грамм|граммов|грамов|гм|кр|мд|мили|милли|млл)(?=[\s.,;]|$)/g,'$1 $2')
  .replace(/(\s)пол(?=(бутылк|упаковк|стакан|тарелк|порци|литр|кило|банк|ложк|кружк|чашк|пачк|плитк|батон|буханк|кусочк|кусок|куска|банан|яблок|апельсин|авокадо|огурц|помидор|грейпфрут|лимон|пицц|лепешк|лаваш|булк|багет|шаурм|шаверм|пачк))/g,'$1пол ')
  .replace(/[«»"!?()]/g,' ').replace(/ - /g,' ').replace(/\s+/g,' ').replace(LATRX,(m,a,w)=>a+latW(w)) }
// v1.22.3: латинские слова вкусов/продуктов → русские («caramel» = «карамель»)
const LATRX=/(^|\s)(caramel\w*|karamel\w*|vanil\w*|vanill\w*|chocolat\w*|chokolat\w*|choco|strawberr\w*|banana\w*|pudding\w*|yog(?:h)?urt\w*|cherry|coconut|pistachio\w*)(?=\s|$)/g;
function latW(w){ return /^(car|kar)/.test(w)?'карамель':/^van/.test(w)?'ваниль':/^cho/.test(w)?'шоколад':/^str/.test(w)?'клубника':/^ban/.test(w)?'банан':/^pud/.test(w)?'пудинг':/^yog/.test(w)?'йогурт':/^che/.test(w)?'вишня':/^coc/.test(w)?'кокос':'фисташка' }
function tokens(s){ return (norm(s).match(/[a-zа-я0-9.%-]+/g)||[]).map(t=>t.replace(/^-+|-+$/g,'')).filter(Boolean) }
function numVal(t){ if(/^0\d+$/.test(t))return parseFloat('0.'+t.slice(1)); /* «033» = 0,33 */ if(/^\d+(\.\d+)?$/.test(t))return parseFloat(t); return t in ONES?ONES[t]:null }
// склеивает "двести пятьдесят", "два с половиной", "полтора"
function readNum(ts,i){ let v=numVal(ts[i]); if(v===null||/%$/.test(ts[i]))return null; let j=i+1;
  if(v===0&&(ts[i]==='ноль'||ts[i]==='0')){ let k=i+1; if(/^целы/.test(ts[k]||''))k++; const r=ts[k]!=null&&!/^0/.test(ts[k])?readNum(ts,k):null; // «ноль тридцать три» = 0,33; «ноль пять» = 0,5
    if(r&&r.v>=1&&r.v<100&&Number.isInteger(r.v)){ let jj=r.j; const w=ts[jj]||''; if(/^(десят|сот|тысячн)/.test(w))jj++; return {v:/^сот/.test(w)||r.v>=10?r.v/100:r.v/10,j:jj} } }
  if(v>=1&&v<1000&&Number.isInteger(v)) while(j<ts.length){const n=numVal(ts[j]); if(n!==null&&n<v&&!/%/.test(ts[j])&&!(v<20)){v+=n;j++}else break}
  if(ts[j]==='тысяч'||ts[j]==='тысячи'){v*=1000;j++} else if(/^сот(ня|ни|ню|ен)$/.test(ts[j]||'')){v*=100;j++}
  if(ts[j]==='с'&&/^половин/.test(ts[j+1]||'')){v+=.5;j+=2}
  return {v,j} }
function unitOf(t){ for(const u of UNITS) if(u[0].test(t)) return u; return null }
// ---------- индекс продуктов ----------
function makeIndex(foods,recipes){ const list=[]; const add=(f,isR)=>{ const names=[f.n].concat(f.s||[]);
   list.push({f,r:!!isR,ns:names.map(n=>{const w=tokens(n).filter(t=>!STOP.has(t)); const a=w.map(stem); a.raw=w; return a})}) };
  (foods||[]).forEach(f=>add(f,false)); (recipes||[]).forEach(f=>add(f,true)); return list }
function lev(a,b,max){ if(Math.abs(a.length-b.length)>max)return max+1; let p=[];for(let j=0;j<=b.length;j++)p[j]=j;
  for(let i=1;i<=a.length;i++){ const c=[i]; let mn=i; for(let j=1;j<=b.length;j++){ c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); if(c[j]<mn)mn=c[j] }
    if(mn>max)return max+1; p=c } return p[b.length] }
// похожесть основ: 1 — точно/префикс, 0.6–0.8 — опечатка (редакционное расстояние), 0 — нет
function sim(a,b){ if(a===b)return 1; a=a.replace(/й/g,'и'); b=b.replace(/й/g,'и'); if(a===b)return .95; { const va=x=>x.replace(/о/g,'а').replace(/[еэ]/g,'и').replace(/я/g,'а').replace(/ю/g,'у'); if(a.length>=4&&va(a)===va(b))return .89 } /* безударные гласные: «малак»=«молок» */ const m=Math.min(a.length,b.length); if(/\d/.test(a+b))return 0;
  if(m>=4&&(a.startsWith(b)||b.startsWith(a)))return a.length-b.length>=2?.85:1; let k=0; while(k<m&&a[k]===b[k])k++; if(m>=4&&k>=4&&k>=m*.75)return .88;
  if(a[0]!==b[0]||m<3)return 0; if(m<=4)return lev(a,b,1)<=1&&(a.length===b.length||(m===4&&a.slice(0,3)===b.slice(0,3)))?.65:0; const L=Math.max(a.length,b.length);
  // обрезанные окончания: сравниваем и с началом длинного слова
  const d=Math.min(lev(a,b,2),a.length<b.length?lev(a,b.slice(0,a.length),1)+.5:9);
  if(d<=1&&L>=5)return .8-(d>=1?(d-1)*.4:0); if(d<=1.5&&m>=5)return .7; if(d<=2&&m>=7&&k>=2)return .6; return 0 }
function same(a,b){ return sim(a,b)>=.88 }
function scoreName(q,n){ let mq=0,fz=0,used=new Set(); q.forEach((t,qi)=>{ let bi=-1,bs=0; n.forEach((x,ii)=>{ if(used.has(ii))return; let v=sim(t,x); if(v<.9&&q.raw&&n.raw){ const w=sim(q.raw[qi],n.raw[ii]); if(w>v)v=Math.min(w,.8) } if(v>.6&&q.raw&&n.raw&&q.raw[qi].length<=4&&n.raw[ii]&&n.raw[ii].length-q.raw[qi].length>=2&&n.raw[ii].startsWith(q.raw[qi]))v=.6; if(v>bs){bs=v;bi=ii} });
   if(bi>=0){mq+=bs;used.add(bi);if(bs<.9)fz++; if(q.raw&&n.raw&&q.raw[qi]&&q.raw[qi].length>=4&&n.raw[bi]){ const e=w=>w.replace(/(ой|ом|а|я|ы|и|у|ю|е)$/,''); if(q.raw[qi]===n.raw[bi]||e(q.raw[qi])===e(n.raw[bi]))mq+=.1 }} });
  if(!mq)return {s:-1,fz:0}; const extra=n.length-used.size; return {s:mq*10-extra*3.2-(q.length-used.size)*6+(sim(q[0],n[0])>=.9?1.5:0),fz,all:used.size===q.length} }
function search(index,text,lim){
  function run(qstr){ const qw=tokens(String(qstr)).filter(t=>!STOP.has(t)&&!FILLER.has(t)&&!SIZE[t]&&!(t in ONES)), q=qw.map(stem); q.raw=qw; if(!q.length)return {q,out:[]};
    const out=[]; for(const it of index){ let b=-1e9,fz=0,al=false; it.ns.forEach((n,ni)=>{const r=scoreName(q,n),s=r.s+(ni===0?.3:0); if(s>b){b=s;fz=r.fz;al=r.all}})
     if(b>0&&it.f.src==='offru'&&fz)continue;
     if(b>0){ if(it.r)b+=1; if(it.f.src==='derived')b-=.6; if(it.f.src==='off'||it.f.src==='offru')b-=.3; if(it.f.used)b+=Math.min(1.5,it.f.used*.3); if(it.f.own)b+=2.6; out.push({it,b,fz,al}) } }
    return {q,out} }
  const raw=String(text||''), bez=raw.match(/без\s+\S+/ig)||[];
  // «без сахара» обычно исключение; «яйцо без желтка» — часть названия. Если в базе есть продукт с «без …», не вырезаем.
  let pack=run(raw), q=pack.q, out=pack.out;
  if(bez.length){ const stripped=raw.replace(/без\s+\S+/gi,' '), lo=s=>String(s||'').toLowerCase().replace(/ё/g,'е');
    const needles=bez.map(s=>lo(s));
    const restTok=tokens(stripped).filter(t=>!STOP.has(t)&&!FILLER.has(t)&&!SIZE[t]&&!(t in ONES));
    const hit=out.filter(x=>{
      if(!needles.some(w=>lo(x.it.f.n).includes(w))) return false;
      if(!restTok.length) return true;
      const blob=lo(x.it.f.n)+' '+(x.it.f.s||[]).map(lo).join(' ');
      return restTok.every(t=>blob.includes(lo(t))||blob.includes(stem(t)));
    });
    if(hit.length) out=hit;
    else { pack=run(stripped); q=pack.q; out=pack.out } }
  const qs=raw.toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim(), ex=x=>x.it.f&&x.it.f.n===qs?1:0; out.sort((a,b)=>b.b-a.b||ex(b)-ex(a)); return out.slice(0,lim||8).map(x=>({food:x.it.f,recipe:x.it.r,score:x.b,fz:x.fz,all:x.al,full:!x.fz&&x.b>=q.length*10-1})) }
// ---------- разбор ----------
function defaultMeal(d){ const h=(d||new Date()).getHours(); return h>=4&&h<11?'завтрак':h<16&&h>=11?'обед':h>=16&&h<18?'перекус':h>=18&&h<23?'ужин':'перекус' }
function grams(food,num,unit,size,tsp,after){ const pc=food&&food.pc, po=food&&food.po; let n=num==null?null:num, g;
  if(after&&unit&&n!=null&&unit[1]!=='spoon'){ if(n%1!==0&&n<=2.5&&/^(can|pack|g|po)$/.test(unit[1]))return Math.round(n*1000); if(n>=20)return Math.round(n) } // «банка 0,33» = 330 мл, «порция 277» = 277 г
  if(!unit&&n!=null&&n<=2&&n%1!==0&&food&&(/drink/.test(food.cat||'')||/пив|кол|лимонад|сок|вод|квас|энергетик|сидр|чай|морс|лимонад/.test(food.n.toLowerCase())||food.ml)) return Math.round(n*1000); // «пиво 0,5» = 0,5 л
  if(!unit){ if(n==null) g=pc&&pc<=300&&!food.pl?pc:(po||pc||100); else if(n>=20) g=n; else g=n*(pc||po||100) }
  else if(unit[1]==='g'&&unit[2]===1000&&n!=null&&n>=10) g=n>=100?n:n*10; // «33 литра»/«270 кг» в дневнике — это 0,33 л / 270 г (диктовка потеряла запятую)
  else if(unit[1]==='g') g=(n==null?1:n)*unit[2];
  else if(unit[1]==='pc'||unit[1]==='pcs') g=(n==null?1:n)*(pc||(unit[1]==='pcs'?Math.min(po||80,120):po)||100);
  else if(unit[1]==='slice') g=(n==null?1:n)*(pc&&pc<=40?pc:20);
  else if(unit[1]==='po') g=(n==null?1:n)*(po||pc||250);
  else if(unit[1]==='spoon') g=(n==null?1:n)*(tsp?5:15)*(food&&/мед|сметан|варень|джем|арахисов|нутелл|паст/.test(food.n)?1.4:food&&/^(сахар|соль|мук)|какао/.test(food.n)?.8:1);
  else if(unit[1]==='can') g=(n==null?1:n)*(food&&/drink|напит/.test(food.cat||'')||food&&/пив|кол|лимонад|энергетик|сок/.test(food.n)?330:food&&/кукуруз|горош|фасол/.test(food.n)?340:185);
  else if(unit[1]==='pack') g=(n==null?1:n)*(pc&&pc>=40?pc:food&&/чипс|сухарик|кириешк/.test(food.n)?100:200);
  return Math.max(1,Math.round(g*(size||1))) }
function nutr(food,g){ const m=g/100; return {k:Math.round(food.k*m),p:Math.round(food.p*m*10)/10,f:Math.round(food.f*m*10)/10,c:Math.round(food.c*m*10)/10} }
function splitMeals(ts,def){ const segs=[]; let cur={meal:def,ts:[]};
  for(let i=0;i<ts.length;i++){ const t=ts[i]; let m=null; for(const [re,name] of MEALS) if(re.test(t)){m=name;break}
   if(t==='второй'&&/^завтрак/.test(ts[i+1]||'')){m='перекус';i++}
   if(t==='на'&&ts[i+1]==='ночь'){m='ужин';i++}
   if(m){ while(cur.ts.length&&/^(на|в|во|за|к|а|и|потом|затем|ещё|еще|был|была|было|был|сегодня)$/.test(cur.ts[cur.ts.length-1]))cur.ts.pop();
     if(cur.ts.length)segs.push(cur); cur={meal:m,ts:[]}; while(/^(у|меня|был|была|было|были|я|съел|съела|ел|ела)$/.test(ts[i+1]||''))i++; continue }
   cur.ts.push(t) }
  if(cur.ts.length)segs.push(cur); return segs }
function splitItems(ts){ const out=[]; let cur=[];
  const SEP=/^(и|плюс|да|потом|затем|еще|ещё|также|а|ну|после|сверху|вприкуску|заел|заела|запил|запила)$/;
  for(const t of ts){ if(t===','||t===';'||SEP.test(t)){ if(cur.length)out.push(cur); cur=[]; continue } cur.push(t) }
  if(cur.length)out.push(cur); return out }
const WHOLE=/^(кожур|кожиц|шкурк|скорлуп|целиком|целый|целая|целое|целые|целую|целой|неочищ|нечищ)/;
function parseChunk(index,ts){ // одна позиция: количество + продукт
  ts=ts.filter(t=>!FILLER.has(t)); let whole=false; ts=ts.filter((t,i)=>{ if(WHOLE.test(t)){whole=true;return false} if(/^(с|со|в)$/.test(t)&&WHOLE.test(ts[i+1]||''))return false; return true }); let num=null,unit=null,size=1,tsp=false,food=[];
  let diam=null,thin=false,numAt=-1,unitAt=-1,mult=null,meas=false,nomv=false; const fix=[];
  for(let i=0;i<ts.length;i++){ const t=ts[i];
    { const dm=/^диам(\d+)$/.exec(t); if(dm){diam=+dm[1];continue} if(t==='тонкоетесто'){thin=true;continue} }
    if(SIZE[t]){size*=SIZE[t];continue}
    if(SPOON_TSP.test(t)&&unitOf(ts[i+1]||'')&&unitOf(ts[i+1])[1]==='spoon'){tsp=true;continue}
    if(SPOON_TBSP.test(t)&&unitOf(ts[i+1]||'')){continue}
    if(num===null&&!/%$/.test(t)&&!/^(из|от)$/.test(ts[i-1]||'')){ const r=readNum(ts,i); if(r&&!/%$/.test(ts[r.j]||'')){ num=r.v; numAt=i; i=r.j-1; continue } }
    // второе число после тары: «2 порции по 150 г», «2 банки по 0,33»
    if(num!==null&&mult===null&&unit&&!meas&&unitAt>numAt&&!/%$/.test(t)){ const r=readNum(ts,i); if(r&&!/%$/.test(ts[r.j]||'')&&(MEAS.test(ts[r.j]||'')||(r.v%1!==0&&r.v<=2.5)||r.v>=20)){ mult=num; num=r.v; numAt=i; i=r.j-1; continue } }
    let u=unitOf(t); if(!u&&t==='кр'&&num!==null&&numAt===i-1)u=UNITS[0]; if(u&&(UTYPO.test(t)||t==='кр'))fix.push(t+'→'+(u[2]===1&&/^(мд|мил|млл)/.test(t)?'мл':'г'));
    if(u&&unit){ u=(MEAS.test(t)&&!meas)?u:null } // «порция гречки 277 грамм» — граммы важнее порции
    if(u){ if(!(u[1]==='g'&&u[2]===1000&&t==='л'&&num===null&&food.length)) {unit=u; unitAt=i; if(MEAS.test(t))meas=true; if(numAt>=0&&i-numAt<=3&&num%1!==0&&num<=2.5&&NOMC.test(t))nomv=true; if(/^чайн/.test(ts[i-1]||''))tsp=true; continue} }
    food.push(t) }
  if(num==null&&unit&&unit[1]==='g'&&/^(грамм|гр|г)/.test('')){}
  if(mult!=null&&num!=null)num=Math.round(num*mult*1000)/1000;
  const after=num!=null&&unitAt>=0&&(numAt>unitAt||nomv)&&!meas; // «0,33 банка» (им. п.) = 330 мл; «0,5 банки» = полбанки // число после тары: «банка 0,33», «порция 277»
  const text=food.join(' ').trim(); return {num,unit,size,tsp,text,whole,diam,thin,after,fix} }
function edibleWord(f){ return f&&f.cat==='nut'?'ядра':f&&/яйц/.test(f.n)?'без скорлупы':f&&/fish|meat/.test(f.cat||'')?'без костей':'мякоти' }
// ---------- сети (меню с официальных сайтов; индекс cdata/idx.js, данные cdata/*.json грузятся лениво) ----------
const PRE='(^|\\s)(?:(?:из|в|во|от)\\s+)?';
// сети/магазины: алиасы из cdata/idx.js (G.CHAIN_IDX), данные подгружаются лениво в G.CHAINS
const esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
let CRX=null, CRX_SRC=null;
function chainRx(){ const I=G.CHAIN_IDX||[]; if(CRX&&CRX_SRC===I)return CRX; const L=[];
  I.forEach(m=>(m.a||[]).forEach(([a,amb])=>{ const w=a.split(' ').map(esc); const last=w.length-1; if(/[а-я]{4,}$/.test(a))w[last]=w[last].replace(/[аяоеиыуюйь]$/,'')+'[а-я]{0,3}';
    const body=w.join('[\\s-]+'); const re=amb?new RegExp('(^|\\s)(?:(?:в|во|из|от)\\s+|(?:кафе|ресторан\\S*|магазин\\S*|сет\\S*)\\s+)'+body+'(?:\\s+пицц\\S*)?(?=[\\s,;.]|$)'):new RegExp(PRE+body+'(?:\\s+пицц\\S*)?(?=[\\s,;.]|$)'); L.push([a.length+(amb?0:.5),m,re]) }));
  L.sort((x,y)=>y[0]-x[0]); CRX_SRC=I; return CRX=L }
function chainDetect(t){ for(const [,m,re] of chainRx()){ const x=re.exec(t); if(x)return {slug:m.s,meta:m,i:x.index,len:x[0].length,rest:t.slice(0,x.index)+(x[1]||'')+' '+t.slice(x.index+x[0].length)} } return null }
function chainIn(text){ return !!chainDetect(norm(text)) }
function chainLoaded(slug){ return (G.CHAINS||[]).some(c=>c.slug===slug) }
function chainAll(t){ const out=[]; let rest=t; for(let k=0;k<4;k++){ const d=chainDetect(rest); if(!d)break; out.push(d); rest=d.rest } return out }
function chainNeeds(text){ const seen={}; return chainAll(norm(text)).map(d=>d.meta).concat(brandsIn(text)).filter(m=>!chainLoaded(m.s)&&!seen[m.s]&&(seen[m.s]=1)) }
function chainNeed(text){ return chainNeeds(text)[0]||null }
// данные: сеть — {slug,name,short,items}; магазин — шарды {rows:[[name,k,p,f,c,g,fl]]} (fl: 1 мл, 2 только ккал)
function chainAdd(meta,parts){ G.CHAINS=G.CHAINS||[]; if(chainLoaded(meta.s))return; let C;
  if(meta.k==='s'){ const items=[]; parts.forEach(pt=>pt.rows.forEach(r=>{ const v={l:'',k:r[1]}; if(r[6]&2)v.est=1; else {v.p=r[2];v.f=r[3];v.c=r[4]} if(r[5])v.g=r[5]; if(r[6]&1)v.ml=1; if(r[7]>1)v.pop=r[7]; items.push({n:r[0],cat:'',u:'',v:[v]}) }));
    C={slug:meta.s,name:meta.n,short:meta.sh,store:true,items}; if(meta.b)C.brand=1 } else C=parts[0];
  G.CHAINS.push(C); delete CIDX[meta.s] }
// ---------- v1.22.3: бренды (cdata/bidx.js → G.BRAND_IDX, шарды cdata/br-*.json, лениво) ----------
// канон: «хай протеин» = «high protein» = «высокое содержание белка» = протеин; «хайпер» = hyper; «эрманн» = ehrmann; вкусы — одним словом
function canon(t){ return (' '+String(t).toLowerCase().replace(/ё/g,'е').replace(/[«»"()\/,;.!?]/g,' ')+' ').replace(/\s+/g,'  ')
  .replace(/\s(?:high|хай)[\s-]*(?:protein|протеин)\S*|\sхайпротеин\S*/g,' протеин ').replace(/\s(?:с\s+)?высок\S*\s+содержани\S*\s+белк\S*/g,' протеин ')
  .replace(/\s(?:высоко)?(?:протеинов|белков)\S*|\sпротеин\S*|\sprotein\S*/g,' протеин ').replace(/\s(?:high|хай)(?=\s)/g,' протеин ')
  .replace(/\s(?:хайпер|хупер|гипер|сверх|hyper)(?=\s)/g,' hyper ').replace(/\s(?:ehrmann?|эрманн?|эрмана|эрманна|эрманну)(?=\s)/g,' ehrmann ')
  .replace(/\s(?:caramel|karamel|карамел)\S*/g,' карамель ').replace(/\s(?:vanil|ванил)\S*/g,' ваниль ').replace(/\s(?:chocolat|chokolat|choco|шоколад)\S*/g,' шоколад ')
  .replace(/\s(?:strawberr|клубни)\S*/g,' клубника ').replace(/\s(?:banan|банан)\S*/g,' банан ').replace(/\s(?:pudding|пудинг)\S*/g,' пудинг ').replace(/\s(?:yog(?:h)?urt|йогурт)\S*/g,' йогурт ')
  .replace(/\s(?:danone|данон)\S*/g,' danone ').replace(/\s(?:activia|активиа|активия)\S*/g,' активиа ').replace(/\s(?:actimel|актимел)\S*/g,' актимель ').replace(/\s(?:charged|чаржед|чарджед)\S*/g,' charged ')
  .replace(/\s(?:teos|теос)(?=\s)/g,' teos ').replace(/\s(?:epica|эпика|эпик)(?=\s)/g,' epica ').replace(/\s(?:exponenta|экспонент)\S*/g,' exponenta ').replace(/\s(?:bombbar|бомб+ар)\S*/g,' bombbar ')
  .replace(/\s+/g,' ') }
let BRX=null, BRX_SRC=null;
function brandRx(){ const I=G.BRAND_IDX||[]; if(BRX&&BRX_SRC===I)return BRX; BRX_SRC=I; return BRX=I.map(m=>[m,new RegExp('\\s(?:'+m.rx.join('|')+')(?=\\s)'),new RegExp('(^|\\s)(?:'+m.rx.join('|')+')(?=\\s|$)','g')]) }
function brandsIn(text){ const t=canon(text); return brandRx().filter(([m,re])=>re.test(t)).map(x=>x[0]) }
let BMODW=null; // вкус не назван — все вкусы равны, решает популярность
const BUNIT=/^(г|гр|грамм\S*|кг|мл|л|шт|штук\S*|порци\S*|стаканчик\S*|баночк\S*|упаковк\S*|пачк\S*|бутылк\S*)$/;
// товар бренда: все слова запроса (кроме самого бренда) есть в названии; бренд/линейка в названии — бонус; несказанные вкусы — штраф
function brandMatch(text,base){ const ms=brandsIn(text).filter(m=>chainLoaded(m.s)); if(!ms.length)return null; let best=null;
  const bOK=base&&base.full&&base.all&&base.food&&base.food.src!=='offru'&&!base.fz, bN=bOK?canon([base.food.n].concat(base.food.s||[]).join(' ')):'';
  for(const m of ms){ if(bOK&&(m.w||brandRx().find(x=>x[0]===m)[1].test(bN)))continue; // «протеиновый батончик», «Био-Скир (Экспонента)» — уже есть в общей базе, не трогаем
    const ci=chainIndex(m.s); if(!ci)continue; if(!ci.btk){ ci.btk=ci.C.items.map(it=>{ const c=canon(it.n); const w=tokens(c); return {c,w:new Set(w),t:w.map(stem),pop:it.v[0].pop||1} }); const fq={}; ci.btk.forEach(b=>{ fq[b.t[0]]=(fq[b.t[0]]||0)+1 }); ci.btk.forEach(b=>{ b.ty=fq[b.t[0]]/ci.btk.length }) } // pop — этикетка в нескольких магазинах; ty — доля основного вида товара у бренда
    const ct=canon(text), q=tokens(ct).filter(t=>!STOP.has(t)&&!FILLER.has(t)&&!(t in ONES)&&!/\d/.test(t)&&!BUNIT.test(t)), qs=q.map(stem), al=new Set(), [, ,reg]=brandRx().find(x=>x[0]===m);
    (ct.match(reg)||[]).forEach(a=>tokens(a).forEach(w=>al.add(stem(w)))); const req=qs.filter(w=>!al.has(w)), need=req.length?req:qs; if(!need.length)continue;
    const res=[]; ci.btk.forEach((b,i)=>{ if(!need.every(w=>b.t.some(x=>sim(w,x)>=.9)))return; let sc=20+need.length*2-b.t.length*.4+Math.min(b.pop,6)*.6+b.ty*4; qs.forEach(w=>{ if(al.has(w)&&b.t.some(x=>sim(w,x)>=.9))sc+=3 });
      if(need[0]&&b.t[0]&&same(b.t[0],need[0]))sc+=2; (BMODW||(BMODW=MODW.filter(rx=>!/шоколад|ванил|карамел|клубни|банан/.test(rx.source)))).forEach(rx=>{ if(rx.test(' '+b.c+' ')&&!rx.test(' '+ct+' '))sc-=8 }); q.forEach(w=>{ if(b.w.has(w))sc+=1.5 }); res.push({i,sc}) });
    if(!res.length)continue; res.sort((a,b)=>b.sc-a.sc); if(!best||res[0].sc>best.res[0].sc)best={m,ci,res} }
  if(!best)return null; const it=i=>best.ci.C.items[i];
  return {food:chainFood(best.ci.C,it(best.res[0].i),{},[]),alts:best.res.slice(1,4).map(a=>chainFood(best.ci.C,it(a.i),{},[])),brand:best.m.n} }
// для ИИ-разбора: та же позиция, но из товаров бренда (если бренд назван и товар нашёлся)
function brandFood(index,names){ for(const nm of names){ if(!nm)continue; const base=search(index,canon(nm),1)[0]||null; const bm=brandMatch(nm,base); if(bm)return bm } return null }
const CHAIN_META=()=>(G.CHAIN_IDX||[]).map(m=>[m.s,m.n,m.sh,m.c,m.k]);
let CUR_CHAIN=null; const CIDX={};
function chainIndex(slug){ if(CIDX[slug])return CIDX[slug]; const C=(G.CHAINS||[]).find(c=>c.slug===slug); if(!C)return null;
  const foods=C.items.map(it=>{ const n=it.n.toLowerCase().replace(/[«»"]/g,''); const short=n.replace(/^(пицца|сэндвич|салат|суп|ролл|роллы|напиток|десерт)\s+/,''); return {n,s:short!==n?[short]:[],_it:it} });
  return CIDX[slug]={C,ix:makeIndex(foods,[])} }
function genericFor(index,name){ const t=name.toLowerCase().replace(/[«»"()]/g,' ').trim(), w=tokens(t); for(const q of [t,w[0]||'']){ if(!q)continue; const a=search(index,q,1)[0]; if(a&&a.score>=tokens(q).length*10*.6)return a.food } return null }
const MODW=[/\sс\s|\sсо\s/,/ассорти|набор|\sсет\s|бокс|пак\s/,/кокос/,/растител/,/сгущ/,/концентр/,/шоколад/,/коктейл/,/какао/,/детск/,/сухое|сухой|сухая/,/топлен/,/банан/,/клубни/,/ванил/,/карамел/,/безлакт/,/сырок/,/глазир/];
function chainMatch(slug,ch,index){ const ci=chainIndex(slug); if(!ci||!ch.text)return null; const qt=ch.text.replace(/(^|\s)пицц\S*/g,' ').trim()||ch.text; let res=search(ci.ix,qt,ci.C.store?60:10);
  if(ci.C.store){ // длинные названия товаров: искать все слова запроса в любом месте названия (без штрафа за бренд/фасовку)
    const q0=tokens(qt).filter(t=>!STOP.has(t)&&!FILLER.has(t)&&!(t in ONES)).map(stem); if(!ci.tk)ci.tk=ci.ix.map(it=>it.ns[0]);
    if(q0.length){ const have=new Set(res.map(a=>a.food)); ci.tk.forEach((nw,i)=>{ const f=ci.ix[i].f; if(have.has(f)||res.length>200)return; if(q0.every(q=>nw.some(x=>sim(q,x)>=.9)))res.push({food:f,score:q0.length*10-1,all:true,full:true,fz:0}) }) } }
  if(!res.length)return null;
  // предпочесть товар, чьё название начинается со слова запроса; штраф за модификаторы, которых не говорили («молоко» ≠ «сгущённое молоко»)
  const qs=tokens(qt).map(stem), qraw=' '+qt.toLowerCase()+' '; res.forEach(a=>{ const nl=' '+a.food.n.toLowerCase()+' ', nw=tokens(a.food.n), f0=nw[0]?stem(nw[0]):''; let d=0; if(qs[0]&&same(f0,qs[0]))d+=4; MODW.forEach(m=>{ if(m.test(nl)&&!m.test(qraw))d-=8 });
    if(ci.C.store){ a.score=(a.all?20:0)-nw.length*.5+d } }); res.sort((x,y)=>y.score-x.score); res.length=Math.min(res.length,4); const b=res[0];
  const q=qt.split(/\s+/).filter(Boolean).length||1; if(!(b.full||b.all||b.score>=q*10*.6))return null;
  return {food:chainFood(ci.C,b.food._it,ch,index),alts:res.slice(1).map(a=>chainFood(ci.C,a.food._it,{},index))} }
const SOFT=/(^|[\s«"(-])(лимонад\S*|кол[аы]|cola|газировк\S*|спрайт|фанта|пепси|sprite|fanta|pepsi|тархун|буратино|дюшес|сок|соки|нектар|морс|компот)(?=$|[\s»",)])/i;
function chainFood(C,it,ch,index){ let vs=it.v, v=vs[0];
  if(vs.some(x=>x.d)){ const want=ch.diam||30, thin=!!ch.thin; const c=vs.filter(x=>x.d), sc=x=>Math.abs(x.d-want)*2+(!!x.t!==thin?3:0); c.sort((a,b)=>sc(a)-sc(b)); v=c[0] }
  let k=v.k,p=v.p,f=v.f,c=v.c,cnote='';
  if(!v.bad&&k>65&&SOFT.test(it.n)&&!/молоч|сливоч|коктейл|смузи|шоколад|какао|мармелад|конфет|желе|карамел|жеват|ликер|ликёр|вино|сироп/i.test(it.n))v=Object.assign({},v,{bad:1,soft:1});
  if(v.bad||v.est){ let g=genericFor(index,it.n); if(v.soft){ const w=(SOFT.exec(' '+it.n+' ')||[])[2]||'лимонад', a=search(index,/^(сок|соки|нектар)/i.test(w)?'сок':/^(морс|компот)/i.test(w)?w:'лимонад',1)[0]; g=a&&a.food.k<=60?a.food:{k:42,p:0,f:0,c:10.6} }
    if(v.bad&&g){ k=g.k;p=g.p;f=g.f;c=g.c; cnote='данные сети ошибочны, взято типичное' }
    else { const e=g?[4*g.p,9*g.f,4*g.c]:[60,105,135], s=e[0]+e[1]+e[2]||1; p=Math.round(k*e[0]/s/4*10)/10; f=Math.round(k*e[1]/s/9*10)/10; c=Math.round(k*e[2]/s/4*10)/10; cnote=v.bad?'данные сети противоречивы — Б/Ж/У оценены':C.store?'в источнике только ккал — Б/Ж/У оценены':'Б/Ж/У оценены (сеть публикует только ккал)' } }
  const pz=v.d&&(/пицц/i.test(it.cat+' '+it.n)||(/pizza/.test(C.slug)&&v.d>=20&&!/напит|соус|десерт|закуск/i.test(it.cat)));
  const food={n:it.n+(v.d?' '+v.d+' см':'')+(v.t?', тонкое':'')+(C.brand?'':' ('+C.short+')'),k,p,f,c,cat:'chain',src:'chain',url:it.u,chain:C.short,cnote,po:C.store&&v.g>300?300:v.g||250}; if(v.ml)food.ml=1;
  if(!pz&&!v.d&&v.g>=250&&!v.ml&&/пицц/i.test(it.n+' '+it.cat)&&!/напит|соус|десерт/i.test(it.cat)){ const d=Math.max(20,Math.min(40,Math.round(30*Math.sqrt(v.g/520)))); food.pizza=true; food.pz={[d]:v.g}; food.pzd=d; return food }
  if(pz){ food.pizza=true; food.pz={[v.d]:v.g||Math.round(520*(v.d/30)**2)}; food.pzd=v.d; if(v.sl)food.pzsl=v.sl } else if(v.g&&!v.ml) food.pc=v.g;
  return food }
// пицца: вес целой по диаметру (pz у брендов, иначе 520 г на 30 см — Den's Pizza «Пепперони» — по площади), кусков: <20 см — 4, <25 — 6, иначе 8; тонкое тесто ×0.75
function pizza(food,d,thin){ d=d||food.pzd||30; const z=food.pz; let W; if(food.chain)thin=false; /* у сети уже выбран вариант теста */
  if(z&&z[d])W=z[d]; else if(z){ const ks=Object.keys(z).map(Number).sort((a,b)=>Math.abs(a-d)-Math.abs(b-d)); W=z[ks[0]]*(d/ks[0])**2 } else W=520*(d/30)**2;
  if(thin)W*=.75; W=Math.round(W/5)*5; const n=food.pzsl||(d<20?4:d<25?6:8); return {d,thin:!!thin,W,n,sl:Math.round(W/n)} }
// не нашлось: ближайшие по буквам (триграммы), чтобы предложить, а не подставлять молча
function suggest(index,text,n){ const tg=w=>{w='  '+w+' ';const s=new Set();for(let i=0;i<w.length-2;i++)s.add(w.slice(i,i+3));return s};
  const q=tg(tokens(text).join(' ')); if(q.size<3)return []; const out=[];
  for(const it of index){ if(it.f.src==='offru')continue; let b=0; [it.f.n].concat(it.f.s||[]).forEach(nm=>{ const t=tg(String(nm).toLowerCase().replace(/ё/g,'е')); let c=0; q.forEach(x=>{if(t.has(x))c++}); const v=2*c/(q.size+t.size); if(v>b)b=v }); if(b>=.3)out.push([b,it.f]) }
  return out.sort((a,b)=>b[0]-a[0]).slice(0,n||3).map(x=>x[1]) }
function insane(f){ const C=G.COOK||(typeof require!=='undefined'?(()=>{try{return require('./cook.js')}catch(e){return null}})():null); const b=C&&f&&C.sane(f,f.cat,f.n); if(b&&typeof console!=='undefined')console.warn('[kbju] неправдоподобные БЖУ, пропускаю:',f.n,b); return b }
function resolve(index,ch,raw,meal){ let alts=search(index,ch.text,6).filter(a=>!insane(a.food)); let cm=CUR_CHAIN?chainMatch(CUR_CHAIN,ch,index):null, gen0=alts[0]&&alts[0].food;
  if(!CUR_CHAIN&&ch.text&&(G.BRAND_IDX||[]).length){ const bm=brandMatch(raw&&brandsIn(raw).length?raw:ch.text,alts[0]||null); if(bm)cm=bm } // v1.22.3: назван бренд — его товар важнее общего
  if(CUR_CHAIN&&!cm&&gen0)for(const nm0 of [gen0.n].concat(gen0.s||[]).slice(0,4)){ cm=chainMatch(CUR_CHAIN,Object.assign({},ch,{text:nm0}),index); if(cm)break }
  const chMiss=CUR_CHAIN&&!cm; if(cm)alts=[{food:cm.food,score:999,full:true,all:true,fz:0}].concat(cm.alts.map(f=>({food:f,score:1,fz:0}))); const best=alts[0]||null; const food=best&&best.food;
  let g=grams(food,ch.num,ch.unit,ch.size,ch.tsp,ch.after), note='';
  if(chMiss&&food){ const cc=(G.CHAINS||[]).find(c=>c.slug===CUR_CHAIN); note='в меню «'+(cc?cc.short:CUR_CHAIN)+'» не нашлось — взято типичное' }
  // «9 наггетсов» из сетевой коробки: количество — штуки, а не коробки
  if(cm&&food&&food.pc>=100&&ch.num>=4&&(!ch.unit||/^pcs?$/.test(ch.unit[1]))&&gen0&&gen0.pc&&gen0.pc<60){ g=Math.round(ch.num*gen0.pc); note=ch.num+' шт × '+gen0.pc+' г = '+g+' г' }
  const pcs=food&&food.pc&&(!ch.unit||/^pcs?$/.test(ch.unit[1]))&&!(ch.num>=20&&!ch.unit);
  if(food&&food.rf&&ch.whole&&!pcs){ const g0=g; g=Math.max(1,Math.round(g*(1-food.rf/100))); note=g0+' г целиком ≈ '+g+' г '+edibleWord(food) }
  else if(food&&food.rf&&pcs){ const n=Math.round((ch.num==null?1:ch.num)*10)/10; note=n+' шт ≈ '+g+' г '+edibleWord(food) }
  if(food&&(food.pizza||/^пицц/.test(food.n))&&!(ch.unit&&ch.unit[1]==='g')&&!(ch.num>=20&&!ch.unit)){ const pz=pizza(food,ch.diam,ch.thin), u=ch.unit&&ch.unit[1];
    const n=ch.num==null?null:ch.num, word=(k)=>{const a=Math.abs(k)%100,b=a%10;return a>10&&a<20?'кусков':b===1?'кусок':b>=2&&b<=4?'куска':'кусков'};
    const tag='пицца '+pz.d+' см'+(pz.thin?', тонкое тесто':'')+': целая '+pz.W+' г = '+pz.n+' '+word(pz.n)+(ch.diam||food.pzd&&food.pzd!==30?'':' (размер не назван — считаю 30 см)');
    if(u==='pcs'||u==='slice'){ const k=n==null?1:n; g=Math.round(k*pz.sl); note=k+' '+word(k)+' × '+pz.sl+' г = '+g+' г · '+tag }
    else if(ch.whole||u==='pc'||(n!=null&&!u)){ const k=ch.whole&&n==null?1:(n==null?1:n); g=Math.round(k*pz.W); note=(k===.5?'половина':k===1?'целая':k+' шт')+' = '+g+' г · '+tag }
    else if(!u){ g=2*pz.sl; note='2 куска × '+pz.sl+' г = '+g+' г (количество не названо) · '+tag } }
  // «сырник», «блин», «ролл» (ед. ч.) у блюд, записанных во мн. ч. — одна штука, а не порция
  if(food&&food.pl&&food.pc&&ch.num==null&&!ch.unit&&!/^(пицц|ролл)/.test(food.n)){ const qw=ch.text.split(/\s+/).filter(Boolean), nw=food.n.split(/\s+/); const sing=qw.some(w=>nw.some(x=>/(ы|и)$/.test(x)&&x!==w&&x.slice(0,4)===w.slice(0,4)&&!/(ы|и|ов|ей)$/.test(w))); if(sing){ g=Math.round(food.pc*(ch.size||1)); note='1 шт ≈ '+g+' г' } }
  const q=ch.text.split(/\s+/).filter(Boolean).length||1;
  const unsure=!!(best&&(best.fz>0||best.score<q*10*.55||(alts[1]&&!best.full&&alts[1].score>best.score-1&&alts[1].food.k!==food.k)));
  // обобщённое мясо («свинина») без уточнения: по умолчанию готовый средний отруб, но предлагаем уточнить отруб
  let amb=null; if(food&&food.amb&&food.amb.length&&best.full){ amb=[food].concat(food.amb.map(n=>{const a=search(index,n,1)[0];return a&&a.food.n===n?a.food:null}).filter(Boolean)) }
  const cands=amb?amb.slice(0,3):[]; if(!amb)alts.forEach(a=>{ if(cands.length<3&&!cands.some(c=>c.n===a.food.n||(c.k===a.food.k&&c.p===a.food.p&&c.f===a.food.f)))cands.push(a.food) }); const r={meal,text:ch.text,raw,g,num:ch.num,unit:ch.unit&&ch.unit[1],after:!!ch.after,food,recipe:!!(best&&best.recipe),alts:alts.map(a=>a.food),full:!!(best&&best.full),all:!!(best&&best.all),unsure:unsure||!!(amb&&amb.length>1),cands,note,por:!!(food&&ch.num==null&&(!ch.unit||ch.unit[1]==='po'||(ch.unit[1]==='g'&&ch.unit[2]>=50)))};
  if(!food){ r.cands=suggest(index,ch.text,3); r.miss=true }
  if(food&&food.cnote)r.note=food.cnote+(r.note?' · '+r.note:'');
  if(cm){ r.unsure=false; r.cands=[food].concat(cm.alts).slice(0,3) }
  if(food)Object.assign(r,nutr(food,g));
  r.fix=(ch.fix||[]).slice(); if(food&&best&&!cm&&best.fz>0&&ch.text&&ch.text.split(' ').length<=4){ const said=ch.text.toLowerCase(), nm=food.n.toLowerCase(); if(!nm.includes(said)&&!(food.s||[]).some(x=>x.toLowerCase()===said))r.fix.push('«'+ch.text+'»→'+food.n) }
  if(food&&r.k>3000){ r.warn='⚠️ '+r.k+' ккал в одной позиции — проверь количество'; r.unsure=true }
  else if(food&&food.k>60&&isSoft(food)){ r.warn='⚠️ '+food.k+' ккал на 100 мл — для такого напитка многовато, проверь'; }
  return r }
function isSoft(f){ return !!f&&(/drink/.test(f.cat||'')||f.ml)&&SOFT.test(' '+f.n+' ')&&!/молоч|сливоч|коктейл|смузи|шоколад|какао|сироп|вино|пиво|ликер|ликёр/i.test(f.n) }
// свободная речь: убрать команды/междометия, «взвешенный» = готовый
const CMD=[/(^|\s)(?:по|под|рас)?счита(?:й|ем|ть|йте)(?:-?ка|те)?(?=\s)/g,/(^|\s)(?:пожалуйста|сколько(?:\s+(?:будет|там|это|в))?|к?бжу|калори\S*|кбжу\S*|запиши(?:-?ка|те)?|добавь(?:-?ка|те)?|внеси(?:-?ка|те)?|это|уже|ну|вот|э+|эм+|м+|короче|значит|так|слушай|смотри|давай|тут|там)(?=\s)/g,
  /(^|\s)(?:я\s+)?(?:съел[аи]?|поел[аи]?|выпил[аи]?|скушал[аи]?|покушал[аи]?)(?=\s)/g];
function speech(t){ t=t.replace(/(^|\s)а\s+также(?=\s)/g,' , ').replace(/(^|\s)(?:вес(?:ом)?\s+)?в\s+готовом\s+виде(?=\s)/g,' готовый ').replace(/(^|\s)(?:взвешенн|отвешенн)\S*(?:\s+в\s+готов\S*)?(?=\s)/g,' готовый ');
  for(let k=0;k<2;k++)for(const re of CMD)t=t.replace(re,'$1 ');
  t=t.replace(/(^|\s)готов(?:ы|ое|ая|ый|ой|ую|ого|ые)?(?=\s)/g,'$1готовый'); t=t.replace(/(готовый\s+)+готовый(?=\s)/g,'готовый');
  return t.replace(/\s+/g,' ').replace(/^\s*/,' ') }
const QUAL=/^(готов|варен|отвар|жарен|туш|запеч|сыр|свеж|копчен|солен|печен|гриль|паров|вареный|приготовлен|домашн|обезжир)/;
// разбить «готового риса готовый свинина» на продукты по самым длинным совпадениям в базе
function segment(index,ws){ const n=ws.length; if(n<2||n>14)return null; const ok=[]; for(let i=0;i<n;i++){ ok[i]=[]; for(let L=1;L<=Math.min(4,n-i);L++){ const sp=ws.slice(i,i+L); if(sp.every(w=>QUAL.test(w)||STOP.has(w)||FILLER.has(w)))continue; if(STOP.has(sp[0])&&L>1)continue;
      const b=search(index,sp.join(' '),1)[0]; const q=sp.filter(w=>!STOP.has(w)&&!FILLER.has(w)).length||1; if(b&&b.all&&b.score>=q*10*.6)ok[i][L]=b.score-3+(b.full?.5:0) } }
  const best=new Array(n+1).fill(null); best[n]={v:0,segs:[]};
  for(let i=n-1;i>=0;i--){ let c=best[i+1]&&{v:best[i+1].v,segs:best[i+1].segs}; for(let L=1;L<=4;L++){ const v=ok[i][L]; if(v&&best[i+L]&&(!c||v+best[i+L].v>c.v))c={v:v+best[i+L].v,segs:[[i,i+L]].concat(best[i+L].segs)} } best[i]=c }
  const r=best[0]; if(!r||!r.segs.length)return null;
  // одиночные определения («готовый») прикрепить к соседу
  const segs=r.segs.map(x=>x.slice()); for(let i=0;i<n;i++){ if(segs.some(x=>i>=x[0]&&i<x[1])||!QUAL.test(ws[i]))continue; const nx=segs.find(x=>x[0]===i+1)||segs.find(x=>x[0]>i), pv=segs.slice().reverse().find(x=>x[1]===i);
    const tgt=nx&&nx[0]===i+1?nx:pv||nx; if(!tgt)continue; const cand=tgt[0]>i?[i,tgt[1]]:[tgt[0],i+1], b=search(index,ws.slice(cand[0],cand[1]).filter((w,k)=>cand[0]+k===i||(k+cand[0]>=tgt[0]&&k+cand[0]<tgt[1])).join(' '),1)[0]; if(b&&b.all){ tgt.q=(tgt.q||[]).concat(i) } }
  const out=segs.map(x=>ws.slice(x[0],x[1]).concat((x.q||[]).map(i=>ws[i])).join(' ')); out.r=segs; return out }
// v1.18.3: «кофе капучино халва» — один напиток: «кофе X» → X; «X халва/карамель…» без граммов → X с сиропом
const DRINK='(капучино|латте|раф|флэт\\s+уайт|флет\\s+уайт|какао|матча\\s+латте|матча|американо|эспрессо|мокко|мокачино)';
const FLAV='(?:солен\\S*\\s+)?(?:халв\\S*|карамел\\S*|ванил\\S*|кокос\\S*|лаванд\\S*|орех\\S*|орехов\\S*|фундук\\S*|миндал\\S*|фисташ\\S*|попкорн\\S*|пряни\\S*|тыкв\\S*|мед|медов\\S*|шоколад\\S*|кориц\\S*|имбир\\S*|апельсин\\S*|малин\\S*|клубни\\S*|вишн\\S*|банан\\S*|мят\\S*|ирис\\S*|сгущ\\S*|сливочн\\S*|маршмел\\S*|кленов\\S*|бабл\\S*|чизкейк\\S*|печень\\S*|амарет\\S*|баунти|сникерс|твикс|нутелл\\S*)';
function drinks(t){ t=t.replace(/(^|\s)чай\s+латте(?=\s)/g,'$1латте').replace(new RegExp('(^|\\s)кофе\\s+'+DRINK+'(?=\\s)','g'),'$1$2');
  if(CUR_CHAIN)return t;
  return t.replace(new RegExp('(^|\\s)'+DRINK+'((?:\\s+(?:и\\s+)?'+FLAV+')+)(?=\\s)','g'),(m,a,d,f)=>{ if(/^матча/.test(d))return a+'матча латте'; const x=d.replace(/^(мокко|мокачино)$/,'латте').replace(/^эспрессо$/,'кофе'); return a+x+' с сиропом' }) }
function chunkHasQty(ts){ return ts.some((t,i)=>readNum(ts,i)||unitOf(t)) }
// v1.19.1: перенос строки — жёсткая граница позиции; «… в Блэк Вуд» (место с заглавной, не известная сеть) — не продукт
const MODCUT=/^(филе|фил|грудк\S*|грудинк\S*|бедр\S*|бедрышк\S*|окорочк\S*|голен\S*|крыл\S*|вырезк\S*|шея|шеи|шейк\S*|корейк\S*|лопатк\S*|ребр\S*|кож\S*|кост\S*|мякот\S*|гриле?|гриль|пару|пар|без|целиком|кусок|кусочк\S*|ломтик\S*|постн\S*|нежирн\S*|домашн\S*|охлажд\S*)$/;
const NOMC=/^(банка|баночка|бутылка|бутылочка|пачка|упаковка|пакет)$/;
const SCENE=/(^|[\s,])(?:на\s+работ[еу]|дома|в\s+офисе|в\s+дороге|на\s+улице|в\s+машине|перед\s+сном|после\s+тренировки|до\s+тренировки|на\s+ходу)(?=$|[\s,.;!?])/gi;
const BRAND=/(^|[\s,])(?:простоквашино|домик\s+в\s+деревне|в[её]сел(?:ый|ого)\s+молочник\S*|савушкин\S*|экомилк|пармалат|parmalat|валио|valio|президент|president|агуша|ростагроэкспорт|би\s*-?\s*ла\s*-?\s*йт|bio\s*-?\s*max|биомакс)(?=$|[\s,.;!?])/gi;
function prep(text){ text=String(text).replace(SCENE,'$1 ').replace(BRAND,'$1 ');
  text=text.replace(/(^|[\s,])(?:в|во|из|от|В|Во|Из|От)\s+([A-ZА-ЯЁ«"][^\s\d,.;:!?]*(?:\s+[A-ZА-ЯЁ«"][^\s\d,.;:!?]*){0,2})(?=\s*(?:[,.;!?\r\n]|\d|$))/gm,(m,a)=>chainIn(m)?m:a+' ');
  return text.replace(/\s*[\r\n]+\s*/g,' , ') }
function parse(text,opt){ opt=opt||{}; const index=opt.index||makeIndex(opt.foods||[],opt.recipes||[]); if(!opt._one)text=prep(text);
  // несколько мест в одной фразе: «пепперони додо, чизбургер вкусно и точка» — каждое место к своей части
  if(!opt._one){ const n0=norm(text), all=chainAll(n0); if(new Set(all.map(d=>d.slug)).size>1){ let ph=n0; const keep=[]; for(let k=0;k<4;k++){ const d=chainDetect(ph); if(!d)break; keep.push(ph.substr(d.i,d.len)); ph=ph.slice(0,d.i)+' §'+(keep.length-1)+'§ '+ph.slice(d.i+d.len) }
      const cl=ph.split(/\s*[,;]\s*|\s+и\s+(?=\S)/).map(c=>c.replace(/§(\d+)§/g,(m0,k)=>keep[+k])).filter(x=>x.trim()); if(0)n0.split(/\s*[,;]\s*|\s+и\s+(?=\S)/).filter(x=>x.trim()); const groups=[]; let cur=null;
      cl.forEach(c=>{ const has=!!chainDetect(' '+c+' '); if(!cur||has&&cur.has){ cur={t:[],has:false}; groups.push(cur) } cur.t.push(c); if(has)cur.has=true });
      if(groups.length>1){ let res=[]; const o2=Object.assign({},opt,{index,_one:true}); groups.forEach(g=>{ res=res.concat(parse(g.t.join(', '),o2)) }); return res } } }
  let nt=norm(text); const chd=chainDetect(nt); CUR_CHAIN=chd&&chainLoaded(chd.slug)?chd.slug:null; if(chd)nt=chd.rest; nt=drinks(speech(nt));
  const ts0=(nt.replace(/(^|\s)(с|со|в)\s+(кожур|кожиц|шкурк|скорлуп)[а-я]*/g,' целиком').replace(/[,;]/g,' , ').match(/[a-zа-я0-9.%-]+|,/g)||[]);
  for(let i=0;i<ts0.length;i++){ const r=readNum(ts0,i); if(r&&/^процент/.test(ts0[r.j]||'')){ ts0.splice(i,r.j-i+1,r.v+'%') } }
  const segs=opt.noMeals?[{meal:opt.meal||null,ts:ts0}]:splitMeals(ts0,opt.meal||defaultMeal(opt.now));
  const res=[];
  for(const seg of segs){ let chunks=splitItems(seg.ts);
    // склеить «кофе с молоком и сахаром», если целиком есть в базе
    for(let i=0;i<chunks.length-1;i++){ const nx=chunks[i+1].filter(t=>!FILLER.has(t)), q0=nx.findIndex((t,k)=>readNum(nx,k)||unitOf(t)); const trailQ=q0>0&&!chunkHasQty(chunks[i]); // «салат из огурцов и помидоров 150 г»
      if((chunkHasQty(nx)&&!trailQ)||chunks[i].findIndex((t,k)=>readNum(chunks[i],k)||unitOf(t))>0)continue; const j=chunks[i].concat(['и'],chunks[i+1]); const c=parseChunk(index,j);
      const b=search(index,c.text,1)[0]; if(b&&b.full&&(!trailQ||[b.food.n].concat(b.food.s||[]).some(n=>/\sи\s/.test(n)))){chunks.splice(i,2,j);i--} }
    // разбить по числам: «два яйца три банана»
    const ch2=[]; for(const c of chunks){ let cur=[],hasQ=false,hasF=false,hasN=false,soft=false,tail=false,glue=null; for(let i=0;i<c.length;i++){ const r=/^(из|от)$/.test(c[i-1]||'')?null:readNum(c,i);
        // после «гречка 270 г» новое название — новая позиция (диктовка без запятых)
        // v1.19.2: остаток после количества — уточнение той же позиции («115 г филе», «200 г отварная»), если это не самостоятельный продукт
        // слова до следующего числа: все — уточнения → к этой позиции; есть своё количество → новая позиция; без количества — уточнения до первого настоящего продукта
        if(tail===true&&glue===null&&!r&&!unitOf(c[i])){ let k=i; const L=[]; while(k<c.length&&!readNum(c,k)&&!unitOf(c[k])){ L.push(c[k]); k++ }
          const isMod=w=>STOP.has(w)||FILLER.has(w)||QUAL.test(w)||MODCUT.test(w)||!!SIZE[w]||WHOLE.test(w);
          if(L.every(isMod))glue=L.length; else if(k<c.length)glue=0;
          else { glue=0; for(const w of L){ if(isMod(w)){glue++;continue} const b=search(index,w,1)[0]; if(b&&b.full&&b.score>=10.5)break; glue++ } } }
        if(tail&&glue>0){ glue--; cur.push(c[i]); continue }
        if(tail===true&&!r&&!unitOf(c[i])&&!STOP.has(c[i])&&!FILLER.has(c[i])&&!SIZE[c[i]]&&!QUAL.test(c[i])&&!WHOLE.test(c[i])&&!/%$/.test(c[i])&&!STOP.has(cur[cur.length-1]||'')){ ch2.push(cur);cur=[];hasQ=false;hasF=false;hasN=false;soft=false;tail=false;glue=null }
        // тара без числа + число с мерой/литрами после названия — та же позиция: «порция гречки 277 г», «банка колы 0,33»
        const keep=r&&hasF&&((!hasN&&(MEAS.test(c[r.j]||'')||((r.v%1!==0&&r.v<=2.5||r.v===1)&&NOMC.test(c[r.j]||''))||(!unitOf(c[r.j]||'')&&r.v>=20)||(soft&&r.v%1!==0&&r.v<=2.5)))||(hasN&&c[i-1]==='по')); // «гречка 277 г …» — граммы к гречке; «2 порции по 150 г»
        if(r&&!keep&&!/%$/.test(c[r.j]||'')&&hasF&&(hasQ||(r.j<c.length&&!unitOf(c[r.j]||'')?r.j<c.length:unitOf(c[r.j]||'')&&c.slice(r.j+1).some(x=>!WHOLE.test(x))))){ ch2.push(cur);cur=[];hasQ=false;hasF=false }
        if(r&&!/%$/.test(c[r.j]||'')){ for(let k=i;k<r.j;k++)cur.push(c[k]); i=r.j-1; hasQ=true; hasN=true; if(hasF&&!unitOf(c[r.j]||''))tail=true; else if(hasF)tail='u'; continue }
        if(unitOf(c[i])){ if(hasF&&hasN&&!tail&&!MEAS.test(c[i])&&!unitOf(c[i-1]||'')&&!readNum(c,i-1)){ ch2.push(cur);cur=[];hasQ=false;hasF=false;hasN=false;soft=false;tail=false;glue=null } cur.push(c[i]);hasQ=true; if(tail==='u')tail=true; else if((tail===true||tail==='g')&&!MEAS.test(c[i])){ ch2.splice(ch2.length,0,cur.slice(0,-1)); cur=[c[i]]; hasF=false;hasN=false;tail=false;glue=null;soft=true;continue } if(!hasN)soft=true; continue} if(!FILLER.has(c[i])&&!STOP.has(c[i])&&!SIZE[c[i]]&&!((SPOON_TSP.test(c[i])||SPOON_TBSP.test(c[i]))&&unitOf(c[i+1]||'')))hasF=true; cur.push(c[i]) } if(cur.length)ch2.push(cur) }
    for(const c of ch2){ const raw=c.join(' ').replace(/диам(\d+)/g,'$1 см').replace(/тонкоетесто/g,'тонкое тесто').replace(/четыресыра/g,'четыре сыра'); const pc=parseChunk(index,c); if(!pc.text){ const L=res[res.length-1]; if(L&&L.food&&L.num==null&&!L.unit&&pc.num!=null){ const nr=resolve(index,Object.assign({},pc,{text:L.text}),L.raw+' '+raw,L.meal); if(nr.food){ if(L.cands&&L.unsure&&nr.food.n!==L.food.n){nr.food=L.food;Object.assign(nr,nutr(L.food,nr.g))} nr.note=''; res[res.length-1]=nr } } continue }
      let r=resolve(index,pc,raw,seg.meal);
      // «гречка с котлетой» → две позиции, если целиком не нашлось
      if(!r.full&&!(r.all&&r.food&&/\s(с|со)\s/.test(' '+r.food.n+' '))&&/\s(с|со)\s/.test(' '+pc.text+' ')){ const parts=(' '+pc.text+' ').split(/\s(?:с|со)\s/).map(s=>s.trim()).filter(Boolean);
        if(parts.length>1){ const rs=parts.map((p,k)=>resolve(index,k===0?Object.assign({},pc,{text:p}):{num:null,unit:null,size:1,text:p},k?p:raw,seg.meal));
          if(rs.every(x=>x.food&&(x.all||x.text.split(' ').length<2))){ rs.forEach(x=>res.push(x)); continue } } }
      const noW=!/(^|\s)(с|со|и|в|из|без|на|под)(\s|$)/.test(pc.text), rfull=r.full&&!(noW&&r.food&&/\s(с|со)\s/.test(r.food.n));
      if((!r.food||(!rfull&&noW)||(!r.all&&!r.full&&!/(^|\s)(из|в|во|на|под|без)(\s|$)/.test(pc.text)))&&pc.text.split(' ').length>=2){ const ws=pc.text.split(' '), sg=segment(index,ws);
        if(sg&&(sg.length>1||!r.food)){ const qi=c.findIndex((t,i)=>readNum(c,i)||unitOf(t)); let at=0;
          if(qi>0){ const pw=ws.lastIndexOf(c[qi-1]); if(pw>=0){ const k=sg.r.findIndex(x=>pw>=x[0]&&pw<x[1]||(x.q||[]).includes(pw)); if(k>=0)at=k } }
          const rs=sg.map((p,k)=>resolve(index,k===at?Object.assign({},pc,{text:p}):{num:null,unit:null,size:1,text:p},k===at?((qi>=0&&qi<c.indexOf(ws[0])?c.slice(qi,c.indexOf(ws[0])).join(' ')+' ':'')+p):p,seg.meal));
          const sc=t=>{const b=search(index,t,1)[0];return b?b.score:0}, better=()=>noW&&!rfull&&sg.length>1&&rs.every(x=>x.full)&&(r.full||sc(pc.text)<ws.length*9)&&sg.reduce((a,p)=>a+sc(p),0)>sc(pc.text)+1;
          if(rs.every(x=>x.food)&&(!r.food||(!r.all&&!r.full)||better())){ rs.forEach((x,k)=>{ if(k!==at&&/meat/.test(x.food.cat||'')&&x.cands.length>1)x.unsure=true; res.push(x) }); continue } } }
      res.push(r) } }
  res.forEach(r=>{ if(r.food&&r.num==null&&!r.unit&&!r.note)r.note='вес не назван — порция '+Math.round(r.g)+' г' });
  return res }
const P={canon,brandsIn,brandMatch,brandFood,isSoft,chainIn,chainNeed,chainNeeds,chainAdd,chainLoaded,chainDetect,get CHAIN_META(){return CHAIN_META()},parse,search,makeIndex,tokens,stem,norm,grams,nutr,defaultMeal,readNum};
if(typeof module!=='undefined'&&module.exports)module.exports=P; else G.KP=P;
})(typeof self!=='undefined'?self:this);

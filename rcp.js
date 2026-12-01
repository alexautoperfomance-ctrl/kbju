// v1.22.0: рецепты — категории, обложки, «📷 Рецепт по фото» (xAI vision на Tokyo), «по названию», выбор рецепта при добавлении еды
(function(G){
const CATS=[['salad','Салаты','🥗'],['soup','Супы','🍲'],['main','Вторые блюда','🍛'],['side','Гарниры','🍚'],['bake','Выпечка','🥐'],['breakfast','Завтраки','🍳'],['dessert','Десерты','🍰'],['drink','Напитки','🥤'],['snack','Закуски','🥪'],['sauce','Соусы','🥫'],['other','Другое','🍽️']];
const CM={}; CATS.forEach(c=>CM[c[0]]=c);
const GUESS=[[/салат|винегрет|оливье|цезар|шуба/,'salad'],[/суп|борщ|^щи|\bщи\b|солянк|окрошк|бульон|уха|рассольник|харчо|лагман|кулеш/,'soup'],[/сырник|омлет|яичниц|гранол|тост|запеканк|мюсли|каша на молоке|овсянк/,'breakfast'],
 [/пирог|блин|оладь|хлеб|пицц|печень|кекс|булоч|пирож|маффин|вафл|хачапур|лепешк|лепёшк/,'bake'],[/торт|десерт|мусс|пудинг|желе|чизкейк|тирамису|мороженое|панна/,'dessert'],[/компот|смузи|коктейл|морс|лимонад|какао|кисель/,'drink'],
 [/соус|заправк|подлив|кетчуп|майонез|песто|гуакамоле/,'sauce'],[/бутерброд|закуск|рулетик|брускет|канапе|хумус|паштет/,'snack'],[/пюре|гарнир|^рис|гречк|макарон|паста отварн|булгур|кускус|картофель отварн|овощи на пару/,'side']];
const guess=n=>{ const s=String(n||'').toLowerCase().replace(/ё/g,'е'); for(const [re,c] of GUESS)if(re.test(s))return c; return 'main' };
const catOf=r=>CM[r&&r.cat]?r.cat:guess(r&&r.name), emo=r=>CM[catOf(r)][2];
const cover=(r,cls)=>r&&r.img?`<div class="rcov ${cls||''}"><img src="${r.img}" alt=""></div>`:`<div class="rcov c-${catOf(r)} ${cls||''}"><span>${emo(r)}</span></div>`;
const RC={cat:'all',vcat:'all',ph:null};
const servOf=r=>{ const n=recipeNut(r); return {n,sv:R(n.y/Math.max(1,r.servings))} };
function chipsRow(list,sel,attr){ const cnt={}; list.forEach(r=>{ const c=catOf(r); cnt[c]=(cnt[c]||0)+1 });
  return `<div class="rchips">${[['all','Все','✨']].concat(CATS.filter(c=>cnt[c[0]])).map(c=>`<button class="rch${sel===c[0]?' on':''}" ${attr}="${c[0]}">${c[2]} ${c[1]}<i>${c[0]==='all'?list.length:cnt[c[0]]}</i></button>`).join('')}</div>` }
// ---- вкладка «Рецепты»
function view(){ const L=S.recipes, sel=L.some(r=>catOf(r)===RC.cat)?RC.cat:'all', shown=L.filter(r=>sel==='all'||catOf(r)===sel);
  let h=`<div class="card rhead"><div class="rht"><div><h2>Мои рецепты</h2><div class="mu">${L.length?L.length+' '+plur(L.length,'рецепт','рецепта','рецептов')+' · выбирай их при добавлении еды':'Сфотографируй рецепт — название, состав, шаги и КБЖУ заполню сам'}</div></div></div>
   <label class="btn rbig">📷 Рецепт по фото<input type="file" id="rpin" accept="image/*" multiple hidden></label>
   <div class="rbtns"><button class="btn s" data-rbyname="1">✍️ По названию</button><button class="btn s" data-newrec="1">＋ Вручную</button><button class="btn s" data-newrec="voice">🎙 Голосом</button></div></div>`;
  if(!L.length) return h+`<div class="card rempty"><div class="rei">🍲🥗🥐</div><b>Рецептов пока нет</b><div class="mu">Подойдёт фото списка продуктов (печатного или от руки), страницы книги, скриншот с сайта, фото продуктов или готового блюда. Можно несколько фото сразу.</div></div>`;
  h+=chipsRow(L,sel,'data-rcat')+`<div class="rgrid">${shown.map(r=>{ const {n,sv}=servOf(r); return `<button class="rcard" data-editrec="${r.id}">${cover(r)}<span class="rcn">${esc(r.name)}</span><span class="rcm">🔥 ${R(n.k*sv/100)} ккал · ${sv} г</span><span class="rcc">${CM[catOf(r)][1]}${r.servings>1?' · '+r.servings+' порц.':''}</span></button>` }).join('')}</div>`;
  return h }
const plur=(n,a,b,c)=>{ n=Math.abs(n)%100; const m=n%10; return n>10&&n<20?c:m>1&&m<5?b:m===1?a:c };
// ---- выбор рецепта в окне добавления еды
function pickerHtml(){ const L=S.recipes;
  if(!L.length) return `<div class="vrec"><div class="vrh"><b>🍲 Мои рецепты</b><label class="lnk">📷 добавить по фото<input type="file" id="rpin" accept="image/*" multiple hidden></label></div><div class="mu">Сохранённые рецепты появятся здесь — нажал, указал порцию, добавил.</div></div>`;
  const sel=L.some(r=>catOf(r)===RC.vcat)?RC.vcat:'all', shown=L.filter(r=>sel==='all'||catOf(r)===sel);
  return `<div class="vrec"><div class="vrh"><b>🍲 Мои рецепты</b><span class="mu">нажми — добавлю порцию</span></div>${L.length>2?chipsRow(L,sel,'data-rvcat'):''}<div class="vrl">${shown.map(r=>{ const {n,sv}=servOf(r); return `<button class="vrc" data-ruse="${r.id}">${cover(r,'sm')}<span class="rcn">${esc(r.name)}</span><span class="rcm">${R(n.k*sv/100)} ккал · ${sv} г</span></button>` }).join('')}</div></div>` }
function vrecRefresh(){ const el=document.querySelector('#vrec'); if(el)el.innerHTML=pickerHtml() }
function useRecipe(id){ const r=S.recipes.find(x=>x.id===id); if(!r||!V)return; const e=index().find(x=>x.r&&x.f.rid===id), f=e&&e.f; if(!f)return;
  const it={meal:($('#vmeal')&&$('#vmeal').value)||V.meal||(cur===dk()?KP.defaultMeal():'обед'),text:r.name,raw:'мой рецепт',g:f.po,num:f.po,unit:'g',after:false,food:f,alts:[f],cands:[f],full:true,all:true,unsure:false,fix:[],note:'',rid:id};
  recalc(it); V.items.push(it); renderItems(); const el=document.querySelectorAll('#vres .pi'); const last=el[el.length-1]; if(last)try{last.scrollIntoView({block:'nearest',behavior:'smooth'})}catch(e){} }
function porcHtml(it,i){ const f=it.food; if(!f||f.src!=='recipe'||!f.po)return ''; const k=it.g/f.po;
  return `<div class="porc">${[.5,1,1.5,2,3].map(m=>`<button class="pch${Math.abs(k-m)<.02?' on':''}" data-iporc="${i}:${m}">${m===.5?'½':m===1.5?'1½':m}</button>`).join('')}<span class="mu">${Math.abs(k-Math.round(k*10)/10)<.02?R1(k):'≈ '+R1(k)} порц. · 1 порц. = ${R(f.po)} г</span></div>` }
// ---- фото → рецепт
function phOpen(files,byName){ RC.ph={files:(files||[]).slice(0,4),urls:[],busy:false,hint:''}; RC.ph.urls=RC.ph.files.map(f=>URL.createObjectURL(f)); phRender(byName) }
function phRender(byName){ const P=RC.ph; if(!P)return; const none=!P.files.length;
  sheet(`<div class="sh"><h2>${none?'Рецепт по названию':'Рецепт по фото'}</h2><button class="x" data-close="1" aria-label="Закрыть">✕</button></div>
   <div class="rphs">${P.urls.map((u,i)=>`<div class="rph"><img src="${u}" alt=""><button class="x" data-rphdel="${i}" aria-label="Убрать">✕</button></div>`).join('')}${P.files.length<4?`<label class="rph add">${SVG_CAM}<span>${none?'фото (необяз.)':'ещё фото'}</span><input type="file" id="rpadd" accept="image/*" multiple hidden></label>`:''}</div>
   <label>${none?'Название блюда':'Название или уточнение (необязательно)'}</label><input id="rphint" value="${esc(P.hint)}" placeholder="${none?'например: сырники, плов с курицей, оливье':'например: «Мамин борщ», «на 4 порции»'}">
   <div class="mu" style="margin:8px 2px 12px">${none?'Напишу состав с типичными граммовками, шаги и КБЖУ — потом поправишь. Фото блюда станет обложкой.':'Список продуктов (печатный или от руки), страница книги, скриншот, фото продуктов или готового блюда. До 4 фото.'}</div>
   <div id="rpst"></div><button class="btn rbig" id="rpgo" ${P.busy?'disabled':''}>✨ Распознать</button>`);
  if(byName||none)setTimeout(()=>{ const h=$('#rphint'); if(h&&!h.value)try{h.focus()}catch(e){} },60) }
function toJpeg(url,max,q){ return phCanvas(url,max).then(c=>c.toDataURL('image/jpeg',q)) }
// обложка: внутри рамки ищем самую длинную полосу «цветных» строк/столбцов — фото блюда, а не текст страницы
function tight(im,x0,y0,w,h){ try{ const W=96, H=Math.max(24,Math.round(W*h/w)), c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); g.drawImage(im,x0,y0,w,h,0,0,W,H); const d=g.getImageData(0,0,W,H).data;
  const col=(x,y)=>{ const i=(y*W+x)*4, r=d[i],gg=d[i+1],b=d[i+2], mx=Math.max(r,gg,b), mn=Math.min(r,gg,b); return mx>40&&(mx-mn)/mx>.28 };
  const run=(n,m,f)=>{ let best=[0,n-1,0],st=-1; for(let i=0;i<=n;i++){ let k=0; if(i<n)for(let j=0;j<m;j++)if(f(i,j))k++; const on=i<n&&k/m>.35; if(on&&st<0)st=i; if(!on&&st>=0){ if(i-st>best[2])best=[st,i-1,i-st]; st=-1 } } return best };
  const ry=run(H,W,(y,x)=>col(x,y)), rx=run(W,H,(x,y)=>col(x,y)); if(ry[2]<H*.35||rx[2]<W*.35)return [x0,y0,w,h];
  const sy=h/H, sx=w/W; return [x0+rx[0]*sx,y0+ry[0]*sy,(rx[1]-rx[0]+1)*sx,(ry[1]-ry[0]+1)*sy] }catch(e){ return [x0,y0,w,h] } }
function coverFrom(url,box){ return new Promise(res=>{ const im=new Image(); im.onload=()=>{ try{ let b=box&&box.length===4?box:[0,0,1,1];
    let x0=b[0]*im.width,y0=b[1]*im.height,w=(b[2]-b[0])*im.width,h=(b[3]-b[1])*im.height;
    const t=tight(im,x0,y0,w,h); x0=t[0]; y0=t[1]; w=t[2]; h=t[3];
    const ar=4/3; if(w/h>ar){ const nw=h*ar; x0+=(w-nw)/2; w=nw } else { const nh=w/ar; y0+=(h-nh)/2; h=nh }
    const c=document.createElement('canvas'); c.width=480; c.height=360; c.getContext('2d').drawImage(im,x0,y0,w,h,0,0,480,360); res(c.toDataURL('image/jpeg',.74)) }catch(e){ console.warn('[kbju] обложка:',e&&e.message); res(null) } }; im.onerror=()=>res(null); im.src=url }) }
async function phGo(){ const P=RC.ph; if(!P||P.busy)return; P.hint=(($('#rphint')||{}).value||'').trim(); if(!P.files.length&&!P.hint){ toast('Добавь фото или напиши название'); return }
  if(navigator.onLine===false){ toast('Нет интернета — распознавание недоступно'); return }
  P.busy=true; const b=$('#rpgo'); if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> Читаю рецепт…'} const st=$('#rpst'); if(st)st.innerHTML='<div class="mu" style="margin-bottom:8px">Обычно 5–10 секунд</div>';
  try{ const imgs=await Promise.all(P.urls.map(u=>toJpeg(u,1600,.85))); const j=await AIP.recipe(imgs,P.hint); if(RC.ph!==P)return;
    const draft=await fromAI(j.recipe,P); P.busy=false; RE=draft; closeSheet(); openRecipe(); toast(draft.ings.length?'Проверь и сохрани':'Не нашёл продуктов — добавь вручную') }
  catch(e){ console.warn('[kbju] рецепт по фото:',e&&e.message); if(RC.ph!==P)return; P.busy=false; const b2=$('#rpgo'); if(b2){b2.disabled=false;b2.textContent='✨ Попробовать ещё раз'}
    const s2=$('#rpst'); if(s2)s2.innerHTML=`<div class="iwarn">${/429/.test(e&&e.message)?'Слишком часто — подожди минуту.':'Не получилось распознать (сеть?). Попробуй ещё раз.'}</div>` } }
const ML=n=>/масло/.test(n)?.92:/мед|сироп|сгущ/.test(n)?1.35:1;
async function fromAI(x,P){ const ix=index().filter(x=>!x.r);
  const ings=(x.ingredients||[]).map(it=>{ const g=Math.max(1,Math.round(it.amount*(it.unit==='ml'?ML(it.name):1)));
    const m=AIP.local(KP,ix,{name:it.name,kcal100:it.kcal100}), f=m.food;
    const o=f?{n:f.n,g,k:f.k,p:f.p,f:f.f,c:f.c,cat:f.cat||'',m:f.m||microOf(f.n)||undefined}:{n:it.name,g,k:it.kcal100,p:it.p100,f:it.f100,c:it.c100,cat:'',ai:1};
    if(it.estimated)o.est=1; if(it.said)o.said=it.said; return o });
  let img=null; const di=x.dish_photo_index; if(di>=0&&P.urls[di])img=await coverFrom(P.urls[di],x.dish_box);
  const r={id:uid(),name:x.name||P.hint||'Рецепт',syn:[],cat:CM[x.category]?x.category:guess(x.name),meth:x.method||'raw',servings:Math.max(1,x.servings||1),yield:x.yield_g>0?x.yield_g:0,yw:x.yield_g>0,ings,steps:(x.steps||[]).slice(0,14),_new:true,src:P.files.length?'photo':'name',_ai:{note:x.note||'',sest:!!x.servings_estimated,gen:!!x.steps_generated}};
  if(img)r.img=img; if(!r.yw){ r.yield=0 } return r }
// ---- редактор: обложка, категория, шаги (вставляется в openRecipe)
function editorTop(RE){ return `<div class="rcovwrap">${cover(RE,'big')}<div class="rcovb"><label class="btn s sm">📷 ${RE.img?'Сменить':'Обложка'}<input type="file" id="rcovin" accept="image/*" hidden></label>${RE.img?'<button class="btn s sm" data-rcovdel="1">Убрать</button>':''}</div></div>
  ${RE._ai&&RE._ai.note?`<div class="hint rnote">🤖 ${esc(RE._ai.note)}${RE.ings.some(i=>i.est)?' · строки с ≈ — граммовки оценены, проверь':''}</div>`:RE.ings.some(i=>i.est)?'<div class="hint rnote">≈ — граммовки оценены, проверь</div>':''}` }
function editorCat(RE){ const c=catOf(RE); return `<label>Категория</label><div class="rchips rsel">${CATS.map(k=>`<button class="rch${c===k[0]?' on':''}" data-rsetcat="${k[0]}">${k[2]} ${k[1]}</button>`).join('')}</div>` }
function editorSteps(RE){ return `<h3>Приготовление${RE._ai&&RE._ai.gen?' <span class="mu">(примерно — от ИИ)</span>':''}</h3><textarea id="rst" rows="${Math.min(10,Math.max(3,(RE.steps||[]).length+1))}" placeholder="Каждый шаг с новой строки">${esc((RE.steps||[]).join('\n'))}</textarea>` }
function syncExtra(RE){ const t=$('#rst'); if(t)RE.steps=t.value.split('\n').map(s=>s.replace(/^\s*\d+[.)]\s*/,'').trim()).filter(Boolean) }
function click(d,t){
  if(d.rcat){ RC.cat=d.rcat; render.keep=true; render(); return true }
  if(d.rvcat){ RC.vcat=d.rvcat; vrecRefresh(); return true }
  if(d.ruse){ useRecipe(d.ruse); return true }
  if(d.iporc){ const [i,m]=d.iporc.split(':').map(Number), it=V&&V.items[i]; if(!it||!it.food)return true; it.g=R(it.food.po*m); it.note=''; recalc(it); renderItems(); return true }
  if(d.rbyname){ phOpen([],true); return true }
  if(d.rphdel!=null){ const P=RC.ph; if(!P)return true; P.hint=(($('#rphint')||{}).value||'').trim(); P.files.splice(+d.rphdel,1); P.urls.splice(+d.rphdel,1); phRender(); return true }
  if(t.id==='rpgo'){ phGo(); return true }
  if(d.rsetcat){ syncRecipe(); syncExtra(RE); RE.cat=d.rsetcat; openRecipe(); return true }
  if(d.rcovdel){ syncRecipe(); syncExtra(RE); delete RE.img; openRecipe(); return true }
  return false }
function change(t){
  if(t.id==='rpin'){ const fs=[...(t.files||[])]; t.value=''; if(fs.length)phOpen(fs); return true }
  if(t.id==='rpadd'){ const P=RC.ph, fs=[...(t.files||[])]; t.value=''; if(!P||!fs.length)return true; P.hint=(($('#rphint')||{}).value||'').trim(); fs.slice(0,4-P.files.length).forEach(f=>{P.files.push(f);P.urls.push(URL.createObjectURL(f))}); phRender(); return true }
  if(t.id==='rcovin'){ const f=t.files&&t.files[0]; t.value=''; if(!f||!RE)return true; syncRecipe(); syncExtra(RE); coverFrom(URL.createObjectURL(f),null).then(u=>{ if(u&&RE){RE.img=u; openRecipe()} }); return true }
  return false }
G.RCP={CATS,CM,catOf,emo,cover,view,pickerHtml,vrecRefresh,useRecipe,porcHtml,phOpen,fromAI,editorTop,editorCat,editorSteps,syncExtra,click,change,guess,state:RC};
})(window);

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
  if(P.busy&&!none){ sheet(`<div class="sh"><h2>Рецепт по фото</h2><button class="x" data-close="1" aria-label="Закрыть">✕</button></div>
   <div class="rscan"><img src="${P.urls[0]}" alt=""><i></i></div><div class="rscant"><span class="spin dark"></span> Читаю рецепт и вырезаю блюдо…</div><div class="mu" style="text-align:center;margin:4px 0 8px">Обычно 5–10 секунд — название, состав, шаги и КБЖУ заполню сам</div><div id="rpst"></div>`); return }
  sheet(`<div class="sh"><h2>${none?'Рецепт по названию':'Рецепт по фото'}</h2><button class="x" data-close="1" aria-label="Закрыть">✕</button></div>
   <div class="rphs">${P.urls.map((u,i)=>`<div class="rph"><img src="${u}" alt=""><button class="x" data-rphdel="${i}" aria-label="Убрать">✕</button></div>`).join('')}${P.files.length<4?`<label class="rph add">${SVG_CAM}<span>${none?'фото (необяз.)':'ещё фото'}</span><input type="file" id="rpadd" accept="image/*" multiple hidden></label>`:''}</div>
   <label>${none?'Название блюда':'Название или уточнение (необязательно)'}</label><input id="rphint" value="${esc(P.hint)}" placeholder="${none?'например: сырники, плов с курицей, оливье':'например: «Мамин борщ», «на 4 порции»'}">
   <div class="mu" style="margin:8px 2px 12px">${none?'Напишу состав с типичными граммовками, шаги и КБЖУ — потом поправишь. Фото блюда станет обложкой.':'Список продуктов (печатный или от руки), страница книги, скриншот, фото продуктов или готового блюда. До 4 фото.'}</div>
   <div id="rpst"></div><button class="btn rbig" id="rpgo" ${P.busy?'disabled':''}>✨ Распознать</button>`);
  if(byName||none)setTimeout(()=>{ const h=$('#rphint'); if(h&&!h.value)try{h.focus()}catch(e){} },60) }
function toJpeg(url,max,q){ return phCanvas(url,max).then(c=>c.toDataURL('image/jpeg',q)) }
// v1.22.1: обложка из «грязного» фото. Рамка ИИ — только подсказка (она грубая, ±10–20 %): по пикселям ищем само блюдо —
// связную «цветную» область (еда: насыщенный цвет; текст/интерфейс/посуда/стол — серые), которая сильнее всего пересекается с рамкой ИИ,
// добавляем запас на край тарелки и вырезаем 4:3 внутри неё. Не нашли — центральная обрезка.
function dishRect(d,W,H,box){ const n=W*H, m=new Uint8Array(n);
  for(let p=0;p<n;p++){ const r=d[p*4],g=d[p*4+1],b=d[p*4+2], mx=Math.max(r,g,b), mn=Math.min(r,g,b); m[p]=mx>58&&(mx-mn)/mx>.24?1:0 }
  const R2=Math.max(1,Math.round(W/80)), dm=new Uint8Array(n);  // расширение маски — склеиваем кусочки еды (зелень, сметана, гренки)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){ if(!m[y*W+x])continue; for(let yy=Math.max(0,y-R2);yy<=Math.min(H-1,y+R2);yy++)for(let xx=Math.max(0,x-R2);xx<=Math.min(W-1,x+R2);xx++)dm[yy*W+xx]=1 }
  const lab=new Int32Array(n).fill(-1), comps=[]; const bx=box&&box.length===4?box:[.2,.2,.8,.8]; const X0=bx[0]*W,Y0=bx[1]*H,X1=bx[2]*W,Y1=bx[3]*H;
  for(let s0=0;s0<n;s0++){ if(!dm[s0]||lab[s0]>=0)continue; const id=comps.length, st=[s0]; lab[s0]=id; let c={px:0,inb:0,x0:W,y0:H,x1:0,y1:0};
    while(st.length){ const p=st.pop(), x=p%W, y=(p/W)|0; if(m[p]){ c.px++; if(x>=X0&&x<=X1&&y>=Y0&&y<=Y1)c.inb++; if(x<c.x0)c.x0=x; if(x>c.x1)c.x1=x; if(y<c.y0)c.y0=y; if(y>c.y1)c.y1=y }
      if(x>0&&dm[p-1]&&lab[p-1]<0){lab[p-1]=id;st.push(p-1)} if(x<W-1&&dm[p+1]&&lab[p+1]<0){lab[p+1]=id;st.push(p+1)} if(y>0&&dm[p-W]&&lab[p-W]<0){lab[p-W]=id;st.push(p-W)} if(y<H-1&&dm[p+W]&&lab[p+W]<0){lab[p+W]=id;st.push(p+W)} }
    comps.push(c) }
  const best=comps.filter(c=>c.px>n*.025&&c.inb>0).sort((a,b)=>b.inb-a.inb)[0];
  if(!best)return null;
  // запас ~7 % на край посуды, но не дальше рамки ИИ (там уже посторонний текст/предметы)
  const w=best.x1-best.x0+1, h=best.y1-best.y0+1, ex=w*.07, ey=h*.07;
  const L=Math.max(best.x0-ex,Math.min(best.x0,X0)), T=Math.max(best.y0-ey,Math.min(best.y0,Y0)), Rr=Math.min(best.x1+1+ex,Math.max(best.x1+1,X1)), B=Math.min(best.y1+1+ey,Math.max(best.y1+1,Y1));
  return [Math.max(0,L/W),Math.max(0,T/H),Math.min(1,Rr/W),Math.min(1,B/H)] }
function cropRect(im,box){ let r=null; try{ const W=160, H=Math.max(40,Math.round(W*im.height/im.width)), c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); g.drawImage(im,0,0,W,H); r=dishRect(g.getImageData(0,0,W,H).data,W,H,box) }catch(e){}
  const how=r?'dish':'center'; if(!r)r=[.15,.15,.85,.85];  // запасной вариант — центр кадра
  let x0=r[0]*im.width,y0=r[1]*im.height,w=(r[2]-r[0])*im.width,h=(r[3]-r[1])*im.height; const ar=4/3;
  if(w/h>ar){ const nw=h*ar; x0+=(w-nw)/2; w=nw } else { const nh=w/ar; y0+=(h-nh)/2; h=nh }
  return {x0,y0,w,h,how,r} }
function coverFrom(url,box){ return new Promise(res=>{ const im=new Image(); im.onload=()=>{ try{ const q=cropRect(im,box);
    const c=document.createElement('canvas'); c.width=480; c.height=360; c.getContext('2d').drawImage(im,q.x0,q.y0,q.w,q.h,0,0,480,360); RC.lastCrop={how:q.how,rect:[q.x0/im.width,q.y0/im.height,(q.x0+q.w)/im.width,(q.y0+q.h)/im.height],ai:box,dish:q.r}; res(c.toDataURL('image/jpeg',.78)) }catch(e){ console.warn('[kbju] обложка:',e&&e.message); res(null) } }; im.onerror=()=>res(null); im.src=url }) }

async function phGo(){ const P=RC.ph; if(!P||P.busy)return; P.hint=(($('#rphint')||{}).value||'').trim(); if(!P.files.length&&!P.hint){ toast('Добавь фото или напиши название'); return }
  if(navigator.onLine===false){ toast('Нет интернета — распознавание недоступно'); return }
  P.busy=true; if(P.files.length&&!$('.rscan'))phRender(); const b=$('#rpgo'); if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> Читаю рецепт…'} const st=$('.rscan')?null:$('#rpst'); if(st)st.innerHTML='<div class="mu" style="margin-bottom:8px">Обычно 5–10 секунд</div>';
  try{ const imgs=await Promise.all(P.urls.map(u=>toJpeg(u,1600,.85))); const j=await AIP.recipe(imgs,P.hint); if(RC.ph!==P)return;
    const draft=await fromAI(j.recipe,P); P.busy=false; RC.ph=null;
    if(draft.ings.length&&autoSave(draft)){ RE=null; if(tab==='recipes'){ render.keep=true; render() } openView(draft.id,true); toast('✓ «'+draft.name+'» в рецептах') }
    else { RE=draft; closeSheet(); openRecipe(); toast(draft.ings.length?'Проверь и сохрани':'Не нашёл продуктов — добавь вручную') } }
  catch(e){ console.warn('[kbju] рецепт по фото:',e&&e.message); if(RC.ph!==P)return; P.busy=false; if(!$('#rpgo'))phRender(); const b2=$('#rpgo'); if(b2){b2.disabled=false;b2.textContent='✨ Попробовать ещё раз'}
    const s2=$('#rpst'); if(s2)s2.innerHTML=`<div class="iwarn">${/429/.test(e&&e.message)?'Слишком часто — подожди минуту.':'Не получилось распознать (сеть?). Попробуй ещё раз.'}</div>` } }
// v1.22.1: «просто скинул фото» — рецепт сохраняется сам (как кнопка «Сохранить»), потом можно поправить
function autoSave(d){ const r=JSON.parse(JSON.stringify(d)); delete r._new; delete r._ai; delete r._auto; if(!r.yw){ r.yield=recipeNut(r).cooked; r.yw=false } if(!r.cat)r.cat=catOf(r);
  S.recipes.push(r); try{ save() }catch(e){ delete r.img; try{ save(); toast('Память браузера заполнена — без обложки') }catch(e2){ S.recipes.pop(); return false } } if(!r.img)delete d.img; dirty(); RC.cat='all'; delete d._new; return true }
const ML=n=>/масло/.test(n)?.92:/мед|сироп|сгущ/.test(n)?1.35:1;
async function fromAI(x,P){ const ix=index().filter(x=>!x.r);
  const ings=(x.ingredients||[]).map(it=>{ const g=Math.max(1,Math.round(it.amount*(it.unit==='ml'?ML(it.name):1)));
    const m=AIP.local(KP,ix,{name:it.name,kcal100:it.kcal100}), f=m.food;
    const o=f?{n:f.n,g,k:f.k,p:f.p,f:f.f,c:f.c,cat:f.cat||'',m:f.m||microOf(f.n)||undefined}:{n:it.name,g,k:it.kcal100,p:it.p100,f:it.f100,c:it.c100,cat:'',ai:1};
    if(it.estimated)o.est=1; if(it.said)o.said=it.said; return o });
  let img=null; let di=x.dish_photo_index; if(di<0&&P.urls.length&&/dish|screenshot/.test(x.kind||''))di=0;  // блюдо на фото есть, а номер не дан — берём первое фото
  if(di>=0&&P.urls[di])img=await coverFrom(P.urls[di],di===x.dish_photo_index?x.dish_box:null);
  const r={id:uid(),name:x.name||P.hint||'Рецепт',syn:[],cat:CM[x.category]?x.category:guess(x.name),meth:x.method||'raw',servings:Math.max(1,x.servings||1),yield:x.yield_g>0?x.yield_g:0,yw:x.yield_g>0,ings,steps:(x.steps||[]).slice(0,14),_new:true,src:P.files.length?'photo':'name',_ai:{note:x.note||'',sest:!!x.servings_estimated,gen:!!x.steps_generated}};
  if(img)r.img=img; if(!r.yw){ r.yield=0 } return r }
// ---- v1.22.2: просмотр сохранённого рецепта — только «Съесть», «Изменить», «Удалить»; «Сохранить» — лишь в правке и только после изменений
const snap=r=>JSON.stringify({n:r.name,c:catOf(r),m:r.meth||'raw',s:r.servings,y:r.yw?r.yield:0,yw:!!r.yw,i:(r.ings||[]).map(i=>[i.n,+i.g||0]),st:r.steps||[],img:r.img||''});
const changed=r=>r&&r._orig!=null&&snap(r)!==r._orig;
function openView(id,saved){ const r=S.recipes.find(x=>x.id===id); if(!r){ closeSheet(); return } const {n,sv}=servOf(r), kp=n.k*sv/100;
  sheet(`<div class="sh"><h2 class="rvt">${esc(r.name)}</h2><button class="x" data-close="1" aria-label="Закрыть">✕</button></div>
   ${saved?'<div class="hint rsaved">✓ Сохранено в «Рецепты»</div>':''}${cover(r,'big')}
   <div class="rvm"><span class="rvc">${CM[catOf(r)][2]} ${CM[catOf(r)][1]}</span><span class="mu">${r.servings} ${plur(r.servings,'порция','порции','порций')} · выход ${R(n.y)} г</span></div>
   <div class="card rvk"><div class="rvkp"><b>${R(kp)}</b><span>ккал в порции ${sv} г</span></div><div class="rvkm">${chips({p:n.p*sv/100,f:n.f*sv/100,c:n.c*sv/100})}</div><div class="mu rvk100">на 100 г: ${R(n.k)} ккал · Б ${R1(n.p)} · Ж ${R1(n.f)} · У ${R1(n.c)}</div></div>
   <h3>Ингредиенты</h3><div class="card rvi">${r.ings.map(i=>`<div class="rvr"><span class="fe">${foodEmoji(i.n)}</span><span class="rvn">${esc(i.n)}</span><span class="rvg">${i.est?'≈ ':''}${R(i.g)} г</span></div>`).join('')}</div>
   ${(r.steps||[]).length?`<h3>Приготовление</h3><ol class="rvs">${r.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}
   <button class="lnk" style="margin:4px 2px 12px" data-recinfo="${r.id}">Витамины и минералы порции →</button>
   <div class="rvb"><button class="btn rbig" data-userec="${r.id}">🍽 Съесть</button><div class="rvb2"><button class="btn s" data-redit="${r.id}">✏️ Изменить</button><button class="btn s rdl" data-rremove="${r.id}">🗑 Удалить</button></div></div>`) }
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
  if(t.id==='rpin'){ const fs=[...(t.files||[])]; t.value=''; if(fs.length){ phOpen(fs); phGo() } return true }  // выбрал фото — сразу распознаём
  if(t.id==='rpadd'){ const P=RC.ph, fs=[...(t.files||[])]; t.value=''; if(!P||!fs.length)return true; P.hint=(($('#rphint')||{}).value||'').trim(); fs.slice(0,4-P.files.length).forEach(f=>{P.files.push(f);P.urls.push(URL.createObjectURL(f))}); phRender(); return true }
  if(t.id==='rcovin'){ const f=t.files&&t.files[0]; t.value=''; if(!f||!RE)return true; syncRecipe(); syncExtra(RE); coverFrom(URL.createObjectURL(f),null).then(u=>{ if(u&&RE){RE.img=u; openRecipe()} }); return true }
  return false }
G.RCP={openView,snap,changed,coverFrom,dishRect,CATS,CM,catOf,emo,cover,view,pickerHtml,vrecRefresh,useRecipe,porcHtml,phOpen,fromAI,editorTop,editorCat,editorSteps,syncExtra,click,change,guess,state:RC};
})(window);

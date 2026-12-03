// v1.24.0: раздел «Продукты» — свои товары из фото/ручного ввода, граммы и «1 шт», поиск, правка, удаление
(function(G){
'use strict';
const R=Math.round, R1=x=>Math.round(x*10)/10, esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const plur=(n,a,b,c)=>{ n=Math.abs(n)%100; const m=n%10; return n>10&&n<20?c:m>1&&m<5?b:m===1?a:c };
const P={sec:'recipes',q:'',edit:null};
function migrate(){ let ch=false; (S.custom||[]).forEach(c=>{ if(!c.id){c.id=uid();ch=true} }); if(ch)try{save()}catch(e){} }
function list(){ return S.custom||[] }
function byId(id){ return list().find(x=>x.id===id) }
function norm(s){ return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim() }
function search(q){ const L=list(), qq=norm(q); if(!qq)return L.slice().reverse();
  return L.filter(f=>[f.n,f.brand,f.flavor].concat(f.s||[]).some(x=>norm(x).includes(qq))).reverse() }
function aliases(f){ const out=[]; const add=x=>{ x=String(x||'').replace(/\s+/g,' ').trim(); if(x&&!out.some(y=>norm(y)===norm(x))&&norm(x)!==norm(f.n))out.push(x) };
  (f.s||[]).forEach(add); add(f.brand); if(f.brand&&f.n){ const short=f.n.replace(new RegExp(f.brand.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),'').trim(); add(short); add((f.brand+' '+short).trim()) }
  if(f.flavor)add(f.flavor); return out.slice(0,8) }
function upsert(f){ migrate();
  const ing=String(f.ing||'').replace(/\s+/g,' ').trim().slice(0,800);
  const row={id:f.id||uid(),n:String(f.n||'').trim(),k:R(+f.k||0),p:+(+f.p||0).toFixed(1),f:+(+f.f||0).toFixed(1),c:+(+f.c||0).toFixed(1),
    po:R(+f.po||f.pc||f.net||100)||100,pc:f.pc&&+f.pc>=5&&+f.pc<=800?R(+f.pc):undefined,net:f.net&&+f.net>=5?R(+f.net):undefined,
    brand:f.brand?String(f.brand).trim():undefined,flavor:f.flavor?String(f.flavor).trim():undefined,
    url:f.url||undefined,code:f.code||undefined,src:f.src||'custom',srcLabel:f.srcLabel||undefined,ing:ing||undefined,s:aliases(f),cat:f.cat||'',m:f.m,own:1};
  if(!row.n)return null;
  const i=S.custom.findIndex(c=>c.id===row.id||(!f.id&&norm(c.n)===norm(row.n)&&( !row.code||c.code===row.code)));
  if(i>=0){ row.id=S.custom[i].id; row.m=row.m||S.custom[i].m; S.custom[i]=Object.assign({},S.custom[i],row) } else S.custom.push(row);
  save(); dirty(); return row }
function remove(id){ const i=S.custom.findIndex(c=>c.id===id); if(i<0)return; S.custom.splice(i,1); save(); dirty() }
function foodOf(f){ return Object.assign({},f,{own:1,used:S.used[f.n],po:f.po||f.pc||f.net||100}) }
function tabHtml(){ const sec=P.sec||'recipes';
  const bar=`<div class="rseg">${[['recipes','🍲 Рецепты',S.recipes.length],['products','🛒 Продукты',list().length]].map(([k,n,c])=>`<button class="rsg${sec===k?' on':''}" data-rsec="${k}">${n}${c?`<i>${c}</i>`:''}</button>`).join('')}</div>`;
  return bar+(sec==='products'?view():RCP.view()) }
function view(){ migrate(); const q=P.q, L=search(q);
  let h=`<div class="card rhead"><div class="rht"><div><h2>Мои продукты</h2><div class="mu">${list().length?list().length+' '+plur(list().length,'продукт','продукта','продуктов')+' · называй голосом или добавь в рецепт':'Сфотографируй упаковку или товар — найду КБЖУ на 100 г'}</div></div></div>
   <label class="btn rbig">📷 Продукт по фото<input type="file" id="pfin" accept="image/*" hidden></label>
   <div class="rbtns rbtns2"><button class="btn s" data-pfnew="1">＋ Вручную</button></div>
   ${list().length?`<div class="row" style="margin-top:12px"><input id="pfq" placeholder="Найти: сырок, экспонента…" value="${esc(q)}"></div>`:''}</div>`;
  if(!list().length) return h+`<div class="card rempty"><div class="rei">🧀🥛🍫</div><b>Продуктов пока нет</b><div class="mu">Фото лица упаковки или этикетки. Разберу бренд, КБЖУ на 100 г и вес штуки — потом укажешь, сколько граммов съел.</div></div>`;
  if(!L.length) return h+`<div class="card rempty"><b>Ничего не нашлось</b><div class="mu">Попробуй часть названия или бренд.</div></div>`;
  h+=`<div class="rgrid pgrid">${L.map(f=>`<button class="rcard" data-pfopen="${f.id}"><div class="rcov c-snack"><span>${(typeof foodEmoji==='function'?foodEmoji(f.n):'🧀')}</span></div><span class="rcn">${esc(f.n)}</span><span class="rcm">🔥 ${R(f.k)} ккал / 100 г</span><span class="rcc">${esc([f.brand,f.pc?('1 шт ≈ '+f.pc+' г'):''].filter(Boolean).join(' · '))}</span></button>`).join('')}</div>`;
  return h }
function pickerHtml(){ migrate(); const L=list();
  if(!L.length) return `<div class="vrec vprod"><div class="vrh"><b>🛒 Мои продукты</b><label class="lnk">📷 добавить по фото<input type="file" id="pfin" accept="image/*" hidden></label></div><div class="mu">Сфотографируй упаковку — продукт появится здесь, и его можно назвать голосом.</div></div>`;
  const shown=L.slice(-12).reverse();
  return `<div class="vrec vprod"><div class="vrh"><b>🛒 Мои продукты</b><span class="mu">нажми — укажешь граммы</span></div><div class="vrl">${shown.map(f=>`<button class="vrc" data-pfuse="${f.id}"><div class="rcov sm c-snack"><span>${(typeof foodEmoji==='function'?foodEmoji(f.n):'🧀')}</span></div><span class="rcn">${esc(f.n)}</span><span class="rcm">${R(f.k)} ккал /100 г${f.pc?' · '+f.pc+' г':''}</span></button>`).join('')}</div></div>` }
function eatList(pc,net){ const btns=[], piece=+pc||0, pack=+net||0, base=piece||pack;
  if(base){ const half=R(base/2); if(half>=5)btns.push([half,'½']) }
  if(piece) btns.push([piece,'1 шт']);
  if(pack) btns.push([pack,'вся упаковка']);
  else if(piece) btns.push([piece,'вся упаковка']);
  [50,100].forEach(n=>btns.push([n,n+' г']));
  return btns }
function eatHtml(pc,net,g,attr,prefix){ const val=v=>prefix!=null?prefix+':'+v:v;
  return `<div class="porc">${eatList(pc,net).map(([v,l])=>`<button class="pch${Math.abs((+g||0)-v)<1?' on':''}" ${attr}="${val(v)}">${l}</button>`).join('')}</div>` }
function gramsHtml(it,i){ const f=it&&it.food; if(!f||!(f.own||f.src==='photo'||f.src==='custom'||(f.pc&&S.custom.some(c=>c.n===f.n))))return '';
  return eatHtml(f.pc,f.net,it.g,'data-ipg',i) }
function useInVoice(id){ const f=byId(id); if(!f||!V)return; const food=foodOf(f); const g=food.pc&&food.pc<=600?food.pc:food.po||100;
  const meal=($('#vmeal')&&$('#vmeal').value)||V.meal||(cur===dk()?KP.defaultMeal():'обед');
  const it={meal,text:f.n,raw:'мой продукт',g,num:g,unit:'g',after:false,food,alts:[food],cands:[food],full:true,all:true,unsure:false,fix:[],note:food.pc&&g===food.pc?('1 шт ≈ '+food.pc+' г'):''};
  if(typeof recalc==='function')recalc(it); else Object.assign(it,KP.nutr(food,g));
  V.items.push(it); renderItems(); const el=document.querySelectorAll('#vres .pi'); const last=el[el.length-1]; if(last)try{last.scrollIntoView({block:'nearest',behavior:'smooth'})}catch(e){} }
function openCard(id,opts){ migrate(); const f=id?byId(id):{n:'',k:'',p:'',f:'',c:'',po:100,pc:'',brand:'',src:'custom'}; if(id&&!f)return;
  P.edit={id:f.id||null,meal:(opts&&opts.meal)||(cur===dk()?KP.defaultMeal():'обед'),g:f.pc&&f.pc<=600?f.pc:f.po||100};
  renderCard(f,opts||{}) }
function renderCard(f,opts){ const E=P.edit, g=+E.g||0, k=f.k||0, n=KP.nutr({k:+f.k||0,p:+f.p||0,f:+f.f||0,c:+f.c||0},g);
  const pc=+f.pc||0, neu=(!E.id);
  const inp=(id,v,l,mode)=>`<div><label>${l}</label><input id="${id}" type="number" inputmode="${mode||'decimal'}" value="${esc(v)}"></div>`;
  sheet(`<div class="sh"><h2>${neu?'Новый продукт':esc(f.n||'Продукт')}</h2><button class="x" data-close="1" aria-label="Закрыть">✕</button></div>
   ${!neu&&f.srcLabel?`<div class="mu psrc">${esc(f.srcLabel)}${f.url?` · <a href="${esc(f.url)}" target="_blank" rel="noopener">источник</a>`:''}${f.code?' · штрихкод '+esc(f.code):''}</div>`:''}
   <label>Название</label><input id="pfn" value="${esc(f.n||'')}" placeholder="например: сырок Б.Ю. Александров ваниль">
   <div class="g2"><div><label>Бренд</label><input id="pfbr" value="${esc(f.brand||'')}" placeholder="необязательно"></div><div><label>1 шт, г</label><input id="pfpc" type="number" inputmode="numeric" value="${esc(f.pc||'')}" placeholder="если штучный"></div></div>
   <div class="g2"><div><label>Упаковка, г</label><input id="pfnet" type="number" inputmode="numeric" value="${esc(f.net||'')}" placeholder="вся пачка"></div><div></div></div>
   <label>Состав</label><textarea id="pfing" rows="${f.ing?3:2}" placeholder="если известен">${esc(f.ing||'')}</textarea>
   <div class="mu" style="margin-top:8px">На 100 г</div><div class="g4">${inp('pfk',f.k,'Ккал')}${inp('pfp',f.p,'Б')}${inp('pff',f.f,'Ж')}${inp('pfc',f.c,'У')}</div>
   <div class="g2"><div><label>Съел, г</label><input id="pfg" type="number" inputmode="numeric" value="${esc(E.g)}"></div><div><label>Куда записать</label><select id="pfm">${MEALS.map(m=>`<option ${E.meal===m?'selected':''}>${m}</option>`).join('')}</select></div></div>
   <div class="porc" id="pfgb">${eatList(pc,f.net).map(([v,l])=>`<button class="pch${Math.abs(g-v)<1?' on':''}" data-pfg="${v}">${l}</button>`).join('')}</div>
   <div class="kv" id="pfsum" style="margin-top:6px"><span>${g?R(g)+' г':''}</span><span>${g?`<b>${R(n.k)}</b> ккал · Б ${R1(n.p)} · Ж ${R1(n.f)} · У ${R1(n.c)}`:''}</span></div>
   <div class="rvb"><button class="btn rbig" data-pfsave="day">🍽 В дневник</button><div class="rvb2"><button class="btn s" data-pfsave="db">💾 Сохранить</button>${E.id?'<button class="btn s rdl" data-pfdel="1">🗑 Удалить</button>':''}</div>
   ${E.id?'<div class="mu" style="margin-top:8px;text-align:center">В рецепт: открой рецепт → «＋ Ингредиент» и найди этот продукт.</div>':''}</div>`) }
function gramBtns(pc,net,g){ return eatList(pc,net).map(([v,l])=>`<button class="pch${Math.abs((+g||0)-v)<1?' on':''}" data-pfg="${v}">${l}</button>`).join('') }
function syncCard(){ if(!P.edit)return null;
  const v=id=>($('#'+id)||{}).value||'';
  const f={id:P.edit.id,n:v('pfn').trim(),brand:v('pfbr').trim(),k:+v('pfk')||0,p:+v('pfp')||0,f:+v('pff')||0,c:+v('pfc')||0,pc:+v('pfpc')||0,net:+v('pfnet')||0,ing:v('pfing').trim(),po:+v('pfg')||100,src:'custom'};
  P.edit.g=v('pfg'); P.edit.meal=v('pfm')||P.edit.meal; return f }
function liveSum(){ const f=syncCard(); if(!f)return; const g=+P.edit.g||0, n=KP.nutr(f,g); const e=$('#pfsum'); if(e)e.innerHTML=`<span>${g?R(g)+' г':''}</span><span>${g?`<b>${R(n.k)}</b> ккал · Б ${R1(n.p)} · Ж ${R1(n.f)} · У ${R1(n.c)}`:''}</span>`;
  const b=$('#pfgb'); if(b)b.innerHTML=eatList(+f.pc||0,f.net).map(([v,l])=>`<button class="pch${Math.abs(g-v)<1?' on':''}" data-pfg="${v}">${l}</button>`).join('') }
function saveCard(mode){ const f=syncCard(); if(!f||!f.n)return toast('Впиши название'); if(!(f.k||f.p||f.c))return toast('Впиши КБЖУ на 100 г');
  const row=upsert(Object.assign({},byId(f.id)||{},f,{po:f.pc||f.po||100})); if(!row)return;
  if(mode!=='day'){ closeSheet(); if(tab==='recipes'){ render.keep=true; render() } toast('✓ «'+row.n+'» в продуктах'); return }
  const g=+P.edit.g||0; if(!g)return toast('Сколько грамм съел?');
  const n=KP.nutr(row,g);
  (S.days[cur]=day(cur).slice()).push({id:uid(),meal:P.edit.meal,name:row.n,g:R(g),k:n.k,p:n.p,f:n.f,c:n.c,k100:row.k,p100:row.p,f100:row.f,c100:row.c,cat:row.cat||'',src:'custom',m100:row.m});
  S.used[row.n]=(S.used[row.n]||0)+1; save(); dirty(); closeSheet(); tab='diary'; render();
  toast(`${row.n} ${R(g)} г, ${R(n.k)} ккал → ${P.edit.meal}`) }
function delCard(){ const f=syncCard(); if(!f||!f.id)return; if(!confirm('Удалить «'+(f.n||'продукт')+'» из своих продуктов?'))return;
  remove(f.id); closeSheet(); if(tab==='recipes'){ render.keep=true; render() } toast('Удалено') }
function click(d,t){
  if(d.rsec){ P.sec=d.rsec; if(tab==='recipes'){ render.keep=true; render() } return true }
  if(d.pfopen){ openCard(d.pfopen); return true }
  if(d.pfnew){ openCard(null); return true }
  if(d.pfuse){ useInVoice(d.pfuse); return true }
  if(d.pfg!=null){ if(P.edit){ const el=$('#pfg'); if(el)el.value=d.pfg; P.edit.g=d.pfg; liveSum() } return true }
  if(d.ipg){ const [i,v]=d.ipg.split(':').map(Number), it=V&&V.items[i]; if(!it||!it.food)return true; it.g=v; it.note=''; if(typeof recalc==='function')recalc(it); renderItems(); return true }
  if(d.pfsave){ saveCard(d.pfsave); return true }
  if(d.pfdel){ delCard(); return true }
  return false }
function change(t){
  if(t.id==='pfin'){ const f=t.files&&t.files[0]; t.value=''; if(f&&typeof photoStart==='function')photoStart(f); return true }
  if(t.id==='pfq'){ P.q=t.value; if(tab==='recipes'&&P.sec==='products'){ render.keep=true; render(); const e=$('#pfq'); if(e){ e.focus(); try{e.setSelectionRange(e.value.length,e.value.length)}catch(x){} } } return true }
  if(P.edit&&/^pf/.test(t.id)){ liveSum(); return true }
  return false }
function labelOfTab(){ return P.sec==='products'?'Продукты':'Рецепты' }
G.PROD={migrate,upsert,remove,list,byId,foodOf,tabHtml,view,pickerHtml,gramsHtml,eatList,eatHtml,openCard,useInVoice,click,change,labelOfTab,state:P};
})(typeof window!=='undefined'?window:globalThis);

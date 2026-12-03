// v1.20.0: ИИ-разбор фразы (tb-kbju-parse на Tokyo, xAI). Сначала ИИ (таймаут 6 с), при любой ошибке — локальный парсер.
// Значения ИИ сверяются с локальной базой: если в базе есть тот же продукт с близкой калорийностью — берём базу (единообразно, с микроэлементами).
(function(G){
const AIP={url:'https://202-78-167-230.sslip.io/kbju-api/parse',token:'HdGfmesmaNOBjds6qPEJngHMo4sXmdpM',timeout:6000,last:null};
AIP.call=function(text,ms){ const ac=typeof AbortController!=='undefined'?new AbortController():null; const to=setTimeout(()=>ac&&ac.abort(),ms||AIP.timeout);
  // text/plain — «простой» запрос без preflight (на один круг быстрее)
  return fetch(AIP.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:AIP.token,text:String(text).slice(0,600)}),signal:ac&&ac.signal,cache:'no-store'})
    .then(r=>{ if(!r.ok)throw new Error('http '+r.status); return r.json() }).then(j=>{ if(!j||!Array.isArray(j.items)||!j.items.length)throw new Error('empty'); AIP.last=j; return j.items })
    .finally(()=>clearTimeout(to)) };
// прогрев соединения (DNS+TLS до Tokyo) при открытии окна ввода — первый разбор быстрее
AIP.warm=function(){ const n=Date.now(); if(AIP._w&&n-AIP._w<60000)return; AIP._w=n; try{ fetch(AIP.url.replace(/parse$/,'health'),{mode:'no-cors',cache:'no-store'}).catch(()=>{}) }catch(e){} };
// v1.21: голос → текст (+ сразу разбор) одним запросом: /transcribe (xAI Speech-to-Text)
AIP.pre=null;
AIP.transcribe=function(blob,fmt,parse){ const ac=typeof AbortController!=='undefined'?new AbortController():null; const to=setTimeout(()=>ac&&ac.abort(),20000);
  const u=AIP.url.replace(/parse$/,'transcribe')+'?t='+encodeURIComponent(AIP.token)+'&fmt='+encodeURIComponent(fmt||'mp4')+'&parse='+(parse?1:0);
  return fetch(u,{method:'POST',headers:{'Content-Type':'text/plain'},body:blob,signal:ac&&ac.signal,cache:'no-store'})
    .then(r=>{ if(!r.ok)throw new Error('http '+r.status); return r.json() }).then(j=>{ if(j&&j.text&&Array.isArray(j.items)&&j.items.length)AIP.pre={text:String(j.text).trim(),items:j.items,at:Date.now()}; return j })
    .finally(()=>clearTimeout(to)) };
AIP.take=function(text){ const p=AIP.pre; if(p&&p.text===String(text).trim()&&Date.now()-p.at<120000){ AIP.pre=null; return p.items } return null };
// v1.22: рецепт по фото/названию — /recipe-photo (xAI vision), 60 с
AIP.recipe=function(images,hint){ const ac=typeof AbortController!=='undefined'?new AbortController():null; const to=setTimeout(()=>ac&&ac.abort(),60000);
  return fetch(AIP.url.replace(/parse$/,'recipe-photo'),{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:AIP.token,images:images||[],hint:String(hint||'').slice(0,200)}),signal:ac&&ac.signal,cache:'no-store'})
    .then(r=>{ if(!r.ok)throw new Error('http '+r.status); return r.json() }).then(j=>{ if(!j||!j.recipe)throw new Error('empty'); return j }).finally(()=>clearTimeout(to)) };
// v1.24: продукт по фото — /product-photo (vision + OFF + поиск), 75 с (Caddy 90 с)
AIP.product=function(images,opt){ opt=opt||{}; const ac=typeof AbortController!=='undefined'?new AbortController():null; const to=setTimeout(()=>ac&&ac.abort(),75000);
  return fetch(AIP.url.replace(/parse$/,'product-photo'),{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:AIP.token,images:images||[],hint:String(opt.hint||'').slice(0,200),barcode:String(opt.barcode||'')}),signal:ac&&ac.signal,cache:'no-store'})
    .then(r=>{ if(!r.ok)throw new Error('http '+r.status); return r.json() }).then(j=>{ if(!j||!j.product)throw new Error('empty'); return j }).finally(()=>clearTimeout(to)) };
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
AIP.food=function(x){ return {n:cap(String(x.name).trim()),k:+x.kcal100,p:+x.p100,f:+x.f100,c:+x.c100,cat:x.unit==='ml'?'drink':'',ml:x.unit==='ml',src:'ai'} };
// локальный продукт той же природы и близкой калорийности
AIP.local=function(KP,index,x){ const al=KP.search(index,x.name,6)||[]; const k=+x.kcal100, ok=f=>f&&f.src!=='offru'&&Math.abs(f.k-k)<=Math.max(20,k*.3);
  const b=al.find(a=>(a.full||a.all)&&!a.fz&&ok(a.food)); return {food:b?b.food:null,alts:al.map(a=>a.food)} };
AIP.toItems=function(KP,index,list,meal){ return list.map(x=>{ const m=AIP.local(KP,index,x), ai=AIP.food(x);
  // v1.22.3: назван бренд (Hyper, Ehrmann, Чудо, Danone, «Победа вкуса»…) — товар с этикетки важнее оценки ИИ и общей базы
  const bm=KP.brandFood?KP.brandFood(index,[x.name,x.said]):null; if(bm){ m.food=bm.food; m.alts=bm.alts.concat(m.alts) }
  const food=m.food||ai; let g=Math.max(1,Math.round(+x.amount)); if(bm&&bm.food.pc&&x.unit!=='ml'){ if(x.pcs>0)g=Math.round(x.pcs*bm.food.pc); else if(x.default_portion)g=bm.food.pc }
  const lo=t=>String(t||'').toLowerCase().replace(/ё/g,'е'), said=lo(x.said); const fix=String(x.fixed||'').split(/\s*[,;]\s*/).filter(s=>/→/.test(s)&&s.length<60&&said.includes(lo(s.split('→')[0]).trim()));
  let note=''; if(x.pcs>0)note=(Math.round(x.pcs*10)/10)+' шт ≈ '+g+' '+(x.unit==='ml'?'мл':'г'); else if(x.default_portion)note='количество не названо — порция '+g+' '+(x.unit==='ml'?'мл':'г');
  const cands=[food].concat(m.food?[ai]:[]).concat(m.alts.filter(f=>f!==food)).slice(0,3);
  const it={meal:x.meal||meal,text:x.name,raw:x.said||x.name,g,num:g,unit:x.unit==='ml'?'ml':'g',after:false,food,alts:[food].concat(m.alts.filter(f=>f!==food)),cands,full:true,all:true,unsure:false,fix,note,ai:true,aiFood:ai};
  return Object.assign(it,KP.nutr(food,g)) }) };
if(typeof module!=='undefined'&&module.exports)module.exports=AIP; else G.AIP=AIP;
})(typeof window!=='undefined'?window:globalThis);

// node tests/ai.test.js — те же фразы, что dictation.test.js (+ «капучино с пакетиком сахара»), но через ИИ-путь (tb-kbju-parse) как в приложении.
// Допуск ккал ±20 %, граммы ±5 %. Сети (Додо…) — локально, как в приложении. KBJU_CONC — параллельность, KBJU_GAP — пауза между запросами, мс.
global.self=global; require('../db.js'); require('./chains_node.js'); const P=require('../parser.js'); const AIP=require('../ai.js'); const fs=require('fs');
const ix=P.makeIndex(self.FOODS,[]); const NOW=new Date(2026,11,1,13,0);
const src=fs.readFileSync(__dirname+'/dictation.test.js','utf8'); const C=eval(src.slice(src.indexOf('const C=[')+8,src.indexOf('];\nlet ok')+1));
C.push(['капучино с пакетиком сахара',[['капучино',250,45],['сахар',5,399]]]);
const CONC=+process.env.KBJU_CONC||1, GAP=+process.env.KBJU_GAP||0; const lat=[]; const low=s=>String(s).toLowerCase().replace(/ё/g,'е');
const nameOk=(n,e)=>{ n=low(n); e=low(e); if(n.includes(e))return true; return e.split(/\s+/).every(w=>n.split(/[\s-]+/).some(x=>x.slice(0,Math.min(5,w.length-1))===w.slice(0,Math.min(5,w.length-1)))) };
async function one(ph){ if(P.chainIn(ph)){ return {via:'local',r:P.parse(ph,{index:ix,now:NOW})} }
  const t0=Date.now(); const list=await AIP.call(ph,30000); lat.push(Date.now()-t0); return {via:'ai',ms:Date.now()-t0,r:AIP.toItems(P,ix,list,'обед')} }
(async()=>{ let ok=0,bad=0,err=0; const fails=[]; let i=0;
  async function worker(){ while(i<C.length){ const [ph,exp,fx]=C[i++]; let res; try{ res=await one(ph) }catch(e){ err++; bad++; fails.push(ph+'\n    ✗ ошибка '+e.message); continue }
    const got=res.r.map(x=>({n:x.food?x.food.n:'??'+x.text,g:x.g,k:x.k,fix:(x.fix||[]).join(', '),src:x.food&&x.food.src==='ai'?'ИИ':'база'}));
    let good=got.length===exp.length; const why=[]; if(!good)why.push('позиций '+got.length+' вместо '+exp.length);
    exp.forEach((e,j)=>{ const x=got[j]; if(!x)return; if(!nameOk(x.n,e[0])){good=false;why.push(`#${j+1} «${x.n}» ≠ «${e[0]}»`)}
      if(e[1]!=null&&Math.abs(x.g-e[1])>Math.max(3,e[1]*.05)){good=false;why.push(`#${j+1} ${x.g} вместо ${e[1]}`)}
      if(e[1]!=null&&e[2]!=null){ const k=e[1]*e[2]/100; if(Math.abs(x.k-k)>Math.max(10,k*.2)){good=false;why.push(`#${j+1} ${x.k} ккал вместо ~${Math.round(k)}`)} } });
    if(good)ok++; else {bad++; fails.push(ph.replace(/\n/g,' ⏎ ')+'\n    → '+got.map(x=>`${x.n} ${x.g} (${x.k}) [${x.src}${x.fix?'; '+x.fix:''}]`).join(' ; ')+'\n    ✗ '+why.join('; '))}
    if(GAP)await new Promise(r=>setTimeout(r,GAP)) } }
  await Promise.all(Array.from({length:CONC},worker));
  fails.forEach(f=>console.log('FAIL: '+f)); lat.sort((a,b)=>a-b); const med=lat[Math.floor(lat.length/2)];
  console.log(`\n${C.length} фраз через ИИ: ${ok} passed, ${bad} failed (ошибок сети ${err}); задержка медиана ${med} мс, p90 ${lat[Math.floor(lat.length*.9)]} мс, макс ${lat[lat.length-1]} мс`); process.exit(bad?1:0) })();

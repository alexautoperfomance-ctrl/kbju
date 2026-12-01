// v1.21.0 — микрофон. Причина зависаний до v1.20: движок НАМЕРЕННО не останавливался (перезапуск сессии в каждом onend,
// сторож 6×8 с, «тишина» 10 мин), а iOS 26 то не присылает onend, то в новой сессии повторяет хвост прошлой фразы
// и шлёт исправленную гипотезу отдельным результатом — отсюда «Курица гриль на гриле … Гре» и вечное «Слушаю…».
// Теперь: одна запись на нажатие, авто-стоп после паузы (VAD/тишина ~1,8 с), жёсткий лимит, стоп без ожидания onend,
// поздние события отброшены, промежуточный текст дедуплицируется, после стопа — сразу разбор.
(function(G){
const ERR={'no-speech':'','aborted':'','audio-capture':'Микрофон недоступен (занят другим приложением?)','not-allowed':'Нет доступа к микрофону — разреши в Настройки → Safari → Микрофон',
 'service-not-allowed':'Распознавание речи недоступно в этом режиме iOS','network':'Нет сети для распознавания речи','language-not-supported':'Русский язык распознавания недоступен'};
const HARDERR=/not-allowed|service-not-allowed|language-not-supported|audio-capture|network/;
// ---- дедупликация ----
const W=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s.,]/gu,' ').replace(/[.,](?!\d)/g,' ').split(/\s+/).filter(Boolean);
// склеить два куска без повтора: «курица на гриле» + «на гриле 115 г» → «курица на гриле 115 г»
function merge(a,b){ a=String(a||'').trim(); b=String(b||'').trim(); if(!a)return b; if(!b)return a;
  const aw=W(a), bw=W(b), A=a.split(/\s+/), B=b.split(/\s+/);
  if(bw.join(' ').startsWith(aw.join(' ')))return b;          // b — продолжение a (накопительный результат)
  if(aw.join(' ').endsWith(bw.join(' ')))return a;            // b уже в конце a (повтор хвоста)
  if(aw.join(' ').includes(bw.join(' '))&&bw.length>=2)return a;
  for(let k=Math.min(aw.length,bw.length);k>=1;k--){ if(aw.slice(-k).join(' ')===bw.slice(0,k).join(' ')&&(k>=2||bw.length>1&&aw.length>1&&k===1&&aw[aw.length-1].length>3)) return A.concat(B.slice(k)).join(' ') }
  return a+' '+b }
// результаты одной сессии → текст. iOS шлёт исправленную гипотезу новым результатом (тот же первый word) — заменяем, не дописываем
function sessText(results,ios){ const seg=[];
  for(let i=0;i<results.length;i++){ const x=results[i], s=String((x[0]&&x[0].transcript)||'').trim(); if(!s)continue; const fin=!!x.isFinal;
    const last=seg[seg.length-1]; if(!last){ seg.push({s,fin}); continue }
    const lw=W(last.s), sw=W(s);
    if(sw.join(' ').startsWith(lw.join(' '))||!last.fin||(ios&&lw[0]===sw[0])){ seg[seg.length-1]={s,fin}; continue }
    seg.push({s,fin}) }
  return seg.reduce((t,x)=>merge(t,x.s),'') }
const joinAll=parts=>parts.reduce((t,p)=>merge(t,p),'').replace(/\s+/g,' ').trim();
// ---- детектор речи/тишины по уровню (для записи через MediaRecorder) ----
function Vad(o){ o=o||{}; const SIL=o.sil||1800, NS=o.ns||8000, HARD=o.hard||45000, MIN=o.min||0.012;
  const V={t0:null,floor:null,heard:false,last:0,run:0,zero:0,off:false};
  V.feed=(rms,t)=>{ if(V.t0==null){V.t0=t;V.last=t}
    if(rms<=1e-7){ V.zero++; if(V.zero>40&&!V.heard)V.off=true } else { V.zero=0; V.off=false }  // анализатор молчит (iOS) — VAD выключаем, остаётся лимит и кнопка
    if(V.floor==null)V.floor=Math.max(rms,1e-4); V.floor=rms<V.floor?V.floor*0.7+rms*0.3:V.floor*0.995+rms*0.005; // уровень шума: быстро вниз, медленно вверх
    const thr=Math.max(MIN,V.floor*3); if(rms>thr){ V.run++; if(V.run>=2){ V.heard=true; V.last=t } } else V.run=0;
    if(t-V.t0>=HARD)return 'hard'; if(V.off)return t-V.t0>=(o.offHard||20000)?'hard':null;
    if(V.heard&&t-V.last>=SIL)return 'silence'; if(!V.heard&&t-V.t0>=NS)return 'nospeech'; return null };
  return V }
// ---- Web Speech (не iOS / запасной путь) ----
function Mic(o){ const st=o.setTimeout||((f,d)=>setTimeout(f,d)), ct=o.clearTimeout||(t=>clearTimeout(t)), now=o.now||Date.now, log=o.log||(()=>{});
  const SIL=o.sil||1800, NS=o.ns||8000, HARD=o.hard||45000, ios=!!o.ios;
  const M={on:false,sr:null,base:'',S:[],done:null,tm:null,t0:0,last:0,heard:false,n:0,fails:0};
  const text=()=>joinAll([M.base].concat(M.S.map(s=>s.t)));
  const write=()=>o.set&&o.set(text());
  function detach(r){ if(!r)return; r.onresult=r.onerror=r.onend=r.onstart=r.onaudiostart=r.onspeechstart=null; try{ r.abort?r.abort():r.stop() }catch(e){} }
  function tick(){ ct(M.tm); if(!M.on)return; const t=now();
    if(t-M.t0>=HARD)return finish('hard'); if(M.heard&&t-M.last>=SIL)return finish('silence'); if(!M.heard&&t-M.t0>=NS)return finish('nospeech');
    M.tm=st(tick,200) }
  function session(){ let r; try{ r=new o.SR() }catch(e){ log('ctor-fail'); return false }
    const slot={t:''}; M.S.push(slot); M.sr=r; M.n++; r.lang='ru-RU'; r.continuous=!ios; r.interimResults=true; r.maxAlternatives=1; const live=()=>M.sr===r&&M.on;
    r.onresult=e=>{ if(!live())return; const s=sessText(e.results,ios); if(!s||s===slot.t)return; slot.t=s; if(ios&&M.S.length>1){ const pv=M.S[M.S.length-2]; if(pv.t&&W(pv.t)[0]===W(s)[0]&&W(s).length>=W(pv.t).length)pv.t='' } M.heard=true; M.last=now(); log('result'); write() };
    r.onerror=e=>{ if(!live())return; const c=(e&&e.error)||'unknown'; log('error:'+c); if(c==='aborted'||c==='no-speech')return;
      if(HARDERR.test(c)){ M.fails++; finish('error',c) } };
    r.onend=()=>{ if(!live())return; log('end'); M.sr=null;
      // iOS закончил сессию на паузе: если речь была — ждём таймер тишины с новой сессией; если нет — ещё попытка до NS
      if(now()-M.t0>=HARD)return finish('hard'); if(M.heard&&now()-M.last>=SIL)return finish('silence');
      if(M.n>=12||!session())finish(M.heard?'end':'nospeech') };
    try{ r.start(); return true }catch(e){ log('start-throw'); M.S.pop(); M.sr=null; return false } }
  function finish(why,code){ if(!M.on)return; M.on=false; ct(M.tm); const r=M.sr; M.sr=null; detach(r);
    const t=text(), cb=M.done; M.done=null; write(); o.ui&&o.ui(false); log('finish:'+why);
    if(why==='error'){ const m=ERR[code]||'Ошибка микрофона'; o.status&&o.status(m); o.fatal&&o.fatal(code,m); return }
    if(why==='cancel')return;
    const nothing=!t||t===M.base; o.status&&o.status(nothing?(why==='nospeech'?'Ничего не услышал — нажми и говори':'Нажми и говори'):'Готово — разбираю…');
    if(cb)cb(t,why) }
  function start(base,done){ if(M.on){ stop(); return false }
    Object.assign(M,{on:true,base:(base||'').trim(),S:[],done,t0:now(),last:now(),heard:false,n:0}); o.ui&&o.ui(true); o.status&&o.status('Слушаю… остановлю сам после паузы');
    if(!session()){ M.fails++; finish('error','start-failed'); return false } tick(); return true }
  const stop=()=>finish('user'), cancel=()=>finish('cancel');
  return {start,stop,cancel,resume:b=>start(b,M.done),text,get on(){return M.on},get paused(){return false},get fails(){return M.fails},M} }
const X={Mic,Vad,merge,sessText,joinAll,ERR};
if(typeof module!=='undefined'&&module.exports)module.exports=X; else G.MICX=X;
})(typeof self!=='undefined'?self:this);

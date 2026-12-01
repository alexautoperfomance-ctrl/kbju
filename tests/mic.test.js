// node tests/mic.test.js — v1.21 микрофон: дедупликация, авто-стоп по паузе, жёсткий лимит, мгновенный стоп, восстановление после ошибки, VAD
const {Mic,Vad,merge,sessText,joinAll}=require('../mic.js'); let ok=0,bad=0; const as=(c,m)=>{if(c)ok++;else{bad++;console.log('FAIL:',m)}};
const RS=a=>a.map(([t,f])=>Object.assign([{transcript:t}],{isFinal:!!f}));
// --- дедупликация
as(merge('курица на гриле','на гриле 115 г')==='курица на гриле 115 г','перекрытие хвоста: '+merge('курица на гриле','на гриле 115 г'));
as(merge('гречка 200','гречка 200 г кола')==='гречка 200 г кола','накопительный результат');
as(merge('гречка 277 г кола','кола')==='гречка 277 г кола','повтор хвоста не дублируется');
as(merge('гречка 200 г','кола 0,33')==='гречка 200 г кола 0,33','разные фразы склеиваются');
as(sessText(RS([['Курица гриль',1],['Курица на гриле 115 г гре',0]]),true)==='Курица на гриле 115 г гре','iOS: исправленная гипотеза заменяет, а не дописывается');
as(sessText(RS([['Курица',0],['Курица на',0],['Курица на гриле',0]]),true)==='Курица на гриле','iOS: растущие interim-результаты');
as(sessText(RS([['курица на гриле',1],['гречка 200',1]]),false)==='курица на гриле гречка 200','Chrome: несколько финальных — все');
as(sessText(RS([['200 грамм гречки',1],['200 грамм риса',1]]),false)==='200 грамм гречки 200 грамм риса','одинаковое начало у разных фраз (не iOS) не теряется');
as(joinAll(['','  гречка ','гречка 200 г'])==='гречка 200 г','склейка с пустыми');
// --- фейковые таймеры и SR
function env(script,opt){ let T=0,q=[],id=0; const E={field:'',status:'',done:null,ui:null,inst:[],fatal:null,doneN:0};
  const st=(f,d)=>{const i=++id;q.push({i,t:T+d,f});return i}, ct=i=>{q=q.filter(x=>x.i!==i)};
  const run=ms=>{ const end=T+ms; for(;;){ q.sort((a,b)=>a.t-b.t); const x=q[0]; if(!x||x.t>end)break; q.shift(); T=x.t; x.f() } T=end };
  class SR{ constructor(){ E.inst.push(this); this.alive=true }
    start(){ const b=this.b=script[E.inst.length-1]||{silent:true}; if(b.throw)throw new Error('InvalidState');
      if(b.err){ st(()=>{ if(!this.alive)return; this.onerror&&this.onerror({error:b.err}); this.alive=false; this.onend&&this.onend() },60); return }
      let t=100; (b.say||[]).forEach(r=>{ st(()=>{ if(!this.alive||!this.onresult)return; this.onresult({results:RS(r)}) },t); t+=b.gap||300 });
      if(!b.hang)st(()=>{ if(!this.alive)return; this.alive=false; this.onend&&this.onend() },t+50) }
    stop(){ this.stopped=true; st(()=>{ if(this.late&&this.onresult)this.onresult({results:RS([[this.late,1]])}); this.alive=false; this.onend&&this.onend() },30) }
    abort(){ this.aborted=true; this.alive=false; st(()=>this.onend&&this.onend(),5) } }
  const m=Mic(Object.assign({SR,setTimeout:st,clearTimeout:ct,now:()=>T,set:t=>E.field=t,status:s=>E.status=s,ui:u=>E.ui=u,fatal:(c,s)=>E.fatal=c},opt||{}));
  return {E,m,run,now:()=>T} }
// 1) iOS-сценарий из жалобы: исправленная гипотеза + onend так и не приходит → авто-стоп по тишине, без дублей, разбор вызывается
{ const {E,m,run}=env([{say:[[['Курица гриль',1]],[['Курица гриль',1],['Курица на гриле 115 г гре',0]],[['Курица на гриле 115 г гречка 277 г',0]]],hang:true}],{ios:true});
  m.start('',t=>{E.done=t;E.doneN++}); as(E.ui===true&&m.on,'старт');
  run(1000); as(E.field==='Курица на гриле 115 г гречка 277 г','живой текст без повтора: '+E.field);
  run(2200); as(!m.on&&E.ui===false,'авто-стоп через ~1,8 с тишины, хотя onend не пришёл'); as(E.done==='Курица на гриле 115 г гречка 277 г'&&E.doneN===1,'разбор запущен один раз: '+E.done);
  as(E.inst[0].aborted,'зависшая сессия прервана'); }
// 2) iOS: onend после фразы, новая сессия повторяет хвост → без дублей
{ const {E,m,run}=env([{say:[[['гречка 277 г',1]]]},{say:[[['гречка 277 г кола',0]],[['гречка 277 г кола 0,33',1]]]}],{ios:true});
  m.start('',t=>E.done=t); run(6000); as(E.done==='гречка 277 г кола 0,33','повтор прошлой фразы в новой сессии не дублируется: '+E.done) }
// 3) стоп во время речи — мгновенно, поздние события отброшены
{ const {E,m,run}=env([{say:[[['двести грамм',0]],[['двести грамм гречки',0]]],hang:true}]); m.start('кефир',t=>E.done=t); run(450); E.inst[0].late='ЛИШНЕЕ';
  m.stop(); as(!m.on&&E.ui===false&&E.done==='кефир двести грамм гречки','стоп сразу, без ожидания onend: '+E.done); run(500); as(E.done==='кефир двести грамм гречки'&&!/ЛИШНЕЕ/.test(E.field),'поздний результат после стопа отброшен') }
// 4) тишина без речи → «не услышал», без разбора
{ const {E,m,run}=env([{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true},{silent:true}]);
  let calls=0; m.start('',t=>{calls++;E.done=t}); run(9000); as(!m.on&&/Ничего не услышал/.test(E.status),'нет речи 8 с → стоп: '+E.status); as(calls===1&&E.done==='','разбирать нечего (пустой текст)') }
// 5) жёсткий лимит при непрерывной речи
{ const say=[]; for(let i=0;i<200;i++)say.push([['слово'+i,0]]); const {E,m,run}=env([{say,gap:250,hang:true}]); m.start('',t=>E.done=t); run(44000); as(m.on,'длинная речь — пишет'); run(2000); as(!m.on&&E.done,'жёсткий лимит 45 с '+m.on+' '+E.done+' '+E.status) }
// 6) ошибка → чистый сброс, следующее нажатие работает
{ const {E,m,run}=env([{err:'network'},{say:[[['банан',1]]]}]); m.start('',t=>E.done=t); run(200); as(!m.on&&E.fatal==='network'&&E.ui===false,'ошибка → сброс и сообщение');
  m.start('',t=>E.done=t); run(3000); as(E.done==='банан','после ошибки следующее нажатие работает: '+E.done) }
// 7) start() бросает — не зависает
{ const {E,m}=env([{throw:true}]); m.start('',t=>E.done=t); as(!m.on&&E.ui===false&&E.fatal,'исключение start() → сброс') }
// 8) отмена (закрыли окно) — без разбора
{ const {E,m,run}=env([{say:[[['суп',0]]],hang:true}]); m.start('',t=>E.done=t); run(300); m.cancel(); run(3000); as(!m.on&&E.done==null,'отмена без разбора') }
// --- VAD (для MediaRecorder)
{ const v=Vad({sil:1800,ns:8000,hard:45000}); let r=null,t=0; for(;t<800;t+=60)r=v.feed(0.003,t)||r; for(;t<4000;t+=60)r=v.feed(0.08,t)||r; as(!r&&v.heard,'речь распознана, запись идёт');
  let at=null; for(;t<8000;t+=60){ const x=v.feed(0.003,t); if(x){r=x;at=t;break} } as(r==='silence'&&at-4000>=1700&&at-4000<=2000,'авто-стоп через ~1,8 с тишины ('+(at-4000)+' мс)') }
{ const v=Vad({}); let r=null,t=0; for(;t<9000&&!r;t+=60)r=v.feed(0.004,t); as(r==='nospeech'&&t>=8000&&t<8200,'нет речи 8 с → стоп') }
{ const v=Vad({}); let r=null,t=0; for(;t<50000&&!r;t+=60)r=v.feed(t%400<300?0.09:0.02,t); as(r==='hard'&&t>=45000&&t<45200,'жёсткий лимит 45 с') }
{ const v=Vad({}); let r=null,t=0; for(;t<25000&&!r;t+=60)r=v.feed(0,t); as(v.off&&r==='hard'&&t>=20000&&t<20200,'анализатор молчит (iOS) → лимит 20 с, кнопка стоп') }
{ const v=Vad({}); let r=null,t=0; for(;t<600;t+=60)r=v.feed(0.03,t)||r; for(;t<3000;t+=60)r=v.feed(0.03,t)||r; as(!v.heard,'ровный шум (вентилятор) — не речь'); }
{ const v=Vad({}); let r=null,t=0; for(;t<600;t+=60)v.feed(0.004,t); v.feed(0.2,t); t+=60; for(;t<9000&&!r;t+=60)r=v.feed(0.004,t); as(r==='nospeech','один щелчок — не речь') }
{ const v=Vad({}); let r=null,t=0; for(;t<3000;t+=60)v.feed(0,t); as(v.off,'долго ровно 0 → VAD выкл'); for(;t<5000;t+=60)r=v.feed(0.08,t)||r; as(!v.off&&v.heard,'звук пошёл → VAD снова вкл'); for(;t<9000&&!r;t+=60)r=v.feed(0,t); as(r==='silence','и стоп по тишине после речи') }
console.log(`${ok} passed, ${bad} failed`); process.exit(bad?1:0);

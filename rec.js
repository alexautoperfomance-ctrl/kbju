// v1.21.0 — надёжная запись голоса для iPhone: MediaRecorder + свой детектор паузы (VAD) → сервер tb-kbju-parse /transcribe
// (xAI Speech-to-Text) → текст → разбор. Не зависит от webkitSpeechRecognition (зависает/дублирует на iOS 26, недоступен в PWA).
// Авто-стоп через ~1,8 с тишины после речи, «не слышно речи» за 8 с, жёсткий лимит 45 с; кнопка стоп работает всегда
// (если onstop не пришёл за 2,5 с — берём уже записанные куски). После ошибки всё сбрасывается — следующее нажатие начинает заново.
(function(G){
const MIMES=['audio/mp4','audio/mp4;codecs=mp4a.40.2','audio/aac','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'];
function pickMime(MR){ MR=MR||G.MediaRecorder; if(!MR||!MR.isTypeSupported)return ''; for(const m of MIMES)if(MR.isTypeSupported(m))return m; return '' }
const fmtOf=m=>/mp4|aac|m4a/.test(m||'')?'mp4':/webm/.test(m||'')?'webm':/ogg/.test(m||'')?'ogg':/wav/.test(m||'')?'wav':'mp4';
function supported(){ return !!(G.navigator&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&G.MediaRecorder) }
function Rec(o){ const log=o.log||(()=>{}), VADO=o.vad||{}, X=G.MICX;
  const R={on:false,busy:false,stream:null,mr:null,chunks:[],ac:null,src:null,an:null,iv:null,hard:null,guard:null,rel:null,mime:'',why:'',done:null,gen:0};
  const ui=v=>{ o.ui&&o.ui(v) }, busy=v=>{ R.busy=v; o.busy&&o.busy(v) };
  function release(){ clearTimeout(R.rel); R.rel=null; if(R.stream){ try{R.stream.getTracks().forEach(t=>t.stop())}catch(e){} R.stream=null } }
  function vadOff(){ clearInterval(R.iv); R.iv=null; clearTimeout(R.hard); R.hard=null; try{ R.src&&R.src.disconnect() }catch(e){} R.src=null; R.an=null; o.level&&o.level(0) }
  function errMsg(e){ const n=(e&&e.name)||''; return /NotAllowed|Security/.test(n)?['not-allowed','Нет доступа к микрофону — разреши: Настройки → Safari → Микрофон (или в приложении — «Разрешить»)']:
    /NotFound|Overconstrained/.test(n)?['audio-capture','Микрофон не найден']:/NotReadable|Abort/.test(n)?['audio-capture','Микрофон занят другим приложением']:['rec-failed','Не удалось включить запись'] }
  async function start(done){
    if(R.busy){ o.status&&o.status('Распознаю…'); return false }
    if(R.on){ stop('user'); return false }
    const gen=++R.gen; R.on=true; R.why=''; R.done=done; R.chunks=[]; ui(true); o.status&&o.status('Слушаю… говори, остановлю сам после паузы');
    // AudioContext — синхронно в жесте пользователя (иначе iOS оставит его «suspended»)
    try{ const AC=G.AudioContext||G.webkitAudioContext; if(AC){ if(!R.ac||R.ac.state==='closed')R.ac=new AC(); if(R.ac.resume)R.ac.resume().catch(()=>{}) } }catch(e){ R.ac=null }
    let stream; try{
      if(R.stream&&R.stream.getAudioTracks().some(t=>t.readyState==='live'))stream=R.stream;
      else stream=R.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
    }catch(e){ if(gen!==R.gen)return false; R.on=false; ui(false); const [c,m]=errMsg(e); log('gum:'+((e&&e.name)||e)); o.status&&o.status(m); o.fatal&&o.fatal(c,m); return false }
    if(gen!==R.gen||!R.on){ return false } // отменили, пока ждали разрешение
    clearTimeout(R.rel);
    try{ R.mime=pickMime(); const mr=R.mr=new G.MediaRecorder(stream,R.mime?{mimeType:R.mime,audioBitsPerSecond:64000}:undefined); R.mime=mr.mimeType||R.mime;
      mr.ondataavailable=e=>{ if(e.data&&e.data.size)R.chunks.push(e.data) };
      mr.onstop=()=>{ if(R.mr===mr)finalize(gen) };
      mr.onerror=e=>{ log('mr-error'); if(R.mr===mr){ R.why='error'; stop('error') } };
      mr.start(1000) }catch(e){ log('mr-fail:'+((e&&e.name)||e)); R.on=false; ui(false); release(); const m='Запись не поддерживается'; o.status&&o.status(m); o.fatal&&o.fatal('rec-failed',m); return false }
    stream.getAudioTracks().forEach(t=>{ t.onended=()=>{ if(R.on)stop('user') } }); // звонок/Siri прервали — отправляем, что есть
    // детектор паузы
    const vad=X.Vad(VADO); let buf=null; try{ if(R.ac){ R.src=R.ac.createMediaStreamSource(stream); R.an=R.ac.createAnalyser(); R.an.fftSize=1024; R.src.connect(R.an); buf=new Float32Array(R.an.fftSize) } }catch(e){ R.an=null; log('vad-fail') }
    const t0=Date.now();
    R.iv=setInterval(()=>{ if(!R.on)return; let rms=0; if(R.an&&buf){ try{ R.an.getFloatTimeDomainData(buf); let s=0; for(let i=0;i<buf.length;i++)s+=buf[i]*buf[i]; rms=Math.sqrt(s/buf.length) }catch(e){ rms=0 } }
      o.level&&o.level(rms); const r=vad.feed(rms,Date.now()-t0); if(r){ log('vad:'+r); stop(r) } },60);
    R.hard=setTimeout(()=>{ if(R.on){ log('hard'); stop('hard') } },(VADO.hard||45000)+1500);
    return true }
  function stop(why){ if(!R.on)return; R.on=false; R.why=why||'user'; vadOff(); ui(false); const mr=R.mr, gen=R.gen;
    if(why!=='cancel'&&why!=='nospeech'&&why!=='error'){ busy(true); o.status&&o.status('Распознаю…') }
    try{ if(mr&&mr.state!=='inactive'){ try{mr.requestData()}catch(e){} mr.stop() } else finalize(gen) }catch(e){ finalize(gen) }
    clearTimeout(R.guard); R.guard=setTimeout(()=>{ if(R.mr===mr){ log('onstop-timeout'); finalize(gen) } },2500) }
  function finalize(gen){ if(gen!==R.gen)return; clearTimeout(R.guard); const why=R.why, mime=R.mime, chunks=R.chunks, done=R.done; R.mr=null; R.chunks=[]; R.done=null;
    R.rel=setTimeout(release,20000); // держим микрофон 20 с — следующая запись без повторного запроса разрешения
    if(why==='cancel'){ busy(false); return }
    if(why==='nospeech'){ busy(false); o.status&&o.status('Не слышно речи — нажми и говори'); return }
    if(why==='error'){ busy(false); const m='Запись прервалась — нажми ещё раз'; o.status&&o.status(m); o.fatal&&o.fatal('rec-error',m); return }
    const blob=new Blob(chunks,{type:mime||'audio/mp4'}); log('blob:'+blob.size+' '+fmtOf(mime));
    if(blob.size<1500){ busy(false); o.status&&o.status('Слишком коротко — нажми и говори'); return }
    busy(true); o.status&&o.status('Распознаю…');
    Promise.resolve().then(()=>o.transcribe(blob,fmtOf(mime))).then(res=>{ if(gen!==R.gen)return; busy(false); const t=String((res&&res.text)||'').trim();
        o.status&&o.status(t?'Готово — разбираю…':'Не расслышал — попробуй ещё раз'); if(done)done(t,res) },
      e=>{ if(gen!==R.gen)return; busy(false); log('stt-fail:'+((e&&e.message)||e)); const m='Не удалось распознать (сеть?) — нажми ещё раз или введи текст'; o.status&&o.status(m); o.fatal&&o.fatal('stt',m) }) }
  const cancel=()=>{ if(R.on)stop('cancel'); else if(R.busy){ R.gen++; busy(false) } };
  if(G.document)document.addEventListener('visibilitychange',()=>{ if(document.hidden&&R.on)stop('user') });
  return {start,stop:()=>stop('user'),cancel,release,get on(){return R.on},get busy(){return R.busy},R} }
const X={Rec,supported,pickMime,fmtOf};
if(typeof module!=='undefined'&&module.exports)module.exports=X; else G.RECX=X;
})(typeof self!=='undefined'?self:this);

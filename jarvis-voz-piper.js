(function(){
  try{if(localStorage.getItem('jv_piper')==='0')return}catch(e){}

  /* ===== AJUSTES (edite só aqui) ===== */
  var VELOCIDADE=1.15;  /* 1.00 normal · 1.15 = 15% mais lenta · 1.30 = 30% mais lenta */
  var REMOVER=0.60;     /* 0.60 = tira 60% do efeito robótico (0 = nada) */
  var PAUSA_MS=300;     /* descanso entre frases */
  var PRIMEIRO=60;      /* máx. de letras do 1º pedaço de voz */
  var LIMITE_MS=5000;   /* meta para a voz começar */

  var BASE='http://127.0.0.1:5005';
  try{BASE=localStorage.getItem('jv_url')||BASE}catch(e){}
  var orig=window.speak,showJ0=window.showJ;
  var gen=0,cur=null,fimCur=null,ativo=false,PEND=null,PM=PRIMEIRO,rafId=0;
  var U=['zero','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','catorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
  var D=['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
  var C=['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
  function ext(n){
    if(n<20)return U[n];
    if(n<100)return D[Math.floor(n/10)]+(n%10?' e '+U[n%10]:'');
    if(n===100)return 'cem';
    if(n<1000)return C[Math.floor(n/100)]+(n%100?' e '+ext(n%100):'');
    if(n<1000000){var m=Math.floor(n/1000),r=n%1000;return(m===1?'mil':ext(m)+' mil')+(r?(r<100||r%100===0?' e ':' ')+ext(r):'')}
    return String(n)}
  function limpar(t){
    t=String(t).replace(/J\.A\.R\.V\.I\.S\.?/gi,'Jarvis').replace(/[*#_`~]/g,'');
    t=t.replace(/(\d)\.(\d{3})(?!\d)/g,'$1$2').replace(/(\d+),(\d+)/g,'$1 vírgula $2').replace(/%/g,' por cento');
    t=t.replace(/\d+/g,function(m){return ext(parseInt(m,10))});
    t=t.replace(/\s+/g,' ').trim();
    return /[A-Za-zÀ-ÿ]/.test(t)?t:''}
  function quebrar(s,max){
    if(s.length<=max)return[s];
    var out=[],c2='';
    s.split(/(?<=[,;:])(?=\s)/).forEach(function(p){
      if(c2&&(c2+p).length>max){out.push(c2);c2=p}else c2+=p});
    if(c2)out.push(c2);
    var fin=[];
    out.forEach(function(p){
      while(p.length>max*1.5){
        var i=p.lastIndexOf(' ',Math.round(max*1.2));
        if(i<15)break;
        fin.push(p.slice(0,i));p=p.slice(i)}
      fin.push(p)});
    return fin}
  function montar(raw){
    var sents=raw.match(/[^.!?…]+[.!?…]*\s*/g)||[raw],pieces=[],first=true;
    sents.forEach(function(s){
      quebrar(s,first?PM:110).forEach(function(p){pieces.push({d:p,v:limpar(p)});first=false})});
    if(pieces.map(function(x){return x.d}).join('')!==raw)pieces=[{d:raw,v:limpar(raw)}];
    return pieces}
  function dormir(ms){return new Promise(function(r){setTimeout(r,ms)})}
  function digitarSimples(t,base){
    base=base||'';
    try{clearInterval(typeIv)}catch(e){}
    var el=document.querySelector('#cj'),k=0;el.textContent=base;
    var iv=setInterval(function(){k=Math.min(t.length,k+1);el.textContent=base+t.slice(0,k);el.scrollTop=el.scrollHeight;if(k>=t.length)clearInterval(iv)},55);
    try{typeIv=iv}catch(e){}}
  async function baixar(txt){
    var c=new AbortController(),to=setTimeout(function(){c.abort()},45000),t0=performance.now();
    try{
      var r=await fetch(BASE+'/falar?texto='+encodeURIComponent(txt)+'&vel='+VELOCIDADE+'&rem='+REMOVER,{signal:c.signal});
      if(!r.ok)throw new Error('HTTP '+r.status);
      var b=await r.blob();
      return{url:URL.createObjectURL(b),ms:Math.round(performance.now()-t0)}}
    finally{clearTimeout(to)}}
  function pararAudio(){
    if(cur){var a=cur;cur=null;a.onended=null;a.onerror=null;a.onplaying=null;try{a.pause()}catch(e){}}
    try{cancelAnimationFrame(rafId)}catch(e){}
    if(fimCur){var f=fimCur;fimCur=null;f()}}
  function tocar(url,d,base,show,g,ms,primeiro){
    return new Promise(function(res,rej){
      var a=new Audio(url);cur=a;a.volume=1;fimCur=res;
      var el=document.querySelector('#cj'),ini=false;
      function quadro(){
        if(cur!==a||g!==gen)return;
        if(show){
          var du=a.duration,ct=a.currentTime;
          var fr=(du&&isFinite(du)&&du>0)?Math.min(1,ct/(du*0.93)):0;
          var n=Math.min(d.length,Math.ceil(d.length*fr));
          el.textContent=base+d.slice(0,n);el.scrollTop=el.scrollHeight}
        rafId=requestAnimationFrame(quadro)}
      a.onplaying=function(){
        if(ini)return;ini=true;speaking=true;
        setSt('FALANDO');
        if(show&&primeiro){try{play('reply')}catch(e){}}
        rafId=requestAnimationFrame(quadro)};
      a.onended=function(){
        try{cancelAnimationFrame(rafId)}catch(e){}
        cur=null;fimCur=null;
        if(show)el.textContent=base+d;
        URL.revokeObjectURL(url);res()};
      a.onerror=function(){try{cancelAnimationFrame(rafId)}catch(e){}cur=null;fimCur=null;rej(new Error('audio'))};
      a.play().catch(function(e){cur=null;fimCur=null;rej(e)})})}
  function ajustar(ms){
    if(ms>LIMITE_MS)PM=Math.max(25,Math.round(PM*0.7));
    else if(ms<LIMITE_MS*0.5)PM=Math.min(PRIMEIRO,Math.round(PM*1.15))}
  async function falarPiper(t){
    var g=++gen;pararAudio();
    var raw=String(t),pend=(PEND&&PEND.t===raw)?PEND:null;PEND=null;
    var pieces=montar(raw),show=!!pend,el=document.querySelector('#cj');
    if(!pieces.some(function(p){return p.v})){if(show)digitarSimples(raw);return}
    ativo=true;
    var base='',primeiro=true,i=0,prox=null;
    function pedir(k){
      for(var j=k;j<pieces.length;j++){
        if(pieces[j].v){var pr=baixar(pieces[j].v);pr.catch(function(){});return{idx:j,pr:pr}}}
      return null}
    try{
      prox=pedir(0);
      for(i=0;i<pieces.length;i++){
        var p=pieces[i];
        if(!p.v){base+=p.d;if(show)el.textContent=base;continue}
        var r=await prox.pr;
        if(g!==gen)return;
        if(primeiro)ajustar(r.ms);
        prox=pedir(i+1);
        await tocar(r.url,p.d,base,show,g,r.ms,primeiro);
        if(g!==gen)return;
        base+=p.d;primeiro=false;
        if(i<pieces.length-1){await dormir(PAUSA_MS);if(g!==gen)return}}
    }catch(e){
      if(g!==gen)return;
      console.log('Voz do Jarvis indisponível, usando a do navegador',e);
      ativo=false;speaking=false;
      var resto=pieces.slice(i).map(function(p){return p.d}).join('');
      if(show)digitarSimples(resto,base);
      if(orig)return orig(resto)}
    if(g===gen){
      ativo=false;speaking=false;
      if(show)el.textContent=raw;
      if(!listening&&!think)setSt('AGUARDANDO COMANDO')}}
  window.showJ=function(t){
    var txt=String(t),p=window.play;
    window.play=function(k,o){if(k==='reply')return;return p.apply(this,arguments)};
    try{showJ0(t)}finally{window.play=p}
    try{clearInterval(typeIv)}catch(e){}
    document.querySelector('#cj').textContent='';
    var q={t:txt};PEND=q;
    setTimeout(function(){if(PEND===q){PEND=null;digitarSimples(txt)}},30)};
  if('speechSynthesis' in window){
    var oc=speechSynthesis.cancel.bind(speechSynthesis);
    speechSynthesis.cancel=function(){if(ativo){gen++;ativo=false;speaking=false;pararAudio()}oc()}}
  window.speak=falarPiper;
  window.testarVoz=function(t){return falarPiper(t||'Bom dia, senhor. Todos os sistemas estão operacionais.')};
})();

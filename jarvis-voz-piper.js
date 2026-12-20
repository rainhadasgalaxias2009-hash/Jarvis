(function(){
  try{if(localStorage.getItem('jv_piper')==='0')return}catch(e){}
  var BASE='http://127.0.0.1:5005';
  try{BASE=localStorage.getItem('jv_url')||BASE}catch(e){}
  var orig=window.speak,gen=0,fimCur=null,cur=null,ativo=false;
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
    return t.replace(/\s+/g,' ').trim()}
  function quebrar(s){
    if(s.length<=140)return[s];
    var out=[],acc='';
    s.split(/(?<=,)\s+/).forEach(function(p){if((acc+' '+p).length>140&&acc){out.push(acc.trim());acc=p}else acc+=' '+p});
    if(acc.trim())out.push(acc.trim());return out}
  function partes(t){
    var r=[];(t.match(/[^.!?…]+[.!?…]*/g)||[t]).forEach(function(s){s=s.trim();if(/[A-Za-zÀ-ÿ]/.test(s))r=r.concat(quebrar(s))});return r}
  async function baixar(txt){
    var c=new AbortController(),to=setTimeout(function(){c.abort()},30000);
    try{var r=await fetch(BASE+'/falar?texto='+encodeURIComponent(txt),{signal:c.signal});
      if(!r.ok)throw new Error('HTTP '+r.status);
      return URL.createObjectURL(await r.blob())}
    finally{clearTimeout(to)}}
  function pararAudio(){
    if(cur){cur.onended=null;cur.onerror=null;try{cur.pause()}catch(e){}cur=null}
    if(fimCur){var f=fimCur;fimCur=null;f()}}
  function tocar(url){
    return new Promise(function(res,rej){
      var a=new Audio(url);cur=a;a.volume=1;
      fimCur=res;
      a.onended=function(){URL.revokeObjectURL(url);cur=null;fimCur=null;res()};
      a.onerror=function(){rej(new Error('audio'))};
      a.play().catch(rej)})}
  async function falarPiper(t){
    var g=++gen;pararAudio();
    var ps=partes(limpar(t));
    if(!ps.length)return;
    ativo=true;speaking=true;setSt('FALANDO');
    var i=0,prox=baixar(ps[0]);prox.catch(function(){});
    try{
      for(i=0;i<ps.length;i++){
        var url=await prox;
        if(g!==gen)return;
        prox=i+1<ps.length?baixar(ps[i+1]):null;
        if(prox)prox.catch(function(){});
        await tocar(url);
        if(g!==gen)return}
    }catch(e){
      if(g!==gen)return;
      console.log('Voz do Jarvis indisponível, usando a do navegador',e);
      ativo=false;speaking=false;
      if(orig)return orig(ps.slice(i).join(' '));
    }
    if(g===gen){ativo=false;speaking=false;if(!listening&&!think)setSt('AGUARDANDO COMANDO')}}
  if('speechSynthesis' in window){
    var oc=speechSynthesis.cancel.bind(speechSynthesis);
    speechSynthesis.cancel=function(){if(ativo){gen++;ativo=false;speaking=false;pararAudio()}oc()}}
  window.speak=falarPiper;
  window.testarVoz=function(t){return falarPiper(t||'Bom dia, senhor. Todos os sistemas estão operacionais.')};
})();

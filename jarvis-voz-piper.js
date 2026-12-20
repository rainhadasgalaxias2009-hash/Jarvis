/* JARVIS VOZ SYNC v3 - carregue POR ULTIMO */
(()=>{
const API='http://127.0.0.1:5005/falar';
const VEL=1.30;      /* velocidade da voz (maior = mais devagar) */
const REM=0.99;      /* 99% de remocao do robotico/eco */
const PRIMEIRO=50;   /* tamanho max. do 1o trecho (letras) */
const ESPERA=5000;   /* limite de espera pela voz (ms) */
const PAUSA=180;     /* descanso entre trechos (ms) */
let tok=0,au=null,tmr=null,pend=null,cur={own:false,full:''};
const el=()=>document.querySelector('#cj');

const chunks=t=>{
  t=t.replace(/[*#_`]/g,' ').replace(/\s+/g,' ').trim();
  const s=t.match(/[^.!?…]+[.!?…]*/g)||[t],out=[];
  s.forEach((x,i)=>{x=x.trim();if(!x)return;
    const max=i===0?PRIMEIRO:110;
    if(x.length<=max){out.push(x);return}
    let c='';
    x.split(/(?<=[,;:])\s+/).forEach(p=>{
      if(c&&(c+' '+p).length>max){out.push(c);c=p}else c=c?c+' '+p:p});
    if(c)out.push(c)});
  return out};

const busca=txt=>fetch(API+'?texto='+encodeURIComponent(txt)+'&vel='+VEL+'&rem='+REM)
  .then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>URL.createObjectURL(b));

function parar(){
  tok++;clearInterval(tmr);
  if(au){try{au.pause()}catch(e){}au=null}
  if(cur.own){el().textContent=cur.full;cur.own=false}
  speaking=false;
  if(!listening&&!think)setSt('AGUARDANDO COMANDO')}
try{const c0=speechSynthesis.cancel.bind(speechSynthesis);
  speechSynthesis.cancel=function(){parar();return c0()}}catch(e){}

function tipo(t){
  clearInterval(typeIv);let i=0;
  typeIv=setInterval(()=>{i++;el().textContent=t.slice(0,i);el().scrollTop=el().scrollHeight;
    if(i>=t.length)clearInterval(typeIv)},45)}

const J0=window.showJ;
window.showJ=function(t){
  J0.apply(this,arguments);
  clearInterval(typeIv);el().textContent='';
  pend=t;
  setTimeout(()=>{if(pend===t){pend=null;tipo(t)}},150)};

const SPEAK0=window.speak;
window.speak=async function(t){
  const my=++tok;clearInterval(tmr);
  if(au){try{au.pause()}catch(e){}au=null}
  const own=pend!==null;pend=null;
  const parts=chunks(String(t));
  if(!parts.length)return;
  cur={own,full:parts.join(' ')};
  const jobs=[];let chain=Promise.resolve();
  parts.forEach((p,i)=>{jobs[i]=chain=chain.then(()=>my===tok?busca(p):null).catch(()=>null)});
  setSt('PREPARANDO VOZ');
  const aviso=setTimeout(()=>{if(my===tok&&!speaking)setSt('VOZ DEMORANDO…')},ESPERA);
  const t0=Date.now();let shown='';
  for(let i=0;i<parts.length;i++){
    const url=await jobs[i];
    if(i===0){clearTimeout(aviso);console.log('voz: 1o trecho em '+((Date.now()-t0)/1000).toFixed(1)+'s')}
    if(my!==tok)return;
    const txt=parts[i],base=shown?shown+' ':'';
    if(!url){
      if(i===0){cur.own=false;if(own)tipo(t);return SPEAK0.call(this,t)}
      shown=base+txt;if(own)el().textContent=shown;continue}
    const a=new Audio(url);au=a;
    await new Promise(r=>{a.onloadedmetadata=r;a.onerror=r;setTimeout(r,1500)});
    if(my!==tok)return;
    speaking=true;setSt('FALANDO');
    await new Promise(res=>{
      const fim=()=>{clearInterval(tmr);res()};
      a.onended=fim;a.onerror=fim;
      a.play().then(()=>{
        tmr=setInterval(()=>{
          if(my!==tok)return fim();
          const d=isFinite(a.duration)?a.duration:1;
          const p=Math.min(1,a.currentTime/(d*.97));
          if(own){el().textContent=base+txt.slice(0,Math.round(txt.length*p));el().scrollTop=el().scrollHeight}
        },30)}).catch(fim)});
    URL.revokeObjectURL(url);
    if(my!==tok)return;
    shown=base+txt;if(own)el().textContent=shown;
    if(i<parts.length-1)await new Promise(r=>setTimeout(r,PAUSA));
  }
  if(my===tok){speaking=false;au=null;cur.own=false;
    if(!listening&&!think)setSt('AGUARDANDO COMANDO')}};
})();

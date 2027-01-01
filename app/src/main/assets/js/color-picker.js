function rgb2hsv([r,g,b]){const x=Math.max(r,g,b),d=x-Math.min(r,g,b);let h=!d?0:x===r?((g-b)/d)%6:x===g?(b-r)/d+2:(r-g)/d+4;return[(h*60+360)%360,x?d/x*100:0,x/255*100]}
const lin=c=>(c/=255)>.04045?((c+.055)/1.055)**2.4:c/12.92,gam=c=>clamp(Math.round(255*(c>.0031308?1.055*c**(1/2.4)-.055:12.92*c)),0,255);
function rgb2lab(c){const [r,g,b]=c.map(lin),f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116,
  x=f((.4361*r+.3851*g+.1431*b)/.9642),y=f(.2225*r+.7169*g+.0606*b),z=f((.0139*r+.0971*g+.7142*b)/.8251);return[116*y-16,500*(x-y),200*(y-z)]}
function lab2rgb(L,a,b){const y=(L+16)/116,f=t=>t**3>.008856?t**3:(t-16/116)/7.787,X=f(y+a/500)*.9642,Y=f(y),Z=f(y-b/200)*.8251;
  return[3.1339*X-1.6169*Y-.4906*Z,-.9788*X+1.9161*Y+.0335*Z,.0719*X-.229*Y+1.4052*Z].map(gam)}
const toHex=c=>c.map(v=>v.toString(16).padStart(2,'0')).join('');
const krgb=()=>{const c=hsv2rgb(kh,ks,kv);return $('kweb').checked?c.map(v=>Math.round(v/51)*51):c};
function kshow(skip){
  const c=krgb(),[r,g,b]=c,[L,a,bb]=rgb2lab(c),K=1-Math.max(r,g,b)/255,cm=c.map(v=>K<1?(1-v/255-K)/(1-K):0);
  const val={H:Math.round(kh),S:Math.round(ks),V:Math.round(kv),R:r,G:g,B:b,X:toHex(c),L:Math.round(L),a:Math.round(a),b:Math.round(bb),C:Math.round(cm[0]*100),M:Math.round(cm[1]*100),Y:Math.round(cm[2]*100),K:Math.round(K*100)};
  for(const k in val)if(k!==skip)$('k'+k).value=val[k];
  $('knew').style.background='#'+toHex(c);
  $('ksv').style.background='linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl('+kh+',100%,50%))';
  $('kdot').style.left=ks+'%';$('kdot').style.top=100-kv+'%';$('kbar').style.top=(1-kh/360)*100+'%';
}
const ksetRgb=(c,skip)=>{[kh,ks,kv]=rgb2hsv(c);kshow(skip)};
const khex=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
for(const k of 'HSVRGBXLabCMYK')$('k'+k).oninput=()=>{
  const n=id=>clamp($('k'+id).value,0,id==='R'||id==='G'||id==='B'?255:100);
  if('HSV'.includes(k)){kh=clamp($('kH').value,0,360);ks=n('S');kv=n('V');kshow(k)}
  else if('RGB'.includes(k))ksetRgb([n('R'),n('G'),n('B')],k);
  else if(k==='X'){const h=$('kX').value.replace('#','');if(/^[0-9a-f]{6}$/i.test(h))ksetRgb(khex(h),k)}
  else if('Lab'.includes(k))ksetRgb(lab2rgb(n('L'),clamp($('ka').value,-128,127),clamp($('kb').value,-128,127)),k);
  else ksetRgb(['C','M','Y'].map(i=>Math.round(255*(1-n(i)/100)*(1-n('K')/100))),k);
};
function kdrag(id,fn){const e=$(id);const move=ev=>{const r=e.getBoundingClientRect();fn(clamp((ev.clientX-r.left)/r.width,0,1),clamp((ev.clientY-r.top)/r.height,0,1));kshow()};
  e.onpointerdown=ev=>{e.setPointerCapture(ev.pointerId);move(ev);e.onpointermove=move};e.onpointerup=e.onpointercancel=()=>e.onpointermove=null}
kdrag('ksv',(x,y)=>{ks=x*100;kv=(1-y)*100});kdrag('khue',(x,y)=>{kh=(1-y)*360});
let mySw=[];try{mySw=JSON.parse(localStorage.getItem('os_swatches'))||[]}catch(e){}
function kswatches(){$('ksw').replaceChildren(...['ffffff','ff0000','00ff00','0000ff','00ffff','ff00ff','ffff00','000000','808080',...mySw].map(h=>{
  const b=document.createElement('button');b.style.background='#'+h;b.setAttribute('aria-label','#'+h);b.onclick=()=>ksetRgb(khex(h));return b}))}
let pickDone;
const pick=(now,done)=>{if(!/^#[0-9a-f]{6}$/i.test(now||''))now='#000000';pickDone=done;
  $('kold').style.background=now;$('kweb').checked=false;$('cpk').showModal();document.activeElement.blur();kswatches();ksetRgb(khex(now.slice(1)))};
$('kweb').onchange=()=>kshow();
$('kx').onclick=()=>$('cpk').close();
$('kok').onclick=()=>{$('cpk').close();pickDone('#'+toHex(krgb()))};
$('kadd').onclick=()=>{mySw=[...mySw.filter(h=>h!==toHex(krgb())),toHex(krgb())].slice(-18);try{localStorage.setItem('os_swatches',JSON.stringify(mySw))}catch(e){}kswatches()};
$('cbtn').onclick = () => {
  const o = cur(); if (!o || o.type === 'image') return alert('Select a text or shape first');
  target = 'color'; pick(o.color, paintIt);
};
$('bbtn').onclick = () => { target = 'bg'; pick(bgOf(page), paintIt); };
const hfColor = v => { $('hfc').value = v; $('hfc').style.background = v; };
$('hfc').onclick = () => pick($('hfc').value, hfColor);

render();

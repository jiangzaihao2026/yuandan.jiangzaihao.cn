'use strict';
const $=s=>document.getElementById(s), TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const styles=[
 ['金色垂柳','#ffb864','#ffe9b6'],['绯红牡丹','#ff3356','#ff948b'],['蓝紫星环','#738cff','#de9dff'],['翡翠菊花','#31ebbc','#cefff2'],['银白闪烁','#bedaff','#ffffff'],
 ['锦冠菊','#ffac46','#ffe298'],['多重芯','#ff617f','#63c5ff'],['棕榈','#ff9247','#fff3bb'],
 ['千轮菊','#ff8880','#ffe599'],['十字裂变','#82acff','#eceaff'],['落叶','#ffc976','#ffa558'],
 ['马尾','#ffb55d','#fff4cf'],['蜂群','#ffcf47','#fff2ac'],['游鱼','#47dfeb','#adfff2'],
 ['银蛛','#b7d4ff','#ffffff'],['爆裂金','#ff9c37','#ffdf8d'],['扇形彗星','#ff627d','#fff5d7'],['幽灵菊','#9967ff','#84edff']
];
const palettes=[['原色'],['金','#ffad42','#fff0bc'],['红','#ff284c','#ffa38d'],['蓝','#538cff','#bdefff'],['绿','#29e69d','#aeffcf'],['紫','#b872ff','#ffd4ff'],['银','#bddaff','#ffffff']];
let palette=0,accent=0;
const photo=$('photo'), sky=$('sky'), ctx=sky.getContext('2d'), bg=photo.getContext('2d'), img=new Image();
let W,H,dpr,horizon,frame,scale,active=0,automatic=!reduced,muted=true,playing=false,noticeId;
let shells=[], blasts=[], next=0, beat=0, now=0, last=0, quality=1;
const baseTime=Date.parse("2027-01-01T00:00:00+08:00");
let remaining=baseTime-Date.now();
function clock(){
  let left=baseTime-Date.now(), n=Math.max(0,Math.ceil(left/1000));
  if(left<=0&&remaining>0){toast("2027，新年快乐！",4800)}
  remaining=left;
  $('date').textContent=n?'距 2027 年':'2027';
  $('clock').textContent=n? (n>=86400?Math.floor(n/86400)+'天 ':'')+[Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':'):'新年快乐';
}
clock();setInterval(clock,500);
function toast(msg,time=1350){
  const el=$('notice');clearTimeout(noticeId);el.textContent=msg;el.style.opacity=1;
  noticeId=setTimeout(()=>el.style.opacity=0,time);
}
function title(el,name){el.dataset.tip=name;el.setAttribute('aria-label',name)}
function state(el,v){el.setAttribute('aria-pressed',String(v))}

// Coordinates in the original 1670 x 942 photograph, independent of viewport cropping.
const piers = [
  [433,454,655],[469,495,660],[504,533,663],[551,583,666],
  [627,664,670],[701,742,677],[817,872,686],[963,1034,701],
  [1179,1276,720],[1515,1656,756]
];
function waterPath(){
  const p=new Path2D();
  p.moveTo(0,650);p.lineTo(414,650);p.lineTo(414,658);
  for(const [l,r,bottom] of piers){
    const edge=Math.max(658,bottom-75);
    p.lineTo(l,edge);p.lineTo(l+(r-l)*.22,bottom);
    p.lineTo(r-(r-l)*.22,bottom);p.lineTo(r,edge);
  }
  p.lineTo(1670,680);p.lineTo(1670,750);p.lineTo(0,899);p.closePath();
  return p;
}
const riverMask=waterPath();
function clipWater(g){
  const {x,y,w,h}=frame;
  g.translate(x,y);g.scale(w/1670,h/942);g.clip(riverMask);
  g.setTransform(dpr,0,0,dpr,0,0);
}

// The visible surface is sampled from the immutable plate, never from a previous frame.
// Interpolate wave displacements along each scan line. Narrow crests travel faster
// than the broad current, breaking up the lamp reflections without shifting the bank.
function riverSurface(){
  const surface=document.createElement('canvas'), sw=1670, sh=254;
  surface.width=sw;surface.height=sh;
  const g=surface.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,0,648,sw,sh,0,0,sw,sh);
  const pixels=g.getImageData(0,0,sw,sh), src=pixels.data.slice(), dst=pixels.data;
  const mask=new Float32Array(sw*sh);
  for(let j=0;j<sh;j++){
    for(let i=0;i<sw;i++){
      const v=j+648;
      let gap=Math.min(i,sw-1-i,v-(i<414?650:658),899-i*.0895-v);
      for(const [l,r,b] of piers){
        if(i>l-18&&i<r+18&&v<b+18)gap=Math.min(gap,Math.max(l-i,i-r,v-b));
      }
      mask[j*sw+i]=clamp(gap/16,0,1);
    }
  }
  return function paint(t){
    const {x,y,w,h}=frame;
    const left=Math.max(0,Math.floor(-x*sw/w)-1),right=Math.min(sw-1,Math.ceil((W-x)*sw/w)+1);
    for(let j=2;j<sh-2;j++){
      const depth=j/250, power=.43+depth*.97, z=230*Math.log(1+j/103);
      let dx=0,dy=0;
      const end=Math.min(right,Math.ceil((251-j)/.0895));
      for(let i=left;i<end+10;i+=10){
        const a=.026*i-.31*z-1.24*t, b=.063*i+.57*z-1.67*t, c=.013*i-.103*z-.68*t;
        const X=power*(4.6*Math.sin(a+.62*Math.sin(c))+2.6*Math.sin(b)+3.9*Math.sin(c));
        const Y=power*(1.14*Math.sin(c*1.43+.3*Math.sin(b))+.72*Math.cos(a)+.41*Math.sin(b));
        const stepX=(X-dx)*.1, stepY=(Y-dy)*.1;
        if(i>left)for(let k=i-10;k<Math.min(i,end);k++,dx+=stepX,dy+=stepY){
          const pos=j*sw+k, fade=mask[pos]; if(!fade)continue;
          const sx=k+dx*fade, sy=j+dy*fade, ix=sx|0, iy=sy|0;
          const p=(iy*sw+ix)*4, u=sx-ix,v=sy-iy;
          const A=(1-u)*(1-v),B=u*(1-v),C=(1-u)*v,D=u*v;
          for(let channel=0;channel<3;channel++){
            const q=p+channel;
            dst[pos*4+channel]=A*src[q]+B*src[q+4]+C*src[q+sw*4]+D*src[q+sw*4+4];
          }
        }
        dx=X;dy=Y;
      }
    }
    g.putImageData(pixels,0,0);
    bg.save();clipWater(bg);
    bg.drawImage(surface,x,y+648*h/942,w,sh*h/942);
    bg.restore();
  };
}

// A stable field of faint stars, with subtle independent atmospheric scintillation.
let seed=20270101;
function seeded(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const stars=Array.from({length:345},()=>[seeded(),seeded(),seeded()**3,seeded()*TAU]);
function lunarDisc(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d'), tex=g.createImageData(256,256);
  // Approximate the near-side maria in projected lunar coordinates.
  const maria=[[-.60,-.14,.23,.43],[-.25,-.46,.33,.24],[-.48,.31,.21,.18],
    [-.22,.22,.16,.23],[.18,-.37,.18,.17],[.38,-.13,.22,.17],[.72,-.29,.115,.13]];
  const sunZ=2*.41-1, sunX=-Math.sqrt(1-sunZ*sunZ);
  for(let i=0;i<65536;i++){
    const x=(i%256-127.5)/126,y=((i>>8)-127.5)/126,z2=1-x*x-y*y;
    if(z2<0)continue;
    const z=Math.sqrt(z2), mu=x*sunX+z*sunZ;
    const rough=.055*Math.sin(31*x+Math.sin(16*y)*3)*Math.sin(26*y+5*x)+.035*(seeded()-.5);
    let sea=0;
    for(const [a,b,w,h] of maria){
      const d=((x-a+rough)/w)**2+((y-b-rough)/h)**2;
      sea=Math.max(sea,clamp((1.25-d)*1.7,0,1));
    }
    const albedo=(1-.23*sea+rough)*(.81+.19*z);
    const day=clamp((mu+rough*.47+.083)/.20,0,1);
    const light=day*day*(3-2*day)*(.50+.62*Math.sqrt(Math.max(0,mu)));
    // Faint, cool earthshine adds to the sky without punching a black disc in it.
    const night=(1-day)*(.58+.42*z);
    tex.data.set([albedo*(255*light+9*night),albedo*(247*light+11*night),
      albedo*(228*light+16*night),255*clamp(z2*32,0,1)],i*4);
  }
  g.putImageData(tex,0,0);return c;
}
const moon=lunarDisc(), backdrop=document.createElement('canvas');
let water, lastWater=-1,lastSky=-1,elapsed=0,previous=0;
function captureSky(){
  backdrop.width=photo.width;backdrop.height=Math.max(1,Math.floor((frame.y+frame.h*.495)*dpr));
  backdrop.getContext('2d').drawImage(photo,0,0);
  lastSky=lastWater=-1;
}
function nightSky(t){
  const ceiling=backdrop.height/dpr;
  bg.drawImage(backdrop,0,0,W,ceiling);
  bg.save();
  bg.fillStyle='#e1eaff';
  const count=Math.min(stars.length,Math.floor(W*ceiling/2300));
  // Stylized Beijing-time sky. Keep the moon in view at midnight across reloads.
  const hour=((Date.now()-baseTime)/3600000%24+24)%24;
  const u=.5+.29*Math.sin((hour-5)*TAU/24);
  const radius=clamp(Math.min(W,H)*.01575,6,17.25);
  const mx=W*u,my=Math.max(88+radius,ceiling*(.30+2.45*(u-.5)**2));
  for(let i=0;i<count;i++){
    const [x,y,s,p]=stars[i],px=x*W,py=y*ceiling;
    if((px-mx)**2+(py-my)**2<(radius+1)**2)continue;
    let visible=1;
    for(const b of blasts)if(now-b.start<1)visible*=1-.96*Math.exp(-4*(now-b.start)-2*Math.hypot(px-W*b.x,py-horizon*b.y)/scale);
    bg.globalAlpha=visible*(.19+.41*s)*(.78+.22*Math.sin(t*(.55+s)+p))*(1-y*y*.84);
    bg.beginPath();bg.arc(px,py,.39+s*.54,0,TAU);bg.fill();
  }
  // Only add light to the original sky. Never paint a dark lunar silhouette.
  bg.globalCompositeOperation="screen";
  if(!reduced){
    for(let j=0;j<10;j++){
      const x=((t*.002+j*.031+1.06)%1.5-.24)*W,y=ceiling*(.53+.045*Math.sin(j*8));
      const cloud=bg.createRadialGradient(0,0,0,0,0,1);
      cloud.addColorStop(0,'#78748c');cloud.addColorStop(1,'#78748c00');
      bg.save();bg.translate(x,y);bg.scale(W*.15,ceiling*.084);bg.fillStyle=cloud;bg.globalAlpha=.016;
      bg.fillRect(-1,-1,2,2);bg.restore();
    }
  }
  bg.globalAlpha=1;
  bg.imageSmoothingQuality='high';
  bg.translate(mx,my);bg.rotate(-.67+u*1.18);
  bg.save();
  bg.translate(-radius*.42,0);
  const halo=bg.createRadialGradient(0,0,0,0,0,radius*4.7);
  halo.addColorStop(0,'#fff0d32b');halo.addColorStop(.18,'#f5e9cf14');
  halo.addColorStop(.44,'#ccd9ff07');halo.addColorStop(1,'#b3d7ff00');
  bg.fillStyle=halo;bg.fillRect(-radius*5,-radius*5,radius*10,radius*10);
  bg.restore();
  bg.drawImage(moon,-radius,-radius,2*radius,2*radius);
  bg.restore();
}
function landscape(ms){
  if(document.hidden){previous=0;return}
  if(previous)elapsed+=Math.min(.2,(ms-previous)/1000);
  previous=ms;
  if(elapsed-lastSky>=.1){nightSky(elapsed);lastSky=elapsed}
  if(water&&elapsed-lastWater>=(quality<.76?.06:.035)){water(elapsed);lastWater=elapsed}
  if(!reduced)requestAnimationFrame(landscape);
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&img.naturalWidth&&!previous&&!reduced)requestAnimationFrame(landscape);
});

function resize(){
  W=innerWidth;H=innerHeight;
  panel.style.transform=W>980?'translateX(-15vw)':'';
  panel.style.maxHeight=W<=980&&H>510?'min(53dvh, 460px)':'';
  dpr=Math.min(devicePixelRatio||1,2,Math.sqrt((W<640?1350000:3200000)/(W*H)));
  [photo,sky].forEach(c=>{c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);c.getContext('2d').setTransform(dpr,0,0,dpr,0,0)});
  const aspect=1670/942,ratio=W/H;
  const w=Math.max(W,Math.min(W*2.22,H*aspect)),h=w/aspect;
  let y=H-h;
  if(ratio<1.3) y=Math.min(y,H*.712-h*.682);
  if(ratio>aspect)y=H*.685-h*.682;
  let x=-Math.min(w-W,w*.085);
  frame={w,h,x,y};
  horizon=y+h*.682;
  scale=Math.min(W*.8,horizon*1.28);
  if(!img.naturalWidth)return;
  bg.fillStyle='#080616';bg.fillRect(0,0,W,H);
  bg.drawImage(img,x,y,w,h);
  if(y>0)bg.drawImage(img,0,0,1670,64,x,0,w,y+h*64/942);
  if(y+h<H){
    const g=bg.createLinearGradient(0,h+y-40,0,h+y+1);
    g.addColorStop(0,'#08061600');g.addColorStop(1,'#080616');
    bg.fillStyle=g;bg.fillRect(0,h+y-40,W,42);
  }
  captureSky();if(reduced)nightSky(0);
}
function logo(){
  for(let i=0;i<18;i++){
    const a=i*20, r=i%3===0?2:6;
    $('rays').insertAdjacentHTML('beforeend','<g transform="rotate('+a+' 22 22)"><path d="M22 13V'+(r+3)+'" stroke-width="1.45"/><circle cx="22" cy="'+r+'" r=".85" fill="currentColor" stroke="none"/></g>');
  }
}
function swatch(i){
  let b=document.createElement('button'),c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=c.height=132;b.append(c);g.translate(66,66);
  let [,color,tint]=styles[i];
  for(let j=0;j<32;j++){
    let a=j*2.4,r=31+(j*17%22),x=Math.cos(a)*r,y=Math.sin(a)*r;
    g.beginPath();g.strokeStyle=g.fillStyle=j%2?color:tint;
    g.shadowBlur=7;g.shadowColor=color;g.lineWidth=2.4;g.lineCap='round';
    if(i===2){
      y*=.66;let X=x*.94-y*.34;y=x*.34+y*.94;x=X;
      g.moveTo(x*.81,y*.81);g.lineTo(x,y);
    }else{
      let drop=i===0?12:i===4?5:0;
      g.moveTo(x*.16,y*.16-drop*.5);g.quadraticCurveTo(x*.7,y*.6-drop,x*.84,y*.84+drop*.3);
    }
    g.stroke();g.beginPath();g.arc(x,y+(i===0?10:0),j%3===0?3:2,0,TAU);g.fill();
  }
  g.fillStyle='#fffce8';g.beginPath();g.arc(0,0,5,0,TAU);g.fill();
  title(b,styles[i][0]);state(b,!i);b.onclick=()=>select(i);$('types').append(b);
}
function select(i){
  active=i;[...$('types').children].forEach((b,j)=>state(b,i===j));
  refreshChoice();
  if(mode==="gala"||recording||mode==='replay'||inShow){dismiss();return}
  const wide=W>980;
  if(panel.hidden)launch(rand(.35,.65),rand(.32,.52),i,1,true);
  else launch(wide?.74:.5,wide?.36:.255,i,wide?.78:.62,true);
  next=now+3.2;dismiss();
}
logo();styles.slice(0,5).forEach((s,i)=>swatch(i));
const more=document.createElement('button');
more.innerHTML='<svg viewBox="0 0 24 24" stroke-width="1.6"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><path d="M14 17.5h7m-3.5-3.5v7"/></svg>';
more.setAttribute('aria-label','全部烟花');more.setAttribute('aria-expanded','false');
$('types').append(more);
const panel=document.createElement('section');
panel.id='palette';panel.hidden=true;panel.setAttribute('aria-label','烟花选择');
panel.innerHTML='<div class="head"><strong>烟花图鉴</strong><button aria-label="关闭图鉴">×</button></div><div class="forms"></div><div class="row">颜色<div class="colors"></div></div><div class="row">附加<div class="extras"></div></div>';
document.querySelector('.bottom').append(panel);
function menu(open){
  panel.hidden=!open;more.setAttribute('aria-expanded',String(open));
  if(open)dismiss();
}
more.onclick=()=>menu(panel.hidden);
panel.querySelector('.head button').onclick=()=>{menu(false);more.focus()};
document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&!more.contains(e.target))menu(false)});
function options(group,items,action){
  const parent=panel.querySelector('.'+group);
  items.forEach((name,i)=>{
    const b=document.createElement('button');b.textContent=name;
    state(b,i===0);b.setAttribute('aria-label',name);
    if(group==='forms')b.style.setProperty('--tone',styles[i][1]);
    if(group==='colors'&&i){b.style.setProperty('--tone',palettes[i][1]);b.title=name}
    b.onclick=()=>{[...parent.children].forEach(el=>state(el,el===b));action(i)};
    parent.append(b);
  });
}
options('forms',styles.map(s=>s[0]),select);
options('colors',palettes.map(s=>s[0]),i=>{palette=i;select(active)});
options('extras',['无','变色','碎金','闪烁','复绽'],i=>{accent=i;select(active)});
function refreshChoice(){
  [...panel.querySelector('.forms').children].forEach((el,i)=>state(el,i===active));
  state(more,active>=5);more.style.color=palette?palettes[palette][1]:active>=5?styles[active][1]:'';
  if(panel.hidden)toast(styles[active][0]+(palette?' · '+palettes[palette][0]:'')+(accent?' · '+panel.querySelector('.extras').children[accent].textContent:''),1000);
}

// Pre-render short one-shots once. No network or decoding on a launch.
let audio,master,fx,shore,limiter;
const voices=new Set(),bank={},sr=24000;
let echoBus;
function sample(key,seconds,render){
  const b=audio.createBuffer(1,Math.ceil(seconds*sr),sr),data=b.getChannelData(0);
  let peak=.001,lo=0,mid=0,slow=0;
  for(let i=0;i<data.length;i++){
    const t=i/sr,n=rand(-1,1);
    mid+=.44*(n-mid);lo+=.061*(n-lo);slow+=.018*(lo-slow);
    data[i]=render(t,n,mid,lo,slow)*Math.min(1,t*1800,(seconds-t)*50);
    peak=Math.max(peak,Math.abs(data[i]));
  }
  for(let i=0;i<data.length;i++)data[i]/=peak;
  bank[key]=b;
}
function renderSounds(){
  // Fundamental, body decay, transient decay, rolling tail, sharpness.
  const reports=[[42,9,52,2.65,.72],[59,12,45,3.3,1],[84,15,34,4.6,.66],
    [54,7,39,2.15,.94],[96,19,64,5.2,1.36],[75,13,64,4.1,1.55],
    [110,26,80,7,.49],[64,16,49,4.9,1.14],[49,11,30,2.9,.96]];
  for(let i=0;i<reports.length;i++){
    const [pitch,decay,attack,tail,edge]=reports[i];
    sample('report'+i,2.3,(t,n,m,l,s)=>{
      const shock=Math.sin(TAU*(pitch*t+2.7*(1-Math.exp(-42*t))));
      const body=(.77*shock+3.8*l+4*s)*Math.exp(-t*decay);
      const snap=edge*(n+1.8*m)*Math.exp(-t*attack);
      const roll=(s*5+l*.62)*(1+.23*Math.sin(29*t))*Math.exp(-t*tail);
      return Math.tanh(.67*(body+snap+roll));
    });
  }
  // The fallback is available even before the browser finishes decoding.
  sample('liftReal',.96,t=>{
    const phase=TAU*(1750*t-83*(1-Math.exp(-11*t))-46*t*t)+.32*Math.sin(44*t);
    return Math.sin(phase)*(1-Math.exp(-36*t))*clamp((.96-t)/.22,0,1);
  });
  // CC0, Rudmer_Rotteveel, https://freesound.org/s/336008/ — whistle only.
  const bytes=Uint8Array.from(atob('//OEZAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAABmAABOAAAICw4RFBYZGx4gIiUnKiwvMjQ3OTw/QkRHSk1PUlRXWVxfYWRmaWttcHJ1d3p8f4GHjZCSlJaZm56go6Woq62xtLe5u77Aw8XIys3P0tXX2tzf4eTm6Ort7/Hz9ff5+/3///8AAAA5TEFNRTMuOTlyAm4AAAAALJAAABRGJAMBTgAARgAATgDKLI+qAAAAAAAAAAAAAAAAAAAA//OEZAAN7U8iCaEgAI7CYlW9QSgAJARCN6nABBCNoQ53/9ERERHd3f////d93d3v0RP6d3v+XRERP///7RERERKd3d3d3REREREPFxcXF3LFxcUBoDQPFBWADABgvDwUFEks9g4AXAXBeDcG4NxcXFxQUFDEAAAPDw8PSAAAAO/MP/8BAt7ggKNQUcxjHgUAAAAhjxj//IT//zv/0IQhP///6n//U5z///+QjZznrQQAQAAAAgQBAEHcEHf//8QK//PUZAAcqfdBL808Aaoj/npfkkAAksslsttutuussiBbUjSgbCjvFh8EXTemCX5hlw35hjjY2Ws6lcJ9BOMMMsCgOlTjSZaGQwpJDBvGQdYnzGTIxlWyDkZ9u5mhPppiup1dK1Pm2OnFGqVbOwzt8tpXJTGYMSQ6VavKfTpih7zt5f1mpmdvfssFSI5l3SE5UliPY9PW7U5wc/1khPl0ENACDXOEtxc/jV8YOwMHPiw85rvsA7BVKyMwTg3ziYW17JaNnMHFrZqMVBv9fe4eq//H5Msf/43////Bw5t1+27pJSWuLWrmv/1DXLEt3raBaHff////3WXKWezQSW73e/e7f2bAByOQUCbjlQDzIvVpPXRUyC5RpALDHPVjRQ4gOQ8FxhwwTYcAY5YeCYQRoqfYekEQKI4dh4t0UDpLUzng0GCxY6bEADg/eTmEITDx6f887NxlVXUdU9NXC/d3ip4OCwDxb4rgsPQIip4g/3wUC6yxFDgQ4Ha9/P/4hhCl6O6VX9WAqUPH3Px/NvNZSvX/////jlYqO56///+rLBCjdCYph3m6zXW0B3Om5tOs//OUZA0OJbk9f+eoABczao5fySgCfKTgpuNFcXr36pSHqNGw9rm+TTHU7odZIyIyIlITtLKTGn3u/30PMIDzqvSb0f2+qLumjptW3//0dyYVhuPh6SALASDIWxQRj9ThCERx5G8tb+7X//////OuQKUmOpGfI0qqErttujbjcgAcBEGiEEjT41uTra8pzQxUy2ZfSORz6NMzOjup6zTJCJnq9SozVyoDnO7Iuyoz2Y2t6sbM+ro2/T///ocqBMCqpiN0q2T///////Kby2USVnFGGKR7EwpZbZZ8AGmyK1hQ4LCs4DDLJuy7hDh2JqCG//OUZBoRNbsvGyRwfhYTdpJeQMS+KsaFdw6KIeDq4l0jl7bJkGL8zP+W+e4AUypFPhF/9PRilTVC96fm8Kv+hdOUzZR9IUGGqxpkeOsWWKDGZCzQYWDvBlkMbEBD5CKDaK44h9nyiQVRRR1No71f/////bWm6zhq5fLyIM13KcIKOoYXQ7ddJJJHIBHUDZ4fi9pxT0yI6iBMbTvaZRGlivarkY2ZlDKLic9JxzpueDburwj3eqs1/Vq3RX+bb///601OLKp0vXv/897TSprS9W9en//u2p1QSifLmiJSWyWSuOMCOokJsehsfKGkMq6n//OUZBMQLgVDLzDirZjTJo5eMETSVNlqLIoLcuRpoKGlKVdetkM7Ll9WNsX1MzuPzB5p77THlX5qm366Nc3ZHRGVv5u31dP/6D4QGDBcYBQFwaJlTRIjccG5tkS7I7v/KZ3M5VIt6p7eWRUu7LnPS1YlDLmf//Vz2Is+5XatStQOLwIOy66SRtxgR1YWSBL3Z9M4MYbU0hEJMIKCzRmkxjCEIGpR57Q/nUqHBnEEqyd2se5p1Rk7DK3/Nb///oHghSGPBlIdypsZCq3/zn7J62m/pLq7XQQUCARhgKArFmaO5uyxr399m33//+29C25p//OUZAkOlg1VLyQltxSMErJeaMSfU2LrnIxU0k1ht44OD2Ggs16NoOxadN0TIEM8bWzJcpPdqKisGy7PedymCRgCVb5TE4omxjAXP9bev/9avRSuHBxwKeIGJ3f7/93dXf5/239UU1GF0EBIofQXVTmR6ZW/76eW316jutUBhQa//A//+uuBAvC2geI3l5B1t/ND6WtMwTIJDKCrwGqH0j0P8rSpnTONTJoJDmJP16pZlfX//////moXuT//////////KdFHEsnsn//9Jfzfp/jOIVZ3h////tgduiEpMrWOh+adzrYohT/b2hWwmND0//N0ZB0M+aVXfzDFPxBBVq5eSEYuAw8ue6OAuZ8WkdLzMlHpbie0rzK9FGiqCJCuXetKI+/p7dqOfsj7F//+3DwSDjs9bf//y0/X/X/SajuqoymKwdIbHmWO/bb5a7arfYD7ba7UC0CYLLqxkvP8ojazvFY3zI1Jt+ERHr0ZBYAf+Z5GphI5D2k2qwkxw+4UQLf6//agon////slC15E2JVVV2j67XDU//OEZAcK0alTfzEFaZTrUrseUMrXiYF46+63H4PUvuVh0sHAUcvQjavKqIrqx5VRMxKyp38R9CoQh5X5FeX//I2/RCKp/m7drf/+qS8yx4MJO7///+n////4+rENM0jQ67VGnad3CICHh998zsANgcJ6sevzFPr8BsRr0RSDghAKxpiFKn/Y1Wxeb0O+qiJAFdnITsqukzPKlG///2//84kajuDCQO3///6//T//9isqJLc8RD3qbaqSW7W6y3ME//OEZAcL0SFJLyxLtxECLqpeKAXCQJAYRMzl8qGy6DM8bPNztoH2LucmaO0tRKXasHnw3q6viKNxeSJb2VnTMilKBsdr8wJHM6vZmzm//+n///2U9M3N3vqhHDo8uHUefbZ///6AfTD4nQDJSYYb7bW3AAXigYce36dlVXRn6o9lo9So9SM707RFh6r13reMd2cnrSpXO5Olf//6okIRd////zSJ4HliQi3/R0e7GCzact21us1rBcoSJjCoDQuo//OEZA8MBgdLLyAnxREb/r8eSEQeta2Y9qcOq2tra8mYlM8cSvrfXPHzRjgq9ndW+UgQVSUMsEP3ls5f/5u//iIK4pLOccVOHhGEpSRnf///////79ffukx//////6MYYOBGL6DqMwBDxDw+24JGw0siP/sa6nDOn0KHKS5dpjPTqpyf7aIr9W/3ummai/////RaG0TUqf/////////7Mtim6f/////85BC6113/204wAuwXDu62liCjLdK8ULyw//N0ZBULkf1RLzECH5Co4rZ+MAYqQCWEgRWMRlhdGduq0t7e5gIXRHlaV2b/+T8mzu7f////OBBAggR9js3//////9fyp2ozIjMpXIVUuqvWn/r7f37TGKQSmWB9gB4d2e7YFb4KQ2N36SilIpUI8iPy+xYctb/9QwwjGAJz0OPho6pT1bH3f/8gA36zbP//y3rMo3hsKvAZsn/2f+kJ1Zv9t7tNqQrq//OEZAgM0flNLyRls5AZar8eYEYuHh+xcUwVIhQKkldpacES6tIndI0w1sY3NDD7fu9ubq2f/mqYET+9/41jqUU3QXZDvefdvOv//6/8TDQKJFZn5WKz3b///+v+v7T1o9kmIi6Unp+y+39l//rdlEw+hpeAgImIeN9wUPw4MrKbX9e9hAzO+TRrTPPzPq62Q+/1BskmfmUPy997/04/TwZ6cZ//S6/r////+1lVv//5DBYku12220+gDuxMQSCE//OEZAwMgftPLxhnX5Db8q5eEAvDDkx4xtendmcuBGDMbI8hUEqsj5NmEb+HTDbGhHuRZk5rGNrzbP//mf///7IDktO/SsoxzHZm9v/9tf6P9fV3fr2JNNndW/1Rf20fpPqYznKZGgKg8JmGort9v/rNqCrqp6tfVF011dU6uhqz6ou3X8Gw1q1NRCe5hSvOCb9GyMs//JAaj//f////////t6rtZv3kv////v7XMMTVu2+++0ooAosC4lFZ1TSe//OEZA8KlftRLyRnLxTj5r8eKAvC+mOIWKQYFoCJdncMgfj7GnmNyFPNQu2n///+tlc6b////4+JZzjYg91/////+yc5u9Zuy3e3///////9dDhxi5AIzxFLO4RAREREf7BDjA9e7Wv03s/Ox1OdXOqs41aFchRfnEw+Awgzls9LnR66WoutdtBMsg2zepw+HgBCzf/////9VvX/IVi5JCW////////7EYTBxVLkKpttvvtNIA5IHyc0KFEREJ5J//OEZBENVfVLLyTKaY+72rZ+EAXCSO7U7jouKSBUtEhZSEkmJJrcwz5FVFhtnO3YGorGdzVTRZ3/6/1Tu///+r7jABEQxKLjiXt/l0NnuYrV9/X9EmJXZ0MUlRyU//t+vX///7fr0Y4WmQiHxM7GAAEPDvdaAKKDA///KRtLnYotbOhGdkpQqG+EEvldNE/3v1+lZn2/qdy9v///////9OyM3////////6q5SgqKZnh4//93qAosWi5WRAJESbKB//OEZBILTelXfyRlPZOzzqpeUAvDD3MMHYZQAS6uQwOE8QQ6Sxcyms6iYmj7N+26FqhdTl/+z2//+9vUOOUBwc7//////9WfVT0h5mO1NG09P/////+vQPgQwv3h+2AH/21tAEEEIF0U0f/6zDVZ2MY9CrmMfPzLvOqpzmkQggQx4NqNuvM1RlobPM9DkXWhn9Q4ME3qr////////t9pP////////1EQwH090lW37ffbX6sOWWWSHmgQXRj4zZyo//OEZBMM1fdPLxmnoZSr6rceQEtnSpJihxSTmIt2YydtJK41/j3Mc6PcHgydFTKMOKcYRoscMSzKXUzXrz2f/v2Vr1T5xRyoBo3dkf/1a////sj9kzkOSueWV6N+yaf/////+bZmxei7uDxDvDvttCLqFhDeP/vtL1R7/nrXq2ojRruK69k/+lCQxupQSpAcCEEMw3tnFXV1X///N+qHgZXb//////2/Z/0uyCzr/6f9bf///1KmbcSK3pVWaJmI//OUZAQNVXs7jyAythUK8qJeCYq6dnnuQc5cUCIcRYJJJo5tyxMKC/aU+XLnkRNVLrH68zos/oIEkPynEP/P/y/zAMf4INlbx1MmoVqOYPxAQseBGY55g5gyL0krXRdJH6u72f+vr/VZ9VTS64ZdkGNKSdMoznG/11EwyMAP//rrWBa+cv+OCb3IZFET8kmw+xB7xqXfHz6ztzUAtk+/d2xkTq2caphFeRaNbMZfdPf/+6+zKcou7f/////+v+zFae7ECJUBvquWr/op/3FAfbv/v9tdaA5YwtkiLb5Rns93apgL3Fe131Ks4OWDJRzz//OEZCAO7ftNLz2HPxRzzqZeCUVDlJr1dyHdu185S8P/rjQPD6ZMSyHdj1tptMnt89/z3U7///mMFAyGwjgNEo5f/3R/3///ufIdDZ5DQ+vstaNV6X9f5+/zPTQzQRCI4WPNFQ1G44PigbjZV2A322ttIErqIBD/yyIa5bZT3LeQIxpUYFCwh6ksqqrF3mU7p0ae1mbeKb//9KgYthYmYK/////////562NZ7tTR0bpeqf+hP/855A4pSS+mh6pW//OUZAEMUd9Tjz0qLZMB3rJ+Cgrah4d4eG20AkrzOxOS+rxGVcyY7SFA2j82kG/kyM4zetLJyIB5AImXvV6o6OqlRXCeJg0NY+z539NdTEb//b//+84LkwWjrIjf/36tqnv//6P5z7339/7N2//fp6/3OFgjYKw4/eIh9tQBQ0/Gv2ZPiUVbeyKFzBsCUokepNJaJJk3dkAUNFpyKsyKib6GXtaVDN9WpVad7N///QJqie///+moXALmIi3///WDoqGq2//+22EBEoitJoboJTSiTj2a5zEOU9G4tmIVHjaa8bfPcj93CcAKDVTV//b///NkZC0KZd9TLyAFsRULmpceEA4o////nRBwqryL//3bq2qU3X1+971ZdDLLV6t3f//////qIgUGYWNFAAXl1c7ewb8h2rV1uzljq65yFGK0dl2RZFFzBXKe1GpveVnpVUQ9l6v/r//0MJi4UAECU5qmq5H/+c//f0Xp/3ZV+iI5m//Tv9fTRpqIvRtSoDoq//OUZAAK/dtLLyQHsRarsqp+Ewq3s2232sEADgbCLVZwYtaTU15Mzag39RCVajCF6RViWvy9h6vP7+X7sZFSybP7pne/////+ecIg1A0YS6t//9q+qafp/lT1SbdHd5xl/3X//////so3Fh0N74DxEO+uhAsgQZ0Kjf9+XyJ116NqJxgvrW3KuvX/db6YWGbLOpAELSR7p0MYyvuR1YhSh0WIpzdPveev//RhMHIBf1////////v2/TdDf/////ZYcIphNg6rCqHmYmamXuzBuPUAwQnURcW9W6q7cxRbv75dTUPbczLW3u6h/Uon1uv//N0ZCgLpd1Djy2iuBZTopZeMNUu/V/2ro//+v/6nXnRGAJqUh5GZkk6Z4zWr+9tp7HL+X2P/SVK2+5e2n//////7xBFKFnyVUbdhRttXIwREyElxB07n//f/7VXNqezDs3vkWw/laktRjhGBhhReZy79OFIZKjKDfujU6Nteb//rMFUDgixMG1lzTrf//////VL7J3VNvcy/////+mUHxhAzXWJiZmL//OUZAQMfdc/jzxNeJQ7pppeKMTbhn3YAdmJ8dB1lYh7G7hUh6lzNuM6xWaPqBEfLt+NOonTa1SAmZlc44EMOLLetdVt9v/////VrWJME7EkJYyICCKDG///tU1tepv/9q3bW3Rf/1f/////RY3MC8mkauq1bQNvrZJABWw+BZ6v/3LatDwKLlIGojI63KeR1m9QES7SZzp4M0vnnI5UlQY13+xCm//9qggEQBG////////KhJXSi6Ns/V3f2/////SgGghZSIl3eIl5rAJnTRw7DdIUxk4sRWSqHb+nd7TiSDNmbGiEq0o3hzzWr28v//OEZCoNBds9jy2iqpY7rppeEM7fkIvPspqlf9lpPZTr/+77f+qtnYzHCIKCkgZZTmqzJJNX/9lZNGmr9mr/SplRM7BHf6fTp/////MuMwoQwhLdgNttpJCJXAwZgylN/7lRnY1Vt8rQK6wRxQoQdxIn9wMelsl1EGhz/zO5EG4pz/S+zOX//0Q4HhwSGqm///1vT///RkQ1VeqJPRtKmX//////12JFQHlD1dvt//7dYhKICTAEh4YFJhpu9vN///OUZBQLydlRLyVCnRrjsnceRE+pYfdixNr14HUjxyMHawu5E1J36MmVDELY/IGzdW7u+6naOn//N//1dScVAoBVH4rW///7yIR106+3bZDdCSGurOnT///////ncAGd2AIiHhY4gHgRCCEribv//WalqGVNtCj96cPzFqlEv39l3F0EYufSW1xxHfCet1Hj0im/q7ug//VWgvLAjgL+BqgCND5y4bKZB0H/T/e+d7f6/7zjmkzHUeLaGkTzzJ712b/////MbQgGD52/bf/a3SASuMrOaRDTuOCC4U3Fv/CevJ8yvmR27nd42NIXsYyG//OEZCUMAddNLz1FeZdroppeQE+Hou+alCANQLiRKBfdzdP9tGf/6XNJ//0Aw8SDS///+6vQxtN/q36WU6lIZEd7H///////kF3HGMrDhGm7bDfbSyAitA6HZ1zNJa/L1/64cIUpytRRkvj0G5K7YjS1zNgIiqfBkVOw6X7mVESkjqLTyYwv//4ECKmEQdOa7////////PREc3ZLpTpatL////P0VCg0LHjphJ0qlt232rsATqatwmvJzEZFi1L4//OUZBILNVlJLzAlgxpTkmZUHNWpjs9RHAx3vPJTayxJB2UumFhgazwUUPInAFnz87fW+rt////6xosARoeAhDlJKz//dLk6/9v/ibGESCUDLKlU+tR//9ZsJ5ZCsEu/1fA8olbcv/+P53VcNAgN1gTDcIoqOZg3BmXgTl5AhBbwYzYNNWaBDIgIrr/rU7fpUJwiyimVYuQAHwdEKILkEiGPMSeUhWl+3++crV6fpt9Ecz195un6VVP//+iaFDwnA1EgbtFLt2v//tlYNshYfWdpcHGUk8/zhN0I1DVn1hh6JDEzIxLah6X3RTBU44x2//N0ZCoK9ctPLyTFLZfjlqJeKg7aE2/7/2un/7f/+1BQQLDgKWn//5roVMiqqV5XTXsq0X7+n+/////6HiYdA7zb7th///ptDLnAYLFzWv5Kqhk3vTMkaro8mUnPS3FXHxQmf4xoQpdhy+16yK1fKCtJFV/9af/zFOEYF47JCUMjQX9C7P2pZs7qz/T6f9VVGmzUq6ss5+qf////7HocRabLKnZtdrrL//OUZAUK3PVJLxlJmxe7pp5eWM5eAHKAgo80ITI9zhRiG3DM6ZyE0kXnytjXLlBvuqu2qFAsBfG0cXMj6//v/////uPxkDIxOcJBllVokHPaUkNE+oQAGSQmFC7wsHGoYQOMMa0vI67b7/aWwO14DgBpdzuuyy9zi8LFCtCdBQUABvZv9jmqfiAJTH3PZkR2ou28fUuept59Jmroj3//nqHMygDscPuqOcn/+mnZl/r0t13/r/7+3////KQ9DpvHlPLmJzQmt3//3FtBlyAckgtrP3Pea+vtGmOmVt7TELd5klGJ/yjQCBdkGlZv7+n///N0ZCoLcW9VLxiofxfDqqZeKYqS////kkEhAGM4qCoPx1y0s/9/0n8T7vXCPfczFbaTddikmCOtwW9INPS6FFC2eSz//puw///stgdywHDXWrfq2tsvE73fLBs18ise0y+hLtUYHiLWoq5NlM1T1o2gr/nZrOjV//yAAHsHAYOvm///faqfo1+9epraNorluRGK6vXOv///+xw+KJ8SYPnm8hWmmptd//OEZAIKJUdNLyDjqxbThqZ+Ogq/t9q7AHGAa4dgsFjgZcV3dOpUpbtSFoYbsO0ibmaJ5tR0Xcakfj5dX6Us/1/////0NJiYQF9REDRc2abf1R2cyx5dsI72XJs+vFBqhZ079GwA7u0NbWGA8HAlZf/mJrEuqUN1qakWFyIB0WaYnc9L5QWCs06Qvfa87ZNxWUr/E+3Tb//1D4krPCYUfdv/0/////////////+hAgAgWBgZ/7XwCzicQz/059tV//OEZAAKmO1VPyAFwxUTerZ+UM6+u//eHdrwBLTpOIB+ix6mynrWrs01YRGTDILTaLFQKjWmZ7Ti6oPlSYDtBMLFxcz2n/zDQRRXhEPGDLrqxKWSsgaWZNatqmiq0nSW2ur//Lt/m+8Ir4A4iHd9tDRHwJiZf/p+8dbGtP3Q7hvdjVARa+SinIxLsbhTpQp5jQPo2pf2Slv/1oFTyPnDpjtVaen2/////0///////8xBohY8snteDYK4wedolHZJ//OUZAIKWN9DKyAqpRfz6pZeEcfSbZI+BTFugTADCwRMybRrVMSVbm6IJoZVi3it67x1ojDm5nzAF/2X/X///+YSEQPA1iICocIOX/6t/9yWK1F7k0o//WIQo70nh4wVGqQUVdQm2jDDWuRByLACsV6fuX0f8OGGDsweqmnCK0cDM+jGLqCI6OI+7Kx9Fqh/y///dmHgChYcadjYedlLnuv2/8zfb63/o7/+lNEb0////1HGB0LCqnIv9GKYcdqMU+QPJNKVu22/3smAky/Pizk2yFuaHoplcWrQkEslgO92K7CkH7k+IOfnT/mbMymN//N0ZCoMQfdRLyRlLZN7cpZeEA+iWv///8wgIAAY6PYLowsQrGd00oz//RP6+3edkZjiTPVxCiJYhHnUnr//+iXMY//2RD47o+sVPyeUAYa2N0BSHP3T/qQ3qyySrVDlOyI2zEt2KNesR/3QcpgSujvL/5w2CEiJi55sihif/////T01b+tH/+zN////WWUdO3cmeEwShKp4EEi77///SAByryKFBGK0//OEZA0LiflTLyAHwxNR4pJeEM7aEjGXGtOagwy2WhQoRUKFzxzjWNolx5NRdj4WfYxL/xRP///9AqMJdtHOzdf6fziyGURv+ZnHr/0m0Xo3f1////ks9P/Yw+eiWd1n56FmxSUAC62NxBsChdH//6WYTNwA9wyIvR4f6VmxoeUzivlnz7vOG8RKdj+vVf/2uNwNFB81p46NhaIgyTQM61Npb/////4K2/BuJQG90Toc+t////9bYJKscplouWGx//OEZA4NkVtTLzDitxDD1qB+AMrXZYhh23OY2xi2bb1Fz9jA2oocYXL9nkO1t9xykedWhnbs66iYHZu/o/+v/+hv/1PCEFwuoujAwpWVdzmXQ3UQ0/rb/udyPPV2IFQMHy4bt3tZd/lIgf+Duig24EyyVPF2rjAIB3+9Gaw8Y2pUIREaL8tz7EYCe437v+3r////OLigdBW9f///////////////9jhwej//iQkyzKLPjUDVNma62332urkYThr5//OEZAkKqa1PLzDHGxSDZp5eKcXCDAcmK6rGUVF6zBSCcV8SsCzMpzzpVitCU40qQR5xd050qn9f03//6//FYSMQf+jN/8z/df/9PTOOn53XZH+//P//8cBVn+Wl6U2IYu4YDe6ONhxmnVnRu7/07wGHMUkrKC2VxF+srpkZVZVcYy0FmRikVlRn195qtKv/33EIPmRvz7319mr/+br/bL1X/T/////+EUc7v06wwRwblQaqlut29jgATas0ZkVi//OEZAwLfa9JLyWimxOjcrJeCNT2MmFattGGZ7mzi9i7UhaNA5IsGUKu1t54UbJ3rz5v1JmyHf//////03H8PBTev2dGujdn2Wn1TN3M/6/cmlpW/9////+hBQ4kc7656PhrOyoAH4/+tsMFu//lr6hiN6lmcjsfCIpeTNvoTIUxQar1VLpfOS2t3T9f6oPRwfnv9U/7//////829P/////1UwkEWCoDjHmGFz/1En3m/oJVZmd4iHdteFNX4YqN//OEZAwKcUlZjxgnsxVrXq5+CYTaSHs2w/amQro9MgpBBDL6udjbnus1Bs+v9PLXnq3P/icREuS///+eeBAA05m+cl0/R+n5mY/uuuf+aTJqG2fs//XJf2fq1XmN+P3iGa7QS59KcSL158qLOGXogtmT3t3v61x1ubXarvOWnTZEG9rMd1681u5pwxPsvW1v6hxwG/9Pas3/9f/9f/3SWnen9O3t//4cYUA3+iga3UmHTKq7bbbaQUAyIEVAkglk//OEZA0KKT1NLywqlxWbZq5+CY7asnidfTbEoNh0vXhvpFahqk+o1TnxTlD1AgkYf/8ymYt1H///6mlQowI1T9f///PdDTV2qfZlqVQbCNzhza18j/8BgoZwAHeHhtrBNXht//rvizoeHC8M4KkaoFCLXp3aWxjmRak3FTPe9Ts455fe93uv+X9Eron/qRJiX/o3+v7/vV23sanZEv0//pT12b+f//SXLgvLu//9HI267bW6yQFRqmAZYMYBs0Zk//OEZBALZa9NLxmlqRRbYpceE0/AaWbFv5Z3zU/GR/3eNd7xoeffdC7PZI43+/2+y///V1TMzYLyBFHa6u/1Sn/v71fWiJbYgvIU7frP6en///90ScNEl/6K01VH6w4LSFgF1d3X+YvD4NW5m/zr2vcOMDApWuzIWarGedRbBt4i72pCMc290y2X+3Xt1vM1'),c=>c.charCodeAt(0));
  audio.decodeAudioData(bytes.buffer,clip=>{
    const rate=clip.sampleRate;
    const length=Math.min(clip.length,Math.floor(rate*.96));
    if(length<rate*.7)return;
    const out=audio.createBuffer(1,length,rate),samples=out.getChannelData(0);
    let peak=.0001;
    for(let ch=0;ch<clip.numberOfChannels;ch++){
      const input=clip.getChannelData(ch);
      for(let j=0;j<length;j++)samples[j]+=input[j]/clip.numberOfChannels;
    }
    for(let j=0;j<length;j++){
      samples[j]*=Math.min(1,j/(rate*.014),(length-j)/(rate*.1));
      peak=Math.max(peak,Math.abs(samples[j]));
    }
    if(peak<.0005)return;
    for(let j=0;j<length;j++)samples[j]/=peak;
    bank.liftReal=out;
  },()=>{} )?.catch(()=>{});
  sample('swarm',1.94,(t,n,m,l)=>{
    const wave=Math.sin(TAU*(970*t+76*t*t)+13*Math.sin(t*41)+Math.sin(97*t));
    return (.37*wave+(m-l)*.8)*Math.sin(t*Math.PI/1.94)*(.6+.4*Math.sin(22*t));
  });
  sample('launch',.19,(t,n,m,l)=>{
    const snap=(.63*n+1.45*(m-l))*Math.exp(-115*t);
    const thump=Math.sin(TAU*(143*t+1.28*(1-Math.exp(-94*t))));
    return snap+(thump+.38*l)*Math.exp(-31*t);
  });
  sample('pop',.16,(t,n,m,l)=>(m-l+.23*n)*Math.exp(-t*63)+l*Math.exp(-t*27));
  sample('rustle',2.8,(t,n,m,l)=>(m-l)*Math.sin(t*Math.PI/2.8)**.8*(.72+.2*Math.sin(24*t)));
  for(let i=0;i<2;i++)sample('bank'+i,7+i*1.7,(t,n,m,l,s)=>{
    const swell=.58+.22*Math.sin(2.4*t+i)+.19*Math.cos(4.7*t+.7*Math.sin(t));
    return (3.7*s*(.68+.32*Math.sin(t*1.21))+swell*(l+.23*m))*Math.min(1,t*2,(7+i*1.7-t)*2);
  });
  sample('road',5,(t,n,m,l,s)=>(3.3*s+.93*l+.15*m)*Math.sin(Math.PI*t/5)**2);
}
function level(node,value){node.gain.setTargetAtTime(value,audio.currentTime,.025)}
function startAudio(){
  if(audio){audio.resume();return true}
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return false;
  audio=new Audio();audio.resume();
  master=audio.createGain();master.gain.value=0;
  limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=-15;limiter.knee.value=9;limiter.ratio.value=10;
  limiter.attack.value=.003;limiter.release.value=.32;
  fx=audio.createGain();shore=audio.createGain();
  fx.gain.value=+$('fxVol').value/100;shore.gain.value=+$('airVol').value/100;
  fx.connect(limiter);shore.connect(limiter);limiter.connect(master).connect(audio.destination);
  // Filtered returns from the opposite bank and the buildings behind it.
  setupEcho();
  renderSounds();
  for(let i=0;i<2;i++)voice('bank'+i,0,.088,i?.83:-.83,1,0,true,true);
  return true;
}
function setupEcho(){
  echoBus=audio.createGain();
  fx.connect(echoBus);
  const returns=audio.createGain();returns.connect(limiter);echoBus.returns=returns;
  for(const [lag,cut,volume,side] of [[.39,810,.123,.43],[.73,365,.071,-.13]]){
    const delay=audio.createDelay(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    delay.delayTime.value=lag;filter.frequency.value=cut;gain.gain.value=volume;
    echoBus.connect(delay).connect(filter).connect(gain);
    if(audio.createStereoPanner){const pan=audio.createStereoPanner();pan.pan.value=side;gain.connect(pan).connect(returns)}
    else gain.connect(returns);
  }
}
function voice(name,wait,gain,pan,rate=1,cut=0,ambient=false,loop=false,reflection=false,maxLength=Infinity){
  if(!audio||(!loop&&(muted||document.hidden)))return;
  const rank=reflection?0:name.startsWith('report')?3:name==='launch'||name.startsWith('lift')?2:name==='pop'?0:1;
  if(!loop&&voices.size>=104){
    let spare;
    for(const v of voices)if(v.rank<rank&&(!spare||v.rank<spare.rank))spare=v;
    if(!spare&&rank===3)spare=voices.values().next().value;
    if(!spare)return;
    spare.stop();voices.delete(spare);
  }
  const src=audio.createBufferSource(),g=audio.createGain(),t=audio.currentTime+wait;
  src.buffer=bank[name];src.loop=loop;src.playbackRate.value=rate;g.gain.value=gain;
  let end=src.connect(g);
  if(cut){const filter=audio.createBiquadFilter();filter.frequency.value=cut;end=end.connect(filter)}
  if(audio.createStereoPanner){
    const p=audio.createStereoPanner();p.pan.setValueAtTime(clamp(pan,-1,1),t);
    if(name==='road')p.pan.linearRampToValueAtTime(-pan,t+5/rate);
    end=end.connect(p);
  }
  end.connect(ambient?shore:fx);
  if(!loop){src.gala=mode==='gala';src.rank=rank;voices.add(src);src.onended=()=>{voices.delete(src);src.disconnect();end.disconnect()}}
  if(name==='liftReal'){
    const length=Math.min(src.buffer.duration/rate,maxLength);
    g.gain.setValueAtTime(gain,t);
    g.gain.setValueAtTime(gain,t+length*.67);
    g.gain.linearRampToValueAtTime(0,t+length);
    src.start(t);src.stop(t+length+.005);
  }else src.start(t);
}
// One distance and pan model for both phases, including the fan's small tips.
let lastWhistle=-Infinity;
function shellSound(s,lift){
  if(muted||!audio||document.hidden)return;
  const id=s.type,fan=id===16,depth=s.roll.depth;
  const pan=(s.x-.5)*1.68,lag=.24+.46*depth;
  const gain=(1-.51*depth)*(fan?.26:clamp(.55+s.size*.47,.55,1.1));
  const cut=7800-5680*depth;
  const near=1-depth;
  if(lift){
    if(fan&&s.ray!==0)return;
    const volley=s.roll.kind==='volley',solo=s.duration>2.5||s.roll.kind==='finale';
    const energy=(1-.51*depth)*clamp(.6+s.size*.4,.63,1.1);
    voice('launch',lag,(volley?.09:solo?.35:.23)*energy,(s.from-.5)*1.6,rand(.94,1.08),cut);
    const at=audio.currentTime;
    if(!solo&&at-lastWhistle<(mode==='gala'?.145:.08))return;
    lastWhistle=at;
    const rate=s.roll.kind==='finale'?.74:clamp(.95/s.duration,.85,1.14)*rand(.97,1.03);
    const volume=solo?.19:mode==='gala'?.103:.175;
    voice('liftReal',lag+.055,volume*energy,pan,rate,Math.max(5200,cut),false,false,false,Math.max(.12,s.duration-.135));
    return;
  }
  if(s.roll.kind==='finale'){
    voice('report3',lag,1.04,0,.87,5500);
    voice('report0',lag+.078,.64,0,.8,950);
    voice('report3',lag+.47,.22,-.39,.79,840,false,false,true);
    voice('report0',lag+.77,.13,.48,.84,630,false,false,true);
    const petals=blasts[blasts.length-1].flashes;
    petals.forEach((p,i)=>{if(i%2===0)voice('pop',lag+p.delay,.12,p.ox*.82,rand(.74,1.13),4700)});
    voice('rustle',lag+1.12,.13,0,1.15,3700);
    return;
  }
  if(s.roll.theme===5){
    if(['sunrise','silverWing'].includes(s.roll.kind)){
      if(s.ray%3===0)voice('pop',lag,.14,pan,rand(.82,1.17),cut);
      return;
    }
    if(s.roll.kind==='volley'){voice('report6',lag,.14,pan,rand(.85,1.18),cut);return}
  }
  const heavy=[0,5,6,7,11].includes(id),soft=[4,10,13,16,17].includes(id);
  const family=[0,4,2,1,2,3,8,0,7,5,2,8,7,2,5,7,6,1][id];
  voice('report'+family,lag,gain*(soft?.58:.93),pan,(1.09-.17*near)*rand(.92,1.08),cut);
  // Vary the reflected path per burst while leaving prior echoes intact.
  if(!fan&&voices.size<66){
    voice('report'+family,lag+.115+.1*depth+.07*Math.abs(pan)+rand(-.023,.023),
      gain*.119,-pan*.7,rand(.84,.94),1100-depth*700,false,false,true);
  }
  if(id===12||id===13)voice('swarm',lag+.14,.045*gain,pan,id===12?1.14:.69,cut);
  if(id===17)voice('rustle',lag+1,.077*gain,pan,1.62,cut);
  if(heavy||s.extra===2||id===15)voice('rustle',lag+.18,.125*gain,pan,id===15?1.6:1,cut);
  // Align crackle with individual visible splits, then scatter falling embers.
  if(s.roll.kind==='crown'){
    voice('report3',lag+.092,.49,pan,.76,700);
    voice('rustle',lag+1,.13,pan,.82,3100);
    for(let i=0;i<14&&voices.size<63;i++)voice('pop',lag+1.03+i*.027,.126,rand(-.54,.54),rand(.76,1.37),cut);
  }
  if(s.roll.kind==='rain')voice('rustle',lag+.34,.16,pan,.68,4400);
  const sparks=blasts[blasts.length-1].flashes;
  const pops=id===15?29:id===8?13:id===9?10:s.extra===4?7:0;
  const rain=id===5?24:id===0||id===11?16:s.extra===2?14:id===4?8:0;
  const crowd=1/Math.sqrt(1+voices.size/19);
  for(let i=0;i<pops+rain&&voices.size<68;i++){
    const p=i<pops?sparks[i]:null;
    voice('pop',lag+(p?p.delay:rand(.42,2.65)),gain*crowd*(p?rand(.13,.31):rand(.035,.095)),
      pan+(p?p.ox*.32:rand(-.29,.29)),rand(.62,1.68),cut);
  }
}
function updateMix(){
  if(!audio)return;
  const off=muted||document.hidden;
  level(master,off?0:.84);
  if(off){
    for(const src of voices)src.stop(audio.currentTime+.06);
    voices.clear();
    if(echoBus){fx.disconnect(echoBus);echoBus.returns.disconnect();echoBus.disconnect();echoBus=null}
  }else if(!echoBus)setupEcho();
  if(!off&&audio.state!=='running')audio.resume().catch(()=>{});
}
document.addEventListener('visibilitychange',updateMix);
function dismiss(){$('hint').style.opacity=0}
$('sound').onclick=()=>{
  if(muted&&!startAudio()){toast('当前浏览器不支持音效');return}
  muted=!muted;state($('sound'),!muted);title($('sound'),muted?'开启音效':'关闭音效');
  updateMix();
  if(!muted)toast('音效已开启 · 在烟花图鉴中调节音量',2100);
};
function syncAuto(){
  state($('auto'),automatic);title($('auto'),automatic?'暂停自动燃放':'开启自动燃放');
  $('auto').querySelector('span').textContent=automatic?'自动燃放':'恢复自动';
}
$('auto').onclick=()=>{if(mode){stopSpecial();automatic=true;syncAuto();resume();return}automatic=!automatic;if(automatic)skipGala=false;if(!automatic&&!official)shells=shells.filter(s=>s.manual);next=now;syncAuto();resume()};
syncAuto();
function clean(hide){
  menu(false);document.querySelector('header').hidden=hide;document.querySelector('.bottom').hidden=hide;$('restore').hidden=!hide;
  if(hide){sky.focus();toast('按 Esc 或点右上角恢复界面')}
}
$('clean').onclick=()=>clean(true);$('restore').onclick=()=>clean(false);
function fullSync(){
  const full=!!(document.fullscreenElement||document.webkitFullscreenElement);
  state($('full'),full);title($('full'),full?'退出全屏':'全屏观看');
}
const root=document.documentElement;
$('full').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
  }catch{toast('可在独立浏览器中全屏观看')}
};
document.addEventListener('fullscreenchange',fullSync);document.addEventListener('webkitfullscreenchange',fullSync);
for(const id of ['sound','clean','full'])title($(id),$(id).getAttribute('aria-label'));

// Keep the existing five shortcuts. The second tab holds the mixer and personal show.
const studio=document.createElement('div');
studio.hidden=true;
studio.innerHTML=`
<div class="row"><label for="fxVol">烟花音量</label><input id="fxVol" type="range" value="78"><output>78%</output></div>
<div class="row"><label for="airVol">江畔环境</label><input id="airVol" type="range" value="45"><output>45%</output></div>
<div class="row"><button id="previewShow">预演跨年秀</button><button id="record">录制燃放</button><button id="replay" disabled>回放</button></div>
<div class="row"><input id="wish" placeholder="写下新年愿望" aria-label="新年愿望" maxlength="24"><button id="sendWish">许愿燃放</button></div>
<p>轻点夜空燃放，长按蓄力，滑动改变方向。录制仅保存在当前页面。</p>`;
// A programme is a list of timed lifts and aerial cues. Positions use the
// visible sky, so the same composition also fits a portrait river view.
const galas=[
  ['黄金王冠',10,'白金三重芯 · 垂柳金雨','#ffb044','#fff4c3'],
  ['银河倾泻',10,'蓝紫星环 · 银色流瀑','#937aff','#98deff'],
  ['花开盛世',12,'彩色垂柳 · 漫天千轮','#ff5179','#ffd4be'],
  ['锦绣山河',15,'交叉彗星 · 红金齐射','#ff5135','#ffe38f'],
  ['幻夜流萤',10,'暗场复燃 · 青绿流光','#41d8b3','#dbff83'],
  ['天地同辉',30,'金焰开屏 · 终焉之冠','#ff946d','#ffe9be']
];
let gala=null;
function compose(id){
  const cues=[];
  function cue(at,x,y,type,size,pal,kind='',flight=0,from=x,extra=0){
    cues.push({at,x,y,type,size,pal,kind,flight,from,extra});
  }
  function pair(at,gap,y,type,size,pal,kind='',flight=.86,cross=false){
    for(const sign of [-1,1])cue(at,.5+gap*sign,y,type,size,pal,kind,flight,.5+(cross?-.15:gap*.85)*sign);
  }
  function chase(at,n,reverse,pal,kind){
    for(let i=0;i<n;i++){
      const u=i/(n-1),x=.12+.76*(reverse?1-u:u);
      cue(at+.155*i,x,.55-.22*Math.sin(u*Math.PI),i%2?3:1,.36+.13*Math.sin(u*Math.PI),pal,kind,.69,x+(reverse?.085:-.085));
    }
  }
  function crown(at){
    cue(at,.5,.407,3,1.25,1,'crown',1.92);
    cue(at+2.25,.5,.407,6,.72,6,'core');
    cue(at+2.74,.5,.407,1,.32,1,'core');
    cue(at+3.42,.5,.41,4,1.13,6,'rim');
    cue(at+4.15,.5,.38,0,1.14,1,'rain');
  }
  function fans(at,pal){
    pair(at,.262,.65,16,.49,pal,'fan',1);
  }
  switch(id){
    case 0:crown(0);break;
    case 1:
      cue(0,.5,.39,1,1.13,5,'cosmos',1.34);
      cue(1.72,.5,.39,2,1.33,6,'orbit');
      cue(2.04,.5,.39,2,.93,3,'orbit');
      pair(2.23,.257,.47,4,.59,3,'frost');
      cue(3.86,.5,.35,0,1.13,6,'rain');
      pair(4.7,.29,.42,10,.52,6,'frost',0);break;
    case 2:
      cue(0,.5,.38,1,1.08,2,'rose',1.29);
      pair(1.14,.235,.46,8,.79,2,'rose');
      cue(2.64,.5,.334,8,1.1,2,'rose',.98);
      chase(4.3,7,false,2,'rose');
      pair(6.23,.292,.49,3,.58,1,'core');
      cue(6.45,.5,.4,5,1.12,1,'petal',1.15,.5,2);break;
    case 3:
      for(let i=0;i<3;i++)pair(i*.38,.23-i*.057,.53-i*.09,1,.46,2,'cross',1.16,true);
      fans(2.48,1);
      cue(3.1,.5,.42,6,1.16,2,'royal',1.64);
      pair(5.5,.285,.41,9,.63,1,'cross',1.13,true);
      fans(7.45,2);
      pair(8.73,.27,.48,5,.68,2,'royal');
      cue(9.13,.5,.38,3,1.15,1,'crown',1.25);
      cue(10.88,.5,.396,0,1.06,1,'petal');break;
    case 4:
      cue(0,.5,.41,17,1.02,5,'ghost',1.16);
      pair(1.3,.266,.47,17,.48,4,'ghost',.76);
      for(let i=0;i<5;i++)cue(5.18+i*.125,.18+i*.16,.48+.09*Math.cos(i*1.7),10,.54,4,'flies');
      cue(6.47,.5,.36,4,.91,4,'flies');break;
    case 5:
      // The lead pauses at the apex as two silver fans cross behind the gold.
      cue(.65,.5,.39,5,1.32,1,'crown',2.67);
      cue(2.19,.5,.52,16,.69,1,'sunrise',1);
      pair(2.72,.193,.62,16,.55,6,'silverWing',1);
      cue(3.43,.5,.39,6,.83,6,'core');
      pair(3.63,.284,.405,1,.92,2,'royal',0);
      if(!reduced)for(let i=-6;i<=6;i++){
        const x=.5+i*.071;
        cue(3.86+Math.abs(i)*.071,x,.39+.16*Math.abs(i)/6,i%2?3:4,.44,
          i%2?1:6,'volley',.74+.065*Math.cos(i*3),x);
      }
      cue(4.74,.5,.32,0,1.21,1,'rain');
      pair(5.02,.32,.43,0,.79,1,'rain',0);
      pair(6.74,.268,.41,1,.79,2,'rose',1.14,true);
      cue(7.21,.5,.38,8,1.02,2,'rose',1.5);
      chase(9.25,7,false,1,'core');
      crown(10.35);
      pair(12.98,.308,.45,5,.63,1,'petal',.93);
      pair(14.24,.205,.37,0,.75,1,'rain',.82);
      pair(15.2,.374,.54,4,.45,6,'rim',0);
      pair(18.73,.254,.38,0,.91,1,'rain',.9);
      cue(19.81,.5,.37,0,.99,1,'rain');
      cue(23.72,.5,.43,5,2.75,1,'finale',2.28);
      break;
  }
  // Stagger flight times so different flowers open together across the skyline.
  if(!reduced){
    const mix=[[7,4,11,5,15],[2,4,9,10,3],[8,1,3,7,10],[5,7,1,9,15],[17,3,10,4,13],[6,8,4,7,2,1,11,9]];
    const tones=[[1,6,1],[3,5,6],[2,4,5,1],[2,1,2],[4,5,6],[2,6,5,1,3]];
    const types=mix[id],inks=tones[id];
    for(let wave=0;;wave++){
      const time=.93+wave*(id===4?2.23:1.76);
      if(id===5&&time<6)continue;
      if(time>(id===5?20.45:galas[id][1]-1.24))break;
      const n=id===5||id===3?5:4;
      for(let i=0;i<n;i++){
        const j=wave*n+i,x=(i+.5+.16*Math.sin(j*4.3))/n;
        const y=.22+.195*((i+wave)%3)+.045*Math.sin(j*1.6);
        const flight=.59+.31*(.5+.5*Math.cos(j*1.43));
        const ink=id===5&&time>13?(i%2?1:6):inks[(i+wave)%inks.length];
        cue(time-flight+.13*(1+Math.sin(j*2.37)),x,y,types[(i+2*wave)%types.length],
          .58+.26*Math.sin(1.4+j*2.46)**2,ink,'ensemble',flight,x*.89+.055);
      }
    }
  }
  return cues.sort((a,b)=>a.at-b.at);
}
function playGala(id){
  if(onAir()){toast('跨年秀正在进行');return}
  if(recording){toast('请先结束录制');return}
  gala={id,start:now,cues:compose(id),index:0};
  beginSpecial('gala');
  if(id===5&&audio){
    level(shore,+$('airVol').value*.002);
    for(const source of voices)if(!source.gala)source.stop();
  }
  blasts=[];mist=[];held=null;dismiss();
  sky.parentElement.classList.add('gala-playing');
  gala.skyLabel=sky.getAttribute('aria-label');
  sky.setAttribute('aria-label','点击或按 Esc 停止盛典烟花');
  sky.focus({preventScroll:true});
}
function advanceGala(){
  const t=now-gala.start,total=galas[gala.id][1];
  if(t>=total){stopSpecial();return}
  if(gala.id===5&&t>=22&&!gala.hushed){
    gala.hushed=true;
    if(audio)level(shore,+$('airVol').value*.002);
  }
  if(gala.id===5&&t>=3.32&&!gala.released){
    gala.released=true;
    if(audio)level(shore,+$('airVol').value/100);
  }
  while(gala.index<gala.cues.length&&gala.cues[gala.index].at<=t){
    const q=gala.cues[gala.index++],{x,y,type,size,pal,kind,flight,from,extra}=q;
    const depth=clamp(.95-size*.52,.13,.84);
    const roll={seed:Math.random()*4294967296>>>0,depth,duration:flight||1,
      density:quality*(W<600?.65:.94)*(size<.7?.61:1),kind,theme:gala.id};
    if(flight)launch(x,y,type,size,false,0,from,'',pal,extra,roll);
    else{
      explode(x,y,type,size,0,pal,extra,roll);
      shellSound({x,y,type,size:size*.72,pal,extra,roll},false);
    }
  }
}
const hues={
  crown:['#ffb547','#fff3cd'],core:['#fff0bf','#fffdf7'],rain:['#ffc572','#fff5d0'],
  cosmos:['#6e77ff','#deabff'],orbit:['#92afff','#fff7ff'],frost:['#89c8ff','#eaf9ff'],
  rose:['#ff426a','#ffc7d3'],royal:['#ff4129','#ffd47c'],petal:['#ffab4c','#ffe5ad'],
  ghost:['#a68bff','#53ffcc'],flies:['#5bf9be','#e9ff9a'],rim:['#fff4d1','#ffffff']
};
const controls=[...panel.children].slice(1);
const gallery=document.createElement('div');
gallery.className='gala-grid';
panel.append(gallery,studio);
const head=panel.querySelector('.head');
head.querySelector('strong').remove();
const sections=['普通烟花','盛典烟花','声音与演出'].map((name,i)=>{
  const button=document.createElement('button');
  button.textContent=name;button.className='category';
  head.insertBefore(button,head.lastElementChild);
  button.onclick=()=>switchPage(i);
  return button;
});
function switchPage(index){
  sections.forEach((el,i)=>state(el,i===index));
  for(const el of controls)el.hidden=index!==0;
  studio.hidden=index!==2;gallery.hidden=index!==1;
  panel.scrollTop=0;
}
switchPage(0);
galas.forEach(([name,seconds,description,color,light],id)=>{
  const card=document.createElement('button');
  card.setAttribute('aria-label','燃放'+name);
  card.innerHTML='<canvas width="320" height="108" aria-hidden="true"></canvas><span>'+name+'<small>'+seconds+' 秒</small></span><em>'+description+'</em>';
  card.style.setProperty('--ink',color);
  card.onclick=()=>playGala(id);
  gallery.append(card);
  const g=card.firstChild.getContext('2d');
  g.globalCompositeOperation='lighter';
  function bloom(x,y,r,n,hue,tail){
    const aura=g.createRadialGradient(x,y,0,x,y,r);
    aura.addColorStop(0,hue+'58');aura.addColorStop(.48,hue+'13');aura.addColorStop(1,hue+'00');
    g.fillStyle=aura;g.fillRect(x-r,y-r,r*2,r*2);
    for(let j=0;j<n;j++){
      const a=j*2.4,d=r*(.67+.33*Math.sin(j*39)**2);
      const ux=d*Math.cos(a),uy=d*Math.sin(a)*(id===1?.51:1);
      g.strokeStyle=j%4?hue:light;g.fillStyle=g.strokeStyle;g.globalAlpha=.64;
      g.beginPath();g.moveTo(x+ux*.08,y+uy*.08);
      g.quadraticCurveTo(x+ux*.82,y+uy*.85-tail,x+ux,y+uy+tail*.62);
      if(id!==4)g.stroke();
      g.globalAlpha=1;g.fillRect(x+ux,y+uy+tail*.62,2.2,2.2);
    }
  }
  if(id===0)bloom(160,36,76,110,color,39);
  if(id===1){bloom(160,51,96,75,color,0);bloom(160,51,45,45,light,0)}
  if(id===2||id===4)for(let i=0;i<9;i++)bloom(46+i*28,53+Math.cos(i*4)*24,23+i%3*7,22,i%3?color:light,4);
  if(id===3||id===5){
    for(const x of [67,253])bloom(x,69,37,34,color,4);
    bloom(160,48,55,67,light,9);
    if(id===5)for(const x of [30,108,212,290])bloom(x,78,30,30,'#a09dff',12);
  }
});
const galaCSS=document.createElement('style');
galaCSS.textContent=`
main.gala-playing > :not(canvas){display:none!important}
main.gala-playing #sky{cursor:none;outline:none}
#palette .head{gap:3px;margin-bottom:9px}
#palette .head button.category:not(:last-child){flex:1;white-space:nowrap;font-size:clamp(12px,3.5vw,14px);padding:0 3px;background:none;color:#e2d9d1}
#palette .head button.category[aria-pressed=true]{background:#ffc7731c;color:#ffdda8}
#palette .head button:last-child{width:27px}
.gala-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#palette .gala-grid button{display:block;overflow:hidden;background:linear-gradient(155deg,#100f1c,#26212b);border:1px solid #ffffff19;padding:0 0 10px;text-align:left}
#palette .gala-grid button:hover{border-color:var(--ink)}
.gala-grid canvas{display:block;width:100%;height:clamp(46px,7.3vh,78px)}
.gala-grid span,.gala-grid em{display:block;margin:4px 10px 0}
.gala-grid span{font:500 17px "Songti SC","SimSun",serif;color:#ffebcc}
.gala-grid small{float:right;font:12px/19px sans-serif;color:#d1c2b5}
.gala-grid em{font:12px/1.5 sans-serif;color:#c2b7b0}
@media(max-width:420px){.gala-grid em{font-size:11px}.gala-grid span,.gala-grid em{margin-left:7px;margin-right:7px}}
`;
document.head.append(galaCSS);
const panelStyle=document.createElement('style');
panelStyle.textContent=`
#palette .head button:not(:last-child),#palette .row>button{width:auto;padding:0 10px;height:34px;background:#ffdda813;color:var(--gold);font-size:14px}
#palette .row>button:disabled{opacity:.42}
#palette input{min-width:0;flex:1;accent-color:var(--gold)}
#palette output{width:40px;text-align:right}
#palette p{font-size:13px;line-height:1.7;color:#b9b4b3;margin:14px 0 0}
#wish{background:#ffffff0f;border:1px solid #ffffff26;border-radius:10px;color:#fff;padding:8px;font-size:16px;user-select:text}
@media(max-width:370px){#palette .row>button{padding:0 6px;font-size:13px}}`;
document.head.append(panelStyle);
for(const id of ['fxVol','airVol']){
  const input=$(id),key='river.volume.'+id;
  try{const saved=localStorage.getItem(key);if(saved!==null)input.value=saved}catch{}
  input.nextElementSibling.textContent=input.value+'%';
  input.oninput=()=>{
    input.nextElementSibling.textContent=input.value+'%';
    if(audio)level(id==='fxVol'?fx:shore,+input.value/100);
    try{localStorage.setItem(key,input.value)}catch{}
  };
}
const endMode=document.createElement('button');
endMode.hidden=true;
endMode.style.cssText='position:absolute;top:var(--top);left:50%;transform:translateX(-50%);padding:9px 15px;border-radius:24px;background:#120f1dde;color:#ffdda8;border:1px solid #ffdda84d;font-size:14px;white-space:nowrap';
$('sky').parentElement.append(endMode);
endMode.onclick=()=>{if(official){skipGala=true;official=false;inShow=false;shells=shells.filter(s=>s.manual);automatic=false;syncAuto();endMode.hidden=true;return}const wasRecording=recording;stopSpecial();if(wasRecording)toast('已记录 '+tape.length+' 次燃放')};
function modeLabel(){
  endMode.style.top=W<1040?'calc(var(--top) + 62px)':'var(--top)';
  endMode.removeAttribute('aria-label');
  endMode.textContent=official?'退出跨年秀':recording?'结束录制 · '+Math.floor((performance.now()-recordAt)/1000)+'s · '+tape.length+' 发':mode==='preview'?'停止预演':'停止回放';
};
let recording=false,tape=[],recordAt=0,mode='',timeline=[],origin=0,restoreAuto=false;
function stopSpecial(){
  if(!mode&&!recording)return;
  if(mode==='gala'){
    if(gala.id===5&&audio)level(shore,+$('airVol').value/100);
    sky.parentElement.classList.remove('gala-playing');
    sky.setAttribute('aria-label',gala.skyLabel);
    shells=shells.filter(s=>!s.roll?.kind);blasts=blasts.filter(b=>!b.kind);
    for(const source of voices)if(source.gala)source.stop();
    switchPage(1);
  }
  if(mode==='preview'){inShow=false;shells=shells.filter(s=>s.manual)}
  endMode.hidden=true;
  recording=false;mode='';timeline=[];automatic=restoreAuto;next=now+3;
  $('record').textContent='录制燃放';$('replay').disabled=!tape.length;
  $('previewShow').textContent='预演跨年秀';syncAuto();
}
function beginSpecial(kind){
  stopSpecial();restoreAuto=automatic;automatic=false;shells=[];syncAuto();
  mode=kind;inShow=false;menu(false);endMode.hidden=kind==='gala';if(!endMode.hidden)modeLabel();resume();
}
$('record').onclick=()=>{
  if(onAir()){toast('跨年秀正在进行');return}
  if(recording){stopSpecial();toast('录制结束 · 已记录 '+tape.length+' 次燃放');return}
  beginSpecial('record');recording=true;tape=[];recordAt=performance.now();
  $('record').textContent='结束录制';$('replay').disabled=true;toast('开始录制 · 最多 60 秒或 120 发');
};
$('replay').onclick=()=>{
  if(onAir()){toast('跨年秀正在进行');return}
  if(!tape.length)return;
  beginSpecial('replay');timeline=tape.slice();origin=performance.now();toast('回放中');
};
$('previewShow').onclick=()=>{
  if(onAir()){toast('跨年秀正在进行');return}
  if(mode==='preview'){stopSpecial();return}
  beginSpecial('preview');origin=performance.now()+10000;
  $('previewShow').textContent='停止预演';toast('跨年秀预演 · 10 秒后开场');
};
$('sendWish').onclick=()=>{
  const wish=$('wish').value.trim();if(!wish){$('wish').focus();return}
  $('wish').value='';menu(false);launch(.5,.39,active,1.07,true,0,.5,wish);next=now+3;
};
let held=null;
sky.addEventListener('click',()=>{if(mode==='gala')stopSpecial()});
sky.addEventListener('pointerdown',e=>{
  if(mode==='gala'||!panel.hidden||e.button!==0||held)return;
  dismiss();sky.setPointerCapture(e.pointerId);
  held={id:e.pointerId,x:e.clientX/W,y:e.clientY/horizon,time:performance.now()};resume();
});
sky.addEventListener('pointerup',e=>{
  if(!held||held.id!==e.pointerId)return;
  const power=clamp((performance.now()-held.time-170)/1050,0,1);
  const x=e.clientX/W,from=Math.abs(x-held.x)>.014?held.x:undefined;
  launch(x,e.clientY/horizon-.18*power,active,1+.32*power,true,0,from);
  held=null;next=now+3;
});
sky.addEventListener('lostpointercapture',()=>held=null);
// Launch times in seconds relative to local midnight in Beijing.
const score=[[-1,.5,.34,5,1.23],[1,.24,.46,0,.69],[1.4,.76,.46,0,.69],[5,.27,.49,16,.65],[5.25,.73,.49,16,.65],[8,.52,.34,6,1.15],[11,.35,.4,17,.84],[12,.68,.36,14,.89]];
for(let i=0;i<25;i++)score.push([15+i*.96,.2+((i*7)%13)*.05,.31+i%4*.06,[8,3,2,15,1,12,9,4,13,7][i%10],.66+i%3*.14]);
for(let i=0;i<22;i++)score.push([40+i*.67,.15+((i*5)%11)*.07,.25+i%3*.064,[0,11,5,0,5][i%5],.82+i%4*.106]);
score.push([55,.5,.29,5,1.24]);
let cursor=0,inShow=false,official=false,skipGala=reduced;
function eventTime(){return (Date.now()-baseTime)/1000}
function onAir(){const t=eventTime();return !skipGala&&t>=-10&&t<60}
setInterval(()=>{
  if(recording)modeLabel();
  if(onAir()&&!playing)resume();
},500);
function directShow(){
  const wall=eventTime(),priority=!skipGala&&wall>=-10&&wall<60;
  if(priority&&!official){
    if(mode){const saved=recording;stopSpecial();if(saved)toast('录制已结束，已保留回放')}
    menu(false);inShow=false;
  }
  if(official!==priority){
    official=priority;endMode.hidden=!official;
    if(official)modeLabel();
  }
  const time=mode==='preview'?(performance.now()-origin)/1000:wall;
  const live=priority||(((!skipGala&&automatic)||mode==='preview')&&time>=-30&&time<60);
  if(live){
    if(!inShow){cursor=0;shells=shells.filter(s=>s.manual)}
    while(cursor<score.length&&score[cursor][0]<=time){
      const [at,x,y,type,size]=score[cursor++];
      if(at===-1){
        // Recover the opener if loading or a background tab missed the ascent.
        if(time<1){
          launch(x,y,type,size);
          const opener=shells[shells.length-1];
          opener.duration=1;opener.zero=true;opener.lit=time>-.42;
        }
      }else if(time-at<.5)launch(x,y,type,size);
    }
    if(time>=-10&&time<0){
      ctx.save();ctx.fillStyle='#ffe5bc';ctx.textAlign='center';ctx.font='500 '+Math.min(W*.17,94)+'px Georgia,serif';
      ctx.globalAlpha=.84;ctx.fillText(String(Math.ceil(-time)),W*.5,horizon*.47);ctx.restore();
    }
  }else if(inShow){if(mode==='preview')stopSpecial();next=now+2}
  inShow=live;
  if(mode==='gala')advanceGala();
  if(recording&&(tape.length>=120||performance.now()-recordAt>=60000)){stopSpecial();toast('录制已完成')}
  if(mode==='replay'){
    while(timeline.length&&timeline[0].at<=performance.now()-origin){
      const q=timeline.shift();
      launch(q.x,q.y,q.type,q.size,true,0,q.from,q.wish,q.pal,q.extra,q.roll);
    }
    if(!timeline.length&&!shells.length)stopSpecial();
  }
  return live;
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.hidden){menu(false);more.focus();return}
  if(e.key==='Escape'&&official){endMode.click();return}
  if(e.key==='Escape'&&mode){stopSpecial();return}
  if(e.key==='Escape'&&!$('restore').hidden)clean(false);
  if(mode==='gala'){if(!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();stopSpecial()}return}
  if(e.target.tagName==='INPUT'||e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.tagName==='BUTTON')return;
  if(e.key===' '||e.key==='Enter'){e.preventDefault();if(panel.hidden)launch(.5,.36,active,1,true);else menu(false)}
  if(/^[1-5]$/.test(e.key))select(+e.key-1);
});

const lights=new Map();
function glow(x,y,r,color,a,stretch=1){
  if(a<=0||r<=0)return;
  if(!lights.has(color)){
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    for(const [at,alpha] of [[0,'ff'],[.12,'bb'],[.35,'51'],[.65,'16'],[1,'00']])grad.addColorStop(at,color+alpha);
    g.fillStyle=grad;g.fillRect(0,0,128,128);lights.set(color,c);
  }
  ctx.globalAlpha=clamp(a,0,1);ctx.drawImage(lights.get(color),x-r,y-r*stretch,2*r,2*r*stretch);
}
function stroke(x,y,X,Y,color,alpha,w){
  ctx.globalAlpha=clamp(alpha,0,1);ctx.strokeStyle=color;ctx.lineWidth=w;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
}
function launch(x,y,type,size,manual=false,delay=0,from,wish='',pal=manual?palette:0,extra=manual?accent:0,roll=null){
  roll=roll||{seed:Math.random()*4294967296>>>0,depth:rand(.12,.95),duration:reduced?.32:rand(.78,1.08),density:quality*(W<600?.74:1)};
  from=clamp(from??(x+rand(-.048,.048)),.06,.96);
  if(manual&&recording&&tape.length<120)tape.push({x,y,type,size,from,wish,pal,extra,roll,at:performance.now()-recordAt});
  resume();
  if(type===16){
    const wing=roll.kind==='silverWing',sun=roll.kind==='sunrise',paired=roll.kind==='fan'||wing,half=reduced?3:sun?9:wing?5:paired?3:4;
    // Solve in screen pixels so the spread survives portrait and landscape crops.
    const reach=Math.min(W*(paired?.295:.48),horizon*(wing?.485:sun?.54:paired?.455:clamp((.99-y)*1.36,.52,.79)));
    const margin=.012+reach*.955/W;
    const center=clamp(x,margin,1-margin);
    for(let i=-half;i<=half;i++){
      const k=i/half,angle=k*1.155,seed=(roll.seed+i+half)>>>0;
      const len=.963+.052*Math.sin(seed*31);
      const sweep=paired?1+k*Math.sign(center-.5):Math.abs(k);
      shells.push({roll:{...roll,seed,density:roll.density*.77},from:center,
        x:center+Math.sin(angle)*reach*len/W,y:.976-reach*Math.cos(angle)*len/horizon,
        type,size:(i%2?.31:.49)*size,manual,ray:i,
        pal,extra,wish:i===0?wish:"",start:now+delay+(reduced?0:sweep*(sun?.34:wing?.11:paired?.045:.085)),
        duration:reduced?.4:(sun?1.39:wing?1.07:paired?1.13:1.46)*len-.13*k*k});
    }
    while(shells.length>48)shells.splice(shells.findIndex(s=>!s.zero),1);return;
  }
  if(shells.length>=(shells.some(s=>s.type===16)?48:18))shells.splice(shells.findIndex(s=>!s.zero),1);
  shells.push({x:clamp(x,.025,.975),y:clamp(y,.09,.79),from,roll,type,size,manual,pal,extra,wish,start:now+delay,duration:roll.duration});
}
function rocket(s){
  const u=s.zero?1+(mode==='preview'?(performance.now()-origin)/1000:eventTime()):(now-s.start)/s.duration;if(u<0)return true;
  if(!s.lit){s.lit=true;if(s.type!==16||s.ray%2===0)shellSound(s,true)}
  if(s.wish&&u<1){
    ctx.save();ctx.textAlign='center';ctx.font='18px serif';ctx.fillStyle='#ffe5b9';
    ctx.globalAlpha=clamp(Math.min(u,1-u)*5,0,1);
    ctx.fillText(s.wish,W*.5,horizon*(s.y+(.976-s.y)*(1-u)**1.63)-18,W*.8);ctx.restore();
  }
  if(u>=1){explode(s.x,s.y,s.type,s.size,s.zero?clamp(u-1,0,.85):0,s.pal,s.extra,s.roll);blasts[blasts.length-1].wish=s.wish;shellSound(s,false);return false}
  if(s.roll.kind==='finale'||(s.roll.kind==='crown'&&s.roll.theme===5&&s.duration>2.5)){
    const v=Math.min(1,u/.913),x=W*.5,y=horizon*(s.y+(.976-s.y)*(1-v)**1.68);
    const light=1-.49*Math.max(0,(u-.913)/.087);
    glow(x,y,54,'#ffab39',light);glow(x,y,14,'#fffbe1',light);
    const rate=W<600?220:380;
    for(let i=Math.floor(v*rate);i>=0&&i>(v-.48)*rate;i--){
      const p=i/rate,d=u/.913-p,w=Math.max(0,1-d/.5),q=i*73.14;
      const xx=x+(1+32*d)*Math.sin(q)*Math.cos(q*3)-d*d*23;
      const yy=horizon*(s.y+(.976-s.y)*(1-p)**1.68)+d*d*119+d*Math.cos(q*7)*37;
      if(yy>horizon*.97)continue;
      if(i%5===0)glow(xx,yy,10*w,'#ff982d',w*.72);
      ctx.fillStyle=i%4?'#ffd27b':'#fffbe2';ctx.globalAlpha=w*(.68+.3*Math.sin(q+u*40));
      ctx.fillRect(xx,yy,1.1+w,1+3*w);
    }
    return true;
  }
  if(s.roll.kind==='crown'||s.roll.kind==='cross'){
    const c=s.roll.kind==='cross'?'#ff644a':'#ffce76';
    let lastX,lastY;
    for(let j=0;j<=32;j++){
      const v=Math.max(0,u-j*.007),k=1-(1-v)**1.54;
      const px=W*(s.from+(s.x-s.from)*k)+1.2*Math.sin(v*9),py=horizon*(.976+(s.y-.976)*k);
      if(!j){glow(px,py,28,c,.91);glow(px,py,8,'#fff5df',1)}
      else{
        const w=1-j/33;
        stroke(px,py,lastX,lastY,c,w*w,3*w);
        ctx.fillStyle='#ffe2a1';ctx.globalAlpha=w;
        ctx.fillRect(px+Math.sin(227*v)*j*.17,py+j*j*.021,1.6,1.6);
      }
      lastX=px;lastY=py;
    }
    return true;
  }
  if(s.type===16){
    const [,base,tip]=s.pal?palettes[s.pal]:styles[16];
    const color=s.ray%2?base:tip,dx=W*(s.x-s.from),dy=horizon*(s.y-.976);
    const ox=W*s.from,oy=horizon*.976,seed=s.roll.seed%997;
    const width=W<600?.94:1.24;
    if(!s.ray)glow(ox,oy,64,base,Math.max(0,1-1.75*u),.52);
    let x,y;
    const count=quality<.73?25:42;
    for(let j=0;j<=count;j++){
      const age=j/count*.74,t=Math.max(0,u-age),k=t*(1.32-.32*t);
      const tx=ox+dx*k,ty=oy+dy*(k+.105*t*(1-t));
      if(!j){
        glow(tx,ty,29*width,base,.89);glow(tx,ty,10*width,'#fff6d6',1);
        glow(tx,ty,4,'#ffffff',1);
      }else{
        const a=1-j/(count+1);
        stroke(x,y,tx,ty,base,.23*a,4*width*a);
        stroke(x,y,tx,ty,color,.59*a,1.24*width*a);
        stroke(x,y,tx,ty,'#fffde8',.79*a**4,.94*width);
      }
      x=tx;y=ty;if(!t)break;
    }
    // Fixed emission times let embers drift independently behind each rising tip.
    const rate=quality<.73?87:153;
    ctx.fillStyle=s.ray%2?tip:'#ffcd75';
    for(let n=Math.floor(u*rate);n>=0&&n>(u-.78)*rate;n--){
      const t=n/rate,d=u-t,k=t*(1.32-.32*t),q=seed+n*71.39;
      const px=ox+dx*k+Math.sin(q*37)*d*36*width;
      const py=oy+dy*(k+.105*t*(1-t))+d*d*84+Math.cos(q)*d*32;
      if(py>oy)continue;
      ctx.globalAlpha=(1-d/.79)*(.68+.31*Math.sin(q+u*36));
      ctx.fillRect(px,py,width*(1.25+.62*Math.sin(q)),1.6);
      if(n%3===0)glow(px,py,4,tip,.46*(1-d/.79));
    }
    return true;
  }
  let x=s.from*W,y=horizon;
  for(let i=0;i<=22;i++){
    const t=Math.max(0,u-i*.006),tx=W*(s.from+(s.x-s.from)*t)+Math.sin(t*10)*.7,
    ty=horizon*(s.y+(.976-s.y)*Math.pow(1-t,1.63));
    if(!i){glow(tx,ty,13,'#ff923a',.84);glow(tx,ty,4,'#fff5cc',1)}
    else if(i<13)stroke(x,y,tx,ty,'#ffe2aa',1-i/13,1.42-i*.07);
    else if(Math.random()<.7){ctx.fillStyle='#ffaa52';ctx.globalAlpha=rand(.16,.64);ctx.fillRect(tx+rand(-2,2),ty,1,1.7)}
    x=tx;y=ty;
  }
  return true;
}
// Star count, luminous lifetime, trail duration, drag and gravity.
const profiles=[
 [146,3.35,1.03,1.28,.123],[186,1.65,.042,1.86,.078],[104,1.95,.14,1.7,.074],
 [160,2.03,.52,1.63,.089],[158,2.5,.08,1.7,.103],[278,3.04,.74,1.46,.135],
 [222,2.2,.27,1.7,.072],[10,2.55,.87,1.56,.128],[16,2.1,.16,1.6,.07],
 [26,1.86,.29,1.74,.08],[88,3.68,.085,1.93,.086],
 [126,2.58,.77,1.76,.213],[43,2.13,.18,1.52,.071],[36,2.92,.37,1.29,.049],
 [19,1.91,.94,1.88,.081],[38,1.58,.32,1.82,.10],[25,1.15,.31,1.9,.12],[188,2.64,.076,1.49,.065]
];
let mist=[];
function explode(x,y,type,size,age=0,pal=0,extra=0,roll=null){
  // Each recording owns its particle sequence, independent of other frames.
  let seed=roll?.seed??(Math.random()*4294967296>>>0);
  const rand=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const density=roll?.density??quality*(W<600?.74:1);
  const depth=roll?.depth??.55;
  size*=1.09-depth*.19;
  let [,primary,alt]=pal?palettes[pal]:styles[type];
  const kind=roll?.kind,theme=roll?.theme;
  if(hues[kind])[primary,alt]=hues[kind];
  if(kind==='rain'&&theme===1){primary='#aedfff';alt='#ffffff'}
  if(kind==='orbit'&&size>1)primary='#e4eeff';
  const stars=[],flashes=[],[count,life,tail,drag,gravity]=profiles[type];
  const n=Math.round(count*(count<32?1:density*clamp(size+.22,.58,1)));
  const tilt=rand(-.75,.75),ecc=rand(.42,.77),wind=rand(.022,.051);
  let duration=0;
  function star(dx,dy,dz,color,params={}){
    const p={dx,dy,dz,color,ox:0,oy:0,delay:rand(0,.045),life:life*rand(.74,1.15),tail,drag:drag*rand(.93,1.08),
      gravity:gravity*rand(.82,1.16),power:rand(.65,1.25),phase:rand(0,TAU),...params};
    stars.push(p);duration=Math.max(duration,p.delay+p.life+p.tail);return p;
  }
  function cluster(ox,oy,delay,amount,radius,color,cross=false){
    flashes.push({ox,oy,delay,color});
    const base=rand(0,TAU);
    for(let j=0;j<amount;j++){
      const a=base+TAU*j/amount,d=radius*(cross?1:rand(.55,1.09));
      star(d*Math.cos(a),d*Math.sin(a),0,color,{ox,oy,delay,drag:2.9,gravity:.107,
        life:rand(.64,1.22),tail:cross?.22:.16,power:rand(.64,1.06)});
    }
  }
  if(kind==='finale'){
    const detail=reduced?.27:Math.max(.52,density);
    const ring=(n,draw)=>{
      const count=Math.round(n*detail),offset=rand(0,TAU);
      for(let i=0;i<count;i++){
        const a=offset+TAU*(i+rand(-.34,.34))/count;
        draw(Math.cos(a),Math.sin(a),i);
      }
    };
    // White ignition and two separate cores.
    ring(68,(u,v)=>star(.15*u,.15*v,rand(-1,1),'#fffbe9',
      {life:rand(.28,.53),tail:.13,drag:6,gravity:.06}));
    for(const [radius,delay,color] of [[.287,.095,'#ff3442'],[.48,.19,'#ffd076']]){
      ring(118,(u,v)=>{
        const d=radius*rand(.88,1.04);
        star(d*u,d*v,rand(-.85,.85),color,{delay,life:rand(1.04,1.62),tail:.31,drag:2.86,gravity:.081});
      });
    }
    // Gold chrysanthemum. Each secondary flower starts at its own parent's tip.
    const splits=reduced?9:W<600?26:38;
    ring(264,(u,v,i)=>{
      const d=rand(.89,1.09);
      star(u*d,v*d,rand(-.75,.75),i%5?'#ffb44e':'#fff4ca',
        {delay:rand(.05,.17),life:rand(1.3,2.05),tail:rand(.42,.75),gravity:.077,drag:1.96,power:rand(.55,1.04)});
    });
    for(let i=0;i<splits;i++){
      const angle=TAU*(i+rand(-.25,.25))/splits,dx=Math.cos(angle),dy=Math.sin(angle);
      const t=rand(.89,1.39),k=1-Math.exp(-2.02*t);
      star(dx,dy,0,'#ffe4a1',{delay:0,drag:2.02,life:t+.06,gravity:.069,tail:.56});
      cluster(dx*k,dy*k+.069*t*t,t,Math.round(8+12*detail),rand(.079,.14),i%3?'#fff0c0':'#ff9253');
    }
    ring(214,(u,v,i)=>{
      const d=rand(.51,1.09);
      star(u*d,(v*.68-.32)*d,rand(-.78,.78),i%3?'#ffbe58':'#ffdf91',
        {willow:true,delay:rand(.14,.49),life:rand(2.53,3.38),tail:rand(.55,.92),
         drag:rand(1.22,1.7),gravity:rand(.088,.142),power:rand(.55,1.06)});
    });
  }else if(kind==='crown'){
    // Daughter bursts inherit the exact position reached by the parent ember.
    const arms=Math.round(86*density)+22;
    for(let i=0;i<arms;i++){
      const theta=TAU*i/arms+rand(-.008,.008),speed=rand(.94,1.03);
      const vx=Math.cos(theta)*speed,vy=Math.sin(theta)*speed*.92;
      const split=rand(1.02,1.42),k=1-Math.exp(-split*1.83);
      star(vx,vy,0,i%6?primary:alt,{life:split+.15,drag:1.83,delay:0,tail:.81,gravity:.062});
      if(i%4===0)cluster(vx*k,vy*k+.062*split*split,split,Math.round(8*density)+4,.126,alt);
    }
  }else if(kind==='rain'){
    for(let i=0;i<Math.floor(152*density)+39;i++){
      const a=rand(0,TAU),d=rand(.52,1.13);
      star(Math.cos(a)*d,Math.sin(a)*d*.68-.18,rand(-.5,.5),i%6?primary:alt,
        {delay:rand(0,.37),life:rand(2.3,4.56),tail:rand(.54,1.1),gravity:rand(.083,.139),drag:1.28,power:rand(.45,.94)});
    }
  }else if(kind==='rim'){
    for(let i=0;i<n;i++){
      const a=i*TAU/n;
      star(Math.cos(a),Math.sin(a)*.93,0,alt,{delay:rand(0,.19),life:rand(.89,1.85),gravity:.043,tail:.09});
    }
  }else for(let i=0;i<n;i++){
    const z=type===6?rand(-1,1):1-2*(i+.5)/n,a=i*2.399963+rand(-.066,.066);
    let speed=rand(.89,1.075), color=rand(0,1)<.19?alt:primary;
    if(type===6){
      const band=i<n*.58?0:i<n*.87?1:2;
      speed=[1,.633,.316][band]*rand(.97,1.03);color=[primary,alt,'#ffda7c'][band];
    }else if(type===0||type===5)speed=rand(.65,1.14);
    const d=speed*Math.sqrt(1-z*z),dx=d*Math.cos(a),dy=d*Math.sin(a);
    if(type===2){
      const theta=i*TAU/n, rx=Math.cos(theta), ry=Math.sin(theta)*ecc;
      if(i%4===0)star(dx*.32,dy*.32,z*.27,alt,{life:rand(.77,1.43)});
      else star(rx*Math.cos(tilt)-ry*Math.sin(tilt),rx*Math.sin(tilt)+ry*Math.cos(tilt),Math.sin(theta)*.52,primary);
    }else if(type===7){
      const angle=TAU*i/n+tilt+rand(-.12,.12),vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed;
      for(let j=0;j<9;j++)star(vx+rand(-.03,.03),vy+rand(-.03,.03),z,color,{drag,life:rand(1.7,2.6),gravity:gravity+rand(-.013,.013),power:.74});
    }else if(type===8){
      const hue=pal?color:palettes[1+i%6][1];
      cluster(dx*.93,dy*.93,rand(.46,.82),Math.round(21*density),rand(.146,.24),hue);
    }else if(type===9){
      const split=rand(.54,.78);
      star(dx,dy,0,color,{drag,life:split,gravity,tail:.17});
      const k=1-Math.exp(-split*drag);
      cluster(dx*k,dy*k+gravity*split*split,split,4,.245,alt,true);
    }else if(type===10){
      star(dx*.78,dy*.55,z,color,{delay:rand(.06,.33),leaf:true});
    }else if(type===11){
      const spread=rand(-.65,.65);
      star(spread*(.8+speed*.17)+tilt*.22,rand(-.41,.12)+spread*spread*.53,z*.52,color,
        {life:rand(1.6,2.94),gravity:rand(.16,.25),power:rand(.55,1.05)});
    }else if(type===12||type===13){
      const bee=type===12;
      star(dx*.82,dy*(bee?.82:.59),z,color,{loop:bee?.115:.18,rate:bee?rand(10,15):rand(3,5),
        turn:i%2?1:-1,power:rand(.9,1.39)});
    }else if(type===14){
      const angle=TAU*(i+rand(-.19,.19))/n+tilt,reach=rand(.84,1.24);
      for(let j=0;j<3;j++){
        const arm=angle+j*.009;
        star(Math.cos(arm)*reach,Math.sin(arm)*reach,z*.53,j?primary:alt,
          {delay:0,drag,gravity,life:rand(1.48,2.04),power:j?.51:1.32});
      }
    }else if(type===15){
      const split=rand(.62,1.43),k=1-Math.exp(-split*drag);
      star(dx,dy,0,color,{drag,gravity,delay:0,life:split,tail:.27});
      const ox=dx*k,oy=dy*k+gravity*split*split;
      flashes.push({ox,oy,delay:split,color:alt});
      for(let j=0;j<Math.round(8*density);j++){
        const angle=rand(0,TAU),reach=rand(.04,.15);
        star(reach*Math.cos(angle),reach*Math.sin(angle),0,j%3?alt:primary,
          {ox,oy,delay:split+rand(0,.065),life:rand(.14,.44),gravity:.24,tail:.046,drag:7,power:rand(.82,1.54)});
      }
    }else if(type===16){
      star(dx*.74,dy*.72-.22,z,alt,{life:rand(.57,1.02),power:.84});
    }else if(type===17){
      star(dx,dy,z,color,{delay:0,life:2.58,revive:1.02+(1+dy)*.44});
    }else{
      star(dx,dy,z*speed,color);
    }
  }
  if(extra===4)for(let i=0;i<(type===16?2:7);i++){
    const a=i*TAU/7;cluster(.72*Math.cos(a),.72*Math.sin(a)+.16,rand(1.02,1.28),17,.192,alt);
  }
  const b={x,y,type,size,depth,kind,theme,start:now-age,primary,alt,stars,flashes,wind:kind==='finale'?.009:wind,duration:Math.max(duration,2.9),extra};
  blasts.push(b);if(blasts.length>32){const old=blasts.findIndex(p=>p.type===16);blasts.splice(Math.max(0,old),1)}
  if(!kind&&type!==16&&blasts.filter(b=>b.type!==16).length>8)blasts.splice(blasts.findIndex(b=>b.type!==16),1);
  mist.push({x,y,size,start:now-age,puffs:Array.from({length:type===16?6:22},()=>[rand(-.63,.48),rand(-.46,.36),rand(.18,.52)])});
  if(mist.length>9)mist.shift();
}
// A later burst can illuminate clouds left by earlier fireworks.
function smoke(){
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,horizon*.88);ctx.clip();
  for(const m of mist){
    const age=now-m.start,r=scale*.29*m.size,k=1-Math.exp(-age*1.22);
    const x=m.x*W-r*age*.071,y=m.y*horizon-r*age*.022;
    let best=0,hue='#aca8bc';
    for(const b of blasts){
      const energy=Math.exp(-(now-b.start)*1.48-2.8*Math.hypot(x-b.x*W,y-b.y*horizon)/scale);
      if(energy>best){best=energy;hue=b.primary}
    }
    for(const [u,v,s] of m.puffs){
      const curl=.075*Math.sin(age*1.45+u*8+v*6);
      const width=r*s*(k+.34);
      const px=x+r*(u*k+curl*k-v*age*.055),py=y+r*(v*k+curl*.51-age*s*.036);
      const alpha=(.013+(mode==='gala'?.19:.113)*best)*k*(1-age/7);
      glow(px,py,width,hue,alpha,.49+s*.45);
      if(quality>.76)glow(px+width*.32,py-width*curl,width*.52,hue,alpha*.57,.49);
    }
  }
  ctx.restore();
}
const ripples=Array.from({length:455},()=>[Math.random(),(Math.random()+Math.random()+Math.random()-1.5),rand(.022,.19),rand(.13,1),rand(0,TAU)]);
// Coordinates tied to the bridge deck in the source photograph.
let lastPass=-1;
function riverside(){
  if(reduced)return;
  ctx.save();ctx.translate(frame.x,frame.y);ctx.scale(frame.w/1670,frame.h/942);
  const pass=Math.floor(elapsed/26),progress=(elapsed%26)/17;
  if(progress<1){
    const u=pass%2?1-progress:progress;
    const x=429+1240*u/(2.8-1.8*u),y=636-(x-429)*.012;
    const k=.35+.65*(x-429)/1240;
    if(pass!==lastPass&&progress>.59){lastPass=pass;voice('road',0,.081,pass%2?.74:-.74,1,1350,true)}
    ctx.save();ctx.translate(x,y);ctx.scale((pass%2?-1:1)*k,k);
    ctx.fillStyle='#41414c';ctx.globalAlpha=.74;ctx.beginPath();ctx.moveTo(-21,0);ctx.lineTo(-18,-6);ctx.lineTo(-8,-8);ctx.lineTo(-4,-13);ctx.lineTo(8,-13);ctx.lineTo(15,-7);ctx.lineTo(21,-4);ctx.lineTo(21,0);ctx.fill();
    glow(19,-3,14,'#fff2d4',.87,.59);glow(-19,-3,8,'#ff4329',.91,.65);
    glow(35,-1,27,'#ffefba',.21,.11);ctx.restore();
  }
  // Small silhouettes on the far promenade and a low navigation light on the river.
  ctx.globalCompositeOperation='source-over';ctx.fillStyle='#0b0a12';
  for(let i=0;i<2;i++){
    const x=34+(elapsed*3.8+i*9)%325,y=642+Math.sin(elapsed*8+i)*.38;
    ctx.globalAlpha=.78;ctx.fillRect(x,y-8,2.7,6);ctx.fillRect(x+.5,y-10,1.7,2);
    ctx.fillRect(x+Math.sin(elapsed*5+i),y-3,1,3);ctx.fillRect(x+2-Math.sin(elapsed*5+i),y-3,1,3);
  }
  const boat=(elapsed%170-28)*18;
  if(boat>-35&&boat<1705){
    const y=704+.034*boat+Math.sin(elapsed*2)*.68;
    ctx.fillStyle='#090915';ctx.fillRect(boat-21,y,42,4);ctx.fillRect(boat-7,y-6,13,6);
    ctx.globalCompositeOperation='lighter';glow(boat+6,y-5,5,'#ffe8bb',.88);glow(boat-16,y-1,3,'#ff5848',.9);
    glow(boat+6,y+10,3,'#ffc583',.28,3);
    for(let j=0;j<8;j++)glow(boat-20-j*6,y+j*.53,14,'#adb0bf',.09-j*.009,.06);
  }
  ctx.restore();
}
function bankLight(x,r,b,flash){
  if(flash<.012)return;
  const {x:left,y:top,w,h}=frame;
  ctx.save();ctx.beginPath();
  const rect=(u,v,ww,hh)=>ctx.rect(left+u*w/1670,top+v*h/942,ww*w/1670,hh*h/942);
  rect(0,583,1670,65);
  for(const [l,right,base] of piers)rect(l,648,right-l,base-648);
  ctx.clip();glow(x,top+h*.69,r*2.45,b.primary,flash*.19,.37);ctx.restore();
  ctx.save();ctx.translate(left,top);ctx.scale(w/1670,h/942);
  ctx.beginPath();ctx.moveTo(0,902);ctx.lineTo(1670,750);ctx.lineTo(1670,758);ctx.lineTo(0,914);ctx.closePath();ctx.clip();
  const u=(x-left)*1670/w;
  glow(u,905-.091*u,460,b.alt,flash*.29,.24);ctx.restore();
}
function emberColor(b,p,t){
  if(p.willow&&t>p.life*.66)return '#eef5ff';
  if(b.kind==='rain'&&t>p.life*.74)return b.theme===1?'#f4fcff':'#ffb350';
  if(b.kind==='flies'&&t>p.life*.48)return '#f7ffab';
  if(b.kind==='rose'&&t>p.life*.62)return '#ffb389';
  if(b.extra===1&&t>p.life*.51)return b.primary==='#538cff'?'#ffc574':'#88baff';
  return p.revive&&t>p.revive?b.alt:p.color;
}
function flicker(b,p,v,twinkle){
  let intensity=1;
  if(b.type===4||b.extra===3)intensity*=.055+.945*twinkle**3;
  if(p.willow&&v>p.life*.66)intensity*=.12+.88*twinkle**3;
  if(p.leaf)intensity*=.58+.4*Math.sin(6*v+p.phase);
  if(p.revive)intensity*=clamp((.64-v)*6,0,1)+clamp((v-p.revive)*9,0,1);
  return intensity;
}
function reflection(cx,b,t,a,r){
  const {x,y,w,h}=frame;
  const water=y+h*(.697+.097*(cx-x)/w),depth=h*.27,spread=r*(.19+.32*(1-Math.exp(-t*2)));
  ctx.save();clipWater(ctx);
  glow(cx,water+depth*.39,spread*1.8,b.primary,a*.26,depth/(spread*2.75));
  ctx.fillStyle=b.primary;
  const stride=b.type===16?4:quality<.76||blasts.length>5?2:1;
  for(let i=0;i<ripples.length;i+=stride){
    const [u,offset,len,luma,phase]=ripples[i];
    const p=b.stars[(i*31)%b.stars.length],age=t-p.delay;
    if(age<0||age>p.life+p.tail)continue;
    const kx=p.ox+p.dx*(1-Math.exp(-age*p.drag))-b.wind*t*t;
    const py=water+depth*u, px=cx+kx*r*.61+offset*spread*(.38+u)+Math.sin(phase+now*2.5)*r*.045;
    ctx.fillStyle=emberColor(b,p,age);
    const shimmer=flicker(b,p,age,.5+.5*Math.sin(p.phase+age*(17+2*p.phase)));
    const k=clamp(1-Math.abs(offset),0,1)*(.58+.42*Math.sin(phase+now*4));
    ctx.globalAlpha=clamp(a*luma*k*.84*shimmer,0,1);
    ctx.fillRect(px,py+Math.cos(phase+now)*1.9,len*spread,Math.max(.58,h*.0015*u));
  }
  ctx.restore();
}
// Project a sphere of embers with perspective. Each tail samples earlier points
// on the same trajectory, so drag, wind and gravity do not depend on the frame rate.
function burst(b){
  const t=now-b.start;if(t>b.duration)return false;
  const finale=b.kind==='finale',x=W*b.x,y=horizon*b.y;
  const fade=mode==='gala'&&gala.id===5?clamp((gala.start+(finale?30:23.6)-now)*1.7,0,1):1;
  if(!fade)return false;
  const r=finale?Math.min(.537*W,1.12*horizon):scale*.295*b.size;
  const ry=finale?Math.min(r*1.12,.527*horizon):r;
  const flash=Math.exp(-t*7)*(reduced?.25:1)*clamp(b.size,.26,1),a=clamp(1-t/b.duration,0,1);
  const golden=(b.type===0||b.type===5||b.type===7||b.type===11||b.kind==='crown')&&b.theme!==1, glitter=golden||b.extra===2||b.type===15;
  let strength=a*.79+flash*.51;
  if(b.type===8&&t<.45)strength=flash*.38;
  if(b.type===17)strength*=clamp(Math.abs(t-.86)*3-.24,.04,1);
  if(b.kind==='ghost')strength*=clamp(Math.abs(t-.89)*3-.26,0,1);
  if(strength>.015)reflection(x,b,t,strength*fade,r);
  // Subtle spill on the riverbank and handrail.
  bankLight(x,r,b,finale?flash*1.45+a*a*.29:flash);
  if(finale&&!reduced){
    glow(x,horizon*.81,W*.84,'#ffbe63',.16*flash+.053*a*a,.36);
    glow(x,y,r*.88,'#fff4d7',.62*flash,ry/r);
  }
  if(b.kind&&!reduced)glow(x,horizon,r*2.9,b.primary,.072*flash,.34);
  if(b.wish&&t<2.85){
    ctx.save();ctx.font='500 '+clamp(W*.025,17,29)+'px serif';ctx.textAlign='center';
    ctx.fillStyle='#fff2ce';ctx.shadowBlur=8;ctx.shadowColor='#ffaf62';
    ctx.globalAlpha=clamp(t*3,0,1)*clamp(2.85-t,0,1);ctx.fillText(b.wish,x,y-r*t*.14,W*.84);ctx.restore();
  }
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,horizon*.966);ctx.clip();
  glow(x,y,r*1.88,b.primary,.104*a+.27*flash);
  glow(x,y,r*.5,b.primary,.23*a*a+flash*.76);
  glow(x,y,r*(.066+.17*flash),'#fff6e2',flash*1.65);
  for(const c of b.flashes){
    const dt=t-c.delay;
    if(dt>=0&&dt<.56)glow(x+r*(c.ox-b.wind*t*t),y+ry*c.oy,.24*r,c.color,.72*Math.exp(-dt*9));
  }
  for(const p of b.stars){
    const age=t-p.delay;
    if(age<0||age>p.life+p.tail)continue;
    const steps=Math.max(1,Math.ceil(p.tail*(finale?10:blasts.length>=5?9:15)*quality));
    let ox,oy;
    const tail=Math.min(p.tail,age);
    for(let j=0;j<=steps;j++){
      const v=age-j*tail/steps,k=1-Math.exp(-v*p.drag),depth=1/(1-.146*p.dz*k);
      const drift=b.wind*(v+p.delay)**2;
      const sway=p.leaf?.13*Math.sin(v*4.3+p.phase)*k:.008*Math.sin(v*5+p.phase)*v;
      let sx=x+r*(p.ox+p.dx*k*depth-drift+sway);
      let sy=y+ry*(p.oy+p.dy*k*depth+p.gravity*v*v+(p.leaf?.045*Math.sin(6*v+p.phase)*k:0));
      if(p.loop){
        const angle=p.phase+p.turn*v*p.rate,amp=p.loop*k;
        sx+=r*amp*Math.sin(angle);
        sy+=r*amp*Math.cos(angle*.87)*.76;
      }
      const progress=v/p.life;
      let lum=clamp((1-progress)*4.5,0,1)*clamp((horizon*.957-sy)/(r*.2),0,1)*p.power*depth;
      const twinkle=.5+.5*Math.sin(p.phase+v*(17+2*p.phase));
      lum*=fade*flicker(b,p,v,twinkle)*(1-.19*b.depth);
      const color=emberColor(b,p,v);
      if(j===0&&lum>0){
        const power=lum*(golden?.52+.48*twinkle:1)*(b.kind?.1+.9*Math.min(1,age*5.4):1);
        const dot=clamp(r*.009,1,2.3)*p.power*depth*(b.type===1?1.38:1);
        glow(sx,sy,Math.max(4,dot*4.7),color,power*.68);
        ctx.globalAlpha=clamp(power*1.35,0,1);
        ctx.fillStyle=golden&&!finale?'#fff3c9':color;ctx.fillRect(sx-dot/2,sy-dot/2,dot,dot);
      }else if(j>0&&lum>0){
        const light=lum*(b.kind?.12+.88*Math.min(1,v*5):1)*(1-(j-1)/steps)**1.43;
        stroke(ox,oy,sx,sy,color,light*(golden?.28+.55*twinkle:.84),(.48+.68*p.power)*(1-j/steps*.57));
        if(glitter&&twinkle>.33){
          ctx.fillStyle=golden?'#ffe1a2':'#ffbd54';ctx.globalAlpha=clamp(light*twinkle,0,1);
          for(let h=0;h<(b.type===5&&!finale?3:1);h++){
            const phase=v*46+p.phase+h*9;
            ctx.fillRect(sx+Math.cos(phase)*(h+1)*1.43,sy+Math.sin(phase)*2+h*1.82,1.25,1.25);
          }
        }
      }
      ox=sx;oy=sy;
    }
  }
  ctx.restore();return true;
}

function panorama(id){
  let seed=7333+id*97;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const events=[],duration=id===5?22:galas[id][1];
  const gold='#ffbf54',snow='#efe7ff',red='#ff4332';
  const colors=[['#ffbb52','#ffe59f'],['#9fbbff',snow],['#ff94b6','#ffcf77','#a4f5ee','#bdadff'],[red,'#ff9652'],['#82ffd1','#a0caff'],[gold,snow,red]][id];
  function add(kind,at,x,y,radius,color,life,n){
    const rays=[];
    for(let i=0;i<n;i++){
      const a=i*TAU/n+.23*r(),v=Math.sqrt(.08+.95*r());
      rays.push([Math.cos(a)*v,Math.sin(a)*v,r(),r()]);
    }
    events.push({kind,at,x,y,radius,color,life:life*(.86+.28*Math.abs(Math.sin(events.length*37))),rays,seed:events.length});
  }
  for(let a=.12;a<duration-1.8;a+=id===4?1.83:1.14){
    const veil=id===0||id===2||id===5&&a>duration-6;
    const count=veil?18:id===4?13:30;
    for(let i=0;i<count;i++){
      const x=(i+.15+.7*r())/count;
      add(veil?(i%4?'fall':'star'):(i%6===0?'fall':'star'),a+r()*.97,x,.12+.59*r(),veil?.15+r()*.15:.043+r()*.078,
        colors[Math.floor(r()*colors.length)],veil?2.9:1.94,veil?30:38);
    }
    if(id!==4)for(let h=0;h<7;h++){
      const x=(h+.25+r()*.5)/7;
      add('fall',a+.27+r()*.64,x,.42+r()*.21,.13+r()*.1,
        id===1?snow:colors[h%colors.length],2.48,22);
    }
    if((id===3||id===5||id===1)){
      for(let j=0;j<5;j++)add('peony',a+.58+r()*.34,(j+.36+r()*.28)/5,.29+.29*r(),.21+.12*r(),
        id===1?snow:id===3?red:a<9?snow:gold,2.33,52);
    }
  }
  return events.filter(e=>id!==5||(e.at>=5.52&&e.at<20.85)).sort((a,b)=>a.at-b.at);
}
function canopy(){
  if(reduced||mode!=='gala')return;
  const elapsed=now-gala.start;
  const field=gala.field||(gala.field=panorama(gala.id));
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,horizon*.962);ctx.clip();
  const unit=Math.min(horizon,W*.76);
  for(const e of field){
    if(e.at>elapsed)break;
    const t=(elapsed-e.at)/e.life,x=e.x*W,y=e.y*horizon;
    if(t>=1)continue;
    const fall=e.kind==='fall',star=e.kind==='star',r=e.radius*unit;
    const phase=e.seed*7.317,wind=unit*(.046+.014*Math.sin(phase)),tilt=.46*Math.sin(phase);
    const fy=horizon*(fall?.5:star?.095:.255),tail=fall?.325:star?.124:.218;
    const heat=Math.exp(-t*6);
    glow(x,y,r*2.1,e.color,.41*heat);
    glow(x,y,5+r*.42,'#fff6dc',.92*Math.exp(-18*t));
    if(!star){
      // Residual smoke catches the next flash and drifts with the falling sparks.
      for(let j=0;j<7;j++){
        const q=phase+j*13.7,spread=r*(.24+.64*t);
        glow(x+Math.cos(q)*spread-wind*t,y+Math.sin(q*4)*spread*.6-t*11,
          r*(.55+.62*t+.18*Math.sin(q*37)),j%3?e.color:'#c2bece',
          .054*(1-t)*Math.min(1,9*t),.62);
      }
    }
    const thin=quality<.69?2:1;
    const freq=star?40:quality<.72?54:86;
    const end=Math.floor(t*freq);
    const warm=fall?'#ffda94':'#ffe8bd';
    for(let i=0;i<e.rays.length;i+=thin){
      const [vx,vy,z,b]=e.rays[i];
      const life=.53+.46*z,dt=t-.034*b;
      if(dt<=0||dt>=life)continue;
      const dx=r*(fall?vx*.91+tilt:vx),dy=r*(fall?-.28-.68*z+.19*vy:vy);
      const drag=2.12+1.78*b,gravity=fy*(.61+.52*b),seed=z*263+phase;
      const lum=Math.min(1,(life-dt)*5.6)*(.52+.48*b);
      const shimmer=.69+.31*Math.sin(seed+dt*(21+16*b));
      const k=1-Math.exp(-drag*dt),px=x+dx*k-wind*dt*dt,py=y+dy*k+gravity*dt*dt;
      const fade=clamp((horizon*.914-py)/(.095*horizon),0,1);
      if(!fade)continue;
      const light=lum*fade*(.14+.86*Math.min(1,dt*9));
      const color=star||i%4?e.color:warm;
      if(!star||i%4===0)glow(px,py,(star?4:7)*(1.24-.54*dt),color,light*shimmer*.91);
      ctx.fillStyle=dt<.26||i%3===0?'#fff6dc':color;
      ctx.globalAlpha=light*(.43+.57*shimmer);
      const d=(star?1.14:1.6)*(.64+.67*b);
      ctx.fillRect(px-d*.5,py-d*.5,d,d);
      // Sample at fixed birth times. The embers keep their place after release.
      const span=tail*(.67+.51*z);
      ctx.fillStyle=i%3===1?warm:color;
      let lastX=px,lastY=py;
      for(let n=end;n>=0&&n>(t-span)*freq;n--){
        const u=n/freq-.034*b;if(u<=0)break;
        const age=dt-u,f=age/span,q=seed+n*53.33;
        const p=1-Math.exp(-drag*u),noise=Math.sin(q*7.17);
        const ex=x+dx*p-wind*u*u+age*(noise*13-5);
        const ey=y+dy*p+gravity*u*u+age*(Math.cos(q)*9+age*39);
        const alpha=light*(1-f)**1.7;
        if(f<.46&&(!star||n===end)){
          stroke(lastX,lastY,ex,ey,color,alpha*(.62+.28*noise),.58+.47*b);
        }
        lastX=ex;lastY=ey;
        ctx.globalAlpha=alpha*(.6+.39*Math.sin(q+dt*29));
        const size=1.01+.61*noise;
        ctx.fillRect(ex,ey,size,size*1.21);
      }
    }
  }
  ctx.restore();
}
function sequence(){
  {
    const plans=[
      [[.69,.35,0,1.13],[.48,.55,1,.59,.52],[.88,.54,4,.31,.91]],
      [[.5,.37,16,1.03],[.5,.28,14,.73,1.03]],
      [[.27,.43,2,.83],[.62,.36,5,1.08,.64]],
      [[.67,.43,3,.82],[.38,.44,9,.85,.38]],
      [[.28,.35,11,.84],[.7,.4,13,.83,.48]],
      [[.42,.4,6,1.07],[.73,.45,7,.81,.69]],
      [[.33,.45,10,.71],[.61,.33,8,1.03,.62]],
      [[.54,.38,17,1.01]],
      [[.31,.42,12,.78],[.71,.37,15,.96,.54]],
      [[.53,.32,5,1.17],[.23,.54,1,.58,.59],[.81,.55,3,.5,.97]]
    ];
    for(const [x,y,type,size,d=0] of plans[beat%plans.length])launch(x+rand(-.033,.033),y+rand(-.035,.035),type,size,false,d);
    next=now+rand(3.2,3.9);
  }
  beat++;
}
function draw(ms){
  if(document.hidden){playing=false;return}
  const dt=last?Math.min((ms-last)*.001,mode==='gala'?Infinity:.09):0;last=ms;now+=dt;
  if(dt>.039)quality=Math.max(.59,quality-.036);else if(dt<.023)quality=Math.min(1,quality+.004);
  ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  riverside();
  if(held){
    const power=clamp((performance.now()-held.time-170)/1050,0,1);
    if(power>0)glow(held.x*W,held.y*horizon,10+power*20,styles[active][1],power*.75);
  }
  if(!directShow()&&automatic&&now>=next)sequence();
  shells=shells.filter(rocket);mist=mist.filter(m=>now-m.start<7);smoke();canopy();blasts=blasts.filter(burst);
  ctx.globalAlpha=1;
  if(!inShow&&!mode&&!held&&!automatic&&!shells.length&&!blasts.length&&!mist.length){
    playing=false;
    if(!reduced)setTimeout(resume,65);
    return;
  }
  requestAnimationFrame(draw);
}
function resume(){if(!playing&&img.naturalWidth&&!document.hidden){last=0;playing=true;requestAnimationFrame(draw)}}
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',resume);
img.onload=()=>{
  resize();
  if(!reduced){
    try{water=riverSurface()}catch(e){console.warn('Water surface unavailable',e)}
    requestAnimationFrame(landscape);
  }
  if(automatic&&(remaining>30000||remaining< -60000)){
    explode(.655,.36,0,1.14,.86);explode(.463,.556,1,.54,.45);explode(.86,.542,4,.32,.27);
    next=1.25;beat=1;
  }
  resume();
};
img.onerror=()=>toast('夜景加载失败，请刷新页面',10000);
img.src='./river.png';

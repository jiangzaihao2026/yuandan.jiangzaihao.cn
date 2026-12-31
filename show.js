'use strict';
const $=s=>document.getElementById(s), TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const styles=[
 ['金柳垂瀑','#ffb74f','#ffebad'],['绯红牡丹','#ff3853','#ffaf88'],['蓝紫星环','#628dff','#db9aff'],['翡翠流星','#29e4c1','#b1ffe3'],['银白星雨','#d0e1ff','#ffffff']
];
const photo=$('photo'), sky=$('sky'), ctx=sky.getContext('2d'), bg=photo.getContext('2d'), img=new Image();
let W,H,dpr,horizon,frame,scale,active=0,automatic=!reduced,muted=true,playing=false,noticeId;
let shells=[], blasts=[], next=0, beat=0, now=0, last=0, quality=1;
const baseTime=Date.parse("2027-01-01T00:00:00+08:00");
let remaining=baseTime-Date.now(),finaleUntil=-1;
function clock(){
  let left=baseTime-Date.now(), n=Math.max(0,Math.ceil(left/1000));
  if(left<=0&&remaining>0){if(automatic){finaleUntil=now+15;next=now} toast("2027，新年快乐！",4800)}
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
  // Project a lit sphere, approximately 41% illuminated at midnight in China.
  const sunZ=2*.41-1, sunX=-Math.sqrt(1-sunZ*sunZ);
  for(let i=0;i<65536;i++){
    const x=(i%256-127.5)/126,y=((i>>8)-127.5)/126,z2=1-x*x-y*y;
    if(z2<0)continue;
    const z=Math.sqrt(z2), light=Math.max(0,x*sunX+z*sunZ);
    const maria=.9+.067*Math.sin(14*x+Math.sin(y*12))*Math.cos(y*9)+.05*Math.sin(27*y+18*x+2*Math.cos(18*x+9*y)+Math.sin(31*y))+.13*(seeded()-.5);
    const intensity=maria*(.06+1.17*light**.26);
    tex.data.set([255*intensity,248*intensity+3,224*intensity+12,255*Math.min(1,light*27)],i*4);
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
  const u=(.205+t/720)%1, mx=W*u,my=ceiling*(.8-.5*Math.sin(Math.PI*u));
  const radius=clamp(Math.min(W,H)*.021,8,23);
  for(let i=0;i<count;i++){
    const [x,y,s,p]=stars[i],px=x*W,py=y*ceiling;
    bg.globalAlpha=(.19+.41*s)*(.78+.22*Math.sin(t*(.55+s)+p))*(1-y*y*.84);
    bg.beginPath();bg.arc(px,py,.39+s*.54,0,TAU);bg.fill();
  }
  // Only add light to the original sky. Never paint a dark lunar silhouette.
  bg.globalCompositeOperation="screen";
  bg.globalAlpha=clamp(Math.min(u,1-u)*16,0,1);
  bg.translate(mx,my);bg.rotate(-.64+u*1.18);
  const halo=bg.createRadialGradient(0,0,0,0,0,radius*4.7);
  halo.addColorStop(0,'#ffefcc40');halo.addColorStop(.23,'#f5e9cf21');halo.addColorStop(.5,'#c1d1ff0a');halo.addColorStop(1,'#b3d7ff00');
  bg.fillStyle=halo;bg.fillRect(-radius*5,-radius*5,radius*10,radius*10);
  bg.drawImage(moon,-radius,-radius,2*radius,2*radius);
  bg.restore();
}
function landscape(ms){
  if(document.hidden){previous=0;return}
  if(previous)elapsed+=Math.min(.2,(ms-previous)/1000);
  previous=ms;
  if(elapsed-lastSky>=.1){nightSky(elapsed);lastSky=elapsed}
  if(water&&elapsed-lastWater>=.035){water(elapsed);lastWater=elapsed}
  if(!reduced)requestAnimationFrame(landscape);
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&img.naturalWidth&&!previous&&!reduced)requestAnimationFrame(landscape);
});

function resize(){
  W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(3200000/(W*H)));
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
  launch(rand(.35,.65),rand(.32,.52),i,1,true);next=now+3.2;dismiss();
}
logo();styles.forEach((s,i)=>swatch(i));
let audio,noise;
function startAudio(){
  if(!audio){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return false;
    audio=new Audio();noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
    let channel=noise.getChannelData(0);for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
  }
  audio.resume();return true;
}
// Distant, filtered noise bursts with a fast transient and a low echo.
function boom(size,pan){
  if(!audio||muted)return;
  let t=audio.currentTime+.12;
  const out=audio.createStereoPanner?.()||audio.createGain();
  if(out.pan)out.pan.value=pan-.5;
  out.connect(audio.destination);
  for(const [dt,freq,decay,power] of [[0,170,.99,1.25],[.012,1900,.21,.16],[.18,335,1.6,.24]]){
    const src=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();
    src.buffer=noise;f.type='lowpass';f.frequency.value=freq*rand(.83,1.17);
    src.connect(f).connect(g).connect(out);
    g.gain.setValueAtTime(.001,t+dt);g.gain.exponentialRampToValueAtTime(power*size*.45,t+dt+.009);g.gain.exponentialRampToValueAtTime(.0001,t+dt+decay);
    src.start(t+dt);src.stop(t+dt+decay);
  }
}
function dismiss(){$('hint').style.opacity=0}
$('sound').onclick=()=>{
  if(muted&&!startAudio()){toast('当前浏览器不支持音效');return}
  muted=!muted;state($('sound'),!muted);title($('sound'),muted?'开启音效':'关闭音效');
  if(muted)audio.suspend();else boom(.25,.5);
};
function syncAuto(){
  state($('auto'),automatic);title($('auto'),automatic?'暂停自动燃放':'开启自动燃放');
  $('auto').querySelector('span').textContent=automatic?'自动燃放':'恢复自动';
}
$('auto').onclick=()=>{automatic=!automatic;if(!automatic)shells=shells.filter(s=>s.manual);next=now;syncAuto();resume()};
syncAuto();
function clean(hide){
  document.querySelector('header').hidden=hide;document.querySelector('.bottom').hidden=hide;$('restore').hidden=!hide;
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
sky.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  dismiss();launch(e.clientX/W,e.clientY/horizon,active,1,true);next=now+3;
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('restore').hidden)clean(false);
  if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.tagName==='BUTTON')return;
  if(e.key===' '||e.key==='Enter'){e.preventDefault();select(active)}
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
function launch(x,y,type,size,manual=false,delay=0){
  resume();
  if(shells.length>=10)shells.shift();
  shells.push({x:clamp(x,.025,.975),y:clamp(y,.09,.79),from:clamp(x+rand(-.048,.048),.06,.96),type,size,manual,start:now+delay,duration:reduced?.32:rand(.78,1.08)});
}
function rocket(s){
  const u=(now-s.start)/s.duration;if(u<0)return true;
  if(u>=1){explode(s.x,s.y,s.type,s.size);boom(s.size,s.x);return false}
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
function explode(x,y,type,size,age=0){
  const [,primary,alt]=styles[type],stars=[],puffs=[];
  const count=Math.floor([172,154,134,115,175][type]*(W<640?.76:1)*quality);
  const angle=rand(-.65,.65),squash=rand(.48,.78);
  for(let i=0;i<count;i++){
    const inner=i<count*.2,ring=type===2&&!inner;
    const a=i*2.399963+rand(-.06,.06),d=ring?rand(.95,1.025):Math.sqrt(1-Math.pow(rand(-1,1),2)),
    r=d*(inner?rand(.38,.55):rand(.82,1.08)),vx=Math.cos(a)*r,vy=Math.sin(a)*r*(ring?squash:1);
    stars.push({
      dx:vx*Math.cos(angle)-vy*Math.sin(angle),dy:vx*Math.sin(angle)+vy*Math.cos(angle),
      life:rand(.66,1.13)*[2.75,1.87,1.88,2.26,2.45][type]*(inner?.77:1),
      drag:rand(1.28,1.68),color:inner||Math.random()<.21?alt:primary,
      weight:rand(.6,1.3),phase:rand(0,TAU),delay:rand(0,.058),gravity:rand(.86,1.14)*[.166,.118,.072,.136,.145][type]
    });
  }
  for(let i=0;i<13;i++)puffs.push([rand(-.64,.64),rand(-.52,.45),rand(.15,.49)]);
  blasts.push({x,y,type,size,start:now-age,primary,alt,stars,puffs});
  if(blasts.length>8)blasts.shift();
}
const ripples=Array.from({length:455},()=>[Math.random(),(Math.random()+Math.random()+Math.random()-1.5),rand(.022,.19),rand(.13,1),rand(0,TAU)]);
function reflection(cx,b,t,a,r){
  const {x,y,w,h}=frame;
  const water=y+h*(.697+.097*(cx-x)/w),depth=h*.27,spread=r*(.42+.12*Math.sin(t*2));
  ctx.save();clipWater(ctx);
  glow(cx,water+depth*.39,spread*1.8,b.primary,a*.26,depth/(spread*2.75));
  ctx.fillStyle=b.primary;
  for(const [u,offset,len,luma,phase] of ripples){
    const py=water+depth*u, px=cx+offset*spread*(.68+u)+Math.sin(phase+now*2.5)*r*.045;
    const k=clamp(1-Math.abs(offset),0,1)*(.58+.42*Math.sin(phase+now*4));
    ctx.globalAlpha=clamp(a*luma*k*.84,0,1);
    ctx.fillRect(px,py+Math.cos(phase+now)*1.9,len*spread,Math.max(.58,h*.0015*u));
  }
  ctx.restore();
}
// Linear drag followed by gravitational sag. Evaluate segments in time so trails survive varying frame rates.
function burst(b){
  const t=now-b.start;if(t>3.65)return false;
  const x=W*b.x,y=horizon*b.y, r=scale*.293*b.size, f=Math.exp(-t*6),a=clamp(1-t/(b.type===0?3:2.35),0,1);
  const radiance=(a*.78+f*.49)*(reduced?.6:1);
  if(radiance>.01)reflection(x,b,t,radiance,r);
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,horizon*.968);ctx.clip();
  glow(x,y,r*1.93,b.primary,.105*a+.21*f);
  glow(x,y,r*.44,b.primary,.38*a*a+f*.5);
  glow(x,y,r*(.06+.12*f),'#fff6e2',f*1.6);
  for(const [px,py,rad] of b.puffs){
    let k=1-Math.exp(-t);
    glow(x+(px*k-t*.1)*r,y+(py*k-.045*t)*r,r*rad*(k+.38),b.alt,.063*a);
  }
  let tail=[.77,.31,.13,.49,.55][b.type], steps=quality<.8?6:10;
  if(blasts.length>=5)steps=5;
  for(const p of b.stars){
    const age=t-p.delay;
    if(age<0||age>p.life+tail)continue;
    let ox,oy, progress=age/p.life;
    for(let j=0;j<=steps;j++){
      const v=age-j*tail/steps;
      if(v<0)break;
      const k=1-Math.exp(-v*p.drag),fall=p.gravity*v*v;
      const sx=x+r*(p.dx*k-.018*v*v+.009*Math.sin(v*6+p.phase)*v);
      const sy=y+r*(p.dy*k+fall);
      const brightness=clamp((1-v/p.life)*3.5,0,1)*clamp((horizon*.959-sy)/(r*.24),0,1);
      const twinkle=.55+.45*Math.sin(p.phase+v*(b.type===4?32:15));
      if(!j&&brightness>0){
        const power=brightness*(.5+.5*twinkle)*p.weight;
        glow(sx,sy,Math.max(3.6,r*.04)*p.weight,p.color,power*.61);
        ctx.globalAlpha=Math.min(1,power*1.46);ctx.fillStyle=progress<.5?'#fff9ea':b.alt;
        const sz=Math.max(.86,Math.min(2.2,r*.009))*p.weight;
        ctx.fillRect(sx-sz/2,sy-sz/2,sz,sz);
      }
      if(j&&brightness>0){
        const light=brightness*(1-(j-1)/steps)**1.6;
        const bright=b.type===0||b.type===4;
        stroke(ox,oy,sx,sy,p.color,light*(bright?.27+.58*twinkle:.8)*p.weight,(.5+.56*p.weight)*(1-j/steps*.63));
        if(bright&&twinkle>.61){
          ctx.globalAlpha=light*twinkle;ctx.fillStyle=b.alt;
          ctx.fillRect(sx+Math.cos(v*60+p.phase)*1.3,sy+Math.sin(v*37)*1.7,1.13,1.13);
        }
      }
      ox=sx;oy=sy;
    }
  }
  ctx.restore();return true;
}
function sequence(){
  const finale=now<finaleUntil||remaining>0&&remaining<10000;
  if(finale){launch(rand(.12,.88),rand(.26,.65),beat%5,rand(.55,1.08));next=now+.48}
  else{
    const plan=[
      [[.69,.35,0,1.13],[.48,.55,1,.59,.52],[.88,.54,4,.31,.91]],
      [[.28,.45,2,.85],[.59,.33,4,1,.7]],
      [[.67,.46,3,.82],[.44,.49,0,.8,.3]],
      [[.36,.38,1,1.03],[.68,.49,2,.69,.68],[.21,.57,4,.42,.91]],
      [[.54,.32,0,1.18],[.73,.54,1,.5,.6]]
    ][beat%5];
    for(const [x,y,type,size,d=0] of plan)launch(x+rand(-.036,.036),y+rand(-.04,.04),type,size,false,d);
    next=now+rand(2.95,3.72);
  }
  beat++;
}
function draw(ms){
  if(document.hidden){playing=false;return}
  const dt=last?Math.min((ms-last)*.001,.09):0;last=ms;now+=dt;
  if(dt>.039)quality=Math.max(.59,quality-.036);else if(dt<.023)quality=Math.min(1,quality+.004);
  ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  if(automatic&&now>=next)sequence();
  shells=shells.filter(rocket);blasts=blasts.filter(burst);
  ctx.globalAlpha=1;
  if(!automatic&&!shells.length&&!blasts.length){playing=false;return}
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
  if(automatic){
    explode(.655,.36,0,1.14,.86);explode(.463,.556,1,.54,.45);explode(.86,.542,4,.32,.27);
    next=1.25;beat=1;
  }
  resume();
};
img.onerror=()=>toast('夜景加载失败，请刷新页面',10000);
img.src='./river.png';

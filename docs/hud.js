'use strict';
const $=id=>document.getElementById(id);
const THEMES=[
 ['#6ce8df','#81a8ff','#e487c3','#c9e9f2','#f1b765'],
 ['#ffbb66','#ff735f','#ffd5a0','#ff944d','#eae6d9'],
 ['#75f6a1','#b4ff87','#29cf86','#e1ffd7','#70cca5'],
 ['#60b9ff','#8cf7ff','#8d9cff','#d5f5ff','#5de1df'],
 ['#d8e7e9','#abbfc5','#f7fbff','#849fa9','#b5d0d7']
];
const TYPES=[
 ['needle','VECTOR'],['ring','OUTPUT'],['radar','RADAR'],['bars','SPECTRUM'],['matrix','ARRAY'],
 ['numeric','COUNTER'],['wave','SIGNAL'],['progress','LOAD'],['semicircle','THROTTLE'],['vertical','CHANNELS'],
 ['orbital','ORBIT'],['histogram','TRAFFIC'],['segments','LEVEL'],['crosshair','TRACKING'],['donut','DISTRIBUTION'],
 ['thermal','THERMAL'],['stack','CAPACITY'],['polar','FIELD'],['scope','OSCILLOSCOPE'],['ribbon','TIMELINE']
];
const clamp=n=>Math.max(0,Math.min(1,n));
class TelemetrySource{
 constructor(){this.external=new Map()}
 setData(payload){if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error('JSONオブジェクトを指定してください');const v=payload.values??payload;if(!v||typeof v!=='object'||Array.isArray(v))throw Error('values はオブジェクト形式です');const entries=Object.entries(v);if(!entries.length)throw Error('値がありません');const next=new Map();for(const [k,n] of entries){if(!/^M\d{2,}$/.test(k)||typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)throw Error('IDと0〜1の数値を指定してください: '+k);next.set(k,n)}this.external=next}
 clear(){this.external.clear()}
 sample(m,t){return this.external.has(m.id)?this.external.get(m.id):clamp((noise(m.seed,t*m.speed)-.18)*1.55)}
}
const source=new TelemetrySource();
let theme=0,glow=true,paused=false,meters=[],elapsed=0,layoutInfo='',lastClock=0;
const TAU=Math.PI*2;
function strokeA(c,a=1,w=1){let cc=color(c);cc.setAlpha(255*a);stroke(cc);strokeWeight(w);noFill()}
function fillA(c,a=1){let cc=color(c);cc.setAlpha(255*a);noStroke();fill(cc)}
function label(s,x,y,c,size=9,align=LEFT){fillA(c,.84);textAlign(align,CENTER);textSize(size);text(s,x,y)}
function radial(a,r1,r2){line(cos(a)*r1,sin(a)*r1,cos(a)*r2,sin(a)*r2)}
function dot(x,y,r,c,a=1){fillA(c,a);circle(x,y,r)}
function number(v){return String(Math.round(v*100)).padStart(2,'0')}
class Meter{
 constructor(i,type,x,y,w,h){this.id='M'+String(i+1).padStart(2,'0');this.index=i;this.type=type;this.x=x;this.y=y;this.w=w;this.h=h;this.seed=random(100,9000);this.speed=random(.10,.65);this.value=source.sample(this,elapsed);this.phase=random(TAU);this.history=Array.from({length:80},(_,j)=>noise(this.seed,j*.045));this.last=-1}
 update(t,dt){let v=source.sample(this,t);this.value=lerp(this.value,v,1-Math.exp(-dt*5));if(t-this.last>.09){this.history.push(this.value);this.history.shift();this.last=t}}
 channel(j,t){return source.external.has(this.id)?clamp(this.value+(.5-noise(this.seed+j*23))*.32):clamp((noise(this.seed+j*25,t*this.speed*.8)-.2)*1.6)}
 render(t){const c=THEMES[theme][this.index%5],x=this.x,y=this.y,w=this.w,h=this.h;
 push();translate(x,y);const ctx=drawingContext;ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();fillA('#0b1b24',.62);rect(0,0,w,h,3);
 strokeA(c,.19);rect(.5,.5,w-1,h-1,3);
 strokeA(c,.74);line(1,10,1,1);line(1,1,13,1);line(w-13,h-1,w-1,h-1);line(w-1,h-1,w-1,h-10);
 label(this.id,6,12,c,8);label(TYPES[this.type][1].slice(0,Math.max(3,Math.floor((w-34)/5))),w-6,12,c,8,RIGHT);strokeA(c,.14);line(7,22,w-7,22);
 const aw=w-14,ah=h-34;translate(w/2,22+ah/2);let scaleFactor=Math.min(aw/100,ah/100);scale(scaleFactor);let W=aw/scaleFactor,H=ah/scaleFactor;
 if(glow){ctx.shadowBlur=Math.min(5,3*scaleFactor);ctx.shadowColor=c}
 this[TYPES[this.type][0]](c,this.value,t,W,H);
 ctx.restore();pop();}
 needle(c,v){strokeA(c,.23);circle(0,0,84);circle(0,0,63);for(let i=0;i<60;i++){strokeA(c,i%5===0?.85:.4,i%5===0?1.4:.7);radial(i*TAU/60, i%5===0?33:39,44)}for(let i=0;i<8;i++){let a=i*TAU/8;label(i*45,cos(a)*25,sin(a)*25,c,5,CENTER)}let a=-PI*.85+v*PI*1.7;strokeA(c,1,2);radial(a,-8,34);dot(0,0,5,c);label(number(v),0,15,c,10,CENTER)}
 ring(c,v){for(let i=0;i<64;i++){strokeA(c,i/64<v?.98:.13,2.8);radial(i*TAU/64-HALF_PI,34,43)}strokeA(c,.3);circle(0,0,59);circle(0,0,94);label(number(v),0,-1,c,28,CENTER);label('%',0,17,c,9,CENTER)}
 radar(c,v,t){strokeA(c,.29);for(let r=18;r<=88;r+=17)circle(0,0,r);for(let i=0;i<8;i++)radial(i*TAU/8,0,44);let a=t*(.4+this.speed)+this.phase;for(let j=0;j<28;j++){fillA(c,(1-j/28)*.16);arc(0,0,88,88,a-j*.035-.04,a-j*.035,PIE)}strokeA(c,.95,1.3);radial(a,0,44);for(let i=0;i<7;i++){let b=noise(this.seed+i*12)*TAU, r=7+noise(this.seed+i*14,3)*36,alpha=.16+.84*Math.max(0,cos(a-b))**9;dot(cos(b)*r,sin(b)*r,2.8,c,alpha)}dot(0,0,3,c)}
 bars(c,v,t,W){let n=Math.min(20,Math.floor(W/7)),u=(W-6)/n;for(let i=0;i<5;i++){strokeA(c,.17);line(-W/2+3,-36+i*18,W/2-3,-36+i*18)}for(let i=0;i<n;i++){let h=5+this.channel(i,t)*76;fillA(c,.78);rect(-W/2+3+i*u,39-h,u*.67,h);fillA(c,1);rect(-W/2+3+i*u,37-h,u*.67,2)}}
 matrix(c,v,t,W,H){let n=Math.floor(W/10),m=Math.floor(H/10),s=8;for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=this.channel(i+j*n,t);fillA(c,a>.51?.86:.12+a*.25);rect((i-(n-1)/2)*10-s/2,(j-(m-1)/2)*10-s/2,s,s)}}
 numeric(c,v,t,W,H){strokeA(c,.4);rect(-W/2+5,-H/2+7,W-10,H-14);strokeA(c,.18);rect(-W/2+9,-H/2+11,W-18,H-22);label(String(Math.round(v*9999)).padStart(4,'0'),0,-3,c,Math.min(32,W/3.2),CENTER);label('UNITS / SEC',0,23,c,8,CENTER)}
 wave(c,v,t,W,H){let ww=W/2-4,hh=Math.min(H*.36,40);strokeA(c,.19);for(let i=0;i<5;i++)line(-ww,-hh+i*hh/2,ww,-hh+i*hh/2);for(let i=0;i<9;i++)line(-ww+i*ww/4,-hh,-ww+i*ww/4,hh);strokeA(c,.85,1.3);beginShape();for(let j=0;j<=100;j++){let x=map(j,0,100,-ww,ww);let y=sin(j*.15+t+this.phase)*cos(j*.032-t*this.speed)*hh*(.4+v*.6);vertex(x,y)}endShape()}
 progress(c,v,t,W){let ww=W-12;label(number(v)+' %',0,-32,c,20,CENTER);strokeA(c,.5);rect(-ww/2,-11,ww,24);let n=18;for(let i=0;i<n;i++){fillA(c,i/n<v?.85:.1);rect(-ww/2+3+i*(ww-6)/n,-8,(ww-6)/n-2,18)}label('UTILIZATION',0,27,c,8,CENTER)}
 semicircle(c,v){for(let i=0;i<38;i++){strokeA(c,i/38<v?.95:.15,3.2);radial(PI+i*PI/37,28,45)}strokeA(c,.3);arc(0,0,51,51,PI,TAU);let a=PI+v*PI;strokeA(c,1,1.5);radial(a,0,28);dot(0,0,4,c);label(number(v),0,21,c,23,CENTER);label('0',-40,9,c,7,CENTER);label('100',40,9,c,7,CENTER)}
 vertical(c,v,t,W,H){let n=5,ww=W-10,hh=H-20;for(let i=0;i<n;i++){let a=this.channel(i,t),b=ww/n;for(let j=0;j<16;j++){fillA(c,j/16<a?.9:.13);rect(-ww/2+i*b+2,hh/2-(j+1)*hh/16,b-4,hh/16-2)}label(i+1,-ww/2+(i+.5)*b,hh/2+6,c,7,CENTER)}}
 orbital(c,v,t){strokeA(c,.23);circle(0,0,88);circle(0,0,60);circle(0,0,30);for(let j=0;j<3;j++){let a=this.phase+t*(.25+j*.15),r=15+j*14;strokeA(c,.65,2);arc(0,0,r*2,r*2,a-.9,a+.3);dot(cos(a)*r,sin(a)*r,4,c)}strokeA(c,.7);line(-10,0,10,0);line(0,-10,0,10);dot(0,0,3,c)}
 histogram(c,v,t,W,H){let ww=W-10,hh=H-16;strokeA(c,.3);for(let j=0;j<5;j++)line(-ww/2,-hh/2+j*hh/4,ww/2,-hh/2+j*hh/4);const n=40;for(let j=0;j<n;j++){let a=this.history[this.history.length-n+j],h=a*hh;fillA(c,.3+j/n*.52);rect(-ww/2+j*ww/n,hh/2-h,ww/n-.6,h)}}
 segments(c,v,t,W){let ww=W-10;for(let j=0;j<4;j++){let a=this.channel(j,t);label('CH'+(j+1),-ww/2,-30+j*20,c,7);for(let i=0;i<12;i++){fillA(c,i/12<a?.85:.12);rect(-ww/2+22+i*(ww-22)/12,-36+j*20,(ww-22)/12-1,11)}}}
 crosshair(c,v,t){strokeA(c,.35);circle(0,0,84);circle(0,0,47);line(-47,0,47,0);line(0,-47,0,47);let x=(this.channel(1,t)-.5)*56,y=(this.channel(2,t)-.5)*56;strokeA(c,.9,1.3);rect(x-10,y-10,20,20);line(x-15,y,x+15,y);line(x,y-15,x,y+15);dot(x,y,3,c);for(let i=0;i<24;i++){strokeA(c,.65);radial(i*TAU/24,41,45)}}
 donut(c,v,t){let a=-HALF_PI;const vals=[v,.36,.21,.14];let total=vals.reduce((x,y)=>x+y,0);for(let i=0;i<4;i++){let b=a+vals[i]/total*TAU;strokeA(THEMES[theme][(this.index+i)%5],.85,9);arc(0,0,72,72,a+.035,b-.035);a=b}strokeA(c,.3);circle(0,0,91);label(number(v),0,0,c,21,CENTER)}
 thermal(c,v,t,W,H){let ww=W-8,hh=H-7,n=10,m=7;for(let y=0;y<m;y++)for(let x=0;x<n;x++){let a=this.channel(x+y*n,t);fillA(THEMES[theme][a>.74?2:a>.48?0:1],.14+a*.8);rect(-ww/2+x*ww/n,-hh/2+y*hh/m,ww/n-1.5,hh/m-1.5)}}
 stack(c,v,t,W){let ww=W-12;for(let j=0;j<5;j++){let a=this.channel(j,t),y=-34+j*15;strokeA(c,.24);rect(-ww/2,y,ww,10);fillA(c,.65+j*.06);rect(-ww/2+1,y+1,(ww-2)*a,8)}}
 polar(c,v,t){for(let r=15;r<=45;r+=15){strokeA(c,.23);circle(0,0,r*2)}for(let i=0;i<32;i++){let a=i*TAU/32,r=15+30*this.channel(i,t);strokeA(c,.65,1.8);radial(a,15,r)}dot(0,0,6,c)}
 scope(c,v,t,W,H){let ww=W-10,hh=H-12;strokeA(c,.22);for(let i=0;i<9;i++)line(-ww/2+i*ww/8,-hh/2,-ww/2+i*ww/8,hh/2);for(let i=0;i<5;i++)line(-ww/2,-hh/2+i*hh/4,ww/2,-hh/2+i*hh/4);strokeA(c,.95,1.2);beginShape();for(let i=0;i<this.history.length;i++){vertex(-ww/2+i*ww/(this.history.length-1),hh/2-this.history[i]*hh)}endShape();dot(ww/2,hh/2-this.history.at(-1)*hh,3,c)}
 ribbon(c,v,t,W,H){let ww=W-8,hh=H-12;for(let j=0;j<3;j++){strokeA(THEMES[theme][(this.index+j)%5],.8,1);beginShape();for(let i=0;i<90;i++){let x=-ww/2+i*ww/89,y=(noise(this.seed+j*55,i*.07,t*.2)-.5)*hh*.55+(j-1)*hh*.2;vertex(x,y)}endShape()}strokeA(c,.3);line(-ww/2,hh/2,ww/2,hh/2)}
}
function buildLayout(){const cols=width<550?4:width<900?8:12,rows=cols===4?14:cols===8?9:7;const pad=11,gap=6,cw=(width-pad*2-(cols-1)*gap)/cols,ch=(height-pad*2-(rows-1)*gap)/rows;
 let grid=Array.from({length:rows},()=>Array(cols).fill(false));let order=shuffle(Array.from({length:20},(_,i)=>i));let placed=[];let remaining=cols*rows;
 // Greedy tiling; reserve at least one free cell for every distinct meter type.
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){if(grid[y][x])continue;const opts=shuffle([[2,2],[3,2],[2,1],[1,2],[3,1],[1,1],[2,2],[2,1]]);let chosen=[1,1];for(const [a,b] of opts){if(remaining-a*b<Math.max(0,20-placed.length-1))continue;if(x+a>cols||y+b>rows)continue;let ok=true;for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++)if(grid[j][i])ok=false;if(ok){chosen=[a,b];break}}const [a,b]=chosen;for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++)grid[j][i]=true;remaining-=a*b;placed.push(new Meter(placed.length,order[placed.length%20],pad+x*(cw+gap),pad+y*(ch+gap),a*cw+(a-1)*gap,b*ch+(b-1)*gap))}
 meters=placed;layoutInfo=meters.length+' MODULES  /  20 TYPES';updateStatus()
}
function dimensions(){const w=Math.max(300,$('stage').clientWidth);const rows=w<550?14:w<900?9:7;return [w,Math.max(window.innerHeight-(document.body.classList.contains('cinema')?0:115),rows*83+22)]}
function setup(){const [w,h]=dimensions();const cv=createCanvas(w,h);cv.parent('stage');pixelDensity(1);frameRate(30);textFont('monospace');buildLayout()}
function draw(){background('#050d13');const dt=paused?0:Math.min(deltaTime/1000,.1);elapsed+=dt;strokeA('#2b5260',.15);for(let x=0;x<width;x+=24)line(x,0,x,height);for(let y=0;y<height;y+=24)line(0,y,width,y);for(const m of meters){if(!paused)m.update(elapsed,dt);m.render(elapsed)}if(millis()-lastClock>500){lastClock=millis();$('clock').textContent=new Date().toLocaleTimeString('ja-JP',{hour12:false});$('stats').textContent=layoutInfo+'  /  '+Math.round(frameRate())+' FPS'}}
function windowResized(){if(!meters.length)return;const [w,h]=dimensions();resizeCanvas(w,h);buildLayout()}
function updateStatus(){$('source').innerHTML='<span class="dot"></span>'+ (source.external.size?'JSON / '+meters.filter(m=>source.external.has(m.id)).length+' ACTIVE':'SIMULATION');$('stats').textContent=layoutInfo}
function toast(msg){$('notice').textContent=msg;$('notice').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('notice').style.display='none',3200)}
function setData(payload){source.setData(payload);updateStatus();return meters.filter(m=>source.external.has(m.id)).length}
window.HUD={setData,clearData(){source.clear();updateStatus()},getMeters(){return meters.map(m=>({id:m.id,type:TYPES[m.type][0],label:TYPES[m.type][1],value:m.value}))}};
$('palette').onchange=e=>{theme=Number(e.target.value);document.body.style.setProperty('--accent',THEMES[theme][0])};
$('shuffle').onclick=()=>buildLayout();
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'▶ 再生':'Ⅱ 一時停止';$('pause').classList.toggle('active',paused)};
$('glow').onclick=()=>{glow=!glow;$('glow').textContent='発光 '+(glow?'ON':'OFF');$('glow').classList.toggle('active',glow);$('glow').setAttribute('aria-pressed',glow)};
$('data').onclick=()=>{let open=$('dataMenu').classList.toggle('open');$('data').setAttribute('aria-expanded',open)};
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{try{if(e.target.files[0])toast(setData(JSON.parse(await e.target.files[0].text()))+' 個のメーターに反映しました')}catch(err){toast(err.message)}finally{e.target.value=''}};
$('resetData').onclick=()=>{window.HUD.clearData();toast('シミュレーションに戻しました')};
$('export').onclick=()=>{let o={values:Object.fromEntries(window.HUD.getMeters().map(m=>[m.id,Number(m.value.toFixed(3))]))};let url=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download='nexus-telemetry.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
async function cinema(on){document.body.classList.toggle('cinema',on);if(on){try{await document.documentElement.requestFullscreen?.()}catch(e){toast('ブラウザ内の全画面表示に切り替えました')}}else if(document.fullscreenElement){try{await document.exitFullscreen()}catch(e){}}windowResized()}
$('full').onclick=()=>cinema(true);$('exit').onclick=()=>cinema(false);document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('cinema')){document.body.classList.remove('cinema');windowResized()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('cinema'))cinema(false)});
if(typeof p5==='undefined'){$('error').style.display='block';$('error').textContent='p5.js の読み込みに失敗しました。ページを再読み込みしてください。'}

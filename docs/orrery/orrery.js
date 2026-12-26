'use strict';
const $=id=>document.getElementById(id);
const THEMES=[
 ['#e6bd75','#e6d7ad','#87b7a5','#e19b60','#d8664d'],
 ['#7ec5b6','#c1d4b2','#d8dbb4','#62a995','#e4ab64'],
 ['#f9c0a1','#caa17b','#d8dcc8','#d76e56','#aab5a4'],
 ['#d3eef1','#bbd0d9','#91abc8','#e6d2a7','#dd7d70'],
 ['#e7e1cb','#d3c7ac','#b3b8ae','#c0c9ae','#ded2ae']
];
const TYPES=[
 ['pressure','PRESSURE'],['rpm','REVOLUTION'],['altimeter','ALTITUDE'],['voltage','VOLTAGE'],['fuel','FUEL'],
 ['compass','BEARING'],['temperature','TEMP'],['vacuum','VACUUM'],['thrust','THRUST'],['gyro','GYRO'],
 ['dual','DUAL FLOW'],['clock','CHRONO'],['radar','RADAR'],['scope','SIGNAL'],['counter','DISTANCE'],
 ['lamps','STATUS'],['polar','VECTOR'],['sectors','POWER'],['columns','LEVEL'],['switches','RELAY']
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
// Draw instrument primitives directly into p5's Canvas2D context to reduce per-frame overhead.
let pen={stroke:false,fill:true},penStack=[],hasVertex=false;
const rgbaCache=new Map();
function rgba(c,a){const key=c+'|'+a;if(a===1)return c;if(rgbaCache.has(key))return rgbaCache.get(key);const n=parseInt(c.slice(1),16),v='rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')';if(rgbaCache.size<2000)rgbaCache.set(key,v);return v}
function strokeA(c,a=1,w=1){pen.stroke=true;pen.fill=false;drawingContext.strokeStyle=rgba(c,a);drawingContext.lineWidth=w}
function fillA(c,a=1){pen.stroke=false;pen.fill=true;drawingContext.fillStyle=rgba(c,a)}
function finish(){if(pen.fill)drawingContext.fill();if(pen.stroke)drawingContext.stroke()}
function gPush(){drawingContext.save();penStack.push({...pen})}
function gPop(){drawingContext.restore();pen=penStack.pop()}
function gTranslate(x,y){drawingContext.translate(x,y)}
function gScale(s){drawingContext.scale(s,s)}
function gRotate(a){drawingContext.rotate(a)}
function gLine(x,y,X,Y){const c=drawingContext;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);if(pen.stroke)c.stroke()}
function gCircle(x,y,d){const c=drawingContext;c.beginPath();c.arc(x,y,d/2,0,TAU);finish()}
function gRect(x,y,w,h,r=0){const c=drawingContext;c.beginPath();if(r&&c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);finish()}
function gArc(x,y,w,h,a,b,mode){const c=drawingContext;c.beginPath();if(mode===PIE)c.moveTo(x,y);c.ellipse(x,y,w/2,h/2,0,a,b);if(mode===PIE)c.closePath();finish()}
function gTextAlign(a){drawingContext.textAlign=a===CENTER?'center':a===RIGHT?'right':'left';drawingContext.textBaseline='middle'}
function gTextSize(n){drawingContext.font=n+'px monospace'}
function gText(s,x,y){if(pen.fill)drawingContext.fillText(s,x,y)}
function gBegin(){drawingContext.beginPath();hasVertex=false}
function gVertex(x,y){if(hasVertex)drawingContext.lineTo(x,y);else{drawingContext.moveTo(x,y);hasVertex=true}}
function gEnd(mode){if(mode===CLOSE)drawingContext.closePath();finish()}
function label(s,x,y,c,size=9,align=LEFT){fillA(c,.84);gTextAlign(align,CENTER);gTextSize(size);gText(s,x,y)}
function radial(a,r1,r2){gLine(cos(a)*r1,sin(a)*r1,cos(a)*r2,sin(a)*r2)}
function dot(x,y,r,c,a=1){fillA(c,a);gCircle(x,y,r)}
function number(v){return String(Math.round(v*100)).padStart(2,'0')}

// Original retro mechanical instrument renderers; data and layout derive from NEXUS.
const METAL='#635c49',DARK='#141817',IVORY='#e8d9b7',RUST='#d16f48';
function bolt(x,y,r=1.9){dot(x,y,r*2,'#93836a');dot(x,y,r*1.4,'#262720');strokeA('#c6b18d',.65,.65);gLine(x-r*.5,y-r*.5,x+r*.5,y+r*.5)}
function bezel(c,r=46,face='#111c1d'){
 dot(0,1,r*2+4,'#080b0b');dot(0,0,r*2+1,'#544d3b');dot(0,0,r*2-2,'#262923');
 strokeA('#b4a17b',.69,1.1);gCircle(0,0,r*2);strokeA('#796f55',.9,2.1);gArc(0,0,r*2-4,r*2-4,PI,TAU);
 dot(0,0,r*2-8,face);strokeA(c,.56,.7);gCircle(0,0,r*2-9);strokeA('#070b0b',.85,1.5);gArc(0,0,r*2-10,r*2-10,0,PI);
 for(let j=0;j<4;j++){let a=PI/4+j*PI/2;bolt(cos(a)*(r-2.5),sin(a)*(r-2.5),1.3)}
}
function pointer(a,r,c,w=2.2){gPush();gRotate(a);fillA('#090b0a',.9);gBegin();gVertex(-10,-w);gVertex(r,1);gVertex(-10,w+1);gEnd(CLOSE);fillA(c);gBegin();gVertex(-8,-w);gVertex(r,0);gVertex(-8,w);gEnd(CLOSE);gPop()}
function hub(c){dot(0,0,8,'#101513');dot(0,0,6,'#857351');dot(-.7,-.8,2.6,c)}
function lug(c,x,y){dot(x,y,6,'#1a1b17');dot(x,y,5,'#73664b');dot(x,y,3.8,c,.76);dot(x-.7,y-.7,1.6,IVORY,.65)}
class Meter{
 constructor(i,type,x,y,w,h){this.id='M'+String(i+1).padStart(2,'0');this.index=i;this.type=type;this.x=x;this.y=y;this.w=w;this.h=h;this.seed=random(100,9000);this.speed=random(.12,.52);this.value=source.sample(this,elapsed);this.phase=random(TAU);this.history=Array.from({length:80},(_,j)=>noise(this.seed,j*.045));this.last=-1}
 update(t,dt){let v=source.sample(this,t);this.value=lerp(this.value,v,1-Math.exp(-dt*3.5));if(t-this.last>.09){this.history.push(this.value);this.history.shift();this.last=t}}
 channel(j,t){return source.external.has(this.id)?clamp(this.value+(.5-noise(this.seed+j*23))*.32):clamp((noise(this.seed+j*25,t*this.speed*.8)-.2)*1.6)}
 render(t){const c=THEMES[theme][this.index%5],x=this.x,y=this.y,w=this.w,h=this.h;
 gPush();gTranslate(x,y);const ctx=drawingContext;ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
 fillA(this.index%3===0?'#171c1c':'#202321');gRect(1,1,w-2,h-2,5);strokeA('#090c0c',1,2);gRect(1,1,w-2,h-2,5);strokeA(METAL,.9,1);gRect(3,3,w-6,h-6,4);strokeA('#999079',.28,1);gLine(7,4,w-7,4);
 for(const p of [[8,8],[w-8,8],[8,h-8],[w-8,h-8]])bolt(p[0],p[1],2);
 const aw=w-16,ah=h-29;const s=Math.min(aw/100,ah/100);gTranslate(w/2,7+ah/2);gScale(s);let W=aw/s,H=ah/s;
 if(this.type<12)this.dial(c,this.value,t,W,H);else this[TYPES[this.type][0]](c,this.value,t,W,H);
 ctx.restore();gPop();
 gPush();gTranslate(x+w/2,y+h-12);fillA('#080d0c',.95);gRect(-Math.min(w-23,110)/2,-7,Math.min(w-23,110),14,2);label(TYPES[this.type][1],0,0,c,Math.min(10,(w-25)/Math.max(5,TYPES[this.type][1].length)*1.45),CENTER);gPop();
 }
 dial(c,v,t,W,H){
 const kind=this.type, face=kind%4===1?'#d7c9a7':kind%4===2?'#142526':'#121916',ink=kind%4===1?'#473d2d':c;
 bezel(c,46,face);const start=kind===5? -HALF_PI :kind===8?PI:PI*.75,span=kind===5?TAU:kind===8?PI:PI*1.5;
 const units=['BAR','RPM','KM','V','%','DEG','°C','KPA','KN','DEG','L/S','SEC'][kind];
 const maxima=[12,80,40,24,100,360,160,100,60,90,50,60];const max=maxima[kind];
 strokeA(ink,.45,.7);gCircle(0,0,61);
 for(let i=0;i<=40;i++){const a=start+span*i/40,major=i%5===0;strokeA(ink,major?.94:.55,major?1.25:.55);radial(a,major?32:35.5,39);if(major&&i!==40||i===40&&kind!==5){let n=Math.round(max*i/40);label(String(n),cos(a)*27,sin(a)*27,ink,kind===5?6:7,CENTER)}}
 if(kind!==5){strokeA(RUST,.85,2.3);gArc(0,0,78,78,start+span*.82,start+span*.99)}
 if(kind===2||kind===9||kind===10||kind===11){const other=this.channel(2,t);pointer(start+span*other,21,kind%4===1?'#a34f32':IVORY,1.4);strokeA(ink,.38);gCircle(0,0,31)}
 if(kind===5){for(let j=0;j<4;j++){let a=j*HALF_PI-HALF_PI;label(['N','E','S','W'][j],cos(a)*18,sin(a)*18,ink,8,CENTER)}}
 else{label(units,0,-10,ink,8,CENTER);fillA(kind%4===1?'#504735':'#090d0b',.9);gRect(-16,15,32,12,1);label(String(Math.round(v*max)).padStart(2,'0'),0,21,kind%4===1?IVORY:c,9,CENTER)}
 let a=start+span*(kind===5?((v+.05*t)%1):v);if(glow){drawingContext.shadowColor=c;drawingContext.shadowBlur=2}pointer(a,34,kind%4===1?RUST:IVORY);drawingContext.shadowBlur=0;hub(c);
 // In wide panels, balance the central gauge with small live pilot lamps and serial markings.
 if(W>155){let dx=Math.min(W/2-12,61);lug(v>.82?RUST:'#87b7a5',-dx,-15);lug(c,-dx,5);label('AUX',-dx,18,c,6,CENTER);lug(c,dx,-15);lug(v>.5?c:'#363a2f',dx,5);label(this.id,dx,18,c,6,CENTER)}
 }
 radar(c,v,t){bezel(c,46,'#112423');strokeA(c,.35,.7);for(let r=14;r<=72;r+=14)gCircle(0,0,r);for(let j=0;j<12;j++)radial(j*TAU/12,0,38);let a=t*.65+this.phase;for(let j=0;j<16;j++){fillA(c,.1*(1-j/16));gArc(0,0,75,75,a-j*.045-.05,a-j*.045,PIE)}strokeA(c,.95,1.5);radial(a,0,38);for(let j=0;j<6;j++){let b=noise(this.seed+j*19)*TAU,r=8+noise(this.seed+j*8,4)*27;dot(cos(b)*r,sin(b)*r,2,c,.28+.65*Math.max(0,cos(a-b))**8)}hub(c)}
 screen(c,W,H){let ww=W-12,hh=Math.min(H-14,83);fillA('#080d0c');gRect(-ww/2-3,-hh/2-3,ww+6,hh+6,8);strokeA(METAL,.8,2);gRect(-ww/2-1,-hh/2-1,ww+2,hh+2,7);fillA('#132b22');gRect(-ww/2+2,-hh/2+2,ww-4,hh-4,5);return [ww-9,hh-9]}
 scope(c,v,t,W,H){const [ww,hh]=this.screen(c,W,H);strokeA(c,.23,.6);for(let j=0;j<=8;j++)gLine(-ww/2+j*ww/8,-hh/2,-ww/2+j*ww/8,hh/2);for(let j=0;j<=4;j++)gLine(-ww/2,-hh/2+j*hh/4,ww/2,-hh/2+j*hh/4);strokeA(c,.98,1.4);gBegin();for(let j=0;j<=80;j++){let y=sin(j*.22+t+this.phase)*cos(j*.037-t*.4)*hh*.44*(.35+v*.65);gVertex(-ww/2+j*ww/80,y)}gEnd()}
 counter(c,v,t,W,H){const ww=Math.min(W-10,136),hh=40;fillA('#080c0b');gRect(-ww/2,-hh/2,ww,hh,5);strokeA('#827459',.9,2);gRect(-ww/2,-hh/2,ww,hh,4);let digits=String(Math.round(v*99999)).padStart(5,'0'),slot=(ww-10)/5;for(let i=0;i<5;i++){let x=-ww/2+5+i*slot;fillA('#c5bb99');gRect(x+1,-15,slot-2,30,2);strokeA('#756c55',.6);gLine(x+1,0,x+slot-1,0);label(digits[i],x+slot/2,0,'#282921',Math.min(18,slot*.83),CENTER)}label('TOTAL / KM',0,30,c,8,CENTER)}
 lamps(c,v,t,W,H){let n=Math.min(7,Math.floor(W/15)),m=Math.min(4,Math.floor(H/19));for(let j=0;j<m;j++)for(let i=0;i<n;i++){let x=(i-(n-1)/2)*15,y=(j-(m-1)/2)*19,a=this.channel(i+j*n,t),cc=a>.76?RUST:a>.48?c:'#52534a';dot(x,y,13,'#0a0d0b');dot(x,y,11,METAL);dot(x,y,9,cc,a>.48?1:.55);dot(x-1.5,y-1.5,2.5,IVORY,.6)}}
 polar(c,v,t){bezel(c);for(let r=14;r<74;r+=16){strokeA(c,.25);gCircle(0,0,r)}for(let i=0;i<24;i++){let a=i*TAU/24,r=12+25*this.channel(i,t);strokeA(c,.8,1.8);radial(a,12,r)}hub(c)}
 sectors(c,v,t){bezel(c,46,'#191e19');for(let i=0;i<48;i++){strokeA(i>38?RUST:c,i/48<v?.95:.2,2.7);radial(i*TAU/48-HALF_PI,30,37)}label(number(v),0,-2,c,21,CENTER);label('POWER',0,15,IVORY,7,CENTER)}
 columns(c,v,t,W,H){let ww=W-20,hh=H-18,n=Math.min(5,Math.max(3,Math.floor(ww/18)));for(let i=0;i<n;i++){let x=-ww/2+(i+.5)*ww/n;fillA('#080d0b');gRect(x-5,-hh/2,10,hh,3);strokeA(METAL,.8);gRect(x-5,-hh/2,10,hh,3);for(let j=0;j<12;j++){fillA(j>9?RUST:c,j/12<this.channel(i,t)?.9:.12);gRect(x-3,hh/2-(j+1)*hh/12+1,6,hh/12-2)}}}
 switches(c,v,t,W,H){let n=Math.min(5,Math.floor(W/18)),m=Math.min(3,Math.floor(H/26));for(let j=0;j<m;j++)for(let i=0;i<n;i++){let x=(i-(n-1)/2)*18,y=(j-(m-1)/2)*25;fillA('#0a0e0c');gRect(x-7,y-10,14,20,4);strokeA(METAL,.8);gRect(x-7,y-10,14,20,4);let on=this.channel(i+j*n,t)>.51;dot(x,y+(on?-4:4),10,'#716c55');dot(x,y+(on?-5:3),7,on?c:'#252b25');strokeA(IVORY,.7);gLine(x-2,y+(on?-6:2),x+2,y+(on?-6:2))}}
}
function buildLayout(){const cols=width<550?4:width<900?8:12,rows=cols===4?14:cols===8?9:7;const pad=11,gap=4,cw=(width-pad*2-(cols-1)*gap)/cols,ch=(height-pad*2-(rows-1)*gap)/rows;
 let grid=Array.from({length:rows},()=>Array(cols).fill(false));let order=shuffle(Array.from({length:20},(_,i)=>i));let placed=[];let remaining=cols*rows;
 // Greedy tiling; reserve at least one free cell for every distinct meter type.
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){if(grid[y][x])continue;const opts=shuffle([[2,2],[3,2],[2,1],[1,2],[1,1],[2,2],[2,2],[1,1],[2,1]]);let chosen=[1,1];for(const [a,b] of opts){if(remaining-a*b<Math.max(0,20-placed.length-1))continue;if(x+a>cols||y+b>rows)continue;let ok=true;for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++)if(grid[j][i])ok=false;if(ok){chosen=[a,b];break}}const [a,b]=chosen;for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++)grid[j][i]=true;remaining-=a*b;placed.push(new Meter(placed.length,order[placed.length%20],pad+x*(cw+gap),pad+y*(ch+gap),a*cw+(a-1)*gap,b*ch+(b-1)*gap))}
 meters=placed;layoutInfo=meters.length+' MODULES  /  20 TYPES';updateStatus()
}
function dimensions(){const w=Math.max(300,$('stage').clientWidth);const rows=w<550?14:w<900?9:7;return [w,Math.max(window.innerHeight-(document.body.classList.contains('cinema')?0:115),rows*83+22)]}
function setup(){const [w,h]=dimensions();const cv=createCanvas(w,h);cv.parent('stage');pixelDensity(1);frameRate(30);textFont('monospace');buildLayout()}
function draw(){background('#111614');const dt=paused?0:Math.min(deltaTime/1000,.25);elapsed+=dt;strokeA('#71664e',.08);for(let x=0;x<width;x+=24)gLine(x,0,x,height);for(let y=0;y<height;y+=24)gLine(0,y,width,y);for(const m of meters){if(!paused)m.update(elapsed,dt);m.render(elapsed)}if(millis()-lastClock>500){lastClock=millis();$('clock').textContent=new Date().toLocaleTimeString('ja-JP',{hour12:false});$('stats').textContent=layoutInfo+'  /  '+Math.round(frameRate())+' FPS'}}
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
$('export').onclick=()=>{let o={values:Object.fromEntries(window.HUD.getMeters().map(m=>[m.id,Number(m.value.toFixed(3))]))};let url=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download='orrery-telemetry.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
async function cinema(on){document.body.classList.toggle('cinema',on);if(on){try{await document.documentElement.requestFullscreen?.()}catch(e){toast('ブラウザ内の全画面表示に切り替えました')}}else if(document.fullscreenElement){try{await document.exitFullscreen()}catch(e){}}windowResized()}
$('full').onclick=()=>cinema(true);$('exit').onclick=()=>cinema(false);document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('cinema')){document.body.classList.remove('cinema');windowResized()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('cinema'))cinema(false)});
if(typeof p5==='undefined'){$('error').style.display='block';$('error').textContent='p5.js の読み込みに失敗しました。ページを再読み込みしてください。'}

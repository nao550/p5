/* VOID ASSEMBLY — continuous, nested rectangular space. */
(function(root){
"use strict";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
const rect=(x,y,w,h)=>({x,y,w,h});
const area=r=>r.w*r.h;
const inside=(r,x,y)=>x>=r.x-1e-9&&x<=r.x+r.w+1e-9&&y>=r.y-1e-9&&y<=r.y+r.h+1e-9;
function aperture(s,random){
  // A connected central rectangle with four independently stepped edges.
  const b=.41*s, r=[rect(-b,-b,2*b,2*b)];
  for(let side=0;side<4;side++){
    const start=(-.36+random()*.24)*s, length=(.25+random()*.28)*s, depth=(.055+random()*.065)*s;
    if(side===0)r.push(rect(start,-b-depth,length,depth));
    if(side===1)r.push(rect(b,start,depth,length));
    if(side===2)r.push(rect(start,b,length,depth));
    if(side===3)r.push(rect(-b-depth,start,depth,length));
  }
  return r;
}
function partition(outer,inner,random,scale){
  // Common coordinate grid, exact Boolean difference, then random maximal rectangle packing.
  const axis=(k,d)=>[...new Set([...outer,...inner].flatMap(r=>[r[k],r[k]+r[d]]))].sort((a,b)=>a-b);
  const xs=axis('x','w'),ys=axis('y','h'),nx=xs.length-1,ny=ys.length-1;
  const cells=Array.from({length:ny},(_,j)=>Array.from({length:nx},(_,i)=>{
    const x=(xs[i]+xs[i+1])/2,y=(ys[j]+ys[j+1])/2;
    return outer.some(r=>inside(r,x,y))&&!inner.some(r=>inside(r,x,y));
  }));
  const out=[];
  function split(r){
    const long=Math.max(r.w,r.h), short=Math.min(r.w,r.h);
    if(long>scale*.23 && (short>scale*.055||long>scale*.4)){
      const horizontal=r.w>=r.h, f=.35+random()*.30;
      if(horizontal){split(rect(r.x,r.y,r.w*f,r.h));split(rect(r.x+r.w*f,r.y,r.w*(1-f),r.h));}
      else{split(rect(r.x,r.y,r.w,r.h*f));split(rect(r.x,r.y+r.h*f,r.w,r.h*(1-f)));}
    }else if(short>1e-9)out.push(r);
  }
  while(true){
    const available=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(cells[j][i])available.push([i,j]);
    if(!available.length)break;
    const [i,j]=available[Math.floor(random()*available.length)];
    let l=i,r=i,t=j,b=j;
    while(true){
      const dirs=[];
      if(l>0&&Array.from({length:b-t+1},(_,n)=>cells[t+n][l-1]).every(Boolean))dirs.push(0);
      if(r+1<nx&&Array.from({length:b-t+1},(_,n)=>cells[t+n][r+1]).every(Boolean))dirs.push(1);
      if(t>0&&cells[t-1].slice(l,r+1).every(Boolean))dirs.push(2);
      if(b+1<ny&&cells[b+1].slice(l,r+1).every(Boolean))dirs.push(3);
      if(!dirs.length)break;
      switch(dirs[Math.floor(random()*dirs.length)]){case 0:l--;break;case 1:r++;break;case 2:t--;break;case 3:b++;break;}
    }
    for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)cells[y][x]=false;
    split(rect(xs[l],ys[t],xs[r+1]-xs[l],ys[b+1]-ys[t]));
  }
  return out;
}
function visible(r,z){
  return Math.max(0,Math.min(.5,(r.x+r.w)*z)-Math.max(-.5,r.x*z))*Math.max(0,Math.min(.5,(r.y+r.h)*z)-Math.max(-.5,r.y*z));
}
const TARGET=.328, RATE=.115, RATIO=.63;
class Assembly{
  constructor(seed){
    this.seed=seed>>>0;this.random=rng(this.seed);this.time=0;this.zoom=1;this.travel=0;this.tiles=[];this.assembled=0;this.level=0;this.scale=1;
    this.outer=[rect(-.5,-.5,1,1)];this.addRing(true);this.addRing(false);this.addRing(false);
  }
  addRing(initial){
    const inner=aperture(this.scale*RATIO,this.random);
    const ring=partition(this.outer,inner,this.random,this.scale);
    for(const r of ring){
      const random=this.random;
      this.tiles.push({...r,level:this.level,state:initial?'fixed':'waiting',tone:random(),kind:Math.floor(random()*8),detail:random(),spin:[(random()-.5)*5,(random()-.5)*5,(random()-.5)*6],duration:.65+random()*.65,started:0,landed:-100});
    }
    this.outer=inner;this.scale*=RATIO;this.level++;
  }
  hole(z=this.zoom,reserved=false){
    let filled=0;for(const t of this.tiles)if(t.state==='fixed'||(reserved&&t.state==='flight'))filled+=visible(t,z);
    return clamp(1-filled,0,1);
  }
  step(dt){
    dt=clamp(dt,0,.1);this.time+=dt;this.travel+=dt*RATE;this.zoom*=Math.exp(dt*RATE);
    // Rebase all world coordinates, preserving the exact rendered projection.
    if(this.zoom>4){
      const z=this.zoom;for(const t of [...this.tiles,...this.outer]){t.x*=z;t.y*=z;t.w*=z;t.h*=z;}
      this.scale*=z;this.zoom=1;
    }
    for(const t of this.tiles)if(t.state==='flight'&&this.time-t.started>=t.duration){t.state='fixed';t.landed=this.time;this.assembled++;}
    this.tiles=this.tiles.filter(t=>visible(t,this.zoom)>1e-12);
    while(this.scale*this.zoom>.19)this.addRing(false);
    const future=this.zoom*Math.exp(RATE*.95);
    let missing=this.hole(future,true);
    const waiting=this.tiles.filter(t=>t.state==='waiting').sort((a,b)=>a.level-b.level||Math.max(Math.abs(b.x+b.w/2),Math.abs(b.y+b.h/2))-Math.max(Math.abs(a.x+a.w/2),Math.abs(a.y+a.h/2)));
    for(const t of waiting){
      const a=visible(t,future);
      // Complete the outer ring first: no abandoned openings at the screen edge.
      if(t.level!==waiting[0].level)break;
      if(missing<=TARGET||missing-a<TARGET-.016)continue;
      // Reserve the destination immediately so multiple arrivals cannot overfill the aperture.
      t.state='flight';t.started=this.time;missing-=a;
    }
  }
  stats(){return {seed:this.seed,time:this.time,zoom:this.zoom,travel:this.travel,depth:this.level,assembled:this.assembled,hole:this.hole(),active:this.tiles.filter(t=>t.state==='flight').length,tiles:this.tiles.length};}
}
const THEMES={
  MONOLITH:{bg:[9,12,14],colors:[[83,87,87],[122,124,119],[151,148,139],[99,105,104],[177,171,154],[68,75,76],[132,134,128],[108,111,107]],accent:[229,219,186]},
  CYBER:{bg:[3,8,13],colors:[[26,43,53],[46,66,77],[32,52,63],[66,85,96],[18,32,45],[48,65,72],[73,91,103],[36,48,60]],accent:[72,220,255]},
  CHROMATIC:{bg:[13,12,19],colors:[[213,73,62],[234,163,59],[228,207,118],[45,137,142],[44,78,158],[119,75,147],[222,219,197],[52,54,68]],accent:[255,240,199]}
};
if(typeof module!=='undefined'&&module.exports){module.exports={Assembly,partition,aperture,visible,area,THEMES};return;}
let sim,theme='MONOLITH',speed=1,paused=false,immersive=false,stage,ui;
const randomSeed=()=>Math.floor(Math.random()*4294967296);
const ease=x=>x*x*(3-2*x);
const shade=(c,f)=>c.map(v=>clamp(v*f,0,255));
root.setup=function(){
  stage=document.getElementById('stage');ui=id=>document.getElementById(id);
  pixelDensity(1);const c=createCanvas(Math.max(1,stage.clientWidth),Math.max(1,stage.clientHeight),WEBGL);c.parent(stage);
  frameRate(60);noStroke();sim=new Assembly(randomSeed());
  new ResizeObserver(()=>resizeCanvas(Math.max(1,stage.clientWidth),Math.max(1,stage.clientHeight))).observe(stage);
  ui('theme').onchange=e=>{theme=e.target.value;};
  ui('speed').oninput=e=>{speed=Number(e.target.value);ui('speed-value').value=speed+'×';};
  ui('regenerate').onclick=()=>{sim=new Assembly(randomSeed());};
  ui('pause').onclick=()=>{paused=!paused;ui('pause').textContent=paused?'Resume':'Pause';ui('pause').setAttribute('aria-pressed',String(paused));};
  function setImmersive(on){immersive=on;document.body.classList.toggle('immersive',on);ui('exit-immersive').hidden=!on;ui('immersive').setAttribute('aria-pressed',String(on));}
  ui('immersive').onclick=()=>setImmersive(!immersive);ui('exit-immersive').onclick=()=>setImmersive(false);
  ui('fullscreen').onclick=async()=>{ui('notice').textContent='';try{if(document.fullscreenElement){await document.exitFullscreen();}else{await document.documentElement.requestFullscreen();setImmersive(true);}}catch(e){setImmersive(true);ui('notice').textContent='Native fullscreen unavailable — immersive mode';}};
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)setImmersive(false);});
  document.addEventListener('keydown',e=>{if(/INPUT|SELECT|BUTTON/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(k===' '){e.preventDefault();ui('pause').click();}if(k==='r')ui('regenerate').click();if(k==='h')setImmersive(!immersive);if(k==='f')ui('fullscreen').click();if(k==='escape')setImmersive(false);});
  root.VOID_ASSEMBLY={stats:()=>({...sim.stats(),theme,speed,paused}),regenerate:seed=>{sim=new Assembly(seed);}};
};
function renderTile(t,palette){
  const z=sim.zoom, w=t.w*z*width,h=t.h*z*height;
  if(w<1||h<1)return;
  const flight=t.state==='flight',progress=flight?clamp((sim.time-t.started)/t.duration,0,1):1;
  const q=ease(progress),sz=flight?.13+.87*q:1;
  const x=(t.x+t.w/2)*z*width,y=(t.y+t.h/2)*z*height;
  const gap=clamp(Math.min(w,h)*.035,1,5), bw=Math.max(.2,w-gap),bh=Math.max(.2,h-gap);
  const d=clamp(Math.min(bw,bh)*.24,2,36),c=shade(palette.colors[t.kind],.87+t.tone*.25);
  push();translate(x*(flight?.32+.68*q:1),y*(flight?.32+.68*q:1),flight?-Math.min(width,height)*.48*(1-q):0);
  if(flight){scale(sz);rotateX(t.spin[0]*(1-q));rotateY(t.spin[1]*(1-q));rotateZ(t.spin[2]*(1-q));}
  noStroke();fill(...shade(c,.58));if(flight){stroke(...shade(c,.91));strokeWeight(.7);}box(bw,bh,d);noStroke();
  // Raised inset face; bevel-like perimeter and mechanical seams.
  const bevel=clamp(Math.min(bw,bh)*.055,.5,4);
  translate(0,0,d/2+.25);fill(...shade(c,1.22));plane(bw,bh);
  translate(0,0,.4);fill(...c);plane(Math.max(.2,bw-2*bevel),Math.max(.2,bh-2*bevel));
  if(bw>23&&bh>18){
    translate(0,0,.4);
    const edge=theme==='CYBER'?palette.accent:shade(c,.59);
    fill(...edge,theme==='CYBER'?165:120);
    const mark=Math.min(bw*.22,22);
    push();translate(-bw/2+bevel+mark/2,-bh/2+bevel+1);plane(mark,1.2);pop();
    if(t.detail>.52){push();translate(bw/2-bevel-2,bh/2-bevel-2);plane(2.5,2.5);pop();}
  }
  const flash=Math.max(0,1-(sim.time-t.landed)/.55);
  if(flash>0){translate(0,0,.7);noFill();stroke(...palette.accent,230*flash);strokeWeight(1+flash*2);rectMode(CENTER);root.rect(0,0,bw-1,bh-1);noStroke();}
  pop();
}
root.draw=function(){
  if(!sim)return;
  if(!paused){let dt=Math.min(deltaTime/1000,.1)*speed;while(dt>0){const slice=Math.min(dt,.05);sim.step(slice);dt-=slice;}}
  const p=THEMES[theme];background(...p.bg);
  // Orthographic drawing with explicit depth-to-scale projection prevents camera jumps.
  ortho(-width/2,width/2,-height/2,height/2,-5000,5000);
  for(const t of sim.tiles)if(t.state==='flight')renderTile(t,p);
  for(const t of sim.tiles)if(t.state==='fixed')renderTile(t,p);
  if(frameCount%10===0){const s=sim.stats();ui('hole').textContent='VOID '+(s.hole*100).toFixed(1)+'%';ui('active').textContent='IN FLIGHT '+s.active;ui('assembled').textContent='ASSEMBLED '+s.assembled;ui('seed').textContent='SEED '+s.seed.toString(16).toUpperCase().padStart(8,'0');}
};
})(typeof window!=='undefined'?window:globalThis);

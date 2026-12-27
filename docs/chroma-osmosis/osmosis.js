/* CHROMA OSMOSIS — independent asynchronous color exchange. */
(function(root) {
  'use strict';
  const PALETTE = ['#ff526c','#ffab55','#f0da62','#75e69a','#4de4e0','#619bff','#a48aff','#ef86d3'];
  const DIRS = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const TAU = Math.PI*2;
  const clamp = (x,a,b)=>Math.max(a,Math.min(b,x));
  const mod = (x,n)=>((x%n)+n)%n;
  function mix(a,b,rng=Math.random) {
    let d=mod(b-a+4,8)-4;
    if(d===-4) d=rng()<.5?-4:4;
    const m=a+d/2, floor=Math.floor(m);
    return mod(floor+(m!==floor&&rng()<.5?1:0),8);
  }
  // Exact circular arc; the slightly shallower sweep avoids intervening nodes.
  function trajectory(a,b,side,sweep,t) {
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    const h=len/(2*Math.tan(sweep/2));
    const cx=(a.x+b.x)/2+side*(-dy/len)*h,cy=(a.y+b.y)/2+side*(dx/len)*h;
    const r=Math.hypot(a.x-cx,a.y-cy), angle=Math.atan2(a.y-cy,a.x-cx)+side*sweep*t;
    return {x:cx+Math.cos(angle)*r,y:cy+Math.sin(angle)*r,angle:angle+side*Math.PI/2};
  }
  class Colony {
    constructor(cols,rows,rng=Math.random) {
      this.cols=cols; this.rows=rows;this.rng=rng;this.time=0;this.arrivals=0;this.mutations=0;
      this.mutation=true;this.drops=[];this.nodes=[];
      for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) {
        const color=Math.floor(rng()*8);
        this.nodes.push({x,y,color,from:color,changed:-10,emit:-10,arrival:-10,next:rng()*10+.15});
      }
    }
    range(a,b){return a+this.rng()*(b-a);}
    neighbors(n){return DIRS.map(([dx,dy])=>[n.x+dx,n.y+dy]).filter(([x,y])=>x>=0&&x<this.cols&&y>=0&&y<this.rows).map(([x,y])=>this.nodes[y*this.cols+x]);}
    setColor(n,c){if(n.color!==c){n.from=n.color;n.color=c;n.changed=this.time;}}
    launch(n){
      const options=this.neighbors(n);
      if(options.length){
        const b=options[Math.floor(this.rng()*options.length)];
        this.drops.push({a:n,b,color:n.color,side:this.rng()<.5?-1:1,sweep:this.range(1.85,2.48),start:this.time,duration:this.range(.8,2.5)});
        n.emit=this.time;
      }
      n.next=this.time+this.range(2,15);
    }
    step(dt) {
      this.time+=dt;
      const active=[];
      for(const d of this.drops){
        if(this.time>=d.start+d.duration){
          const b=d.b;
          this.setColor(b,mix(b.color,d.color,this.rng)); b.arrival=this.time;this.arrivals++;
          // Small chance of relaying the received color soon, not an unlimited cascade.
          if(this.rng()<.23) b.next=Math.min(b.next,this.time+this.range(.65,2.0));
        } else active.push(d);
      }
      this.drops=active;
      for(const n of this.nodes){
        if(this.mutation && this.rng()<1-Math.exp(-dt*.0025)){
          this.setColor(n,mod(n.color+1+Math.floor(this.rng()*7),8));n.arrival=this.time;this.mutations++;
        }
        if(this.time>=n.next) this.launch(n);
      }
    }
    stats(){const counts=Array(8).fill(0);for(const n of this.nodes) counts[n.color]++;return {time:this.time,nodes:this.nodes.length,active:this.drops.length,arrivals:this.arrivals,mutations:this.mutations,counts,cols:this.cols,rows:this.rows};}
  }
  const api={PALETTE,mix,trajectory,Colony};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.OsmosisCore=api;
})(typeof window!=='undefined'?window:globalThis);

if(typeof window!=='undefined'&&window.p5){
  (() => {
    const {PALETTE,trajectory,Colony}=window.OsmosisCore;
    const $=id=>document.getElementById(id);
    let world, speed=1, mutation=true, paused=false, grid=true, immersive=false;
    let scene, scale=1, offsetX=0,offsetY=0, statusAt=0, seed=0;
    const smooth=t=>t*t*(3-2*t);
    const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
    const rgba=(hex,a)=>'rgba('+parseInt(hex.slice(1,3),16)+','+parseInt(hex.slice(3,5),16)+','+parseInt(hex.slice(5,7),16)+','+a+')';
    function seeded(s){return ()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
    function layout(){
      const pad=Math.max(22,Math.min(50,scene.width*.035));
      scale=Math.max(1,Math.min((scene.width-2*pad)/(world.cols-1),(scene.height-2*pad)/(world.rows-1)));
      offsetX=(scene.width-(world.cols-1)*scale)/2;offsetY=(scene.height-(world.rows-1)*scale)/2;
    }
    function regenerate(customSeed){
      seed=customSeed===undefined?Math.floor(Math.random()*4294967296):customSeed>>>0;
      const spacing=clamp(Math.min(scene.width,scene.height)/11,38,72);
      const cols=clamp(Math.floor((scene.width-48)/spacing)+1,3,32);
      const rows=clamp(Math.floor((scene.height-48)/spacing)+1,3,23);
      world=new Colony(cols,rows,seeded(seed));world.mutation=mutation;
      layout();updateStatus();
    }
    function updateStatus(){
      const s=world.stats();
      $('node-count').textContent=s.nodes+' nodes';
      $('active-count').textContent=s.active+' in transit';
      $('arrival-count').textContent=s.arrivals.toLocaleString()+' exchanges';
      $('seed').textContent='Seed '+seed.toString(16).toUpperCase().padStart(8,'0');
      for(let i=0;i<8;i++){
        const share=100*s.counts[i]/s.nodes;
        const bar=$('color-'+i);bar.style.flexGrow=s.counts[i];bar.title=PALETTE[i]+' · '+share.toFixed(1)+'%';
      }
      $('distribution').setAttribute('aria-label','Color distribution: '+s.counts.join(', '));
    }
    function pause(){paused=!paused;$('pause').textContent=paused?'Play':'Pause';$('pause').setAttribute('aria-pressed',String(paused));}
    function toggleGrid(){grid=!grid;$('grid').checked=grid;}
    function toggleImmersive(){
      immersive=!immersive;document.body.classList.toggle('immersive',immersive);
      $('immersive').setAttribute('aria-pressed',String(immersive));$('exit-immersive').hidden=!immersive;
      requestAnimationFrame(()=>resize());
    }
    async function fullscreen(){
      try {
        if(document.fullscreenElement){await document.exitFullscreen();return;}
        if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
        else if(!immersive) toggleImmersive();
      }catch(e){if(!immersive)toggleImmersive();}
    }
    function resize(){if(!scene)return;const holder=$('stage');scene.resizeCanvas(Math.max(1,holder.clientWidth),Math.max(1,holder.clientHeight));if(world)layout();}
    function bind(){
      $('speed').addEventListener('input',e=>{speed=Number(e.target.value);$('speed-value').textContent=speed.toFixed(2).replace(/0$/,'').replace(/\.0$/,'')+'×';});
      $('mutation').addEventListener('change',e=>{mutation=e.target.checked;world.mutation=mutation;});
      $('grid').addEventListener('change',e=>{grid=e.target.checked;});
      $('pause').onclick=pause;$('regenerate').onclick=()=>regenerate();$('fullscreen').onclick=fullscreen;
      $('immersive').onclick=toggleImmersive;$('exit-immersive').onclick=toggleImmersive;
      document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';requestAnimationFrame(resize);});
      document.addEventListener('keydown',e=>{
        if(e.target.matches('input,button,select,textarea')||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
        if(e.code==='Space'){e.preventDefault();pause();}
        else if(e.key.toLowerCase()==='r')regenerate();
        else if(e.key.toLowerCase()==='g')toggleGrid();
        else if(e.key.toLowerCase()==='h')toggleImmersive();
        else if(e.key.toLowerCase()==='f')fullscreen();
        else if(e.key==='Escape'&&immersive)toggleImmersive();
      });
      new ResizeObserver(resize).observe($('stage'));
    }
    function circle(ctx,x,y,r,fill){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
    function ring(ctx,x,y,r,color,alpha,width){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=rgba(color,alpha);ctx.lineWidth=width;ctx.stroke();}
    function drawGrid(ctx){
      ctx.strokeStyle='rgba(130,154,187,.095)';ctx.lineWidth=.7;
      ctx.beginPath();
      for(let x=0;x<world.cols;x++){const px=x*scale+offsetX;ctx.moveTo(px,offsetY);ctx.lineTo(px,offsetY+(world.rows-1)*scale);}
      for(let y=0;y<world.rows;y++){const py=y*scale+offsetY;ctx.moveTo(offsetX,py);ctx.lineTo(offsetX+(world.cols-1)*scale,py);}
      ctx.stroke();
    }
    function drawDrop(ctx,d,t){
      const p=clamp((t-d.start)/d.duration,0,1);
      const travel=smooth(p), color=PALETTE[d.color];
      const pt=u=>{const q=trajectory(d.a,d.b,d.side,d.sweep,u);return {x:q.x*scale+offsetX,y:q.y*scale+offsetY,angle:q.angle};};
      // The fading tail is sampled on the same circle as the moving droplet.
      for(let i=13;i>=1;i--){
        let u=travel-i*.018;if(u<0)continue;
        const a=pt(u),b=pt(Math.min(travel,u+.019));
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
        ctx.strokeStyle=rgba(color,.40*(1-i/14));ctx.lineWidth=Math.max(.6,scale*.07*(1-i/14));ctx.lineCap='round';ctx.stroke();
      }
      const q=pt(travel),r=scale*.087*(.56+.44*Math.sin(Math.PI*p)**.5);
      ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.angle);
      ctx.shadowColor=color;ctx.shadowBlur=scale*.2;ctx.fillStyle=color;
      ctx.beginPath();ctx.moveTo(-r*2.9,0);ctx.bezierCurveTo(-r*.85,-r*.12,-r*.75,-r,r*.15,-r);
      ctx.bezierCurveTo(r*1.7,-r,r*1.7,r,r*.15,r);ctx.bezierCurveTo(-r*.75,r,-r*.85,r*.12,-r*2.9,0);ctx.fill();
      ctx.shadowBlur=0;circle(ctx,r*.45,-r*.31,r*.23,'rgba(255,255,255,.77)');ctx.restore();
    }
    function drawNode(ctx,n,t){
      const x=n.x*scale+offsetX,y=n.y*scale+offsetY;
      const emit=Math.max(0,1-(t-n.emit)/.42),impact=Math.max(0,1-(t-n.arrival)/.65);
      const r=scale*.165*(1+emit*.16+impact*.20);
      const c=PALETTE[n.color],old=PALETTE[n.from];
      const mixProgress=smooth(clamp((t-n.changed)/.45,0,1));
      const glow=ctx.createRadialGradient(x,y,0,x,y,r*2.55);glow.addColorStop(0,rgba(c,.28));glow.addColorStop(.48,rgba(c,.10));glow.addColorStop(1,rgba(c,0));
      circle(ctx,x,y,r*2.55,glow);
      if(impact>0){ring(ctx,x,y,r*(1.1+(1-impact)*1.9),c,impact*.65,1.1);ring(ctx,x,y,r*(1.05+(1-impact)*.9),c,impact*.25,.7);}
      circle(ctx,x,y,r,'#0b1020');const fill=ctx.createRadialGradient(x-r*.32,y-r*.35,r*.1,x,y,r);
      fill.addColorStop(0,'#ffffff');fill.addColorStop(.24,c);fill.addColorStop(.83,c);fill.addColorStop(1,rgba(c,.65));
      circle(ctx,x,y,r*.90,fill);
      if(mixProgress<1)circle(ctx,x,y,r*.9,rgba(old,(1-mixProgress)*.90));
      ring(ctx,x,y,r,c,.64,.8);
      circle(ctx,x-r*.29,y-r*.35,r*.19,'rgba(255,255,255,.47)');
    }
    new p5(p=>{
      p.setup=()=>{
        scene=p;const holder=$('stage');p.pixelDensity(Math.min(window.devicePixelRatio||1,2));p.createCanvas(holder.clientWidth,holder.clientHeight).parent(holder);
        p.canvas.setAttribute('aria-label','Animated grid of eight-color nodes exchanging droplets');
        regenerate();bind();
        window.CHROMA={stats:()=>({...world.stats(),seed,speed,mutation,paused,grid,immersive}),regenerate, setSpeed(v){$('speed').value=clamp(Number(v)||1,.25,3);$('speed').dispatchEvent(new Event('input'));}};
      };
      p.draw=()=>{
        if(!world)return;
        if(!paused){let remaining=Math.min(p.deltaTime/1000,.10)*speed;while(remaining>0){const dt=Math.min(remaining,.033);world.step(dt);remaining-=dt;}}
        p.background('#090c16');const ctx=p.drawingContext;
        const bg=ctx.createRadialGradient(p.width*.5,p.height*.48,0,p.width*.5,p.height*.48,Math.max(p.width,p.height)*.70);bg.addColorStop(0,'#171a29');bg.addColorStop(1,'#090c16');ctx.fillStyle=bg;ctx.fillRect(0,0,p.width,p.height);
        if(grid)drawGrid(ctx);
        for(const d of world.drops)drawDrop(ctx,d,world.time);
        for(const n of world.nodes)drawNode(ctx,n,world.time);
        if(p.millis()>statusAt+200){updateStatus();statusAt=p.millis();}
      };
    });
  })();
}

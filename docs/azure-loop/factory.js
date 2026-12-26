/* AZURE LOOP — deterministic, mass-conserving material graph and p5.js renderer. */
(function(root){
'use strict';
const W=2816,H=1536;
const BANK=28, BANKS=2, SEAM=W/2;
const BASE_TYPES=[
['SORT','選別','sort'],['POLISH','研磨','polish'],['SPLIT','分解','split'],['DRILL','穴あけ','drill'],['FUSION','合成','fusion'],['SCAN','検査','scan'],
['MELT','液化','melt'],['PUMP','送液','pump'],['FILTER','濾過','filter'],['MIX','撹拌','mix'],['CHILL','液冷','chill'],['CAST','固体化','cast'],
['TWIST','ねじり','twist'],['PRESS','圧縮','press'],['EDM','放電加工','edm'],['LASER','レーザー','laser'],['SCAN','検査','scan'],['REFORM','球体再生','reform'],
['SORT','選別','sort'],['MAGNET','磁力搬送','magnet'],['BRUSH','表面研磨','brush'],['CENTRIFUGE','遠心処理','centrifuge'],['COOL','固体冷却','cool'],['RESET','再生','reform'],
['INSPECT','分光選別','scan'],['GRIND','破砕研磨','grind'],['BYPASS','流量調整','pump'],['ANNEAL','焼鈍','anneal']];
const TYPES=Array.from({length:BANKS},()=>BASE_TYPES).flat();
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function material(mass=1,form='sphere',temp=22){return {mass,form,temp,grade:0.5};}
const outputForm={drill:'drilled',melt:'liquid',cast:'sphere',twist:'twisted',press:'flat',edm:'etched',laser:'cut',reform:'sphere'};
// The process graph stays invariant, but its spatial graph is rebuilt for every seed.
// Discrete routing cells keep parallel belts apart and only permit perpendicular crossings.
const CELL=24, COLS=Math.floor(W/CELL), ROWS=Math.floor(H/CELL), DIR=[[1,0],[0,1],[-1,0],[0,-1]];
const flat=(x,y)=>y*COLS+x, coords=i=>[i%COLS,Math.floor(i/COLS)], axis=d=>d%2?2:1;
const baseConnections=Array.from({length:24},(_,i)=>[i,(i+1)%24,i>=6&&i<11?'pipe':'belt']).concat([[0,24,'belt'],[24,1,'belt'],[2,25,'belt'],[25,4,'belt'],[7,26,'pipe'],[26,9,'pipe'],[12,27,'belt'],[27,16,'belt']]);
const connections=Array.from({length:BANKS},(_,bank)=>baseConnections.map(([a,b,kind])=>[a+bank*BANK,a===23?((bank+1)%BANKS)*BANK:b+bank*BANK,kind])).flat();
class Heap{
 constructor(){this.a=[];}
 push(s,f){const a=this.a;let i=a.length;a.push([s,f]);while(i){const p=(i-1)>>1;if(a[p][1]<=f)break;a[i]=a[p];i=p;}a[i]=[s,f];}
 pop(){const a=this.a,top=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][1]<a[j][1])j++;if(a[j][1]>=last[1])break;a[i]=a[j];i=j;}a[i]=last;}return top;}
 get length(){return this.a.length;}
}
function overlaps(a,b,pad){return Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.y-b.y)<(a.h+b.h)/2+pad;}
function scatterBank(r,bank){
 // Unequal strips are subdivided independently into irregular compartments.
 // IDs are shuffled before assignment, so process order has no spatial bias.
 const ids=BASE_TYPES.map((_,i)=>i);for(let i=ids.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}
 const rows=[5,5,6,6,6];for(let i=rows.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]];}
 const widths=rows.map(()=>.85+r()*.3), total=widths.reduce((a,b)=>a+b,0);
 const placed=[];let left=bank*SEAM+48;
 for(let c=0;c<rows.length;c++){
  const sw=(SEAM-96)*widths[c]/total;
  const heights=Array.from({length:rows[c]},()=>.86+r()*.28),sum=heights.reduce((a,b)=>a+b,0);let top=40;
  for(let k=0;k<rows[c];k++){
   const sh=(H-80)*heights[k]/sum, id=ids.pop(),f=r();
   const w=Math.round(Math.min(sw-70,94+102*f+r()*14)),h=Math.round(Math.min(sh-62,76+72*f+r()*12));
   const x=CELL*Math.round((left+sw/2+(r()-.5)*Math.max(0,sw-w-85))/CELL);
   const y=CELL*Math.round((top+sh/2+(r()-.5)*Math.max(0,sh-h-72))/CELL);
   placed.push({id,x,y,w,h});top+=sh;
  }left+=sw;
 }
 if(placed.some((n,i)=>placed.slice(0,i).some(m=>overlaps(n,m,39))))return null;
 // Form a randomized local circuit rather than jumping across the whole floor at every stage.
 const shuffle=placed.slice();for(let i=shuffle.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[shuffle[i],shuffle[j]]=[shuffle[j],shuffle[i]];}
 const aux=shuffle.splice(0,4),cycle=[shuffle.pop()];
 const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
 while(shuffle.length){const tail=cycle.at(-1);shuffle.sort((a,b)=>dist(a,tail)-dist(b,tail));cycle.push(shuffle.splice(r()<.76?0:Math.min(1,shuffle.length-1),1)[0]);}
 for(let pass=0;pass<4;pass++)for(let i=0;i<cycle.length-2;i++)for(let j=i+2;j<cycle.length;j++){
  if(i===0&&j===cycle.length-1)continue;
  const a=cycle[i],b=cycle[i+1],c=cycle[j],d=cycle[(j+1)%cycle.length];
  if(dist(a,b)+dist(c,d)>dist(a,c)+dist(b,d)+100)cycle.splice(i+1,j-i,...cycle.slice(i+1,j+1).reverse());
 }
 // Local pair exchanges introduce intentional cross-overs and changes of direction.
 for(let k=0;k<5;k++){const i=1+Math.floor(r()*22);[cycle[i],cycle[i+1]]=[cycle[i+1],cycle[i]];}
 // Rotate the cycle so both inter-bank transfer endpoints face the middle.
 // Both return legs are real conveyors and materials traverse both banks.
 let best=Infinity,cut=0;
 for(let i=0;i<cycle.length;i++){
  const a=cycle[i],b=cycle[(i+23)%24];
  const score=Math.abs(a.x-SEAM)+Math.abs(b.x-SEAM)+.25*Math.abs(a.y-b.y);
  if(score<best){best=score;cut=i;}
 }
 cycle.push(...cycle.splice(0,cut));
 const branches=[[0,1],[2,4],[7,9],[12,16]];
 for(const [a,b] of branches){aux.sort((m,n)=>dist(m,cycle[a])+dist(m,cycle[b])-dist(n,cycle[a])-dist(n,cycle[b]));cycle.push(aux.shift());}
 return cycle.map((n,id)=>({...n,id:id+bank*BANK}));
}
function scatter(r){
 const a=scatterBank(r,0),b=scatterBank(r,1);return a&&b?a.concat(b):null;
}
function routePlant(nodes){
 const count=COLS*ROWS, block=new Int16Array(count).fill(-1), occ=new Uint8Array(count), reserved=new Int16Array(count).fill(-1);
 for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++){
  const n=nodes.find(n=>Math.abs(x*CELL-n.x)<=n.w/2+13&&Math.abs(y*CELL-n.y)<=n.h/2+17);
  if(n)block[flat(x,y)]=n.id;
 }
 const ports=nodes.map(n=>DIR.map(([dx,dy],d)=>{
  let x=n.x/CELL,y=n.y/CELL;
  do{x+=dx;y+=dy;}while(x>0&&x<COLS-1&&y>0&&y<ROWS-1&&block[flat(x,y)]===n.id);
  if(x<1||x>=COLS-1||y<1||y>=ROWS-1||block[flat(x,y)]!==-1)return null;
  const i=flat(x,y);
  if(reserved[i]!==-1){return null;}
  reserved[i]=n.id;return {i,d,used:false};
 }).filter(Boolean));
 if(ports.some((p,i)=>p.length<connections.filter(c=>c[0]===i||c[1]===i).length))return null;
 const routes=[];
 // Route the most constrained (longest) legs first, then restore logical ordering.
 const order=connections.map((c,id)=>({c,id,dist:Math.abs(nodes[c[0]].x-nodes[c[1]].x)+Math.abs(nodes[c[0]].y-nodes[c[1]].y)})).sort((a,b)=>b.dist-a.dist);
 for(const {c:[from,to,kind],id} of order){
  const starts=ports[from].filter(p=>!p.used&&!occ[p.i]), goals=ports[to].filter(p=>!p.used&&!occ[p.i]);
  if(!starts.length||!goals.length)return null;
  const goalMap=new Map(goals.map(p=>[p.i,p])), sourceMap=new Map(starts.map(p=>[p.i,p]));
  const cost=new Float64Array(count*4).fill(Infinity), prev=new Int32Array(count*4).fill(-1), heap=new Heap();
  const heuristic=i=>{const [x,y]=coords(i);return Math.min(...goals.map(p=>{const [gx,gy]=coords(p.i);return Math.abs(x-gx)+Math.abs(y-gy);}));};
  for(const p of starts){const s=p.i*4+p.d;cost[s]=0;heap.push(s,heuristic(p.i));}
  let final=-1;
  while(heap.length){
   const [s,f]=heap.pop(),i=s>>2,d=s%4,[x,y]=coords(i);
   if(f>cost[s]+heuristic(i)+.0001)continue;
   if(goalMap.has(i)){final=s;break;}
   for(let nd=0;nd<4;nd++){
    if(nd===(d+2)%4)continue;
    if(occ[i]&&nd!==d)continue; // no turn on an overpass
    const nx=x+DIR[nd][0],ny=y+DIR[nd][1];
    if(nx<1||nx>=COLS-1||ny<1||ny>=ROWS-1)continue;
    const bank=Math.floor(from/BANK);
    if(bank===Math.floor(to/BANK)&&((bank===0&&nx*CELL>SEAM-12)||(bank===1&&nx*CELL<SEAM+12)))continue;
    const j=flat(nx,ny);
    if(block[j]!==-1)continue;

    if(occ[j]&&(occ[j]&axis(nd)))continue;
    const ns=j*4+nd, g=cost[s]+1+(nd===d?0:2.3)+(occ[j]?3.5:0)+(reserved[j]!==-1&&!goalMap.has(j)?2:0);
    if(g>=cost[ns])continue;cost[ns]=g;prev[ns]=s;heap.push(ns,g+heuristic(j));
   }
  }
  if(final<0)return null;
  const cells=[];for(let s=final;s>=0;s=prev[s])cells.push(s>>2);cells.reverse();
  const start=sourceMap.get(cells[0]),end=goalMap.get(cells.at(-1));if(!start||!end)return null;
  start.used=end.used=true;
  // Reserve a straight axis or both axes at corners. Crossings are then explicit.
  for(let k=0;k<cells.length;k++){
   const i=cells[k], [x,y]=coords(i);let mask=0;
   for(const adj of [cells[k-1],cells[k+1]])if(adj!==undefined){const [ax,ay]=coords(adj);mask|=x===ax?2:1;}
   if(k===0||k===cells.length-1)mask=3;
   occ[i]|=mask;
  }
  let pts=[[nodes[from].x,nodes[from].y],...cells.map(i=>coords(i).map(v=>v*CELL)),[nodes[to].x,nodes[to].y]];
  pts=pts.filter((p,k)=>!k||p[0]!==pts[k-1][0]||p[1]!==pts[k-1][1]);
  // Simplify only continuing straight segments, retaining reversals.
  pts=pts.filter((p,k)=>{if(k===0||k===pts.length-1)return true;const a=pts[k-1],b=pts[k+1];return (p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1])<=0;});
  routes[id]={from,to,kind,pts};
 }
 return routes;
}
function generatePlant(r){
 for(let attempt=0;attempt<90;attempt++){const nodes=scatter(r);if(!nodes)continue;const routes=routePlant(nodes);if(routes)return {nodes,routes,attempt:attempt+1};}
 throw Error('Unable to generate isolated maze routes');
}
class Factory{
 constructor(seed=42){
  this.seed=seed;this.r=rng(seed);this.time=0;this.processed=0;this.cycles=0;this.nodes=[];this.edges=[];this.packets=[];
  const layout=generatePlant(this.r);this.layoutAttempts=layout.attempt;
  TYPES.forEach((type,id)=>{
   const {x,y,w,h}=layout.nodes[id];
   this.nodes.push({id,name:type[0],jp:type[1],type:type[2],x,y,w,h,queue:[],job:null,done:0,phase:this.r()*6.28,duration:1.25+this.r()*.55,out:[]});
  });
  for(const r of layout.routes)this.link(r.from,r.to,r.kind,r.pts.slice(1,-1));
  // Precompute grade-separated crossings; later links are the upper deck.
  this.crossings=[];
  for(let j=0;j<this.edges.length;j++)for(let k=0;k<j;k++){
   const e=this.edges[j],f=this.edges[k];
   for(let u=0;u<e.pts.length-1;u++)for(let v=0;v<f.pts.length-1;v++){
    const a=e.pts[u],b=e.pts[u+1],c=f.pts[v],d=f.pts[v+1],vert=a[0]===b[0];
    if(vert===(c[0]===d[0]))continue;
    const x=vert?a[0]:c[0],y=vert?c[1]:a[1],inside=(q,r,s)=>q>Math.min(r,s)+10&&q<Math.max(r,s)-10;
    if(inside(x,vert?c[0]:a[0],vert?d[0]:b[0])&&inside(y,vert?a[1]:c[1],vert?b[1]:d[1])){
     const crossing={x,y,vert,upper:e.id,lower:f.id};this.crossings.push(crossing);f.under.push(crossing);
    }
   }
  }
  // Seed every stage with appropriate state, including a pair of split fragments.
  for(const e of this.edges){
   const local=e.from%BANK;
   if(local===2||local===25||local===3)continue;
   for(let j=0;j<Math.max(1,Math.ceil(e.length/380));j++){
    const f=e.kind==='pipe'?'liquid':local===12?'twisted':local===13?'flat':local===14?'etched':local===15?'cut':'sphere';
    this.send(e,{...material(1,f,f==='liquid'?78:22),grade:this.r()},.08+(j+this.r()*.55)/Math.max(1,Math.ceil(e.length/380))*.84);
   }
  }
  for(let bank=0;bank<BANKS;bank++){const splitter=this.nodes[bank*BANK+2];this.send(splitter.out[0],material(.5,'fragment'),.42);this.send(splitter.out[1],material(.5,'fragment'),.35);}
  for(const e of this.edges.filter(e=>e.kind==='pipe'&&e.length>180)){this.send(e,material(1,'liquid',78),.12);}
  this.totalMass=this.mass();
 }
 link(from,to,kind,via){
  const a=this.nodes[from],b=this.nodes[to];
  const pts=[[a.x,a.y],...(via|| (Math.abs(a.y-b.y)>80?[[a.x,b.y]]:[[b.x,a.y]])),[b.x,b.y]];
  const clean=pts.filter((p,i)=>!i||p[0]!==pts[i-1][0]||p[1]!==pts[i-1][1]);
  let length=0;const lengths=clean.slice(1).map((p,i)=>{const l=Math.hypot(p[0]-clean[i][0],p[1]-clean[i][1]);length+=l;return l;});
  const e={id:this.edges.length,from,to,kind,pts:clean,length,lengths,speed:kind==='pipe'?175:145,under:[]}; this.edges.push(e);a.out.push(e);return e;
 }
 send(e,m,p=0){this.packets.push({e,m,d:p*e.length});}
 mass(){return this.packets.reduce((s,p)=>s+p.m.mass,0)+this.nodes.reduce((s,n)=>s+n.queue.reduce((a,m)=>a+m.mass,0)+(n.job?n.job.inputs.reduce((a,m)=>a+m.mass,0):0),0);}
 step(dt){
  this.time+=dt;
  const traveling=[];
  for(const p of this.packets){p.d+=p.e.speed*dt;if(p.d>=p.e.length)this.nodes[p.e.to].queue.push(p.m);else traveling.push(p);}
  this.packets=traveling;
  for(const n of this.nodes){
   if(n.job){n.job.elapsed+=dt;if(n.job.elapsed>=n.duration){this.finish(n);n.job=null;n.done++;this.processed++;}}
   if(!n.job&&n.queue.length>=(n.type==='fusion'?2:1)){
    // Fusion requires two fragments. No other inputs are sent to this node.
    n.job={inputs:n.queue.splice(0,n.type==='fusion'?2:1),elapsed:0};
   }
  }
 }
 finish(n){
  const job=n.job, m={...job.inputs[0]};
  if(n.type==='split'){
   for(let i=0;i<2;i++)this.send(n.out[i],material(m.mass/2,'fragment',m.temp));
   return;
  }
  if(n.type==='fusion'){m.mass=job.inputs.reduce((s,v)=>s+v.mass,0);m.form='sphere';m.temp=job.inputs.reduce((s,v)=>s+v.temp*v.mass,0)/m.mass;}
  if(outputForm[n.type])m.form=outputForm[n.type];
  if(n.type==='melt')m.temp=92;
  if(n.type==='chill'||n.type==='cool')m.temp=22;
  if(n.type==='cast')m.temp=40;
  if(n.type==='edm'||n.type==='anneal')m.temp+=12;
  if(n.type==='reform'){m.temp=22;m.grade=this.r();}
  if(n.id===BANK*(BANKS-1)+23)this.cycles++;
  const e=n.out.length>1?n.out[n.type==='sort'?(m.grade>=.5?1:0):n.done%2]:n.out[0];this.send(e,m);
 }
}
function point(e,d){
 d=clamp(d,0,e.length);for(let i=0;i<e.lengths.length;i++){const len=e.lengths[i];if(d<=len||i===e.lengths.length-1){const a=e.pts[i],b=e.pts[i+1],t=len?d/len:0;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[1]-a[1],b[0]-a[0])];}d-=len;}return [...e.pts[0],0];
}
if(typeof module!=='undefined'&&module.exports){module.exports={Factory,point,TYPES};return;}
let sim, zoom=1, panX=0,panY=0, speed=1,paused=false,seed=Date.now()>>>0, scaleFit=1, lastStats=0, ctx, floor, ballSprite, drag=null;
const $=id=>document.getElementById(id);
function line(x,y,X,Y,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();}
function rect(x,y,w,h,fill,stroke,r=0){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
function circle(x,y,r,fill,stroke,lw=1){ctx.beginPath();ctx.arc(x,y,Math.max(.05,r),0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}}
function text(s,x,y,size=10,color='#91a8b9',align='left',weight=400){ctx.font=weight+' '+size+'px ui-monospace, monospace';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(s,x,y);}
function gradient(x,y,X,Y,stops){const g=ctx.createLinearGradient(x,y,X,Y);stops.forEach(([p,c])=>g.addColorStop(p,c));return g;}
function screw(x,y){circle(x,y,3.4,'#111a21','#697782');line(x-1.7,y+1.7,x+1.7,y-1.7,'#97a6b0',.75);}
function path(e){ctx.beginPath();e.pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));}
function strokePath(e,w,color){path(e);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();}
function rails(e){
 const pipe=e.kind==='pipe';
 strokePath(e,pipe?19:23,'#03070b');strokePath(e,pipe?16:20,'#4f6170');strokePath(e,pipe?13:17,'#18232d');
 strokePath(e,pipe?10:13,pipe?'#164763':'#101820');
 if(pipe){strokePath(e,6,'#24658a');strokePath(e,2,'#4386a7');}
 for(let d=22;d<e.length-20;d+=pipe?72:56){const [x,y,a]=point(e,d);ctx.save();ctx.translate(x,y);ctx.rotate(a);if(pipe){rect(-2,-8,4,16,'#283e4d','#7798ad',1);line(-1,-7,-1,7,'#adbfca',.7);}else{line(0,-10,0,-7,'#8395a2',1.4);line(0,7,0,10,'#8395a2',1.4);}ctx.restore();}
 // Direction markers are placed only on straight, visible carrier segments.
 for(let d=106;d<e.length-65;d+=162){const [x,y,a]=point(e,d);const before=point(e,d-9),after=point(e,d+9);if(before[2]!==a||after[2]!==a)continue;ctx.save();ctx.translate(x,y);ctx.rotate(a);line(-4,-4,1,0,pipe?'#97d6ef':'#829ca9',1.2);line(1,0,-4,4,pipe?'#97d6ef':'#829ca9',1.2);ctx.restore();}
}
function makeFloor(){
 floor=document.createElement('canvas');floor.width=W;floor.height=H;const save=ctx;ctx=floor.getContext('2d');
 ctx.fillStyle='#0a1118';ctx.fillRect(0,0,W,H);
 for(let y=0;y<H;y+=32)for(let x=0;x<W;x+=32){rect(x,y,32,32,(x+y)%64?'#101922':'#111b24','#17232e',0);if(x%128===0&&y%128===0)circle(x+4,y+4,1.4,'#394751');}
 rect(12,12,W-24,H-24,null,'#304251',14);
 rect(20,20,W-40,H-40,null,'#1c2d39',10);
 // Irregular equipment pads replace the former horizontal production zones.
 for(const n of sim.nodes){const x=n.x-n.w/2-10,y=n.y-n.h/2-10,w=n.w+20,h=n.h+33;rect(x,y,w,h,'#15212b','#31424d',6);for(let z=x+7;z<x+w-6;z+=12){line(z,y+4,z+5,y+4,'#586a76',.8);line(z,y+h-4,z+5,y+h-4,'#435461',.8);}}
 for(const e of sim.edges)rails(e);
 for(const c of sim.crossings){
  const e=sim.edges[c.upper];ctx.save();ctx.translate(c.x,c.y);if(c.vert)ctx.rotate(Math.PI/2);
  rect(-15,-13,30,26,'#050a10','#607686',2);rect(-15,-9,30,18,e.kind==='pipe'?'#1b4d68':'#1a2935','#71899a',2);
  line(-11,-7,11,-7,'#98aab5',1);line(-11,7,11,7,'#98aab5',1);
  for(const x of [-11,11]){circle(x,-11,1.8,'#acb9c1');circle(x,11,1.8,'#acb9c1');}ctx.restore();
 }
 text('AZURE / MATERIAL CIRCULATION',35,20,11,'#668799');text('SEED '+seed.toString(16).toUpperCase(),W-35,20,10,'#668799','right');ctx=save;
}
function sprite(){const c=document.createElement('canvas');c.width=c.height=64;let s=c.getContext('2d');let g=s.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'#38aaff99');g.addColorStop(.5,'#1686ff44');g.addColorStop(1,'#1686ff00');s.fillStyle=g;s.fillRect(0,0,64,64);g=s.createRadialGradient(28,26,1,32,32,14);g.addColorStop(0,'#e9ffff');g.addColorStop(.23,'#9de6ff');g.addColorStop(.53,'#329eff');g.addColorStop(1,'#1049ad');s.fillStyle=g;s.beginPath();s.arc(32,32,14,0,Math.PI*2);s.fill();return c;}
function orb(x,y,r=9){ctx.drawImage(ballSprite,x-r*2.29,y-r*2.29,r*4.58,r*4.58);}
function item(m,x,y,r=9,a=0){
 const size=r*Math.sqrt(m.mass);ctx.save();ctx.translate(x,y);ctx.rotate(a);
 if(m.form==='sphere'||m.form==='fragment')orb(0,0,size);
 else if(m.form==='liquid'){ctx.globalAlpha=.85;rect(-size*1.7,-size*.65,size*3.4,size*1.3,'#2ba5f4','#9deaff',size*.5);ctx.globalAlpha=1;}
 else if(m.form==='flat'){ctx.scale(1.45,.48);orb(0,0,size);}
 else if(m.form==='twisted'){ctx.strokeStyle='#70cfff';ctx.lineWidth=4;ctx.beginPath();for(let i=0;i<25;i++){let X=(i-12)*size/9,Y=Math.sin(i*.54)*size*.5;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}ctx.stroke();}
 else {orb(0,0,size);if(m.form==='etched'||m.form==='drilled'){circle(0,0,size*.35,'#091a2b','#aff5ff');if(m.form==='etched')line(-size,0,size,0,'#b6e7ff',1);}else{rect(-size*.23,-size,size*.46,size*2,'#09131c','#77b9df',1);}}
 ctx.restore();
}
function obscured(e,x,y){return e.under.some(c=>Math.abs(c.x-x)<17&&Math.abs(c.y-y)<17);}
function tracks(t){
 // Batch animated slats rather than issuing a separate draw call per mark.
 for(const pipe of [false,true]){
  ctx.beginPath();for(const e of sim.edges){if((e.kind==='pipe')!==pipe)continue;const pitch=pipe?38:19,offset=(t*e.speed)%pitch;
   for(let d=offset+13;d<e.length-9;d+=pitch){const [x,y,a]=point(e,d);if(obscured(e,x,y))continue;const c=Math.cos(a),s=Math.sin(a);
    if(pipe){ctx.moveTo(x-c*4+s*2,y-s*4-c*2);ctx.lineTo(x+c*4+s*2,y+s*4-c*2);}
    else{ctx.moveTo(x+s*5,y-c*5);ctx.lineTo(x-s*5,y+c*5);}
   }
  }
  ctx.strokeStyle=pipe?'#6ac9ed77':'#465d70';ctx.lineWidth=1.5;ctx.stroke();
 }
 for(const p of sim.packets){const [x,y,a]=point(p.e,p.d);if(!obscured(p.e,x,y))item(p.m,x,y,p.e.kind==='pipe'?6.5:9.5,a);}
}
function gear(x,y,r,a){ctx.save();ctx.translate(x,y);ctx.rotate(a);for(let i=0;i<12;i++){ctx.rotate(Math.PI/6);rect(-2,-r-3,4,6,'#61727d','#27333c',1);}circle(0,0,r,'#354653','#8b9ba6');circle(0,0,r*.72,'#18232e','#637783');circle(0,0,r*.24,'#7e919e','#13212c');ctx.restore();}
function piston(x,y,len){rect(x-9,y,18,18,'#354852','#82929d',2);rect(x-4,y+10,8,len,'#a3b5bf','#435461',1);rect(x-15,y+len+7,30,7,'#667783','#a5b6c0',2);}
function ring(x,y,r,a){circle(x,y,r,'#102331','#668496',2);circle(x,y,r-5,null,'#1c5b80',1);for(let i=0;i<8;i++){let q=a+i*Math.PI/4;line(x+Math.cos(q)*(r-8),y+Math.sin(q)*(r-8),x+Math.cos(q)*r,y+Math.sin(q)*r,'#638ea6',2);}}
function sparks(x,y,t,n=8,color='#8eddff'){for(let i=0;i<n;i++){let q=i*2.399+t*7,dist=9+15*((t*2+i*.173)%1);line(x+Math.cos(q)*dist,y+Math.sin(q)*dist,x+Math.cos(q)*(dist+3),y+Math.sin(q)*(dist+3),color,1.2);}}
function machine(n,t){
 const active=!!n.job,p=active?clamp(n.job.elapsed/n.duration,0,1):0, motion=active?Math.sin(Math.PI*p):0;
 const a=t*2+n.phase, pulse=active?.55+.45*Math.sin(a*2):.12, m=n.job?.inputs[0]||material();
 ctx.save();ctx.translate(n.x,n.y);const w=n.w,h=n.h,innerW=w-28,innerH=h-32;
 // Heavy machined casing, mounting flanges, milled bevels and window.
 rect(-w/2-8,-h/2+9,w+16,h-18,'#080d12','#40505a',5);
 rect(-w/2+3,-h/2+5,w+2,h+5,'#05090c',null,7);
 rect(-w/2,-h/2,w,h,gradient(0,-h/2,0,h/2,[[0,'#56636e'],[.12,'#344550'],[.55,'#202d37'],[1,'#101a23']]),'#687986',7);
 rect(-w/2+7,-h/2+7,w-14,h-14,null,'#14212b',5);
 for(const x of [-w/2+8,w/2-8])for(const y of [-h/2+8,h/2-8])screw(x,y);
 rect(-innerW/2,-innerH/2+1,innerW,innerH-7,'#09131d','#7a8993',5);
 ctx.save();ctx.beginPath();ctx.roundRect(-innerW/2+2,-innerH/2+3,innerW-4,innerH-11,4);ctx.clip();
 let s=Math.min(1.35,innerH/73,innerW/100);ctx.scale(s,s);
 for(let x=-70;x<72;x+=12)line(x,-45,x,45,'#15232d',.7);
 for(let y=-40;y<42;y+=12)line(-75,y,75,y,'#15232d',.7);
 switch(n.type){
 case 'sort':{let q=active?(m.grade>=.5?1:-1)*motion*.65:0;ctx.save();ctx.rotate(q);rect(-34,-5,68,10,'#536573','#879ba8',3);if(active)orb(-15+30*p,0,9);ctx.restore();circle(0,0,4,'#819aaa');line(-34,-15,34,-15,'#4b687a',1);break;}
 case 'split':{piston(0,-35,12+motion*15);if(active&&p>.4){orb(-5-24*motion,12,6);orb(5+24*motion,12,6);}else orb(0,12,11);rect(-38,21,76,6,'#51616b','#71818b',2);break;}
 case 'fusion':{ring(0,0,30,a);if(active){orb(-27*(1-p),0,7);orb(27*(1-p),0,7);if(p>.65)orb(0,0,12*p);}else circle(0,0,9,null,'#3c6682');break;}
 case 'melt':{rect(-43,-30,86,58,'#132534','#c58a51',5);for(let i=0;i<6;i++){line(-37+i*14,-29,-37+i*14,26,active?'#bf633e':'#6c513b',3);}rect(-38,5-motion*12,76,22+motion*12,'#15598a','#5cc8ff',3);if(active&&p<.7)orb(0,-9,11*(1-p));for(let i=0;i<5;i++)circle(-29+i*14,12-Math.abs(Math.sin(a+i))*15,2+motion,'#71caef');break;}
 case 'cast':{rect(-32,-8,64,35,'#344956','#8799a4',4);circle(0,10,16,'#0d2436','#6b9db6',2);piston(0,-36,8+motion*13);if(active)orb(0,10,Math.max(3,p*13));break;}
 case 'drill':{rect(-34,16,68,9,'#60727e','#a1b2bf',2);if(active)item(m,0,9,12);rect(-13,-32,26,18,'#465864','#8c9da9',3);let d=-14+motion*16;rect(-4,d,8,16,'#9aaab4','#283e4d',1);for(let i=0;i<5;i++)line(-4,d+i*3,4,d+i*3-2+Math.sin(a*6+i),'#334955',1.3);if(active&&motion>.65)sparks(0,12,t,7);break;}
 case 'edm':{ring(0,0,28,.2);if(active)item(m,0,8,12);piston(0,-35,8+motion*6);if(active&&p>.16&&p<.85){ctx.strokeStyle='#b5f0ff';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(0,-9);for(let i=1;i<=7;i++)ctx.lineTo(i===7?0:(noise(n.id+i,t*13)-.5)*18,-9+i*2.1);ctx.stroke();sparks(0,8,t,6);}break;}
 case 'twist':{rect(-43,-12,23,24,'#556976','#91a2ae',3);rect(20,-12,23,24,'#556976','#91a2ae',3);gear(-30,0,13,a);gear(30,0,13,-a);if(active){item({mass:m.mass,form:'twisted'},0,0,15,motion*1.2);line(-19,0,-11,0,'#56b6f4',3);line(11,0,19,0,'#56b6f4',3);}break;}
 case 'press':{rect(-40,20,80,8,'#465967','#acbbc2',2);piston(0,-34,13+motion*22);if(active){ctx.save();ctx.translate(0,12);ctx.scale(1+motion*.3,1-motion*.7);orb(0,0,13);ctx.restore();}break;}
 case 'laser':{rect(-35,-30,70,12,'#536571','#8396a3',2);let x=-23+p*46;rect(x-5,-26,10,16,'#263a49','#9fb3bd',2);if(active){item(m,0,10,13);line(x,-10,x,14,'#fbb279',2);circle(x,14,3,'#fff2cf');sparks(x,14,t,6,'#f2b270');}break;}
 case 'polish':case 'brush':case 'grind':{gear(-23,0,19,a*(active?2:.2));gear(23,0,19,-a*(active?2:.2));if(active){orb(0,0,9);sparks(0,0,t,5,'#8fb9c8');}break;}
 case 'scan':{rect(-37,-22,74,43,'#132b39','#547b90',4);if(active)item(m,0,0,11);let x=active?-32+p*64:-32;line(x,-21,x,21,'#86e9ff',2);for(let i=0;i<5;i++)line(-30+i*15,-25,-30+i*15,-20,'#7ba1b1',1);break;}
 case 'pump':case 'mix':case 'centrifuge':{ring(0,0,27,a);ctx.save();ctx.rotate(a*(active?2.6:.3));for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);rect(-5,-22,10,21,'#447995','#86acbe',3);}ctx.restore();circle(0,0,6,'#98c3d4','#1c3948');if(active)for(let i=0;i<5;i++){let q=a*2+i*1.256;orb(Math.cos(q)*17,Math.sin(q)*17,3);}break;}
 case 'filter':{rect(-38,-25,76,50,'#183d55','#65879b',4);for(let i=0;i<6;i++)line(-30+i*12,-24,-30+i*12,24,'#7b98a7',2);if(active)for(let i=0;i<5;i++)circle(-30+((p*67+i*14)%65),Math.sin(i*8)*15,3,'#78d8ff');break;}
 case 'chill':case 'cool':{rect(-39,-23,78,50,'#183b54','#588194',5);for(let i=0;i<4;i++){let y=-17+i*12;line(-34,y,34,y,'#3c7898',4);line(-34,y,34,y-1,'#7ba6b9',.7);}if(active){item(m,0,0,11);for(let i=0;i<5;i++)circle(-28+i*14,-8-Math.abs(Math.sin(a+i))*15,3,'#a5def355');}break;}
 case 'magnet':{ring(0,0,28,a);for(let i=0;i<4;i++){let q=i*Math.PI/2;ctx.save();ctx.rotate(q);rect(-11,-29,22,9,'#714a36','#b38862',2);ctx.restore();}if(active){orb(Math.sin(a)*7,Math.cos(a)*5,12);circle(0,0,21,null,'#4ba9db88');}break;}
 case 'anneal':{rect(-40,-23,80,46,'#362b28','#a37b5e',4);for(let i=0;i<7;i++)line(-35+i*11,-20,-35+i*11,20,active?'#c07847':'#665347',3);if(active)orb(0,0,11);break;}
 case 'reform':{ring(0,0,29,a);ring(0,0,20,-a*1.5);if(active)orb(0,0,6+p*7);break;}
 }
 ctx.restore();
 // Status strip and small analog diagnostic.
 const fy=h/2-11;rect(-w/2+14,fy-3,w-28,5,'#111b24',null,1);rect(-w/2+14,fy-3,(w-28)*p,5,active?'#5ebfe9':'#20323e',null,1);
 text(n.name,-w/2+17,-h/2+13,10,'#deebf1','left',700);
 text(String(n.id+1).padStart(2,'0'),w/2-13,-h/2+13,9,'#a1b0bc','right');
 circle(w/2-10,h/2-9,2.7,active?'#77e2b6':'#445966');if(active)circle(w/2-10,h/2-9,5,'rgba(101,224,198,'+(.14*pulse)+')');
 // Queue lamps indicate actual waiting material.
 for(let i=0;i<Math.min(5,n.queue.length);i++)circle(-w/2+20+i*8,h/2-19,2.4,'#37aaff');
 text(n.jp,0,h/2+11,11,'#91a8bb','center');
 ctx.restore();
}
function reset(){seed=(Math.random()*4294967296)>>>0;sim=new Factory(seed);makeFloor();zoom=1;panX=panY=0;lastStats=0;updateStats();}
function updateStats(){if(!sim)return;$('machines').textContent=sim.nodes.length;$('processed').textContent=sim.processed;$('mass').textContent=sim.mass().toFixed(1);$('active').textContent=sim.nodes.filter(n=>n.job).length+'/'+sim.nodes.length;$('status').textContent=paused?'Ⅱ PAUSED':'● ONLINE';}
function fit(){zoom=1;panX=panY=0;}
function zoomAt(mult,x=width/2,y=height/2){const z=clamp(zoom*mult,1,4);const ratio=z/zoom;panX=(panX+width/2-x)*ratio+x-width/2;panY=(panY+height/2-y)*ratio+y-height/2;zoom=z;if(z===1)fit();}
function immersion(on){document.body.classList.toggle('immersive',on);resizePlant();}
function fullscreenToggle(){if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>immersion(true));}
function togglePause(){paused=!paused;$('pause').textContent=paused?'再開':'一時停止';$('pause').setAttribute('aria-pressed',String(paused));updateStats();}
function resizePlant(){if(typeof resizeCanvas==='function'&&ctx){resizeCanvas(Math.max(1,$('plant').clientWidth),Math.max(1,$('plant').clientHeight));}}
root.setup=function(){
 const canvas=createCanvas($('plant').clientWidth,$('plant').clientHeight);canvas.parent('plant');pixelDensity(1);frameRate(60);ctx=drawingContext;ballSprite=sprite();sim=new Factory(seed);makeFloor();
 // This is an explicitly animated artwork: start running even if reduced-motion is set.
 // Pause remains available immediately via the button and Space.
 paused=false;
 $('pause').onclick=togglePause;$('speed').onchange=e=>speed=Number(e.target.value);$('regen').onclick=reset;$('minus').onclick=()=>zoomAt(1/1.3);$('plus').onclick=()=>zoomAt(1.3);$('fit').onclick=fit;$('view').onclick=()=>immersion(true);$('exit').onclick=()=>immersion(false);$('full').onclick=fullscreenToggle;
 document.addEventListener('fullscreenchange',()=>{$('full').textContent=document.fullscreenElement?'全画面終了':'全画面';resizePlant();});
 const el=$('plant');el.addEventListener('wheel',e=>{e.preventDefault();let r=el.getBoundingClientRect();zoomAt(Math.exp(-e.deltaY*.001),e.clientX-r.left,e.clientY-r.top);},{passive:false});
 el.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,panX,panY];el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(drag&&zoom>1){panX=drag[2]+e.clientX-drag[0];panY=drag[3]+e.clientY-drag[1];}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,()=>drag=null);
 document.addEventListener('keydown',e=>{if(/INPUT|SELECT|BUTTON/.test(e.target.tagName)&&e.key!=='Escape')return;switch(e.key.toLowerCase()){case ' ':e.preventDefault();togglePause();break;case 'r':reset();break;case 'h':immersion(!document.body.classList.contains('immersive'));break;case 'escape':immersion(false);break;case 'f':fullscreenToggle();break;}});
 root.AZURE={get factory(){return sim;},regenerate:reset,stats:()=>({seed:sim.seed,mass:sim.mass(),processed:sim.processed,cycles:sim.cycles,machines:sim.nodes.length})};updateStats();
};
root.windowResized=resizePlant;
root.draw=function(){
 if(!sim)return;
 if(!paused){let dt=Math.min(deltaTime/1000,.20)*speed;while(dt>0){const step=Math.min(dt,.025);sim.step(step);dt-=step;}}
 scaleFit=Math.min(width/W,height/H);let s=scaleFit*zoom;
 // Prevent the zoomed world from being dragged completely offscreen.
 panX=clamp(panX,-Math.max(0,(W*s-width)/2),Math.max(0,(W*s-width)/2));panY=clamp(panY,-Math.max(0,(H*s-height)/2),Math.max(0,(H*s-height)/2));
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#090f15';ctx.fillRect(0,0,width,height);ctx.translate(width/2+panX,height/2+panY);ctx.scale(s,s);ctx.translate(-W/2,-H/2);ctx.drawImage(floor,0,0);tracks(sim.time);for(const n of sim.nodes)machine(n,sim.time);ctx.restore();
 if(frameCount-lastStats>=15){updateStats();lastStats=frameCount;}
};
})(typeof window!=='undefined'?window:globalThis);

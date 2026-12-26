const assert=require('node:assert/strict');
const {Factory,point,TYPES}=require('../docs/azure-loop/factory.js');
for(const seed of [1,42,2026,0xffffffff]){
 const f=new Factory(seed),mass=f.mass();
 const old=f.packets.map(p=>[p,p.d]);f.step(.1);assert.ok(old.some(([p,d])=>p.d>d),'packets move immediately');
 assert.equal(f.nodes.length,56);
 assert.equal(TYPES.length,56);
 assert.ok(f.edges.length===64);
 for(const e of f.edges){assert.ok(e.length>0);assert.deepEqual(point(e,0).slice(0,2),e.pts[0]);const end=point(e,e.length);assert.ok(Math.hypot(end[0]-e.pts.at(-1)[0],end[1]-e.pts.at(-1)[1])<1e-7);}
 for(let i=0;i<24000;i++){f.step(.05);if(i%100===0){assert.ok(Math.abs(f.mass()-mass)<1e-8,'mass conserved');for(const p of f.packets){assert.equal(p.m.form==='liquid',p.e.kind==='pipe','phase matches carrier');} }}
 assert.ok(f.cycles>10,'closed loop cycles');
 assert.ok(f.nodes.every(n=>n.done>0),'every machine processes material');
 assert.ok([2,4,30,32].every(id=>f.nodes[id].done>10));
 assert.ok(f.nodes[23].out.some(e=>e.to===28)&&f.nodes[51].out.some(e=>e.to===0),'interconnected banks');
 assert.ok(f.nodes.every(n=>n.queue.length<50),'queues bounded');
}
console.log('AZURE: 4 seeds, 20 minutes each; mass, phase, processing and cycle tests passed');


// Layout and routing regression: random seeds, isolated machines, orthogonal paths,
// upward/downward movement, distinct dimensions and actual grade-separated crossings.
const signatures=new Set();
let maxAttempt=0;
for(let i=0;i<150;i++){
 const f=new Factory(42+i*173596);
 const sig=f.nodes.map(n=>[n.x,n.y,n.w,n.h].join(':')).join('|');
 assert.ok(!signatures.has(sig),'unique placement per seed');signatures.add(sig);
 assert.ok(new Set(f.nodes.map(n=>n.w)).size>12,'varied machine sizes');
 assert.ok(f.crossings.length>0,'real elevated crossings');
 assert.ok(f.edges.filter(e=>f.nodes[e.to].y<f.nodes[e.from].y-40).length>=5,'upward routes');
 assert.ok(f.edges.filter(e=>f.nodes[e.to].y>f.nodes[e.from].y+40).length>=5,'downward routes');
 maxAttempt=Math.max(maxAttempt,f.layoutAttempts);
 for(const [i,n] of f.nodes.entries()){
  for(const m of f.nodes.slice(0,i))assert.ok(Math.abs(n.x-m.x)>=(n.w+m.w)/2+39||Math.abs(n.y-m.y)>=(n.h+m.h)/2+39,'separated machine casings');
 }
 const segments=[];
 for(const e of f.edges){
  for(let k=0;k<e.pts.length-1;k++){
   const [x,y]=e.pts[k],[X,Y]=e.pts[k+1];assert.ok(x===X||y===Y,'orthogonal route');
   for(const n of f.nodes){
    if(n.id===e.from||n.id===e.to)continue;
    const l=n.x-n.w/2-9,r=n.x+n.w/2+9,t=n.y-n.h/2-9,b=n.y+n.h/2+9;
    assert.ok(!(Math.max(x,X)>l&&Math.min(x,X)<r&&Math.max(y,Y)>t&&Math.min(y,Y)<b),'avoid unrelated machine casing');
   }
   for(const s of segments){
    if(s.e===e)continue;
    // Collinear overlap may only exist inside a shared endpoint casing.
    const same=(x===X&&s.x===s.X&&x===s.x)||(y===Y&&s.y===s.Y&&y===s.y);
    if(!same)continue;
    const v=x===X, l=Math.max(Math.min(v?y:x,v?Y:X),Math.min(v?s.y:s.x,v?s.Y:s.X)),r=Math.min(Math.max(v?y:x,v?Y:X),Math.max(v?s.y:s.x,v?s.Y:s.X));
    assert.ok(r<=l,'carriers do not share a lane');
   }
   segments.push({e,x,y,X,Y});
  }
 }
}
console.log('AZURE: 150 unique maze layouts, size diversity, crossings, bidirectional routing, clearance and lane separation passed; max attempts:',maxAttempt);

const assert=require('node:assert/strict');
const {PALETTE,mix,trajectory,Colony}=require('../docs/chroma-osmosis/osmosis.js');
assert.equal(PALETTE.length,8);
assert.equal(new Set(PALETTE).size,8);
for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(const r of [0,.99]){
  const c=mix(a,b,()=>r);
  assert(Number.isInteger(c)&&c>=0&&c<8);
  if(a===b)assert.equal(c,a);
}
assert.equal(mix(0,2),1);assert.equal(mix(7,1),0);
assert.equal(mix(0,4,()=>0),6);assert.equal(mix(0,4,()=>.99),2);
for(const dx of [-1,1])for(const dy of [-1,1])for(const side of [-1,1]){
  const a={x:3,y:3},b={x:3+dx,y:3+dy};
  for(const [t,q] of [[0,a],[1,b]]){
    const p=trajectory(a,b,side,2.2,t);assert(Math.hypot(p.x-q.x,p.y-q.y)<1e-9);
  }
  const p=trajectory(a,b,side,2.2,.5);assert(Math.hypot(p.x-(a.x+b.x)/2,p.y-(a.y+b.y)/2)>.2);
}
let seed=123;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;
const w=new Colony(16,9,rng);w.mutation=false;
assert.equal(w.neighbors(w.nodes[0]).length,1);assert.equal(w.neighbors(w.nodes[17]).length,4);
for(let i=0;i<3600;i++){
  w.step(1/30);
  for(const d of w.drops){
    assert.equal(Math.abs(d.a.x-d.b.x),1);assert.equal(Math.abs(d.a.y-d.b.y),1);
    assert(d.color>=0&&d.color<8);
  }
}
let s=w.stats();assert(s.arrivals>100);assert.equal(s.mutations,0);assert.equal(s.counts.reduce((a,b)=>a+b),144);
w.mutation=true;for(let i=0;i<3600;i++)w.step(1/30);
s=w.stats();assert(s.mutations>0);assert(s.arrivals>1000);
const single=new Colony(2,2,()=>.75);single.mutation=false;
single.nodes.forEach(n=>n.next=Infinity);
single.nodes[0].color=0;single.nodes[3].color=2;single.launch(single.nodes[0]);single.nodes[0].next=Infinity;
single.step(3);assert.equal(single.nodes[3].color,1);assert.equal(single.nodes[0].color,0);assert.equal(single.arrivals,1);
console.log('CHROMA model: palette, circular mixing, arc endpoints, diagonal geometry, arrivals, mutation and long run passed.');

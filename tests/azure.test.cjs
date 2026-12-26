const assert=require('node:assert/strict');
const {Factory,point,TYPES}=require('../docs/azure-loop/factory.js');
for(const seed of [1,42,2026,0xffffffff]){
 const f=new Factory(seed),mass=f.mass();
 assert.equal(f.nodes.length,28);
 assert.equal(TYPES.length,28);
 assert.ok(f.edges.length>28);
 for(const e of f.edges){assert.ok(e.length>0);assert.deepEqual(point(e,0).slice(0,2),e.pts[0]);const end=point(e,e.length);assert.ok(Math.hypot(end[0]-e.pts.at(-1)[0],end[1]-e.pts.at(-1)[1])<1e-7);}
 for(let i=0;i<24000;i++){f.step(.05);if(i%100===0){assert.ok(Math.abs(f.mass()-mass)<1e-8,'mass conserved');for(const p of f.packets){assert.equal(p.m.form==='liquid',p.e.kind==='pipe','phase matches carrier');} }}
 assert.ok(f.cycles>10,'closed loop cycles');
 assert.ok(f.nodes.every(n=>n.done>0),'every machine processes material');
 assert.ok(f.nodes[2].done>10&&f.nodes[4].done>10);
 assert.ok(f.nodes.every(n=>n.queue.length<50),'queues bounded');
}
console.log('AZURE: 4 seeds, 20 minutes each; mass, phase, processing and cycle tests passed');

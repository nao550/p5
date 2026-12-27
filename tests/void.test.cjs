const assert=require('node:assert/strict');
const {Assembly,partition,aperture,visible,area,THEMES}=require('../docs/void-assembly/assembly.js');
assert.deepEqual(Object.keys(THEMES),['MONOLITH','CYBER','CHROMATIC']);
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
for(let seed=0;seed<12;seed++){
  const s=new Assembly(seed);
  assert(s.hole()>.25&&s.hole()<.36,'initial aperture');
  for(let i=0;i<s.tiles.length;i++)for(let j=i+1;j<s.tiles.length;j++)assert(overlap(s.tiles[i],s.tiles[j])<1e-9,'no overlapping destinations');
  let count=0,inRange=0,total=0;
  for(let i=0;i<18000;i++){
    s.step(1/30);
    if(i>300){const h=s.hole();count++;total+=h;if(h>=.30&&h<=.35)inRange++;
      assert(!s.tiles.some(t=>t.state==='waiting'&&Math.max(Math.abs(t.x),Math.abs(t.y),Math.abs(t.x+t.w),Math.abs(t.y+t.h))*s.zoom>.5),'waiting tiles stay away from the viewport edge');}
    assert(s.tiles.length<250,'bounded tile count');
    assert(Number.isFinite(s.zoom)&&s.zoom<=4,'bounded scale');
  }
  assert(s.assembled>3500&&s.level>100,'continuous assembly');
  assert(inRange/count>.94,'feedback keeps aperture near target most of the time');
  assert(total/count>.30&&total/count<.35,'mean aperture target');
}
const a=new Assembly(42),b=new Assembly(42);
for(let i=0;i<600;i++){a.step(1/60);b.step(1/60);}
assert.deepEqual(a.stats(),b.stats(),'seed determinism');
console.log('VOID ASSEMBLY: geometry, 12 × 10-minute simulations, feedback, bounded state, deterministic regeneration OK');

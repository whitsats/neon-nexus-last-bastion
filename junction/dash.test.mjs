import assert from 'node:assert/strict';
import { defaults } from './kit.js';
import { start, tick, cast, action, nextWave, pause, offers, choose } from './battle.js';
import { dash, dashInfo, canPerfect } from './mobility.js';
import { awardExperience } from './core/level-up.js';

function field(id=null,extra={}) {
  const p={...defaults(),...extra};
  if(id==='n01-r2') p.campaign.cleared=['n01-r1'];
  const s=start(p,42,id?{levelId:id}:null);
  s.reload=s.nextPack=12;
  return s;
}
function run(s,n,input) { for(let i=0;i<n;i++) tick(s,input); }
function incoming(left=15,id=null,extra) {
  const s=field(id,extra);
  run(s,120-left);
  assert.equal(s.zones[0].frames,left);
  return s;
}
for(const dir of [-1,1]) {
  const s=field(); s.rt.energy=0;
  assert.equal(dash(s,0),false);
  assert.equal(dash(s,2),false);
  assert.ok(dash(s,dir)); assert.equal(s.rt.energy,0);
  assert.equal(dash(s,-dir),false);
  run(s,8,{axis:-dir,pointerX:180-dir*100});
  assert.equal(s.x,180+dir*96,'the full move is locked to the original direction');
  assert.equal(s.dashes,1); assert.equal(s.casts,0); assert.equal(s.link,0);
  tick(s,{axis:-dir}); assert.ok(Math.abs(s.x-180)<96);
  run(s,134); assert.equal(dash(s,-dir),false);
  tick(s); assert.ok(dash(s,-dir)); assert.equal(s.perfects,0);
  const edge=field(); edge.x=180+dir*125;
  assert.ok(dash(edge,dir)); run(edge,144);
  assert.equal(edge.x,180+dir*154);
  assert.ok(dashInfo(edge,dir).reason);
  edge.x-=dir*23; assert.equal(dash(edge,dir),false);
  assert.ok(dash(edge,-dir),'no spending on a blocked dash');
}
for(const id of [null,'n01-r1']) {
  const hit=incoming(1,id,{owned:['fuse']});
  assert.equal(action(hit,'guard').cue,'挡锁定弹');
  tick(hit); assert.equal(hit.rt.hp,116); assert.equal(hit.lockLoss,4);
  assert.equal(hit.leakLoss,0); assert.equal(hit.fuse,true);
  const walk=incoming(30,id); run(walk,30,{axis:1});
  assert.equal(walk.rt.hp,120); assert.equal(walk.perfects,0);
  const early=incoming(16,id);
  assert.ok(!canPerfect(early,early.zones[0]));
  dash(early,-1); run(early,16); assert.equal(early.perfects,0);
  assert.equal(early.rt.hp,120); assert.equal(early.charge,3);
  for(const frames of [15,1]) {
    const s=incoming(frames,id);
    assert.ok(canPerfect(s,s.zones[0])); assert.ok(dashInfo(s,1).perfect);
    const combat=s.rng.combat.snapshot();
    assert.ok(dash(s,1)); assert.equal(s.perfects,0);
    run(s,frames);
    assert.equal(s.rt.hp,120); assert.equal(s.perfects,1);
    assert.equal(s.rush,1.5); assert.equal(s.charge,4); assert.equal(s.link,0);
    assert.deepEqual(s.rng.combat.snapshot(),combat);
    assert.equal(s.zones.length,0);
  }
}
const overlap=incoming(); overlap.zones.push({...overlap.zones[0],frames:10});
overlap.rush=3; dash(overlap,-1); run(overlap,15);
assert.equal(overlap.perfects,1); assert.equal(overlap.charge,4); assert.ok(overlap.rush>2.7);
const capped=incoming(2,null,{owned:['magnet']}); capped.charge=5;
dash(capped,1); run(capped,2); assert.equal(capped.charge,5);
const guard=incoming(8); cast(guard,'guard'); assert.ok(!dashInfo(guard,-1).perfect);
dash(guard,1); run(guard,8); assert.equal(guard.perfects,0); assert.equal(guard.rt.hp,120);
const outside=incoming(8); outside.x=84; dash(outside,1); run(outside,8);
assert.equal(outside.perfects,0); assert.equal(outside.rt.hp,116,'dashing INTO a circle is not immunity');
const rim=incoming(); rim.x+=32; assert.ok(canPerfect(rim,rim.zones[0]));
rim.x+=.01; assert.ok(!canPerfect(rim,rim.zones[0]));
const fatal=incoming(1); fatal.rt.hp=4; fatal.zones.push({...fatal.zones[0]});
tick(fatal); assert.equal(fatal.result,'defeat'); assert.equal(fatal.lockLoss,4);
assert.equal(dash(fatal,-1),false);
const leak=incoming(1); leak.enemies[0].y=410.99;
leak.rt.energy=0; // Isolate the dash: neither guard nor burst can intercept.
dash(leak,-1); tick(leak); assert.equal(leak.perfects,1); assert.equal(leak.leaks,1);
assert.equal(leak.leakLoss,9); assert.equal(leak.blocked,0);

const electric=field('n01-r2'); electric.reload=0;
for(let i=0;i<100 && !electric.zones.length;i++) tick(electric);
assert.equal(electric.zones[0].frames,54);
run(electric,39); assert.equal(electric.zones.length,1,'no extra lock-on in 02');
assert.equal(action(electric,'guard').cue,'挡下静电');
dash(electric,1); run(electric,15);
assert.equal(electric.campaign.staticLoss,0); assert.equal(electric.campaign.dodged,1);
assert.equal(electric.perfects,1); assert.equal(electric.charge,6);

const paused=incoming(); pause(paused); assert.equal(dash(paused,-1),false); pause(paused);
dash(paused,1); tick(paused); pause(paused);
const snapshot=JSON.stringify(paused); run(paused,60); assert.equal(JSON.stringify(paused),snapshot);
pause(paused); paused.rt=awardExperience(paused.rt,7).runtime;
const frozen=JSON.stringify(paused); run(paused,60); assert.equal(JSON.stringify(paused),frozen);
choose(paused,offers(paused)[0]); run(paused,14); assert.equal(paused.perfects,1);
paused.rt.mode='WAVE_BREAK'; nextWave(paused);
assert.equal(paused.zones.length,0); assert.equal(paused.rush,0); assert.equal(paused.perfects,1);
assert.equal(dash(paused,1),false); const x=paused.x; tick(paused); assert.equal(paused.x,x);
const ended=incoming(1,'n01-r1'); ended.sent=ended.plan.length; ended.enemies=[];
assert.ok(dash(ended,1)); tick(ended); assert.equal(ended.rt.mode,'WAVE_BREAK');
nextWave(ended); const stop=ended.x; run(ended,8); assert.equal(ended.x,stop,'no leftover movement');
console.log('PASS: dash input, timing, lock-on, static, overlap, skill isolation, pause, upgrade and wave boundaries');

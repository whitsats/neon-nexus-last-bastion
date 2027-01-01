import assert from 'node:assert/strict';
import { start, cast, tick, pause, action, offers, choose, nextWave } from './battle.js';
import { defaults, SHOTS } from './kit.js';
import { awardExperience } from './core/level-up.js';

const enemy=(id,x,y=200,hp=60)=>({id,x,y,hp,maxHp:hp,type:'parse-mite',speed:0});
function field(extra={}) {
  const s=start({...defaults(),...extra},42);
  s.enemies=[]; s.reload=s.nextPack=10;
  // These fixtures isolate a specific cast / projectile from automatic help.
  s.autoDelay=600;
  return s;
}
function run(s,n) { for(let i=0;i<n;i++) tick(s); }
const s=field();
assert.ok(action(s,'support'),'support has a HUD action');
assert.equal(cast(s,'support'),false);
s.charge=s.capacity;
s.enemies=[enemy(10,52),{...enemy(11,180),fake:true}];
assert.equal(cast(s,'support'),false,'no spending on empty rails or decoys');
s.enemies.push({...enemy(12,116),plates:5},enemy(13,244,65));
pause(s); assert.equal(cast(s,'support'),false); pause(s);
assert.equal(s.charge,s.capacity);
assert.equal(action(s,'support').targets,2);
assert.ok(cast(s,'support'));
assert.equal(s.rt.energy,100); assert.equal(s.charge,0);
assert.equal(cast(s,'support'),false);
s.x=52;
run(s,45);
assert.equal(s.supportKills,2,'the car stays on its original track and strips plates');
assert.equal(s.charge,0,'support cannot recharge itself');
assert.deepEqual(s.enemies.filter(e=>!e.fake).map(e=>e.id),[10]);
s.enemies=[enemy(20,52,320,1)]; s.reload=0; run(s,20);
assert.equal(s.charge,1);
s.rt.mode='WAVE_BREAK'; nextWave(s); assert.equal(s.charge,1);
const insured=field({owned:['fuse','magnet']});
assert.equal(insured.capacity,field().capacity-1);
insured.enemies=[{...enemy(100,52,410),speed:100}];tick(insured);
assert.equal(insured.rt.hp,120);assert.equal(insured.fuse,false);

for(const waveEnds of [true,false]) {
  const miss=field(); miss.charge=miss.capacity; miss.rt.hp=50;
  miss.ranks={repair:1,spark:1}; miss.enemies=[enemy(1,180)];
  assert.ok(cast(miss,'support'));
  miss.enemies=waveEnds?[]:[enemy(2,52)];
  if(waveEnds) { miss.flanks=[]; miss.sent=miss.plan.length; }
  run(miss,42);
  assert.equal(miss.charge,miss.capacity,'refund even if the last enemy died before impact');
  assert.equal(miss.rt.hp,50,'a refunded train cannot grant repairs');
  if(!waveEnds) assert.equal(miss.enemies[0].hp,60,'no free splash');
}

const pair=()=>[{...enemy(30,180,270,25),sourceId:31},{...enemy(31,308,80,20),beacon:true}];
const shield=field({skills:['rush','frost']});shield.enemies=pair();shield.reload=0;
run(shield,18);assert.equal(shield.enemies[0].hp,25,'shield stops routine fire');
shield.x=308;run(shield,45);assert.equal(shield.enemies.length,1);
shield.x=180;run(shield,41);assert.equal(shield.kills,2,'breaking the source frees the escort');
const frozen=field({skills:['rush','frost']}); frozen.enemies=pair();frozen.reload=0;
assert.ok(cast(frozen,'frost'));run(frozen,20);assert.equal(frozen.kills,1);
const pierce=field();pierce.enemies=pair();pierce.charge=pierce.capacity;
cast(pierce,'support');run(pierce,30);assert.equal(pierce.supportKills,1);
const orange=field({crew:2,talents:{2:['switch-buffer','switch-calibration']}});
orange.enemies=pair();assert.ok(cast(orange,'protocol'));assert.equal(orange.enemies[0].y,130);
assert.ok(orange.guard>0);run(orange,38);assert.equal(orange.supportKills,1);

for(const shot of Object.keys(SHOTS)) {
  const g=field({shot,skills:['rush','guard']});
  g.rt=awardExperience(g.rt,16).runtime;
  assert.ok(choose(g,offers(g)[0]));assert.equal(g.evolved,false);
  const chip=offers(g)[1];assert.ok(choose(g,chip));assert.equal(g.evolved,true);
  g.enemies=[enemy(51,180,310,600),enemy(52,180,120,600),enemy(53,308,200,600)];
  g.reload=0;tick(g);
  assert.equal(g.pulses,1);
  if(shot==='rail') assert.ok(g.enemies[1].hp<600 && g.enemies[2].hp===600);
  if(shot==='bounce') assert.ok(g.enemies.every(e=>e.hp<600));
  if(shot==='fan') assert.equal(g.bullets.filter(b=>b.drone).length,3);
  run(g,33);assert.equal(g.pulses,1,'pellets and hits do not count as new volleys');
  assert.ok(cast(g,chip.source));g.reload=0;tick(g);assert.equal(g.pulses,2);
  for(let i=0;i<3;i++){g.reload=0;tick(g);}
  assert.equal(g.pulses,3,'every third volley');
  g.rt.mode='WAVE_BREAK';nextWave(g);assert.ok(g.evolved);
  assert.equal(field({shot}).evolved,false);
}
console.log('PASS: manual trains, insurance, targeting, cover, three evolutions and paired recasts');

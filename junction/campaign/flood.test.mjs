import assert from 'node:assert/strict';
import { defaults, SHOTS } from '../kit.js';
import { start, tick, cast, pause, nextWave, choose, offers, lockWidth } from '../battle.js';
import { dash } from '../mobility.js';
import { STAGES } from './progression.js';
import { LIMIT } from '../mission.js';

const nine='n02-r3',ten='n02-r4';
function play(levelId,{stamp='boots',mastered=[],practice='grown',seed=42,...options}={}) {
  const p={...defaults(),...options};
  p.campaign.cleared=STAGES.map(l=>l.id);
  p.campaign.equipped=stamp?[stamp]:[];p.campaign.mastered=mastered;
  return start(p,seed,{levelId,practice});
}
function isolate(s) {
  s.nextPack=60;s.autoDelay=3600;s.reload=60;
  return s;
}
const run=(s,n,input)=>{for(let i=0;i<n;i++) tick(s,input);};
const hit=(s,e)=>s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,amount:200,life:1,volley:{},hit:[]});
const flood=isolate(play(nine,{practice:'base'})),c=flood.campaign;
assert.ok(c.pins && c.rot && c.ambush && !c.tide);
assert.ok(c.level.modifiers.includes('memory-leak'));
assert.equal(c.total,22);assert.equal(c.mud.x,116);assert.equal(c.mud.radius,56);
assert.ok(flood.enemies[0].pin);assert.equal(flood.enemies[0].returnX,360-flood.enemies[0].x);
hit(flood,flood.enemies[0]);tick(flood);
assert.equal(c.returns,1);assert.ok(flood.trains[0].rescue && !flood.trains[0].paid);
assert.equal(flood.charge,4);assert.equal(flood.zones.length,0);
run(flood,598);assert.equal(c.mud.radius,56);assert.equal(c.slowFrames,0);
pause(flood);const still=JSON.stringify(flood);run(flood,80);assert.equal(JSON.stringify(flood),still);pause(flood);
tick(flood);assert.equal(c.expansions,1);assert.equal(c.slowFrames,1,'new bank reaches the centre at 10 seconds');
assert.ok(Math.abs(c.mud.radius-64.4)<1e-8);
flood.rt.mode='WAVE_BREAK';nextWave(flood);isolate(flood);flood.enemies=[];
assert.equal(c.expansions,1);assert.ok(c.mud.radius>64);
run(flood,599);assert.equal(c.expansions,1);tick(flood);assert.equal(c.expansions,2);
assert.ok(Math.abs(c.mud.radius-72.8)<1e-8);
flood.x=308;const prior=c.slowFrames;run(flood,600);
assert.equal(c.slowFrames,prior);assert.equal(c.expansions,2);assert.equal(flood.rt.hp,120);
flood.sent=flood.plan.length;tick(flood);assert.equal(flood.rt.mode,'WAVE_BREAK','terrain does not hold a wave open');

// One use per entry, not per frame. A second charge cannot fire just by
// standing in the field until the timer ends, or while already in a pool.
const enter=s=>{s.x=116;tick(s);},leave=s=>{s.x=308;tick(s);};
const pair=isolate(play(nine,{mastered:['boots','afterglow']}));pair.enemies=[];
assert.ok(!pair.campaign.refined && !pair.campaign.afterglow);
enter(pair);run(pair,119);assert.equal(pair.campaign.bootUses,1);assert.equal(pair.campaign.slowFrames,0);
tick(pair);assert.equal(pair.campaign.slowFrames,1);
leave(pair);run(pair,177);enter(pair);assert.equal(pair.waveFrame,300);assert.equal(pair.campaign.bootUses,1);
run(pair,5);assert.equal(pair.campaign.bootUses,1);leave(pair);enter(pair);assert.equal(pair.campaign.bootUses,2);
leave(pair);run(pair,300);enter(pair);assert.equal(pair.campaign.bootUses,2);
pair.rt.mode='WAVE_BREAK';nextWave(pair);enter(pair);assert.equal(pair.campaign.bootUses,3);
assert.deepEqual(pair.campaign.bootWaves,[2,1,0],'restore charges without merging the previous wave');
for(const [opts,expected] of [[{mastered:['boots']},2],[{mastered:['afterglow']},1],
  [{stamp:'afterglow',mastered:['boots']},0],[{practice:'base',mastered:['boots']},0]]) {
  const s=isolate(play(nine,opts));s.enemies=[];
  enter(s);leave(s);run(s,298);enter(s);
  assert.equal(s.waveFrame,301);assert.equal(s.campaign.bootUses,expected);
  assert.deepEqual(s.campaign.bootWaves,[expected,0,0]);
  assert.ok(!s.campaign.refined);
  assert.ok(dash(s,1));run(s,8);assert.equal(s.x,212);
}

const sack=()=>isolate(play(ten,{practice:'base'}));
for(const [stamp,practice,mastered,duration] of [['afterglow','grown',[],240],['afterglow','grown',['afterglow'],240],
  ['afterglow','base',['afterglow'],0],['boots','grown',['afterglow'],0]]) {
  const s=isolate(play(ten,{stamp,practice,mastered}));
  assert.equal(s.campaign.relayFrom,null,'drifting alone is not a signal');
  hit(s,s.enemies[0]);tick(s);
  assert.equal(lockWidth(s),84,'a stationary pilot cannot light the track');
  s.x=243;tick(s);assert.equal(lockWidth(s),84);
  s.x=244;tick(s);assert.equal(lockWidth(s),duration?145:84);
  assert.equal(s.scan,0);assert.equal(s.rush,0);
  if(duration) {
    s.x=116;
    run(s,duration-1);assert.equal(lockWidth(s),145);
    tick(s);assert.equal(lockWidth(s),84);
    assert.equal(s.campaign.relays,1,'one crossing per spill, even after moving back');
  }
}
const outlet=isolate(play(nine,{stamp:'afterglow'}));
assert.equal(outlet.campaign.relayFrom,180);outlet.x=116;tick(outlet);
assert.equal(outlet.campaign.relays,1);assert.equal(outlet.campaign.slowFrames,1);
const missedSac=isolate(play(ten,{stamp:'afterglow'}));missedSac.enemies[0].y=411;tick(missedSac);
assert.equal(missedSac.campaign.relayFrom,null,'a leak never lights the track');
const early=sack(),bag=early.enemies[0];assert.equal(early.campaign.total,28);
assert.ok(early.campaign.rot && early.campaign.ambush && !early.campaign.pins);
assert.ok(early.campaign.level.modifiers.includes('stale-buffer'));
assert.ok(bag.sac && !bag.buried && bag.x===180);assert.equal(early.enemies.length,1);
assert.ok(early.plan.at(-2).swapped);assert.equal(early.campaign.spills.length,0);
hit(early,bag);hit(early,bag);tick(early);
assert.equal(early.kills,1);assert.equal(early.xpBank,2);assert.equal(early.campaign.bursts,1);
assert.equal(early.campaign.spills.length,1);assert.equal(early.campaign.spills[0].x,180);
run(early,240);assert.equal(early.campaign.slowFrames,240);assert.equal(early.rt.hp,120);
tick(early);assert.equal(early.campaign.spills.length,0);
const edge=sack(),drifter=edge.enemies[0];edge.frost=1;run(edge,59);assert.equal(drifter.x,180);
run(edge,130);assert.equal(Math.abs(drifter.x-180),128);
edge.charge=6;edge.x=drifter.x;assert.ok(cast(edge,'support'));run(edge,30);
assert.equal(edge.campaign.bursts,1);assert.equal(edge.campaign.spills[0].x,drifter.x);
const leak=sack();leak.enemies[0].y=411;tick(leak);
assert.equal(leak.leaks,1);assert.equal(leak.campaign.bursts,0);assert.equal(leak.campaign.spills.length,0);
// Two overlapping spills keep their own clocks but never stack slowdown.
// Separate them vertically so one rail hit cannot burst both at once.
const overlap=sack(),firstSac=overlap.enemies[0],secondSac={...firstSac,id:2,y:168};
overlap.enemies.push(secondSac);hit(overlap,firstSac);tick(overlap);
assert.equal(overlap.kills,1);assert.ok(secondSac.hp>0);
run(overlap,12);hit(overlap,secondSac);tick(overlap);
assert.deepEqual(overlap.campaign.spills.map(m=>m.until),[241,254]);
const beforeSlow=overlap.campaign.slowFrames;
tick(overlap,{axis:1});assert.equal(overlap.campaign.slowFrames,beforeSlow+1);
assert.ok(Math.abs(overlap.x-180-235*.65/60)<1e-8);
run(overlap,227);assert.equal(overlap.campaign.spills.length,1);
run(overlap,13);assert.equal(overlap.campaign.spills.length,0);
for(const delay of [359,360]) {
  const s=sack(),e=s.enemies[0];e.speed=0;
  const other={id:2,x:52,y:150,hp:14,speed:0};s.enemies.push(other);
  hit(s,other);tick(s);s.primer=2;run(s,delay-1);hit(s,e);tick(s);
  assert.equal(s.primer,2);assert.equal(s.charge,5);
  assert.equal(s.campaign.spills[0].until-s.waveFrame,delay===359?120:240);
  assert.equal(s.campaign.drained,Number(delay===359));
  s.rt.mode='WAVE_BREAK';nextWave(s);assert.equal(s.campaign.spills.length,0);
}

for(const levelId of [nine,ten]) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(id=>id!==shot)]) for(let seed=0;seed<8;seed++) {
    const s=play(levelId,{shot,secondary,seed,practice:'base'});
    let sacs=0;
    for(let i=0;i<7210 && !s.result;i++) {
      if(s.rt.mode==='LEVEL_UP') { assert.ok(s.refit);choose(s,offers(s)[s.rt.offerId===2?0:1]); }
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        if(!s.waveFrame) sacs+=s.plan.filter(e=>e.sac).length;
        s.protocols=0;
        const lead=[...s.enemies].sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        assert.ok(s.enemies.length<=LIMIT && s.zones.length+s.enemies.filter(e=>e.pin || e.sac && e.x!==e.bank).length<=2);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} seed ${seed}`);
    assert.ok(s.evolved && !s.protocolCasts && !s.campaign.hits && !s.launches && !s.dashes);
    assert.equal(s.kills+s.leaks+s.blocked,s.campaign.total);
    if(levelId===nine) assert.ok(s.campaign.returns && s.campaign.expansions===2);
    else {assert.equal(sacs,6);assert.ok(s.campaign.bursts>0);}
  }
}
console.log('PASS: timed flood, rescue, boots re-entry, drifting sacs, drain expiry and 144 unassisted clears');

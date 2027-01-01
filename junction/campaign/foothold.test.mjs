import assert from 'node:assert/strict';
import { defaults, SHOTS } from '../kit.js';
import { start, tick, cast, pause, lockWidth, nextWave, choose, offers } from '../battle.js';
import { checkpoint } from '../playtest.js';
import { dash, canPerfect } from '../mobility.js';
import { STAGES } from './progression.js';

function play(stage=3,{practice=null,lit=true,master=false,skills=['burst','guard']}={}) {
  const p={...defaults(),skills};
  p.campaign.cleared=STAGES.slice(0,4).map(l=>l.id);
  if(lit) p.campaign.equipped=['afterglow'];
  if(master) p.campaign.mastered=['afterglow'];
  return start(p,42,{levelId:`n01-r${stage}`,practice});
}
function run(s,frames,pointerX) { for(let i=0;i<frames;i++) tick(s,{pointerX}); }
const s=play(); run(s,40);
assert.ok(s.enemies.some(e=>e.buried && e.glow>0),'the first star reveals the hidden ambush before the public tell');
assert.equal(s.zones.length,0);
const base=play(3,{practice:'base',master:true}); run(base,60);
assert.equal(base.campaign.hits,0); assert.equal(base.campaign.refined,false);
assert.equal(base.zones.length,1);
const z=base.zones[0]; assert.ok(z.ambush); assert.equal(z.radius,60); assert.equal(z.frames,66);
pause(base);const frozen=JSON.stringify(base);run(base,100);assert.equal(JSON.stringify(base),frozen);pause(base);
run(base,65); assert.equal(base.rt.hp,120); tick(base);
assert.equal(base.campaign.ambushLoss,9); assert.equal(base.rt.hp,111); assert.equal(base.lockLoss,0);
assert.ok(base.enemies.some(e=>e.type==='middle-lurker' && !e.buried));
const side=play(3,{lit:false}); run(side,126,116); assert.equal(side.rt.hp,120); assert.equal(side.campaign.avoided,1);
const gold=play();run(gold,111);assert.ok(canPerfect(gold,gold.zones[0]));assert.ok(dash(gold,1));run(gold,15);
assert.equal(gold.perfects,1); assert.equal(gold.rt.hp,120);
const ice=play(3,{skills:['frost','rush']});run(ice,62);
assert.ok(ice.frost>0); assert.equal(ice.zones.length,0); assert.equal(ice.campaign.intercepts,1);
const car=play();run(car,62);car.charge=car.capacity;assert.ok(cast(car,'support'));run(car,64);
assert.equal(car.campaign.intercepts,1);assert.equal(car.campaign.ambushLoss,0);assert.equal(car.perfects,0);

const pin=play(4);const worker=pin.enemies.find(e=>e.pin>0);
assert.ok(worker);assert.equal(worker.returnX,360-worker.x);
run(pin,70,worker.x);
assert.equal(pin.campaign.returns,1);assert.equal(pin.trains[0].x,worker.returnX);
assert.equal(pin.trains[0].paid,false); assert.ok(pin.trains[0].rescue);
const charged=pin.charge;pin.reload=10;run(pin,80,worker.x);
assert.ok(pin.campaign.returnKills>0); assert.equal(pin.charge,charged,'return train cannot self-charge');
// Crossing one lane after the pin appears lights the next ambush; the
// return train still only hits its original lanes. No damage or charge.
run(pin,1,worker.x);
const lurker=pin.enemies.find(e=>e.type==='middle-lurker');
assert.ok(!lurker.buried && lurker.glow>0);
assert.equal(lurker.hp,lurker.maxHp);assert.equal(pin.campaign.intercepts,1);
assert.equal(pin.charge,charged);
const shift=play(4);shift.reload=shift.nextPack=20;shift.autoDelay=600;
assert.equal(shift.campaign.relayFrom,180);assert.ok(dash(shift,-1));
run(shift,5);assert.equal(lockWidth(shift),84);tick(shift);
assert.equal(lockWidth(shift),145);assert.equal(shift.campaign.relays,1);
assert.equal(shift.campaign.returns,0,'a signal is not a free pin kill');
pause(shift);const held=JSON.stringify(shift);run(shift,250);assert.equal(JSON.stringify(shift),held);pause(shift);
shift.rt.mode='WAVE_BREAK';nextWave(shift);
assert.equal(lockWidth(shift),84);assert.equal(shift.campaign.relayFrom,null);
assert.equal(shift.campaign.relays,1,'report keeps the count, not the active window');
for(const opts of [{lit:false},{practice:'base',master:true}]) {
  const dark=play(4,opts);run(dark,20,308);assert.equal(lockWidth(dark),84);
  assert.equal(dark.campaign.relays,0);
}
const late=play(4);late.autoDelay=400;late.reload=10;
const missed=late.enemies.find(e=>e.pin>0);run(late,missed.pin);
assert.equal(missed.pin,0);assert.equal(late.campaign.returns,0);
late.charge=late.capacity;late.x=missed.x;cast(late,'support');run(late,40);
assert.equal(late.campaign.returns,0,'a broken deadline is not a free return');
const refined=play(4,{master:true});assert.ok(refined.campaign.refined);
assert.equal(play(4,{master:true,lit:false}).campaign.refined,false);
const demo=play(4,{master:true});
demo.enemies=[0,1,2,3].map(i=>({id:10+i,x:180+i*42,y:308,hp:100,maxHp:100,speed:0}));
demo.nextPack=5;run(demo,12);
assert.deepEqual(demo.enemies.map(e=>e.glow>3),[true,true,false,false]);
assert.equal(demo.campaign.hits,1);assert.equal(demo.campaign.reveals,2);

// Normal first attempts, not practice: a free stamp must work without
// buying crew nodes, rolling a specific pair or relying on full-field scan.
const shots=Object.keys(SHOTS);
for(const cleared of [3,8,9]) {
  const profile=checkpoint(cleared),levelId=STAGES[cleared].id;
  const initial=structuredClone(profile);
  for(const shot of shots) for(const secondary of [null,...shots.filter(id=>id!==shot)]) {
    for(let seed=0;seed<8;seed++) {
      const game=start({...profile,shot,secondary},seed,{levelId});
      while(!game.result) {
        if(game.rt.mode==='LEVEL_UP') assert.ok(choose(game,offers(game)[game.rt.offerId===2?0:1]));
        else if(game.rt.mode==='WAVE_BREAK') nextWave(game);
        else {
          assert.equal(game.rt.mode,'RUNNING');game.protocols=0;
          const front=[...game.enemies].sort((a,b)=>b.y-a.y)[0];
          tick(game,{pointerX:front?.x??180});
        }
      }
      assert.equal(game.result,'victory',`${levelId} ${shot}/${secondary} seed ${seed}`);
      assert.ok(!game.campaign.refined && game.campaign.relays>0);
      assert.equal(game.launches+game.dashes+game.protocolCasts+game.leaks,0);
    }
  }
  assert.deepEqual(profile,initial);
}
console.log('PASS: telegraph, timed rescue, relay boundaries and 216 unassisted free-stamp clears');

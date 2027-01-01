import assert from 'node:assert/strict';
import { defaults, settle, SHOTS } from '../kit.js';
import { start, tick, nextWave, cast, action, choose, offers, pause } from '../battle.js';
import { STAGES, reward } from './progression.js';

const levels=STAGES.map(l=>l.id),[one,two,three,four]=levels;
const p=defaults();
const play=(levelId,practice,seed=42)=>start(p,seed,{levelId,practice});
const frames=(s,n,input)=>{for(let i=0;i<n;i++) tick(s,input)};
assert.throws(()=>play(two));
assert.throws(()=>play(one,'base'));
assert.throws(()=>play('n01-r3'));
function win(s) {
  const schedule=[],up=[];
  for(let i=0;i<7500 && !s.result;i++) {
    if(!s.elapsed) {
      if(s.campaign.id===one && s.rt.wave===3) {
        assert.equal(Math.abs(s.plan[0].x-s.plan[1].x),256,'01 finishes with opposing wings');
      }
      schedule.push(...s.plan.map(e=>[e.boss?'boss':e.type,e.x]));
    }
    if(s.rt.mode==='LEVEL_UP') {
      const choices=offers(s);
      up.push(choices[1].source);
      assert.ok(choose(s,choices[0]));
    } else if(s.rt.mode==='WAVE_BREAK') {
      assert.equal(s.raid,null);
      assert.deepEqual(s.flanks,[]);
      nextWave(s,true);
      assert.equal(s.risk,null);
    } else {
      const lead=s.enemies.filter(e=>e.hp>0 && !e.fake).sort((a,b)=>b.y-a.y)[0];
      tick(s,{pointerX:lead?.x??180});
    }
  }
  assert.equal(s.result,'victory',`${s.campaign.id} ${s.shot} seed ${s.rt.seed} ${s.campaign.practice} wave ${s.rt.wave} leaks ${s.leaks}`);
  assert.equal(s.rt.wave,s.campaign.level.victory.waves);
  assert.deepEqual(up.slice(0,2),p.skills);
  assert.equal(up.length,2);
  const level=STAGES.find(l=>l.id===s.campaign.id);
  for(const pack of level.enemyPacks) assert.equal(schedule.filter(([type])=>type===pack.enemy).length,pack.count);
  return schedule;
}
const first=play(one), old=win(first);
assert.equal(first.campaign.hits,0);
assert.equal(settle(p,first).earned,4);
assert.deepEqual(win(play(one,'base')),old);
assert.deepEqual(win(play(one,'grown')),old);
const withStar=play(one,'grown');
frames(withStar,65);
assert.equal(withStar.campaign.hits,1);
const opening=play(two);
frames(opening,65);
assert.equal(opening.campaign.starKills,1);
assert.equal(opening.kills,2);
assert.equal(opening.zones.length,1);
pause(opening);const frozen=JSON.stringify(opening);frames(opening,60);
assert.equal(JSON.stringify(opening),frozen);pause(opening);
frames(opening,40);
assert.equal(opening.campaign.staticLoss,4);
const guarded=play(two);frames(guarded,60);cast(guarded,'guard');frames(guarded,45);
assert.equal(guarded.campaign.staticLoss,0);
const tax=play(one);tax.reload=5;frames(tax,140);
assert.equal(action(tax,'burst').cd,6.6);
assert.equal(action(tax,'guard').cd,10);
const timeout=play(one);timeout.rt.time=120;tick(timeout);
assert.equal(timeout.result,'defeat');
const second=play(two);win(second);assert.equal(settle(p,second).earned,2);
assert.throws(()=>play(four));
for(const id of [three,four]) {
  const s=play(id); win(s); assert.equal(settle(p,s).earned,2);
}
assert.throws(()=>play('n01-b'));
for(const id of levels.slice(4)) {
  const s=play(id);win(s);assert.equal(settle(p,s).earned,reward(id));
}
assert.equal(p.parts,180);assert.throws(()=>play('n11-r1'));
assert.equal(play(one).campaign.growth.stars,10);
assert.equal(play(one).rt.maxHp,150);assert.equal(play(one,'base').rt.maxHp,120);
assert.equal(start(p,42).rt.maxHp,120);
for(const shot of Object.keys(SHOTS)) {
  p.shot=shot;
  const a=play(two);frames(a,50);
  // A rail removes the leech itself. The other two shots leave it alive
  // for the second star after the first one kills the 14 HP mite.
  const hits=shot==='rail'?1:2;
  assert.equal(a.campaign.hits,hits,shot);
  assert.equal(a.campaign.starKills,hits,shot);
  assert.equal(a.campaign.reveals,hits);
  for(const id of levels) {
    const idle=play(id,'grown');
    for(let i=0;i<7500 && !idle.result;i++) {
      if(idle.rt.mode==='LEVEL_UP') choose(idle,offers(idle)[0]);
      else if(idle.rt.mode==='WAVE_BREAK') nextWave(idle);
      else tick(idle);
    }
    assert.equal(idle.result,'defeat',`${id} ${shot}: a stationary pilot cannot cover both wings`);
  }
  for(let seed=0;seed<12;seed++) for(const id of levels) {
    assert.deepEqual(win(play(id,'base',seed)),win(play(id,'grown',seed)));
  }
}
p.crew=2;
const shove=play(one);frames(shove,15);
const before=shove.enemies[0].y;assert.ok(cast(shove,'protocol'));assert.ok(shove.enemies[0].y<before);
console.log(`PASS: ${levels.length*72} deterministic clears, star kills, afterglow, static, guard, cooldown tax, timeout, shove`);

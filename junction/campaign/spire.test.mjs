import assert from 'node:assert/strict';
import { defaults, settle, SHOTS } from '../kit.js';
import { start, tick, action, cast, nextWave, pause, offers, choose } from '../battle.js';
import { LEVELS } from '../data/content.js';
import { LIMIT } from '../mission.js';
import { practiceReport } from './comparison.js';
import { liftEntry, liftStep } from './spire.js';
import { simulate } from '../simulate.mjs';

const levels=LEVELS.slice(18,24);
function ticket(n=24,mods={}) {
  const p={...defaults(),...mods};
  p.campaign.cleared=LEVELS.slice(0,n).map(l=>l.id);
  if(n>=20) p.campaign.equipped=['beat'];
  return p;
}
const play=(i,p=ticket(),practice=null)=>start(p,42,{levelId:levels[i].id,practice});
const run=(s,n)=>{for(let i=0;i<n;i++) tick(s);};
function isolate(s,wave=1) {
  while(s.rt.wave<wave) {s.rt.mode='WAVE_BREAK';nextWave(s);}
  s.autoDelay=9000;s.nextPack=s.reload=90;return s;
}
const freeze=s=>{pause(s);const snap=JSON.stringify(s);run(s,60);assert.equal(JSON.stringify(s),snap);pause(s);};
function hit(s,e,amount=1000) {
  s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,amount,life:1,hit:[],volley:{}});tick(s);
}
for(const [i,l] of levels.entries()) {
  const s=play(i),plan=[];
  assert.ok(s.campaign.quota);assert.equal(s.campaign.service,i>=4);
  for(let n=1;n<=l.victory.waves;n++) {
    isolate(s,n);plan.push(...s.plan);
    assert.equal(s.plan.filter(e=>e.boss).length,Number(i===5 && n===4));
    assert.ok(s.plan.every(e=>Number.isFinite(e.x+e.y+e.gap+e.pace) && e.gap>=0));
  }
  assert.equal(plan.length,s.campaign.total,l.id);
  for(const {enemy,count} of l.enemyPacks) assert.equal(plan.filter(e=>!e.boss && e.type===enemy).length,count,l.id+' '+enemy);
  if(i===2) assert.ok(plan.some(e=>e.spider) && plan.some(e=>e.buried));
  if(i===3) assert.ok(plan.some(e=>e.pin));
}
const q=isolate(play(0));q.rt.energy=0;run(q,12);assert.ok(Math.abs(q.rt.energy-.56)<1e-6);
assert.ok(q.zones[0].arcShot);freeze(q);run(q,72);assert.equal(q.campaign.arcLoss,8);
const cost=play(1);cost.rt.time=20;assert.equal(action(cost,'burst').cost,35);
assert.equal(action(cost,'protocol').cost,20);assert.ok(cast(cost,'guard'));
assert.equal(cost.campaign.extraCost,4);assert.equal(cost.campaign.refunded,5);
cost.rt.time=25;assert.equal(action(cost,'burst').cost,30);
const book=ticket(23),snapshot=structuredClone(book);
for(let i=0;i<2;i++) {
  const first=play(5,book);assert.ok(first.campaign.beatLoan && first.campaign.beatMaster);
  first.rt.time=8;assert.ok(cast(first,'guard'));assert.equal(first.campaign.refunded,9);
  first.rt.time=180;tick(first);assert.equal(settle(book,first).earned,0);assert.deepEqual(book,snapshot);
}
assert.ok(!play(5).campaign.beatLoan && !play(5,ticket(),'base').campaign.beat);
const paid=ticket();paid.campaign.mastered=['beat'];assert.ok(play(5,paid,'grown').campaign.beatMaster);
const timing=play(2,ticket(24,{skills:['rush','guard'],crew:3}));
assert.ok(cast(timing,'guard'));assert.ok(cast(timing,'rush'));assert.ok(cast(timing,'protocol'));
assert.equal(timing.campaign.overloads,0);assert.equal(action(timing,'guard').cd,13.5);
assert.ok(cast(timing,'guard'));assert.equal(timing.cooldowns.guard,13.5);assert.equal(timing.campaign.overloads,1);
timing.rt.time=8;timing.rt.energy=25;assert.ok(!cast(timing,'rush'));assert.equal(timing.campaign.refunded,0);
timing.rt.energy=26;assert.ok(cast(timing,'rush'));assert.equal(timing.rt.energy,5);
const late=isolate(play(4)),delayed={hp:10,x:52,y:104};
late.enemies=[delayed];late.zones=[{arcShot:true}];
liftEntry(late,delayed,{type:'service-ghost'});liftStep(late);assert.ok(!delayed.warp);
late.zones=[];liftStep(late);assert.equal(delayed.warp,60);
const red=isolate(play(4));const ghost=red.enemies.find(e=>e.warp);
const old=ghost.x;run(red,60);assert.equal(ghost.x,360-old);assert.equal(red.campaign.warps,1);
red.rt.time=14-1/60;const hp=ghost.hp,y=ghost.y;hit(red,ghost);freeze(red);
assert.equal(ghost.hp,hp);assert.ok(red.campaign.outage);assert.equal(red.campaign.hits,0);
run(red,71);assert.equal(ghost.y,y);hit(red,ghost);assert.equal(red.kills,1);
assert.equal(red.charge,3);assert.equal(red.xpBank,0);run(red,59);freeze(red);tick(red);
assert.equal(red.charge,4);assert.equal(red.xpBank,2);assert.equal(red.campaign.delivered,1);
for(const [skill,stat] of [['burst','vents'],['guard','parries']]) {
  const s=isolate(play(5,ticket(24,{skills:[skill,'frost']})),4);
  s.x=s.enemies[0].x;s.autoDelay=0;run(s,145);
  assert.equal(s.campaign[stat],1,skill);assert.equal(s.campaign.cannonLoss,0);
}
const end=isolate(play(5,ticket(24,{skills:['frost','guard']})),4),core=end.enemies.find(e=>e.boss);
end.rt.time=14;run(end,1);assert.ok(end.campaign.outage && end.zones.some(z=>z.cannon));
const rail=core.x;hit(end,core);assert.equal(core.phase,2);assert.equal(core.hp,core.maxHp/2);
assert.equal(core.x,360-rail);assert.ok(!end.zones.some(z=>z.cannon));assert.ok(end.enemies.some(e=>e.warp));
end.rt.time=15.2;tick(end);assert.ok(cast(end,'frost'));assert.equal(end.frost,2.4);
end.enemies=[core];end.sent=end.plan.length;end.rt.time=180-1/60;hit(end,core);tick(end);
assert.equal(end.result,'victory');assert.equal(end.kills,1);

for(const {id:levelId} of levels) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const p=ticket(24,{shot,secondary}),before=structuredClone(p);
    const s=start(p,seed,{levelId,practice:'base'}),c=s.campaign;
    while(!s.result) {
      if(s.rt.mode==='LEVEL_UP') assert.ok(s.refit && choose(s,offers(s)[s.rt.offerId===2?0:1]));
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        assert.ok(s.enemies.length<=LIMIT && c.debt.length<=4);
        const warnings=s.zones.length+Number(!!(c.redAlert || c.outage))+s.enemies.filter(e=>e.warp || e.jump || e.pin).length;
        assert.ok(warnings<=2,`${levelId} wave ${s.rt.wave} frame ${s.waveFrame}: ${warnings} warnings`);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} seed ${seed} @ ${s.rt.wave} loss ${c.arcLoss}/${c.cannonLoss}/${s.leakLoss}/${c.ambushLoss}`);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);assert.ok(!c.debt.length && c.arcShots);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.refunded);
    if(c.service) assert.ok(c.outages);
    if(c.latency) assert.equal(c.delivered,s.kills);
    if(c.spire) assert.ok(c.cannons);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);
    assert.equal(practiceReport(s).tempo.extraCost,c.extraCost);
  }
}
// Include losses and unusual trajectories, not just the assisted clears.
for(const {id:levelId} of levels.slice(4)) for(const route of ['idle','sweep','dispatch','alternate','evade','switchRail']) {
  for(let seed=0;seed<8;seed++) simulate(0,route,seed,undefined,24,{levelId},null,s=>{
    const warnings=s.zones.length+Number(!!(s.campaign.redAlert || s.campaign.outage))+s.enemies.filter(e=>e.warp).length;
    assert.ok(warnings<=2,`${levelId} ${route} ${seed} ${s.waveFrame}`);
  });
}
console.log('PASS: spire packs, tempo, outage, delayed XP, counters, phase reset, 432 unassisted clears and 96 warning traces');

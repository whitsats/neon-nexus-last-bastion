import assert from 'node:assert/strict';
import { LEVELS } from '../data/content.js';
import { LIMIT } from '../mission.js';
import { defaults, settle, SHOTS } from '../kit.js';
import { start, tick, nextWave, offers, choose, pause, aimTarget } from '../battle.js';
import { practiceReport } from './comparison.js';

const stages=LEVELS.slice(24,30);
const ticket=(n=30,rank=0)=>{
  const p=defaults();p.campaign.cleared=LEVELS.slice(0,n).map(l=>l.id);
  if(rank) p.campaign.equipped=['sight'];
  if(rank===2) p.campaign.mastered=['sight'];
  return p;
};
const play=(i,p=ticket(),practice=null)=>start(p,42,{levelId:stages[i].id,practice});
const run=(s,n)=>{while(n--) tick(s);};
const shoot=(s,e)=>{s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,life:1,amount:999,volley:{},hit:[]});tick(s);};
const isolate=s=>{s.autoDelay=6000;s.reload=s.nextPack=100;return s;};
for(const [i,l] of stages.entries()) {
  const s=play(i),packs=[];
  assert.ok(s.campaign.garden,l.id);
  for(let wave=1;wave<=l.victory.waves;wave++) {
    if(wave>1) {s.rt.mode='WAVE_BREAK';nextWave(s);}
    packs.push(...s.plan);
  }
  for(const p of l.enemyPacks) assert.equal(packs.filter(e=>e.type===p.enemy && !e.boss).length,p.count,`${l.id} ${p.enemy}`);
  assert.equal(packs.length,s.campaign.total);
}
for(const rank of [0,1,2]) {
  const s=isolate(play(0,ticket(30,rank),'grown')),c=s.campaign;
  const [a,b]=s.enemies.filter(e=>e.fake),real=s.enemies.find(e=>!e.fake);
  const before=[s.kills,s.xpBank,s.charge,c.hits];shoot(s,a);
  assert.deepEqual([s.kills,s.xpBank,s.charge,c.hits],before);
  assert.equal(c.misfires,1);assert.equal(c.sightUses,Number(!!rank));assert.ok(c.slowUntil>s.waveFrame);
  assert.equal(c.seeUntil,rank?s.waveFrame+120*rank:0);
  assert.equal(!!real.glow,rank===2);s.x=b.x;
  if(rank) {
    assert.ok(!aimTarget(s)?.fake);pause(s);const copy=JSON.stringify(s);run(s,90);assert.equal(JSON.stringify(s),copy);pause(s);
    run(s,120*rank);assert.equal(c.seeUntil,s.waveFrame);
  }
  shoot(s,b);assert.equal(c.sightUses,Number(!!rank));
}
const loan=ticket(29,1);
assert.ok(play(5,loan).campaign.sightLoan && play(5,loan).campaign.sightMaster);
assert.ok(!play(5,ticket(30,1)).campaign.sightLoan && !play(5,ticket(30,2),'base').campaign.sight);
const mouse=isolate(play(1));mouse.rt.energy=0;shoot(mouse,mouse.enemies.find(e=>e.thief));
assert.equal(mouse.campaign.caught,1);assert.ok(mouse.rt.energy>=8);
const flee=isolate(play(1)),thief=flee.enemies.find(e=>e.thief),rail=thief.x;
run(flee,144);assert.equal(thief.x,360-rail);assert.equal(flee.campaign.escaped,1);
const trap=isolate(play(3)),box=trap.enemies.find(e=>e.ticket);
assert.ok(box.fake);shoot(trap,box);assert.equal(trap.campaign.fooled,0);run(trap,35);
shoot(trap,box);assert.equal(trap.kills,0);assert.equal(trap.xpBank,0);assert.equal(trap.campaign.fooled,1);
const ignored=isolate(play(3));run(ignored,150);assert.ok(ignored.campaign.ignored);
// Isolate one lethal projectile: a grown star can legitimately hit phase II
// after the triggering volley has already exhausted phase I's allowance.
const end=play(5,ticket(),'base');for(let n=1;n<4;n++) {end.rt.mode='WAVE_BREAK';nextWave(end);}
isolate(end);const core=end.enemies.find(e=>e.gardener),side=core.x;
run(end,1);assert.ok(end.zones.some(z=>z.pollen));shoot(end,core);
assert.equal(core.phase,2);assert.equal(core.hp,core.maxHp/2);assert.equal(core.x,360-side);
assert.ok(!end.zones.length);end.rt.time=180-1/60;shoot(end,core);assert.equal(end.result,'victory');

let wins=0;
for(const {id:levelId} of stages) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const p={...ticket(30,2),shot,secondary},before=structuredClone(p);
    const s=start(p,seed,{levelId,practice:'base'}),c=s.campaign;
    while(!s.result) {
      if(s.rt.mode==='LEVEL_UP') assert.ok(s.refit && choose(s,offers(s)[s.rt.offerId===2?0:1]));
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        const warnings=s.zones.length+Number(!!c.preview)+s.enemies.filter(e=>e.flight).length;
        assert.ok(warnings<=2,`${levelId} ${s.rt.wave} ${s.waveFrame}: ${warnings}`);
        assert.ok(s.enemies.length<=LIMIT && s.enemies.filter(e=>e.fake && !e.noise).length<=2);
        assert.ok(s.enemies.filter(e=>e.ticket).length<=1);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} ${seed} wave ${s.rt.wave} leaks ${s.leaks} pollen ${c.pollenLoss}`);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.sightUses);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);assert.equal(practiceReport(s).garden.misfires,c.misfires);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);wins++;
  }
}
console.log(`PASS: garden budgets, zero fake income, true sight, fleeing mouse, phase boundaries and ${wins} unassisted clears`);

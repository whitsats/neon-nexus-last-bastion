import assert from 'node:assert/strict';
import { LEVELS } from '../data/content.js';
import { LIMIT } from '../mission.js';
import { defaults, settle, SHOTS } from '../kit.js';
import { start, tick, nextWave, offers, choose, pause } from '../battle.js';
import { practiceReport } from './comparison.js';

const stages=LEVELS.slice(36,42);
function ticket(n=42,rank=0) {
  const p=defaults();p.campaign.cleared=LEVELS.slice(0,n).map(l=>l.id);
  if(rank) p.campaign.equipped=['wait'];
  if(rank===2) p.campaign.mastered=['wait'];
  return p;
}
const play=(i,p=ticket(),practice=null)=>start(p,42,{levelId:stages[i].id,practice});
const run=(s,n)=>{while(n--) tick(s);};
const isolate=s=>{s.autoDelay=6000;s.reload=s.nextPack=100;return s;};
const shoot=(s,e,origin=s.x,amount=999)=>{s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,life:1,amount,origin,volley:{},hit:[]});tick(s);};
for(const [i,l] of stages.entries()) {
  const s=play(i),packs=[];
  for(let wave=1;wave<=l.victory.waves;wave++) {
    if(wave>1) {s.rt.mode='WAVE_BREAK';nextWave(s);}
    packs.push(...s.plan);
  }
  for(const p of l.enemyPacks) assert.equal(packs.filter(e=>e.type===p.enemy && !e.boss).length,p.count,`${l.id} ${p.enemy}`);
  assert.equal(packs.length,s.campaign.total);
}
const loan=ticket(41,1),copy=structuredClone(loan);
assert.ok(play(5,loan).campaign.waitLoan && play(5,loan).campaign.waitMaster);
assert.deepEqual(loan,copy);assert.ok(!play(5,ticket(42,1)).campaign.waitLoan && !play(5,ticket(42,2),'base').campaign.wait);
const cargo=isolate(play(0));shoot(cargo,cargo.enemies[0]);run(cargo,59);
assert.equal(cargo.campaign.debt[0].count,1);assert.equal(cargo.campaign.delivered,0);run(cargo,1);
assert.equal(cargo.campaign.delivered,1);assert.equal(cargo.charge,4);
for(const rank of [0,1,2]) {
  const s=isolate(play(2,ticket(42,rank),'grown')),c=s.campaign;
  s.enemies=[{id:100,x:52,y:220,hp:9999,maxHp:9999,speed:0}];
  s.rt.time=14-1/60;tick(s);assert.equal(c.outage,72);s.reload=0;run(s,71);
  assert.equal(c.shots,0);assert.equal(c.waitShots,0);tick(s);
  assert.equal(c.waitShots,Number(rank>0));assert.equal(c.controlLeft,120);
  if(rank) s.enemies[0].x=308;
  run(s,240);assert.equal(c.waitShots,[0,1,3][rank]);assert.equal(c.waitHits,c.waitShots);
  assert.equal(c.firstHits.length,Number(rank>0));assert.equal(c.tracking,0);
  s.rt.time=28-1/60;run(s,74);assert.equal(c.waitUses,Number(rank>0));
}
const eel=isolate(play(1)),fish=eel.enemies[0],bank=fish.x;
run(eel,72);assert.equal(fish.x,360-bank);pause(eel);const still=JSON.stringify(eel);run(eel,80);assert.equal(JSON.stringify(eel),still);pause(eel);
run(eel,72);assert.equal(fish.x,bank);assert.equal(eel.campaign.swims,1);
// In the service window, the wake punishes camping the ghost's landing,
// not the pilot's previous position. Its full gold window survives the warp.
const wake=play(2);wake.rt.mode='WAVE_BREAK';nextWave(wake);isolate(wake);
const landing=wake.enemies[0].destination;
run(wake,60);assert.equal(wake.zones[0].x,landing);assert.equal(wake.zones[0].frames,66);
wake.x=landing;run(wake,66);assert.equal(wake.campaign.wakeLoss,6);
const crab=isolate(play(3,ticket(),'base')),shell=crab.enemies[0],hp=shell.hp;
shoot(crab,shell,shell.x,10);assert.equal(shell.hp,hp-10);assert.equal(crab.campaign.backs,0);
shoot(crab,shell,180,10);assert.ok(shell.hp>hp-20 && shell.hp<hp-10);run(crab,90);assert.equal(crab.campaign.turns,1);
shoot(crab,shell);assert.equal(crab.campaign.returns,1);assert.ok(crab.campaign.backs);
const last=()=>{const s=play(5,ticket(),'base');for(let n=1;n<4;n++) {s.rt.mode='WAVE_BREAK';nextWave(s);}return isolate(s);};
const end=last(),core=end.enemies[0];tick(end);const crash=end.zones[0];assert.ok(crash.crash);
shoot(end,core);assert.equal(core.hp,core.maxHp);end.x=crash.x;end.guard=3;run(end,crash.frames);
assert.equal(end.campaign.braces,1);assert.equal(end.campaign.crashLoss,0);assert.notEqual(core.x,crash.x);
shoot(end,core);assert.equal(core.hp,core.maxHp/2);assert.equal(core.phase,2);assert.equal(end.zones.length,0);
run(end,52);assert.equal(end.campaign.feints,1);assert.ok(end.zones[0].crash);
const timeout=last();timeout.rt.time=180;tick(timeout);assert.equal(timeout.result,'defeat');assert.ok(timeout.campaign.timeout);
let wins=0;
for(const {id:levelId} of stages) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const p={...ticket(42,2),shot,secondary},before=structuredClone(p);
    const s=start(p,seed,{levelId,practice:'base'}),c=s.campaign;
    while(!s.result) {
      if(s.rt.mode==='LEVEL_UP') assert.ok(s.refit && choose(s,offers(s)[s.rt.offerId===2?0:1]));
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        const warnings=s.zones.length+Number(!!(c.redAlert||c.outage))+s.enemies.filter(e=>e.warp||e.pin||e.beam||e.sail||e.flip).length;
        assert.ok(warnings<=2,`${levelId} ${s.rt.wave} ${s.waveFrame}: ${warnings}`);
        assert.ok(s.enemies.length<=LIMIT && c.debt.length<=4);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} ${seed} wave ${s.rt.wave} leaks ${s.leaks} damage ${c.crashLoss+c.arcLoss+c.ringLoss}`);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.waitUses && c.outages);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);assert.equal(practiceReport(s).reef.tracked,0);
    if(c.latency) assert.equal(s.kills,c.delivered);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);wins++;
  }
}
console.log(`PASS: reef manifests, post-503 tracking, delayed cargo, eel, crab, boss, warning cap and ${wins} unassisted clears`);

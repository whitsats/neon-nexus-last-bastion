import assert from 'node:assert/strict';
import { LEVELS } from '../data/content.js';
import { LIMIT } from '../mission.js';
import { defaults, settle, SHOTS } from '../kit.js';
import { start, tick, nextWave, offers, choose, pause } from '../battle.js';
import { countVolley, launchStar } from './effects.js';
import { finishRing } from './bosses.js';
import { practiceReport } from './comparison.js';

const stages=LEVELS.slice(30,36);
function ticket(n=36,rank=0) {
  const p=defaults();p.campaign.cleared=LEVELS.slice(0,n).map(l=>l.id);
  if(rank) p.campaign.equipped=['slip'];
  if(rank===2) p.campaign.mastered=['slip'];
  return p;
}
const play=(i,p=ticket(),practice=null)=>start(p,42,{levelId:stages[i].id,practice});
const run=(s,n)=>{while(n--) tick(s);};
const isolate=s=>{s.autoDelay=6000;s.reload=s.nextPack=100;return s;};
const shoot=(s,e)=>{s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,life:1,amount:999,volley:{},hit:[]});tick(s);};
const star=start(ticket(),42,{levelId:'n01-r1'}),c=star.campaign;
const target=(id,hp=48)=>({id,x:50*id,y:100,hp});
const from=target(1),fake={...target(2),fake:true};
const hit=[];
function volley(enemies) {
  star.enemies=enemies;c.ready=true;
  const b={volley:{}},before=c.volleys;
  countVolley(c,b,from);countVolley(c,b,from);assert.equal(c.volleys,before+1);
  hit.length=0;
  launchStar(star,(_,e,power,kind)=>{assert.equal(kind,'star');hit.push([e.id,power]);e.hp-=power;},()=>{});
  return hit;
}
assert.deepEqual(volley([fake,target(3,0)]),[]);assert.ok(c.ready);
assert.deepEqual(volley([from,fake,target(3),target(4)]),[[3,16],[4,16]]);
assert.deepEqual(volley([from,target(2)]),[[2,16],[1,16]]);
c.afterglow=c.refined=true;
assert.deepEqual(volley([target(3,25)]),[[3,16],[3,16]]);assert.equal(c.reveals,1);
assert.deepEqual(volley([target(4,8)]),[[4,16]]);assert.equal(c.starKills,2);assert.equal(c.reveals,2);
assert.deepEqual(volley([from,target(2),target(3)]),[[2,16],[3,16]]);assert.equal(c.reveals,5);
for(const rank of [0,1,2]) {
  const s=start(ticket(36,rank),42,{levelId:'n01-b'});
  finishRing(s,{},false);finishRing(s,{evade:{}},true);assert.equal(s.rush,0);
  finishRing(s,{},true);assert.equal(s.rush,rank);s.rush=0;
  finishRing(s,{},true);assert.equal(s.rush,0);
  s.rt.mode='WAVE_BREAK';nextWave(s);s.rush=3.25;finishRing(s,{},true);
  assert.equal(s.rush,3.25);assert.equal(s.campaign.slipUses,rank?2:0);
}
const loan=ticket(35,1),copy=structuredClone(loan);
assert.ok(play(5,loan).campaign.slipLoan && play(5,loan).campaign.slipMaster);
assert.deepEqual(loan,copy);assert.ok(!play(5,ticket(36,1)).campaign.slipLoan && !play(5,ticket(36,2),'base').campaign.slip);
for(const [i,l] of stages.entries()) {
  const s=play(i),packs=[];
  for(let wave=1;wave<=l.victory.waves;wave++) {
    if(wave>1) {s.rt.mode='WAVE_BREAK';nextWave(s);}
    packs.push(...s.plan);
  }
  for(const p of l.enemyPacks) assert.equal(packs.filter(e=>e.type===p.enemy && !e.boss).length,p.count,`${l.id} ${p.enemy}`);
  assert.equal(packs.length,s.campaign.total);
}
const prism=isolate(play(0));run(prism,12);
assert.equal(prism.enemies.length,1);assert.ok(prism.zones[0].refract);assert.notEqual(prism.zones[0].x,prism.enemies[0].x);
pause(prism);const still=JSON.stringify(prism);run(prism,90);assert.equal(JSON.stringify(prism),still);pause(prism);
shoot(prism,prism.enemies[0]);assert.equal(prism.zones.length,0);
run(prism,150);const ring=prism.zones.find(z=>z.gaps);assert.equal(new Set(ring.gaps).size,2);
const initial=ring.gaps.slice();run(prism,32);assert.notDeepEqual(ring.gaps,initial);assert.equal(new Set(ring.gaps).size,2);
for(const i of [3,4]) {
  const s=isolate(play(i,ticket(),'base')),smith=s.enemies.find(e=>e.smith),x=smith.x;
  const pieces=s.enemies.filter(e=>e.fragment);assert.equal(pieces.length,i===3?2:0);
  if(pieces.length) {shoot(s,pieces[0]);assert.deepEqual([s.xpBank,s.kills,s.charge],[0,0,3]);}
  run(s,110);assert.equal(smith.x,360-x);assert.equal(s.campaign.flips,1);
  const early=isolate(play(i,ticket(),'base'));shoot(early,early.enemies.find(e=>e.smith));
  assert.equal(early.campaign.returns,Number(i===3));
}
const last=()=>{const s=play(5,ticket(),'base');for(let n=1;n<4;n++) {s.rt.mode='WAVE_BREAK';nextWave(s);}return isolate(s);};
const end=last(),core=end.enemies.find(e=>e.keeper),side=core.x;
run(end,1);assert.ok(end.zones.some(z=>z.gaps));
shoot(end,end.enemies.find(e=>e.escort));shoot(end,core);
assert.equal(core.phase,2);assert.equal(core.hp,core.maxHp/2);assert.equal(core.x,360-side);assert.equal(end.zones.length,0);
run(end,110);assert.ok(end.zones.some(z=>z.second));assert.equal(end.campaign.doubles,1);
const timeout=last();timeout.rt.time=180;tick(timeout);assert.equal(timeout.result,'defeat');assert.ok(timeout.campaign.timeout);
let wins=0;
for(const {id:levelId} of stages) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const p={...ticket(36,2),shot,secondary},before=structuredClone(p);
    const s=start(p,seed,{levelId,practice:'base'}),c=s.campaign;
    while(!s.result) {
      if(s.rt.mode==='LEVEL_UP') assert.ok(s.refit && choose(s,offers(s)[s.rt.offerId===2?0:1]));
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        const warnings=s.zones.length+Number(!!c.preview)+Number(!!(c.redAlert||c.outage))+s.enemies.filter(e=>e.warp||e.pin).length;
        assert.ok(warnings<=2,`${levelId} ${s.rt.wave} ${s.waveFrame}: ${warnings}`);
        assert.ok(s.enemies.length<=LIMIT && s.enemies.filter(e=>e.fake && !e.fragment).length<=2);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} ${seed} wave ${s.rt.wave} leaks ${s.leaks} rings ${c.ringLoss}`);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.slipUses);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);assert.equal(practiceReport(s).lab.passed,c.passed);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);wins++;
  }
}
console.log(`PASS: split stars, slip, budgets, phase boundaries, warning cap and ${wins} unassisted lab clears`);

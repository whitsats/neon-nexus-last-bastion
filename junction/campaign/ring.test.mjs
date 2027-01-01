import assert from 'node:assert/strict';
import {LEVELS} from '../data/content.js';
import {LIMIT,PLAYER_Y} from '../mission.js';
import {defaults,settle,SHOTS,load,save} from '../kit.js';
import {project,ownsStamp,canRefine,equipStamp,refine,starName,starPower} from './progression.js';
import {start,tick,choose,offers,nextWave,pause} from '../battle.js';
import {practiceReport} from './comparison.js';

const stages=LEVELS.slice(48,54);
assert.equal(starPower(9),44);assert.equal(starName(9),'引星 IX');
function ticket(n=54,rank=0) {
  const p=defaults();p.campaign.cleared=LEVELS.slice(0,n).map(l=>l.id);
  if(rank) p.campaign.equipped=['shift'];
  if(rank===2) p.campaign.mastered=['shift'];
  return p;
}
const old=ticket(48),book=old.campaign,store={getItem(){return this.value;},setItem(k,v){this.value=v;}};
old.parts=144;book.equipped=['boots','cutter'];book.selected='n08-b';
for(const [i,{id}] of stages.entries()) {
  assert.ok(save(store,old));assert.deepEqual(load(store),old);
  const s={rt:{mode:'RUN_OVER',wave:4,seed:42},campaign:{id,practice:null},result:'victory'};
  assert.ok(settle(old,s).first);assert.equal(settle(old,s),null);
  assert.equal(old.parts,[148,150,152,154,157,162][i]);assert.deepEqual(book.equipped,['boots','cutter']);
  assert.equal(ownsStamp(book,'shift'),i>=1);assert.equal(canRefine(book,'shift'),i>=3);
}
assert.deepEqual(project(book.cleared),{next:'n10-r1',stars:9,hp:147,slots:2});
assert.ok(equipStamp(book,'shift',1) && refine(old,'shift') && !refine(old,'shift'));
assert.equal(old.parts,152);assert.ok(save(store,old));assert.deepEqual(load(store),old);
const play=(i,p=ticket(),practice=null)=>start(p,42,{levelId:stages[i].id,practice});
const run=(s,n)=>{while(n--) tick(s);};
const skip=s=>{s.rt.mode='WAVE_BREAK';nextWave(s);};
const isolate=s=>{s.reload=s.nextPack=100;s.autoDelay=6000;return s;};
for(const [i,l] of stages.entries()) {
  const s=play(i),packs=[];assert.ok(s.campaign.ring);
  for(let wave=1;wave<=l.victory.waves;wave++) {
    if(wave>1) skip(s);packs.push(...s.plan);
  }
  for(const p of l.enemyPacks) assert.equal(packs.filter(e=>e.type===p.enemy && !e.boss).length,p.count,`${l.id} ${p.enemy}`);
  assert.equal(packs.length,s.campaign.total);
}
const trial=ticket(53,1),before=structuredClone(trial);
assert.ok(play(5,trial).campaign.shiftLoan && play(5,trial).campaign.shiftMaster);
assert.deepEqual(trial,before);assert.ok(!play(5,ticket(54,1)).campaign.shiftLoan && !play(5,ticket(54,2),'base').campaign.shiftStamp);
function hit(s,e,amount=4,linked=false) {
  s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,life:1,amount,origin:s.x,volley:{},hit:[],linked});tick(s);
}
for(const rank of [0,1,2]) {
  const s=isolate(play(0,ticket(54,rank),'grown')),c=s.campaign,e=s.enemies[0];
  c.ready=false;c.volleys=1;e.hp=e.maxHp=300;e.speed=0;
  for(let i=0;i<4;i++) hit(s,e);
  assert.equal(e.hp,284);assert.equal(e.resist,.25);assert.equal(c.firstResist,4);
  hit(s,e);assert.equal(e.hp,281);hit(s,e,4,true);
  const bonus=[0,8,14][rank];assert.equal(e.hp,277-bonus);assert.equal(e.resist,0);
  assert.equal(e.streakHits,1);assert.equal(c.breaksMade,1);assert.equal(c.shiftDamage,bonus);
  hit(s,e);run(s,238);assert.equal(c.shiftDamage,bonus);hit(s,e,4,true);
  assert.equal(c.shiftDamage,bonus*2);assert.equal(c.shiftUses,rank?2:0);
}
const crow=play(1),bird=crow.enemies[0];crow.x=bird.x<180?116:244;
run(crow,14);const slope=crow.campaign.slope;assert.ok(slope);crow.x=180;tick(crow);
const z=crow.zones.find(z=>z.copyShot);assert.ok(z);
assert.ok(Math.abs(z.x-(z.fromX+slope*(PLAYER_Y-z.fromY)))<1e-6);
const locked=z.x;pause(crow);const snap=JSON.stringify(crow);run(crow,12);assert.equal(JSON.stringify(crow),snap);pause(crow);
for(let i=0;i<z.duration;i++) tick(crow,{pointerX:locked>180?26:334});
assert.equal(z.x,locked);assert.equal(crow.campaign.copyLoss,0);
const score=isolate(play(3,ticket(),'base'));hit(score,score.enemies[0],12,true);hit(score,score.enemies[0],4);
assert.equal(score.campaign.leadingTag,'skill');skip(score);
assert.equal(score.enemies[0].resist,.2);assert.equal(score.enemies[0].tag,'skill');assert.equal(score.campaign.inherited,1);
run(isolate(score),1);hit(score,score.enemies[0]);assert.equal(score.enemies[0].resist,0);
const elite=isolate(play(4,ticket(),'base')),bait=elite.enemies.find(e=>e.fakeHunter);
elite.rt.time=20-1/60;tick(elite);assert.equal(elite.enemies[0].rot,1);assert.ok(!bait.rot);
hit(elite,bait);assert.equal(elite.kills+elite.xpBank,0);assert.equal(elite.campaign.misfires,1);
const last=()=>{const s=play(5,ticket(),'base');for(let i=0;i<3;i++) skip(s);return isolate(s);};
const end=last(),core=end.enemies[0];run(end,32);hit(end,core,9999);
assert.equal(core.phase,2);assert.equal(core.hp,core.maxHp/2);assert.ok(!end.zones.length);
const image=end.enemies.find(e=>e.reflection);assert.ok(image?.fake);assert.equal(image.hp,image.maxHp);
run(end,image.unfold);hit(end,image,999);
assert.equal(end.kills+end.xpBank,0);assert.equal(end.campaign.unmasked,1);assert.ok(core.openUntil>end.waveFrame);
const limit=last();limit.rt.time=180;tick(limit);assert.equal(limit.result,'defeat');assert.ok(limit.campaign.timeout);
let wins=0;
for(const {id:levelId} of stages) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const p={...ticket(54,2),shot,secondary},before=structuredClone(p);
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
        assert.ok(s.enemies.length<=LIMIT && s.enemies.filter(e=>e.fake).length<=2 && !c.pollen);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} ${seed} wave ${s.rt.wave} leaks ${s.leaks} damage ${c.copyLoss+c.verdictLoss+c.arcLoss+c.echoLoss}`);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.shiftUses);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);assert.equal(practiceReport(s).ring.shiftDamage,0);
    if(c.scoring) assert.equal(c.inherited,c.level.victory.waves-1);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);wins++;
  }
}
console.log(`PASS: ring manifests, shift cooldown, resistance, replay, score inheritance, decoys, judge and ${wins} unassisted clears`);

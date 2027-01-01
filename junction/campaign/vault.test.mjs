import assert from 'node:assert/strict';
import {LEVELS} from '../data/content.js';
import {LIMIT} from '../mission.js';
import {defaults,settle,SHOTS,load,save} from '../kit.js';
import {project,ownsStamp,canRefine,equipStamp,refine,starName,starPower} from './progression.js';
import {start,tick,choose,offers,nextWave,cast,pause} from '../battle.js';
import {practiceReport} from './comparison.js';
import {requestBlock,clearBlocks,fieldFactor} from './vault.js';

const stages=LEVELS.slice(42,48); // Keep the chapter fixture independent of later unlocks.
assert.equal(starPower(8),40);assert.equal(starName(8),'引星 VIII');
const vault=ticket(42),shelf=vault.campaign,store={getItem(){return this.value;},setItem(k,v){this.value=v;}};
vault.parts=126;shelf.equipped=['boots','cutter'];
shelf.selected='n07-b';assert.ok(save(store,vault));assert.deepEqual(load(store),vault);
for(const [stage,parts] of [['r1',130],['r2',132],['r3',134],['r4',136],['e',139],['b',144]]) {
  const round={rt:{mode:'RUN_OVER',wave:stage==='b'||stage==='e'?4:3,seed:42},campaign:{id:'n08-'+stage,practice:null},result:'victory'};
  assert.ok(settle(vault,round).first);assert.equal(settle(vault,round),null);
  assert.equal(vault.parts,parts);assert.deepEqual(shelf.equipped,['boots','cutter']);
  assert.equal(ownsStamp(shelf,'clear'),parts>=132);assert.equal(canRefine(shelf,'clear'),parts>=136);
  assert.ok(save(store,vault));assert.deepEqual(load(store),vault);
}
assert.deepEqual(project(shelf.cleared),{next:'n09-r1',stars:8,hp:144,slots:2});
assert.ok(equipStamp(shelf,'clear',1));assert.ok(refine(vault,'clear'));assert.ok(!refine(vault,'clear'));
assert.equal(vault.parts,134);assert.ok(save(store,vault));assert.deepEqual(load(store),vault);
function ticket(n=48,rank=0) {
  const p=defaults();p.campaign.cleared=LEVELS.slice(0,n).map(l=>l.id);
  if(rank) p.campaign.equipped=['clear'];
  if(rank===2) p.campaign.mastered=['clear'];
  return p;
}
const play=(i,p=ticket(),practice=null)=>start(p,42,{levelId:stages[i].id,practice});
const run=(s,n)=>{while(n--) tick(s);};
const skip=s=>{s.rt.mode='WAVE_BREAK';nextWave(s);};
const isolate=s=>{s.reload=s.nextPack=100;s.autoDelay=6000;return s;};
for(const [i,l] of stages.entries()) {
  const s=play(i),packs=[];assert.ok(s.campaign.vault);
  for(let wave=1;wave<=l.victory.waves;wave++) {
    if(wave>1) skip(s);packs.push(...s.plan);
  }
  for(const p of l.enemyPacks) assert.equal(packs.filter(e=>e.type===p.enemy && !e.boss).length,p.count,`${l.id} ${p.enemy}`);
  assert.equal(packs.length,s.campaign.total);
}
const trial=ticket(47,1),old=structuredClone(trial);
assert.ok(play(5,trial).campaign.clearLoan && play(5,trial).campaign.clearMaster);
assert.deepEqual(trial,old);assert.ok(!play(5,ticket(48,1)).campaign.clearLoan && !play(5,ticket(48,2),'base').campaign.clear);
for(const rank of [0,1,2]) {
  const s=isolate(play(0,ticket(48,rank),'grown')),c=s.campaign;
  assert.equal(c.blocks.length,1);assert.equal(c.mud,null);
  s.rt.hp-=6;s.rt.energy=0;s.x=c.blocks[0].x;assert.equal(fieldFactor(s),.88);
  run(s,47);assert.equal(c.clears,0);pause(s);const frozen=JSON.stringify(s);run(s,60);assert.equal(JSON.stringify(s),frozen);pause(s);
  tick(s);assert.equal(c.clears,1);assert.equal(s.rt.hp,s.rt.maxHp-(rank?2:6));assert.equal(c.clearEnergy,6);
  for(const x of [52,116,180,244,308]) requestBlock(s,x);
  assert.equal(c.blocks.length,4);assert.equal(new Set(c.blocks.map(b=>b.x)).size,4);assert.equal(c.pendingBlocks.length,1);
  clearBlocks(s,180,150,'burst');tick(s);assert.equal(c.blocks.length,1);assert.equal(c.pendingBlocks.length,0);
  assert.equal(c.clearUses,rank);assert.equal(c.repaired,[0,4,6][rank]);assert.equal(s.xpBank+s.kills,0);
  skip(s);assert.equal(c.clearWave,0);
}
const spill=isolate(play(0));spill.rt.time=10-1/60;tick(spill);assert.equal(spill.campaign.expansions,1);
spill.rt.time=20-1/60;tick(spill);assert.equal(spill.campaign.expansions,2);assert.ok(spill.campaign.blocks[0].radius<32);
const worm=isolate(play(1));run(worm,155);assert.equal(worm.campaign.eaten,1);
assert.ok(worm.enemies.some(e=>e.worm && e.fed));assert.equal(worm.campaign.clears,0);
const stopped=isolate(play(3));stopped.x=stopped.campaign.blocks[0].x;stopped.rt.time=14-1/60;run(stopped,48);
assert.ok(stopped.campaign.outage && stopped.campaign.clears);assert.equal(stopped.kills,0);
const last=()=>{const s=play(5,ticket(),'base');for(let i=0;i<3;i++) skip(s);return isolate(s);};
const end=last(),core=end.enemies.find(e=>e.curator);end.x=core.x;assert.ok(cast(end,'burst'));assert.ok(end.campaign.breaches);
const shoot=(s,e)=>{s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,life:1,amount:9999,origin:s.x,volley:{},hit:[]});tick(s);};
const crowded=isolate(play(3));
while(crowded.enemies.length<LIMIT) crowded.enemies.push({id:++crowded.serial,type:'parse-mite',x:180,y:100,hp:1,speed:0});
run(crowded,70);assert.equal(crowded.enemies.length,LIMIT);assert.equal(crowded.campaign.fragments,0);
crowded.enemies.pop();tick(crowded);assert.equal(crowded.campaign.fragments,1);
shoot(crowded,crowded.enemies.find(e=>e.fragment));assert.equal(crowded.kills+crowded.xpBank+crowded.campaign.debt.length,0);
run(crowded,120);assert.equal(crowded.campaign.blocks[0].spawned,2);
const train=isolate(play(3));train.charge=train.capacity;train.x=train.campaign.blocks[0].x;
train.rt.time=14-1/60;tick(train);assert.ok(train.campaign.outage && cast(train,'support'));
assert.equal(train.campaign.sweeps,1);assert.equal(train.campaign.blocks.length,0);
const full=isolate(play(0,ticket(48,2),'grown'));full.rt.energy=full.rt.maxEnergy;
clearBlocks(full,180,150,'burst');assert.equal(full.campaign.repaired+full.campaign.clearEnergy,0);
assert.equal(full.campaign.clearUses,1);assert.equal(full.guard,0);
run(end,100);shoot(end,core);assert.equal(core.hp,core.maxHp/2);assert.equal(core.phase,2);
assert.ok(end.campaign.blocks.some(b=>b.x===180));assert.ok(!end.zones.some(z=>z.source===core));
const timeout=last();timeout.rt.time=180;tick(timeout);assert.equal(timeout.result,'defeat');assert.ok(timeout.campaign.timeout);
let wins=0;
for(const {id:levelId} of stages) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const p={...ticket(48,2),shot,secondary},before=structuredClone(p);
    const s=start(p,seed,{levelId,practice:'base'}),c=s.campaign;
    while(!s.result) {
      if(s.rt.mode==='LEVEL_UP') assert.ok(s.refit && choose(s,offers(s)[s.rt.offerId===2?0:1]));
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        const warnings=s.zones.length+Number(!!(c.redAlert||c.outage))+s.enemies.filter(e=>e.warp||e.flip||e.feeding).length;
        assert.ok(warnings<=2,`${levelId} ${s.rt.wave} ${s.waveFrame}: ${warnings}`);
        assert.ok(s.enemies.length<=LIMIT && c.blocks.length<=4 && c.blocks.every(b=>b.radius<32));
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} ${seed} wave ${s.rt.wave} leaks ${s.leaks} damage ${c.pressLoss+c.ambushLoss}`);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.clearUses && c.peakBlocks);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);assert.equal(practiceReport(s).vault.repaired,0);
    if(c.latency) assert.equal(s.kills,c.delivered);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);wins++;
  }
}
console.log(`PASS: vault manifests, cap, expansion, eating, actual repairs, service, phase change, warnings and ${wins} unassisted clears`);

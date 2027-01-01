import assert from 'node:assert/strict';
import {LEVELS} from '../data/content.js';
import {LIMIT} from '../mission.js';
import {defaults,settle,SHOTS,load,save,SHOP,buy,TALENTS,buyTalent} from '../kit.js';
import {project,canPlay,ownsStamp,canRefine,equipStamp,refine,stamps,starName,starPower} from './progression.js';
import {start,tick,cast,choose,offers,nextWave,pause} from '../battle.js';
import {practiceReport} from './comparison.js';

const stages=LEVELS.slice(54);
assert.equal(starPower(10),48);assert.equal(starName(10),'引星 X');
function ticket(n=60,rank=0) {
  const p=defaults();p.campaign.cleared=LEVELS.slice(0,n).map(l=>l.id);
  if(rank) p.campaign.equipped=['relay'];
  if(rank===2) p.campaign.mastered=['relay'];
  return p;
}
const pilot=defaults(),book=pilot.campaign,store={getItem(){return this.value;},setItem(k,v){this.value=v;}};
const victory=(id,seed=42)=>({rt:{mode:'RUN_OVER',wave:4,seed},campaign:{id,practice:null},result:'victory'});
for(const [i,{id}] of LEVELS.entries()) {
  if(i>=54) {
    assert.ok(save(store,pilot));assert.deepEqual(load(store),pilot);
    assert.equal(ownsStamp(book,'relay'),i>=56);assert.equal(canRefine(book,'relay'),i>=58);
  }
  const game=victory(id);assert.ok(settle(pilot,game).first);assert.equal(settle(pilot,game),null);
  assert.equal(book.cleared.length,i+1);
}
assert.deepEqual(project(book.cleared),{next:null,stars:10,hp:150,slots:2});
assert.equal(book.selected,'n10-b');assert.equal(new Set(book.cleared).size,60);
assert.equal(book.cleared.filter(id=>id.endsWith('-b')).length,10);
assert.ok(LEVELS.every(l=>canPlay(book.cleared,l.id)));assert.ok(!canPlay(book.cleared,'n11-r1'));
// Boots arrive before the second socket. With no manual swaps the first
// auto-equip after 12 is the cutter, not a retroactive award of boots.
assert.equal(pilot.parts,180);assert.deepEqual(book.equipped,['afterglow','cutter']);
assert.ok(equipStamp(book,'relay',1));
for(const id of stamps) assert.ok(refine(pilot,id) && !refine(pilot,id));
assert.equal(book.mastered.length,10);assert.equal(pilot.parts,80);
for(const id in SHOP) assert.ok(buy(pilot,id));
for(const [crew,tree] of Object.entries(TALENTS)) for(const {id} of tree) assert.ok(buyTalent(pilot,+crew,id));
assert.equal(pilot.parts,0);assert.ok(save(store,pilot));assert.deepEqual(load(store),pilot);
assert.deepEqual(settle(pilot,victory('n10-b',7)),{first:false,earned:1});
assert.equal(book.seeds['n10-b'],7);assert.equal(book.cleared.length,60);
const play=(i,p=ticket(),practice=null)=>start(p,42,{levelId:stages[i].id,practice});
const run=(s,n)=>{while(n--) tick(s);};
const skip=s=>{s.rt.mode='WAVE_BREAK';nextWave(s);};
const isolate=s=>{s.reload=s.nextPack=100;s.autoDelay=6000;return s;};
const trial=ticket(59,1),snapshot=structuredClone(trial);
assert.ok(play(5,trial).campaign.relayLoan && play(5,trial).campaign.relayMaster);
assert.deepEqual(trial,snapshot);assert.ok(!play(5,ticket(60,1)).campaign.relayLoan);
assert.ok(!play(5,ticket(60,2),'base').campaign.relayStamp);
for(const rank of [0,1,2]) {
  const s=isolate(play(2,{...ticket(60,rank),skills:['rush','guard']},'grown'));
  s.cooldowns.guard=.4;s.cooldowns.protocol=9;
  assert.ok(cast(s,'rush'));assert.equal(s.cooldowns.guard,rank?0:.4);
  assert.equal(s.cooldowns.protocol,9);assert.ok(!cast(s,'rush'));
  s.cooldowns.guard=0;assert.ok(cast(s,'guard'));assert.equal(s.cooldowns.rush,rank===2?7:8);
  assert.equal(s.campaign.relaySaved,[0,.4,1.4][rank]);
  s.cooldowns.rush=0;s.rt.energy=100;assert.ok(cast(s,'rush'));assert.equal(s.cooldowns.guard,10);
  skip(s);s.cooldowns.rush=0;s.rt.energy=100;assert.ok(cast(s,'rush'));
  assert.equal(s.cooldowns.guard,rank?9:10);
}
for(const [i,l] of stages.entries()) {
  const s=play(i),packs=[];assert.ok(s.campaign.consensus);
  for(let wave=1;wave<=l.victory.waves;wave++) {
    if(wave>1) skip(s);packs.push(...s.plan);
  }
  for(const p of l.enemyPacks) assert.equal(packs.filter(e=>e.type===p.enemy && !e.boss).length,p.count,`${l.id} ${p.enemy}`);
  assert.equal(packs.length,s.campaign.total);
}
function hit(s,e,amount=9999,linked=false) {
  s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,life:1,amount,origin:s.x,volley:{},hit:[],linked});tick(s);
}
const lamp=isolate(play(1,ticket(),'base'));tick(lamp);
const ray=lamp.zones.find(z=>z.isolation);assert.ok(ray && ray.source.tower);
pause(lamp);const snap=JSON.stringify(lamp);run(lamp,15);assert.equal(JSON.stringify(lamp),snap);pause(lamp);
run(lamp,ray.frames);assert.ok(lamp.campaign.isolationLoss && lamp.campaign.barrier);
hit(lamp,ray.source);assert.ok(!lamp.campaign.barrier);assert.equal(lamp.campaign.batteries,1);
const dodge=isolate(play(1));tick(dodge);dodge.x=308;run(dodge,90);assert.equal(dodge.campaign.isolationLoss,0);
const arb=isolate(play(4));assert.ok(arb.campaign.pair);run(arb,240);
assert.equal(arb.campaign.order,1);assert.ok(!arb.campaign.pair);run(arb,240);assert.equal(arb.campaign.order,2);
const last=()=>{const s=play(5,ticket(),'base');for(let i=0;i<3;i++) skip(s);return isolate(s);};
const end=last(),c=end.campaign,boss=end.enemies.find(e=>e.nexus);
assert.ok(c.pair && boss.phase===1);hit(end,c.pair.front);assert.ok(!c.pair);
end.rush=5;hit(end,boss);assert.equal(boss.hp,boss.maxHp/2);assert.equal(boss.phase,2);
assert.ok(end.rush>4 && c.blocks.length===2 && !end.zones.some(z=>z.source===boss));
end.x=boss.x;run(end,96);assert.ok(c.clears);hit(end,boss);
assert.equal(boss.phase,3);assert.equal(boss.hp,boss.maxHp/4);assert.equal(end.charge,end.capacity);
assert.ok(boss.resist);end.x=boss.x;assert.ok(cast(end,'support'));run(end,35);assert.ok(c.lastTrains);
const timeout=last();timeout.rt.time=180;tick(timeout);assert.equal(timeout.result,'defeat');assert.ok(timeout.campaign.timeout);
let wins=0;
for(const {id:levelId} of stages) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const p={...ticket(60,2),shot,secondary},before=structuredClone(p);
    const s=start(p,seed,{levelId,practice:'base'}),c=s.campaign;
    while(!s.result) {
      if(s.rt.mode==='LEVEL_UP') assert.ok(s.refit && choose(s,offers(s)[s.rt.offerId===2?0:1]));
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        const warnings=s.zones.length+Number(!!(c.redAlert || c.outage))+Number(c.arbiter)+
          s.enemies.filter(e=>e.warp || e.sail || e.feeding).length;
        assert.ok(warnings<=2,`${levelId} ${s.rt.wave} ${s.waveFrame}: ${warnings} ${s.zones.map(z=>z.name)}`);
        assert.ok(s.enemies.length<=LIMIT && c.peakBlocks<=4);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} ${seed} wave ${s.rt.wave} leaks ${s.leaks} at ${s.rt.time}`);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.relaySaved);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);assert.equal(practiceReport(s).core.saved,0);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);wins++;
  }
}
console.log(`PASS: 180 parts spent exactly, ten stamps, relay, batteries, arbitration, three phases and ${wins} unassisted clears`);

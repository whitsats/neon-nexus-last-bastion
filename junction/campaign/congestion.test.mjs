import assert from 'node:assert/strict';
import { defaults, SHOTS } from '../kit.js';
import { action, cast, start, tick, pause, nextWave, offers, choose } from '../battle.js';
import { STAGES } from './progression.js';
import { LIMIT } from '../mission.js';

const loop='n03-r3',jam='n03-r4';
function run(levelId,rank=0,config={},seed=42,practice=rank?'grown':'base') {
  const p={...defaults(),...config};
  p.campaign.cleared=STAGES.slice(0,16).map(l=>l.id);
  if(rank) p.campaign.equipped=['boots','cutter'];
  if(rank===2) p.campaign.mastered=['cutter'];
  return start(p,seed,{levelId,practice});
}
function isolate(s,wave=1) {
  while(s.rt.wave<wave) {s.rt.mode='WAVE_BREAK';nextWave(s);}
  s.autoDelay=3600;s.reload=s.nextPack=60;return s;
}
const frames=(s,n)=>{for(let i=0;i<n;i++) tick(s);};
function frozen(s) {
  pause(s);const snapshot=JSON.stringify(s);frames(s,96);assert.equal(JSON.stringify(s),snapshot);pause(s);
}
function hit(s,e,amount) {
  s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,amount,life:1,volley:{},hit:[]});tick(s);
}
function repeat() {
  const s=isolate(run(loop,0,{skills:['rush','guard']}));
  assert.equal(action(s,'protocol').cd,12);assert.equal(s.campaign.total,24);
  assert.ok(s.campaign.toolLoop && s.campaign.links && !s.campaign.audit && !s.campaign.rot);
  assert.equal(s.campaign.pair.extra,null);
  assert.ok(cast(s,'rush'));s.cooldowns.rush=0;assert.ok(cast(s,'rush'));
  assert.equal(s.zones.length,1);assert.equal(s.zones[0].frames,84);
  return isolate(s); // Rush resets reload; don't let the next shot break the pair in this probe.
}
// No manual cast or cooldown manipulation: steer at the beam and let the
// first two automatic actions resolve before the protocol can push it away.
const auto=run(loop,0,{skills:['burst','rush'],shot:'bounce',crew:2});
const lane=auto.campaign.pair.front.x;
for(let f=0;f<37;f++) tick(auto,{pointerX:lane});
assert.equal(auto.casts,2);assert.equal(auto.campaign.alternations,1);assert.equal(auto.campaign.pair,null);
assert.equal(auto.campaign.cuts+auto.campaign.pierces+auto.protocolCasts,0);
const swap=repeat();assert.ok(cast(swap,'guard'));
assert.equal(swap.campaign.alternations,1);assert.equal(swap.campaign.pair,null);
assert.equal(swap.campaign.cancelled,0);assert.equal(swap.zones.length,0);
const cancel=repeat();assert.ok(cast(cancel,'protocol'));
assert.ok(cancel.campaign.pair,'protocol is not an alternating ordinary skill');
frames(isolate(cancel),170); // Keep the automatic leak guard from becoming a real second skill.
assert.equal(cancel.campaign.cancelled,1);assert.equal(cancel.campaign.shocks,0);
assert.equal(cancel.campaign.alternations,0);assert.ok(cancel.campaign.pair);
const late=repeat();frames(late,83);frozen(late);tick(late);
assert.equal(late.campaign.echoLoss,6);assert.equal(late.zones.length,1);
assert.ok(late.zones[0].shock);assert.equal(late.zones[0].frames,84);assert.equal(late.zones[0].radius,42);
frames(late,83);assert.equal(late.rt.hp,114);frozen(late);tick(late);assert.equal(late.campaign.shockLoss,6);
assert.equal(late.zones.length,0);assert.equal(late.casts,2);
const away=repeat();away.x+=64;frames(away,84);assert.equal(away.zones[0].x,180);
frames(away,84);assert.equal(away.rt.hp,120);assert.equal(away.campaign.shocks,1);
isolate(away,2);assert.equal(away.campaign.lastSkill,null);assert.equal(away.campaign.pair,null);

// The repairer and its target are real enemies. The five specks are not:
// they may soak a round, but never advance the ticket, a combo or a refund.
const bee=s=>s.enemies.find(e=>e.bee),noise=s=>s.enemies.filter(e=>e.noise);
const bay=isolate(run(jam,2,{secondary:'fan'}));
assert.equal(bay.campaign.total,35);assert.equal(bay.campaign.pair,null);
assert.equal(noise(bay).length,5);assert.ok(noise(bay).every(e=>e.fake));
const worker=bee(bay),target=worker.repairTarget;
assert.equal(worker.hp,44);assert.equal(worker.beam,144);assert.equal(target.type,'dependency-brute');
hit(bay,noise(bay)[0],10);
assert.equal(noise(bay).length,4);assert.equal(bay.campaign.enemyFrames,2);
assert.equal(bay.campaign.volleys+bay.primer+bay.kills+bay.xpBank+bay.campaign.hits,0);assert.equal(bay.charge,3);
for(const e of noise(bay)) e.y=412;
tick(bay);assert.equal(bay.leaks+bay.blocked,0);assert.equal(bay.rt.hp,126);
target.hp=80;bay.frost=1;frames(bay,59);assert.equal(worker.beam,142);frozen(bay);
frames(bay,141);assert.equal(target.hp,80);tick(bay);assert.equal(target.hp,124);
assert.equal(bay.campaign.repairs,1);frames(bay,30);assert.equal(target.hp,124);
hit(bay,worker,80);assert.equal(bay.campaign.returns,0,'late kills do not dispatch');
const lost=isolate(run(jam)),dead=bee(lost).repairTarget;
hit(lost,dead,500);frames(lost,150);assert.ok(dead.hp<=0);assert.equal(lost.campaign.repairs,0);
// The last visible tick must work for a bullet, just like an auto skill.
// Settle the whole hit batch before a surviving worker attempts its repair.
for(const targetName of ['bee','brute','beam','late']) {
  const s=isolate(run(jam,targetName==='beam'?2:0),2);
  const worker=bee(s),front=worker.repairTarget;
  front.hp=80;
  frames(s,143);assert.equal(worker.beam,1);frozen(s);
  if(targetName==='late') {tick(s);assert.equal(worker.beam,0);assert.equal(front.hp,124);}
  if(targetName==='beam') hit(s,front,10);
  else hit(s,targetName==='brute'?front:worker,120);
  assert.equal(s.campaign.returns,Number(targetName==='bee'),targetName);
  assert.equal(s.campaign.repairs,Number(targetName==='late'),targetName);
  if(targetName==='brute') assert.ok(front.hp<=0);
  if(targetName==='beam') {
    assert.equal(s.campaign.sideCuts,1);assert.equal(worker.repairTarget,null);
    assert.equal(front.hp,70);assert.equal(worker.beam,0);
  }
}
const intercept=isolate(run(jam));hit(intercept,bee(intercept),80);
assert.equal(intercept.kills,1);assert.equal(intercept.xpBank,2);assert.equal(intercept.campaign.returns,1);
assert.equal(intercept.launches,0);assert.equal(intercept.charge,4);assert.ok(intercept.trains[0].rescue);
frames(intercept,90);assert.equal(intercept.campaign.swept,5);assert.equal(intercept.campaign.repairs,0);
assert.equal(intercept.charge,4);assert.equal(intercept.kills,1);assert.equal(intercept.xpBank,2);
const clear=isolate(run(jam));clear.sent=clear.plan.length;clear.enemies=noise(clear);tick(clear);
assert.equal(clear.rt.mode,'WAVE_BREAK','noise never blocks a wave');

for(const rank of [1,2]) {
  const s=isolate(run(jam,rank),2),pair=s.campaign.pair;
  assert.ok(pair.extra && bee(s).repairTarget===pair.front);
  hit(s,pair.front,10);assert.equal(pair.cutUntil,1+rank*60);
  assert.equal(s.campaign.sideCuts,rank-1);assert.equal(!!bee(s).repairTarget,rank===1);
  frozen(s);frames(s,rank*60-2);const hp=pair.front.hp;
  hit(s,pair.front,10);assert.equal(pair.front.hp,hp-10);
  hit(s,pair.front,50);assert.equal(pair.front.hp,hp-51);assert.equal(s.campaign.cuts,1);
  frames(s,144-s.waveFrame);assert.equal(s.campaign.repairs,2-rank);
  isolate(s,3);assert.ok(!s.campaign.cutUsed && s.campaign.pair && bee(s).repairTarget);
}
const bare=isolate(run(jam,2,{},42,'base'),2);hit(bare,bare.campaign.pair.rear,50);
assert.equal(bare.campaign.cuts,0);assert.equal(bare.campaign.pair.rear.hp,101);
const old=isolate(run('n03-r2',2)),extra=old.campaign.pair.extra;
hit(old,old.campaign.pair.front,10);assert.equal(old.campaign.pair.extra,null);assert.ok(extra.speed>old.campaign.pair.front.speed);
assert.equal(old.campaign.sideCuts,1);assert.equal(old.campaign.pair.cutUntil,121);

for(const levelId of [loop,jam]) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(x=>x!==shot)]) for(let seed=0;seed<8;seed++) {
    const s=run(levelId,0,{shot,secondary},seed),c=s.campaign;
    let spiders=0,bees=0;
    for(let i=0;i<7210 && !s.result;i++) {
      if(s.rt.mode==='LEVEL_UP') {assert.ok(s.refit);choose(s,offers(s)[s.rt.offerId===2?0:1]);}
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        if(!s.waveFrame) {
          spiders+=s.plan.filter(e=>e.spider).length;bees+=Number(!!bee(s));
          assert.equal(noise(s).length,levelId===jam?5:0);
        }
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        assert.ok(s.enemies.length<=LIMIT && s.zones.length<=2);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} seed ${seed}`);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits);
    if(levelId===loop) assert.ok(spiders && c.stopped+c.jumps===spiders);
    else assert.equal(bees,3);
  }
}
// Same 16-stop ticket and steering policy, not a recording of identical
// inputs. Cutting the repair beam must be observable without injecting hits.
for(const levelId of [loop,jam]) {
  const groups=[0,1,2].map(rank=>{
    const totals={rank,wins:0,cuts:0,sideCuts:0,repairs:0,leaks:0,bootUses:0};
    for(const shot of Object.keys(SHOTS)) for(let seed=0;seed<40;seed++) {
      const p={...defaults(),crew:3,shot};
      p.campaign.cleared=STAGES.slice(0,16).map(l=>l.id);
      p.campaign.equipped=rank?['boots','cutter']:['boots'];
      if(rank===2) p.campaign.mastered=['cutter'];
      const s=start(p,seed,{levelId,practice:'grown'});
      let pointerX=180;
      while(!s.result) {
        if(s.rt.mode==='LEVEL_UP') assert.ok(choose(s,offers(s)[s.rt.offerId===2?0:1]));
        else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
        else {
          if(s.waveFrame%48===0) pointerX=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0]?.x??180;
          tick(s,{pointerX});
        }
      }
      totals.wins+=Number(s.result==='victory');totals.leaks+=s.leaks;
      for(const key of ['cuts','sideCuts','repairs','bootUses']) totals[key]+=s.campaign[key];
    }
    return totals;
  });
  console.log(levelId);console.table(groups);
  const [off,basic,master]=groups;
  assert.ok(groups.every(row=>row.wins===120));assert.equal(off.cuts,0);
  assert.ok(basic.cuts && master.cuts);assert.equal(off.sideCuts+basic.sideCuts,0);
  if(levelId===jam) {
    assert.ok(master.sideCuts>0 && master.repairs<basic.repairs);
    assert.ok(groups.every(row=>row.bootUses===0));
  } else {
    assert.equal(master.sideCuts,0);assert.ok(groups.every(row=>row.bootUses>0));
  }
}
console.log('PASS: tool chains, delayed shock, bee repair, noise isolation, 120-frame cuts, 144 unassisted clears and 720 stamp runs');

import assert from 'node:assert/strict';
import { defaults, settle, SHOTS } from '../kit.js';
import { start, tick, pause, cast, action, nextWave, offers, choose } from '../battle.js';
import { LEVELS } from '../data/content.js';
import { LIMIT } from '../mission.js';
import { practiceReport } from './comparison.js';

const elite='n03-e',hub='n03-b';
function ticket(count=18,kit={}) {
  const p={...defaults(),...kit};
  p.campaign.cleared=LEVELS.slice(0,count).map(l=>l.id);
  p.campaign.equipped=['boots','cutter'];
  return p;
}
const play=(levelId,practice='base',p=ticket(),seed=42)=>start(p,seed,{levelId,practice});
assert.throws(()=>play(elite,null,ticket(15)),RangeError);
assert.throws(()=>play(hub,null,ticket(16)),RangeError);
assert.throws(()=>play(hub,'base',ticket(17)),RangeError);
for(const levelId of [elite,hub]) {
  const s=play(levelId),c=s.campaign,plan=[];
  assert.equal(c.level.victory.waves,4);assert.equal(c.level.victory.timeLimit,levelId===elite?150:180);
  assert.equal(c.total,levelId===elite?22:42);
  assert.equal(action(s,'protocol').cd,levelId===elite?12:13.5);
  assert.ok(c.links && c.toolLoop && !c.audit && !c.gate && !c.parser && !c.rot);
  assert.equal(c.index,levelId===elite);assert.equal(c.retry,levelId===elite);
  for(let wave=1;wave<=4;wave++) {
    if(wave>1) {s.rt.mode='WAVE_BREAK';nextWave(s);}
    assert.equal(s.plan.filter(e=>e.boss).length,Number(levelId===hub && wave===4));
    plan.push(...s.plan.filter(e=>!e.boss));
  }
  for(const {enemy,count} of c.level.enemyPacks) assert.equal(plan.filter(e=>e.type===enemy).length,count,enemy);
  assert.equal(plan.length,c.total-Number(levelId===hub));
  assert.ok(levelId===elite?plan.some(e=>e.sac):plan.some(e=>e.role==='relay'));
}
const trial=ticket(17),snapshot=structuredClone(trial);
for(let attempt=0;attempt<2;attempt++) {
  const s=play(hub,null,trial);
  assert.ok(s.campaign.cutLoan && s.campaign.cutMaster && !s.campaign.bootLoan && !s.campaign.loan);
  s.rt.time=180;tick(s);assert.equal(s.result,'defeat');assert.ok(s.campaign.timeout);
  assert.equal(settle(trial,s).earned,0);assert.deepEqual(trial,snapshot);
}
for(const [count,practice,on,paid,master] of [[17,null,false,false,false],[17,null,true,true,true],
  [18,null,true,false,false],[18,'base',true,true,false],[18,'grown',true,true,true],[18,'grown',true,false,false]]) {
  const p=ticket(count);if(!on) p.campaign.equipped=[];if(paid) p.campaign.mastered=['cutter'];
  const c=play(hub,practice,p).campaign;assert.equal(c.cutLoan,false);assert.equal(c.cutMaster,master);
}
assert.equal(play(elite,null,ticket(16)).campaign.cutLoan,false);

function isolate(s,wave=1) {
  while(s.rt.wave<wave) {s.rt.mode='WAVE_BREAK';nextWave(s);}
  s.reload=s.nextPack=60;s.autoDelay=3600;return s;
}
const frames=(s,n)=>{for(let i=0;i<n;i++) tick(s);};
function frozen(s) {
  pause(s);const snapshot=JSON.stringify(s);frames(s,120);assert.equal(JSON.stringify(s),snapshot);pause(s);
}
function hit(s,e,amount,extra={}) {
  s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,amount,life:1,volley:{},hit:[],...extra});tick(s);
}
function warning() {
  const s=isolate(play(elite)),c=s.campaign;
  s.enemies=[];s.sent=4;s.nextPack=2/60;s.rt.time=628/60;
  tick(s);assert.equal(c.preview,null);tick(s);
  assert.equal(c.preview.at,720);assert.ok(!c.lowest && !c.pair);
  const bait=s.enemies.find(e=>e.fakeEnd);
  assert.ok(bait?.fake && bait.hp===1 && bait.x===c.preview.x);
  return s;
}
const stop=warning();hit(stop,stop.enemies.find(e=>e.fakeEnd),10);
assert.equal(stop.kills+stop.xpBank+stop.campaign.misfires,0);assert.equal(stop.charge,3);
frames(stop,88);frozen(stop);tick(stop);
assert.equal(stop.campaign.disarmed,1);assert.equal(stop.campaign.swaps,1);assert.equal(stop.campaign.pair,null);
assert.ok(stop.campaign.lowest);frames(stop,179);assert.ok(stop.campaign.lowest);tick(stop);assert.ok(!stop.campaign.lowest);
const late=warning(),brute=late.enemies.find(e=>e.solo);
late.enemies.push({...brute,id:++late.serial,hp:20,x:360-brute.x});
frames(late,89);assert.equal(late.campaign.pair,null);frozen(late);tick(late);
const link=late.campaign.pair;
assert.equal(link.front.hp,20);assert.equal(link.rear.type,'loop-drone');assert.ok(!link.rear.fake);
assert.equal(late.campaign.reroutes,1);assert.ok(!late.enemies.some(e=>e.fakeEnd));
hit(late,link.rear,100);assert.equal(late.campaign.pair,null);
const carry=warning();isolate(carry,2);frames(carry,90);
assert.equal(carry.campaign.swaps,1);assert.equal(carry.campaign.disarmed,0,'wave break is not an interception');
const cut=isolate(play(elite,null,ticket(16)),2),c=cut.campaign;
frames(cut,10);assert.equal(c.longestBare,0);
hit(cut,c.pair.rear,1);frames(cut,60);frozen(cut);frames(cut,5);
assert.equal(c.longestBare,60);assert.equal(c.bare,0);assert.equal(c.cutFrames,0);
const survivor=c.pair.front;hit(cut,c.pair.rear,500);frames(cut,74);
assert.equal(c.longestBare,74);assert.equal(c.bare,74);
cut.enemies.push({id:++cut.serial,type:'loop-drone',x:survivor.x,y:survivor.y-30,hp:44,speed:0});
cut.rt.time=629/60;frames(cut,91);assert.equal(c.pair,null,'dead endpoints cannot be replaced after a break');
hit(cut,survivor,500);tick(cut);assert.equal(c.bare,0);assert.ok(c.longestBare>74);
isolate(cut,3);assert.equal(c.bare,0);assert.ok(c.longestBare>74);

const finale=()=>isolate(play(hub,'base',ticket(18,{skills:['frost','burst']})),4);
const core=s=>s.enemies.find(e=>e.hub),bee=s=>s.enemies.find(e=>e.relay);
const ring=finale(),pair=ring.campaign.pair,centre=core(ring);
assert.equal(centre.hp,640);assert.equal(centre.phase,1);assert.equal(centre.state,undefined);
assert.equal(ring.sent,4);assert.equal(bee(ring),undefined);
frames(ring,30);assert.notEqual(pair.front.x,centre.x);assert.equal(pair.front.x+pair.rear.x,centre.x*2);
assert.equal(pair.front.y+pair.rear.y,440);assert.ok(ring.zones.some(z=>z.anchor));
const xy=[pair.front.x,pair.front.y];assert.ok(cast(ring,'frost'));frames(ring,10);
assert.deepEqual([pair.front.x,pair.front.y],xy);assert.ok(ring.zones[0].frames<60,'core clock keeps running');
frozen(ring);const oldX=centre.x;
hit(ring,centre,2000);assert.equal(centre.hp,320);assert.equal(centre.phase,2);assert.equal(centre.x,360-oldX);
assert.equal(ring.campaign.pair,null);assert.equal(ring.zones.length,0);assert.ok(ring.frost && ring.link);
assert.equal(ring.sent,5);assert.equal(bee(ring).x,centre.x);assert.equal(bee(ring).beam,144);
ring.x=centre.x;assert.ok(cast(ring,'burst'));assert.equal(ring.campaign.frozenBursts,1);
assert.equal(ring.campaign.interrupted,1);assert.equal(ring.launches+ring.campaign.returns,0);
for(const fork of [true,false]) {
  const s=finale(),{front,rear}=s.campaign.pair;
  hit(s,front,5);hit(s,rear,5);assert.equal(s.campaign.hubPierces,0);
  hit(s,rear,5,{hit:[front.id],fork});assert.equal(s.campaign.hubPierces,Number(!fork));
  assert.equal(!!s.campaign.pair,fork);
}
for(const finish of ['shot','star','late','core']) {
  const s=finale(),c=s.campaign,b=core(s);hit(s,b,2000);const worker=bee(s);
  assert.equal(worker.beam,144);s.frost=1;frames(s,59);assert.equal(worker.beam,144);
  frames(s,143);assert.equal(worker.beam,1);frozen(s);
  if(finish==='late') {
    tick(s);assert.equal(c.reconnects,1);assert.equal(c.pair.front,b);assert.equal(c.pair.rear,worker);
    hit(s,b,50);assert.equal(b.hp,279);hit(s,worker,500);assert.equal(c.pair,null);
  } else if(finish==='star') {
    worker.hp=14;c.growth.stars=1;c.pending={id:b.id,x:worker.x,y:worker.y};tick(s);
    assert.equal(c.starKills,1);
  } else hit(s,finish==='core'?b:worker,500);
  assert.equal(c.interrupted,Number(['shot','star'].includes(finish)));
  assert.equal(c.reconnects,Number(finish==='late'));assert.equal(worker.beam,0);
  if(finish==='core') assert.ok(!s.zones.length && !c.pair);
}
const buzzer=finale();hit(buzzer,core(buzzer),2000);hit(buzzer,bee(buzzer),100);
buzzer.enemies=[core(buzzer)];buzzer.rt.time=180-1/60;hit(buzzer,core(buzzer),500);tick(buzzer);
assert.equal(buzzer.result,'victory');assert.equal(buzzer.kills,2);

for(const levelId of [elite,hub]) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(x=>x!==shot)]) for(let seed=0;seed<8;seed++) {
    const p=ticket(18,{shot,secondary}),before=structuredClone(p);
    const s=play(levelId,'base',p,seed),c=s.campaign;
    assert.equal(s.rt.maxHp,120);
    while(!s.result) {
      if(s.rt.mode==='LEVEL_UP') {assert.ok(s.refit && choose(s,offers(s)[s.rt.offerId===2?0:1]));}
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        assert.ok(s.enemies.length<=LIMIT && s.zones.length+Number(!!c.preview)+Number(s.enemies.some(e=>e.beam))<=2);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} seed ${seed}`);
    assert.equal(s.kills+s.leaks+s.blocked,c.total);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !c.hits && !c.cuts);
    assert.equal(settle(p,s).earned,0);assert.deepEqual(p,before);
    const report=practiceReport(s).shield;
    if(levelId===elite) {
      assert.ok(c.swaps && c.bursts && c.longestBare>0);
      assert.equal(report.longestBare,c.longestBare/60);assert.equal(report.reroutes,c.reroutes);
    } else {
      assert.equal(c.reconnects+c.interrupted,1);
      assert.equal(report.interrupted,c.interrupted);assert.equal(report.hubPierces,c.hubPierces);
    }
  }
}
console.log('PASS: dispatcher, rotating hub, reconnection, cutter loan and 144 unassisted clears');

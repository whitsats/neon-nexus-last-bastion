import assert from 'node:assert/strict';
import { defaults, settle, SHOTS } from '../kit.js';
import { start, tick, action, cast, nextWave, pause, choose, offers } from '../battle.js';
import { inZone, canPerfect, dash } from '../mobility.js';
import { LIMIT } from '../mission.js';

function play(id='n01-e',options={}) {
  const p={...defaults(),secondary:'fan',...options};
  p.campaign.cleared=['n01-r1','n01-r2','n01-r3','n01-r4'];
  if(id==='n01-b') p.campaign.cleared.push('n01-e');
  p.campaign.equipped=['afterglow'];
  return start(p,42,{levelId:id});
}
const run=(s,n,pointerX)=>{for(let i=0;i<n;i++) tick(s,{pointerX});};
const audit=play();
assert.equal(audit.campaign.total,23);
assert.equal(audit.enemies.filter(e=>e.fake).length,2);
const decoy=audit.enemies.find(e=>e.fake), real=audit.enemies.find(e=>!e.fake);
assert.equal(real.type,'confabulator');assert.notEqual(decoy.x,real.x);
audit.autoDelay=600; audit.x=decoy.x; audit.rt.energy=0;run(audit,60);
assert.equal(audit.campaign.misfires,2);assert.equal(audit.kills,0);assert.equal(audit.charge,3);
assert.equal(audit.primer,0);assert.equal(audit.xpBank,0);assert.equal(audit.campaign.hits,0);
assert.ok(Math.abs(audit.rt.energy-2.8)<1e-6);
audit.rt.time=18;tick(audit);assert.ok(Math.abs(audit.rt.energy-2.8-4/60)<1e-6);
const shock=play();shock.autoDelay=600;shock.reload=10;shock.nextPack=10;
assert.ok(cast(shock,'guard'));shock.cooldowns.guard=0;assert.ok(cast(shock,'guard'));
assert.equal(shock.zones.length,1);assert.equal(shock.zones[0].frames,84);
shock.guard=0;run(shock,83);assert.equal(shock.rt.hp,120);tick(shock);assert.equal(shock.campaign.shockLoss,6);
const flags=play();flags.rt.wave=3;flags.rt.mode='WAVE_BREAK';nextWave(flags);
const fake=flags.enemies.find(e=>e.fake);assert.ok(fake.marked && !fake.signal);
flags.autoDelay=600;run(flags,60,fake.x);
assert.equal(flags.campaign.misfires,1);assert.equal(flags.zones.length,0);
flags.reload=10;run(flags,60);assert.equal(flags.campaign.taxes,1);

const b=play('n01-b');assert.equal(b.campaign.total,34);assert.ok(b.campaign.refined && b.campaign.loan);
b.rt.time=20;assert.equal(action(b,'burst').cost,35);assert.equal(action(b,'protocol').cost,20);
assert.equal(action(b,'protocol').cd,13.5);b.rt.time=25;assert.equal(action(b,'burst').cost,30);
const p=defaults();p.campaign.cleared=['n01-r1','n01-r2','n01-r3','n01-r4','n01-e'];
const boss=()=>start(p,42,{levelId:'n01-b'});
assert.ok(!boss().campaign.refined);p.campaign.equipped=['afterglow'];
const before=structuredClone(p);assert.ok(boss().campaign.loan);assert.deepEqual(p,before);
p.campaign.mastered=['afterglow'];assert.ok(boss().campaign.refined && !boss().campaign.loan);
p.campaign.mastered=[];p.campaign.cleared.push('n01-b');assert.ok(!boss().campaign.refined);

function finalWave(options={}) {
  const s=play('n01-b',options);s.rt.wave=3;s.rt.mode='WAVE_BREAK';nextWave(s);
  s.enemies=s.enemies.filter(e=>e.boss);s.nextPack=60;s.autoDelay=600;
  assert.equal(s.enemies.length,1);assert.equal(s.enemies[0].phase,1);return s;
}
const focus=finalWave(), core=focus.enemies[0];
run(focus,100,core.x);assert.equal(focus.campaign.breaks,1);assert.equal(core.state,'open');
const fan=finalWave({shot:'fan',secondary:null});fan.ranks.pellets=1;fan.x=fan.enemies[0].x;
run(fan,34);assert.equal(fan.enemies[0].stagger,1,'two central pellets hit but count as one volley');
run(fan,35);assert.equal(fan.campaign.breaks,1);
const train=finalWave();train.x=train.enemies[0].x;train.charge=6;train.reload=20;
assert.ok(cast(train,'support'));run(train,40);assert.equal(train.campaign.breaks,1);
const ice=finalWave({skills:['frost','rush']});const machine=ice.enemies[0];
assert.ok(cast(ice,'frost'));const left=machine.frames;run(ice,30);
assert.equal(machine.stagger,1);assert.equal(machine.frames,left-30);
const late=finalWave();late.reload=30;run(late,180);
assert.equal(late.campaign.taxes,1);assert.equal(late.zones.length,1);
const z=late.zones[0];assert.equal(z.gaps.length,2);assert.equal(z.frames,96);
for(const x of z.gaps) {
  late.x=x;assert.ok(!inZone(late,z));late.x=x+z.radius;assert.ok(!inZone(late,z));
  late.x++;assert.ok(inZone(late,z));
}
pause(late);const snap=JSON.stringify(late);run(late,120);assert.equal(JSON.stringify(late),snap);pause(late);
run(late,96,z.gaps[0]);assert.equal(late.campaign.passed,1);assert.equal(late.rt.hp,120);
const hit=finalWave();hit.reload=30;run(hit,276);assert.equal(hit.campaign.ringLoss,12);
const dodge=finalWave();dodge.reload=30;run(dodge,261);assert.ok(canPerfect(dodge,dodge.zones[0]));
assert.ok(dash(dodge,1));run(dodge,15);assert.equal(dodge.perfects,1);assert.equal(dodge.campaign.ringLoss,0);
const turn=finalWave();const e=turn.enemies[0],old=e.x;
turn.reload=30;run(turn,180);const first=turn.zones[0];turn.rush=3;turn.reload=0;e.hp=e.maxHp/2+1;
run(turn,65,old);assert.equal(e.phase,2);assert.equal(e.x,360-old);assert.ok(turn.rush>0);
assert.equal(turn.zones.length,1);assert.ok(!turn.zones.includes(first));
turn.rt.time=180;tick(turn);assert.equal(turn.result,'defeat');assert.ok(turn.campaign.timeout);
assert.equal(settle(p,turn).earned,1);assert.equal(settle(p,turn),null);
// A fatal hit on the final shell cancels a pending ring immediately. The
// spent train cannot score another hit or charge itself after settlement.
const end=finalWave();const last=end.enemies[0];last.phase=2;last.hp=1;
end.sent=end.plan.length;end.reload=30;run(end,180);assert.equal(end.zones.length,1);
end.x=last.x;end.charge=end.capacity;assert.ok(cast(end,'support'));run(end,100);
assert.equal(end.result,'victory');assert.equal(end.zones.length,0);assert.equal(end.campaign.ringLoss,0);
assert.equal(end.kills,1);assert.equal(end.charge,0);assert.equal(end.supportKills,1);
// Naked practice: no stars, stamp, shop or crew protocol. A pilot who can
// read the violet ring needs neither the scanner nor a particular pairing.
for(const levelId of ['n01-e','n01-b']) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(k=>k!==shot)]) for(let seed=0;seed<8;seed++) {
    const s=start({...p,shot,secondary},seed,{levelId,practice:'base'});
    for(let i=0;i<10810 && !s.result;i++) {
      if(s.rt.mode==='LEVEL_UP') choose(s,offers(s)[s.rt.offerId===2?0:1]);
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const front=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:front?.x??180});
        assert.ok(s.enemies.length<=LIMIT);
        assert.ok(s.enemies.filter(e=>e.fake).length<=2);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} seed ${seed}`);
    assert.equal(s.campaign.hits,0);assert.equal(s.protocolCasts,0);
  }
}
console.log('PASS: audit decoys, cold start, aftershock, loan, quota, two core counters, ring geometry, phase reset and timeout');

import assert from 'node:assert/strict';
import { defaults, SHOTS } from '../kit.js';
import { start, tick, pause, nextWave, cast, offers, choose } from '../battle.js';
import { inZone, dash } from '../mobility.js';
import { LIMIT } from '../mission.js';
import { STAGES } from './progression.js';

const eleven='n02-e', twelve='n02-b';
function play(levelId,{practice=null,seed=42,equipped=['boots'],mastered=[],...kit}={}) {
  const p={...defaults(),...kit};
  p.campaign.cleared=STAGES.slice(0,practice?12:levelId===eleven?10:11).map(l=>l.id);
  Object.assign(p.campaign,{equipped,mastered});
  const snap=structuredClone(p),s=start(p,seed,{levelId,practice});
  assert.deepEqual(p,snap);return s;
}
const run=(s,n,input)=>{for(let i=0;i<n;i++) tick(s,input);};
function isolate(s) { s.nextPack=60;s.autoDelay=3600;s.reload=60;return s; }
function finale(options={}) {
  const s=play(twelve,{practice:'base',...options});
  s.rt.mode='WAVE_BREAK';s.rt.wave=3;nextWave(s);return isolate(s);
}
const hit=(s,e,amount)=>s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,amount,life:1,volley:{},hit:[]});
const index=play(eleven),c=index.campaign;
assert.equal(c.total,19);assert.ok(c.rot && c.ambush && c.index && c.flood && !c.audit && !c.pins);
assert.ok(index.enemies.some(e=>e.fake && e.hp===1));assert.equal(c.mud.x,116);
assert.ok(!c.bootLoan && !c.bootMaster);
// Simulate a wave ending between the preview and the clock boundary. Even
// when the original mimic dies, the indexed copy has a visible, fixed rail.
const bait=()=>{
  const s=isolate(play(eleven,{practice:'base',crew:3}));
  s.enemies=[{id:20,x:180,y:260,hp:52,speed:0},{id:21,x:308,y:60,hp:118,tank:true,speed:0}];
  run(s,629);assert.equal(s.campaign.expansions,1);assert.ok(!s.campaign.preview);
  tick(s);assert.equal(Math.abs(s.campaign.preview.x-180),64);
  pause(s);const still=JSON.stringify(s);run(s,10);assert.equal(JSON.stringify(s),still);pause(s);
  run(s,89);assert.equal(s.campaign.swaps,0);return s;
};
const warning=bait(),x=warning.campaign.preview.x;
warning.reload=0;tick(warning);
assert.equal(warning.campaign.swaps,1);assert.ok(!warning.campaign.preview);
assert.equal(warning.enemies[0].rot,1);assert.equal(warning.enemies[1].rot,undefined);
assert.equal(warning.enemies.find(e=>e.fake).x,x);
assert.equal(Math.sign(warning.bullets[0].vx),Math.sign(x-180));
warning.reload=10;run(warning,36);assert.equal(warning.campaign.misfires,1);
assert.equal(warning.kills+warning.xpBank,0);assert.equal(warning.charge,3);
const avoid=bait();avoid.x=180-Math.sign(avoid.campaign.preview.x-180)*48;
avoid.reload=0;tick(avoid);run(avoid,16);assert.ok(avoid.enemies[0].hp<52);
const scan=bait();scan.scan=3;scan.reload=0;tick(scan);run(scan,16);assert.ok(scan.enemies[0].hp<52);
const across=bait(),fixed=across.campaign.preview.x;
across.rt.mode='WAVE_BREAK';nextWave(across);isolate(across);tick(across);
assert.ok(across.enemies.some(e=>e.fake && e.x===fixed));assert.equal(across.campaign.swaps,1);
run(across,180);assert.ok(!across.campaign.lowest);assert.ok(!across.enemies.some(e=>e.indexed));

for(const [opts,loan,master] of [[{},true,true],[{equipped:['afterglow']},false,false],
  [{mastered:['boots']},false,true],[{practice:'grown'},false,false],
  [{practice:'base',mastered:['boots']},false,false]]) {
  const s=play(twelve,opts);assert.equal(s.campaign.bootLoan,loan);assert.equal(s.campaign.bootMaster,master);
  assert.ok(!s.campaign.loan && !s.campaign.refined);
}
const both=play(twelve,{practice:'grown',equipped:['boots','afterglow'],mastered:['afterglow','boots']});
assert.ok(both.campaign.refined && both.campaign.bootMaster);assert.equal(both.rt.hp,126);
// The second rehearsal must demonstrate the loan itself. One puddle per
// wave would make the supposedly upgraded boots indistinguishable.
for(const practice of [null,'grown']) {
  const s=play(twelve,{practice});s.rt.mode='WAVE_BREAK';nextWave(s);
  isolate(s);s.enemies=[];s.x=180;run(s,193);
  assert.equal(s.campaign.bootUses,1);const first=s.campaign.mud.x;
  run(s,330);assert.equal(s.campaign.mud.x,360-first);
  assert.equal(s.campaign.bootUses,practice?1:2);
  assert.deepEqual(s.campaign.bootWaves,[0,practice?1:2,0,0]);
  if(!practice) assert.match(s.notice.text,/本波第 2 次/);
}
const gate=finale(),boss=gate.enemies[0];
assert.equal(gate.campaign.total,35);assert.ok(boss.boss && boss.gate && !gate.campaign.parser);
assert.equal(boss.hp,520);assert.equal(boss.phase,1);assert.equal(gate.enemies.filter(e=>e.wall).length,2);
assert.equal(gate.enemies.filter(e=>e.splice).length,1);
const escort=finale(),mite=escort.enemies.find(e=>e.splice),tower=escort.enemies.find(e=>e.id===mite.splice);
const distance=tower.y-mite.y,pace=mite.freeSpeed;
hit(escort,mite,10);tick(escort);assert.equal(mite.hp,5,'splice absorbs 10%');
run(escort,118);assert.ok(Math.abs(tower.y-mite.y-distance)<1e-6);
tick(escort);assert.ok(!mite.splice && mite.speed===pace && tower.y-mite.y<distance);
hit(gate,boss,100);tick(gate);assert.equal(boss.hp,490);
const line=finale(),anchor=line.enemies[0];line.x=anchor.x;line.reload=0;
run(line,33);assert.ok(line.campaign.through>0);assert.ok(anchor.hp<anchor.maxHp);
assert.equal(line.campaign.severed,1);assert.equal(line.launches,0);
const ice=finale({skills:['frost','guard']});assert.ok(cast(ice,'frost'));
assert.equal(ice.campaign.severed,2);assert.ok(!ice.enemies.some(e=>e.splice));
assert.equal(ice.trains.length,0);run(ice,42,{pointerX:52});assert.equal(ice.campaign.returns,1);
assert.equal(ice.launches,0);assert.ok(ice.trains[0].rescue);run(ice,76);
assert.equal(ice.campaign.returns,1);assert.ok(ice.enemies[0].hp<520);
// Health gates cap overkill; shields and old warnings are retired, but
// active player effects survive. The flood clock keeps running under frost.
const priorX=boss.x;gate.rush=5;hit(gate,boss,3000);tick(gate);
assert.equal(boss.hp,260);assert.equal(boss.phase,2);assert.equal(boss.x,360-priorX);
assert.ok(gate.rush>4 && !gate.enemies.some(e=>e.wall || e.splice));
const surge=gate.zones[0];assert.ok(surge.surge && !surge.gaps);assert.equal(surge.frames,96);
for(const x of [52,308]) assert.ok(!inZone({x},surge));assert.ok(inZone({x:180},surge));
gate.frost=2;run(gate,95);assert.equal(gate.rt.hp,120);tick(gate);
assert.equal(gate.rt.hp,108);assert.equal(gate.campaign.surgeLoss,12);assert.equal(gate.campaign.mud.x,surge.x);
run(gate,120);assert.equal(gate.zones[0].x,360-surge.x);
hit(gate,boss,3000);hit(gate,boss,3000);tick(gate);
assert.equal(gate.kills,1);assert.equal(gate.zones.length,0);assert.equal(gate.campaign.mud,null);
const safe=finale(),core=safe.enemies[0];hit(safe,core,3000);tick(safe);run(safe,81);
assert.ok(dash(safe,1));run(safe,15);assert.equal(safe.perfects,1);assert.equal(safe.rt.hp,120);
const timeout=finale();timeout.rt.time=180;hit(timeout,timeout.enemies[0],3000);tick(timeout);
assert.equal(timeout.result,'defeat');assert.ok(timeout.campaign.timeout);assert.equal(timeout.kills,0);

for(const levelId of [eleven,twelve]) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(id=>id!==shot)]) for(let seed=0;seed<8;seed++) {
    const s=play(levelId,{practice:'base',seed,shot,secondary});
    for(let i=0;i<10810 && !s.result;i++) {
      if(s.rt.mode==='LEVEL_UP') { assert.ok(s.refit);choose(s,offers(s)[s.rt.offerId===2?0:1]); }
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        assert.ok(s.enemies.length<=LIMIT && s.zones.length+Number(!!s.campaign.preview)<=2);
        assert.ok(s.enemies.filter(e=>e.fake).length<=2);
      }
    }
    assert.equal(s.result,'victory',`${levelId} ${shot}/${secondary} seed ${seed}`);
    assert.equal(s.kills+s.leaks+s.blocked,s.campaign.total);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !s.campaign.hits);
    if(levelId===eleven) assert.ok(s.campaign.swaps>=2 && s.campaign.expansions===2);
    else assert.ok(s.campaign.surges>=4 && s.campaign.severed===2);
  }
}
console.log('PASS: yellow targeting, ghost economy, boot trial, two walls, alternating floods, 144 unassisted clears');

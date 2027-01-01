import assert from 'node:assert/strict';
import { defaults, SHOTS } from '../kit.js';
import { start, tick, cast, pause, nextWave, choose, offers } from '../battle.js';
import { dash } from '../mobility.js';
import { STAGES } from './progression.js';
import { LIMIT } from '../mission.js';

const seven='n02-r1',eight='n02-r2';
function play(levelId,stamp='afterglow',practice=null,options={},seed=42) {
  const p={...defaults(),...options};
  p.campaign.cleared=STAGES.slice(0,practice?8:levelId===seven?6:7).map(l=>l.id);
  p.campaign.equipped=[stamp];
  return start(p,seed,{levelId,practice});
}
const run=(s,n,input)=>{for(let i=0;i<n;i++) tick(s,input);};
const isolate=s=>{s.autoDelay=600;s.reload=10;s.nextPack=10;return s;};
const rot=isolate(play(seven));
assert.equal(rot.enemies[0].type,'context-eater');assert.equal(rot.enemies[0].hp,118);
assert.equal(rot.enemies[0].plates,1);assert.ok(!rot.enemies[0].boss);
assert.equal(rot.campaign.total,21);assert.equal(rot.rt.maxHp,123);
assert.equal(rot.plan.at(-2).type,'injection-leech');assert.ok(rot.plan.at(-2).swapped);
assert.equal(rot.plan.at(-1).type,'parse-mite');
const target=(id,x=180)=>({id,x,y:300,speed:0,hp:150,maxHp:150,type:'context-eater'});
const shot=(s,e)=>s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,amount:25,life:1,volley:{},hit:[]});
const [hit,untouched,shielded,fake]=rot.enemies=[target(10),target(11,52),{...target(12,308),plates:1},{...target(13),fake:true,ttl:200}];
rot.campaign.growth.stars=0;
rot.rt.time=20-2/60;shot(rot,hit);shot(rot,shielded);tick(rot);
assert.equal(hit.hp,125);assert.equal(shielded.hp,150);assert.equal(rot.campaign.rotChecks,0);
pause(rot);const snapshot=JSON.stringify(rot);run(rot,90);assert.equal(JSON.stringify(rot),snapshot);pause(rot);
tick(rot);assert.equal(rot.campaign.rotChecks,1);assert.equal(rot.campaign.unhit,1);
assert.equal(untouched.rot,1);assert.ok(!hit.rot && !shielded.rot && !fake.rot);
shot(rot,untouched);tick(rot);assert.equal(untouched.hp,127,'one layer absorbs 8%');
rot.rt.time=40-1/60;tick(rot);assert.equal(hit.rot,1);assert.equal(untouched.rot,1);
for(const t of [60,80,100]) {rot.rt.time=t-1/60;tick(rot);}
assert.equal(hit.rot,3);assert.equal(untouched.rot,3);
rot.x=hit.x;rot.charge=rot.capacity;assert.ok(cast(rot,'support'));run(rot,10);
assert.equal(hit.rot,0);assert.equal(hit.hp,25);assert.equal(untouched.rot,3);
const ice=isolate(play(seven,'afterglow',null,{skills:['frost','rush']}));
ice.rt.time=20-1/60;tick(ice);assert.equal(ice.enemies[0].rot,1);
assert.ok(cast(ice,'frost'));assert.equal(ice.enemies[0].rot,0);assert.equal(ice.enemies[0].plates,0);
const stake=isolate(play(seven,'afterglow',null,{shot:'fan',secondary:'rail'}));
const shell=stake.enemies[0];shell.rot=3;stake.primer=2;shot(stake,shell);tick(stake);
assert.equal(shell.plates,0);assert.equal(shell.rot,0);assert.equal(shell.hp,118-24-25-14);
for(const [level,power] of [[seven,14],[eight,18]]) {
  const s=isolate(play(level)),a=target(21),b=target(22,308);
  s.enemies=[a,b];shot(s,a);tick(s);
  assert.equal(s.campaign.hits,1);assert.equal(b.hp,150-power);assert.equal(b.glow,2);
}

const bridge=isolate(play(eight)),spider=bridge.enemies[0],dest=spider.bridgeX;
assert.equal(bridge.campaign.total,21);assert.ok(spider.spider && dest===360-spider.x);
assert.equal(bridge.enemies.length,1);assert.equal(spider.jump,72);assert.ok(!spider.buried);
bridge.frost=.5;run(bridge,29);assert.equal(spider.jump,72);
run(bridge,71);assert.equal(spider.jump,1);assert.equal(bridge.campaign.jumps,0);
tick(bridge);assert.equal(spider.x,dest);assert.equal(bridge.campaign.jumps,1);
assert.equal(bridge.campaign.mud.x,dest);assert.equal(bridge.zones.length,0);
bridge.x=dest;tick(bridge,{axis:1});assert.ok(bridge.x-dest<3);assert.equal(bridge.campaign.slowFrames,1);
const here=bridge.x;assert.ok(dash(bridge,dest<180?1:-1));run(bridge,8);
assert.equal(Math.round(Math.abs(bridge.x-here)),96,'mud never shortens a dash');
const cut=isolate(play(eight));cut.x=cut.enemies[0].x;cut.charge=6;
assert.ok(cast(cut,'support'));run(cut,80);assert.equal(cut.campaign.stopped,1);
assert.equal(cut.campaign.jumps,0);assert.equal(cut.campaign.mud,null);assert.equal(cut.kills,1);
const boots=isolate(play(eight,'boots','grown'));assert.ok(!boots.campaign.afterglow);
run(boots,72);const land=boots.campaign.mud.x;boots.x=land;
tick(boots,{axis:1});assert.ok(boots.x-land>3.9);assert.equal(boots.campaign.bootUses,1);
run(boots,119);assert.equal(boots.campaign.slowFrames,0);
tick(boots);assert.equal(boots.campaign.slowFrames,1);
boots.x=180;tick(boots);boots.x=land;tick(boots);assert.equal(boots.campaign.bootUses,1);
run(boots,58);assert.equal(boots.campaign.mud,null);
boots.rt.mode='WAVE_BREAK';nextWave(boots);assert.ok(boots.campaign.bootReady);
const base=isolate(play(eight,'boots','base'));run(base,72);base.x=base.campaign.mud.x;tick(base);
assert.equal(base.campaign.bootUses,0);assert.equal(base.campaign.slowFrames,1);assert.equal(base.rt.maxHp,120);

// Leave the protocol off across wave changes, with no train, stamp or shop.
for(const level of [seven,eight]) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(id=>id!==shot)]) for(let seed=0;seed<8;seed++) {
    const s=play(level,'boots','base',{shot,secondary},seed);
    for(let i=0;i<7210 && !s.result;i++) {
      if(s.rt.mode==='LEVEL_UP') choose(s,offers(s)[s.rt.offerId===2?0:1]);
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=[...s.enemies].sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        assert.ok(s.enemies.length<=LIMIT && s.enemies.filter(e=>e.jump).length+s.zones.length<=2);
      }
    }
    assert.equal(s.result,'victory',`${level} ${shot}/${secondary} seed ${seed}`);
    assert.ok(s.evolved && !s.protocolCasts && !s.campaign.hits);
    if(level===seven) assert.ok(s.campaign.rotChecks>0);
    else assert.equal(s.campaign.stopped+s.campaign.jumps,3);
  }
}
console.log('PASS: corrosion ticks and counters, star II, bridge interception, boots, mud, 144 unassisted clears');

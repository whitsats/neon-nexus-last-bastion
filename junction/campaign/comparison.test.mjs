import assert from 'node:assert/strict';
import { defaults, settle } from '../kit.js';
import { start, tick, pause, choose, offers, nextWave } from '../battle.js';
import { protect } from '../tactics.js';
import { STAGES } from './progression.js';
import { practiceReport } from './comparison.js';

const p=defaults();
p.campaign.cleared=STAGES.map(l=>l.id);
const original=structuredClone(p);
const play=(practice='grown')=>start(p,42,{levelId:'n01-r1',practice});
const s=play();
assert.equal(practiceReport(s),null,'unfinished runs are not comparisons');
s.reload=10; s.nextPack=10;
s.enemies.push({...s.enemies[0],id:90,fake:true,ttl:120},{...s.enemies[0],id:91,hp:0});
for(let i=0;i<30;i++) tick(s);
assert.equal(s.campaign.enemyFrames,30,'count only living, real targets');
pause(s);tick(s);pause(s);
s.enemies=[];tick(s);
assert.equal(s.campaign.enemyFrames,30,'pause and empty waits are free');
s.rt.time=120;tick(s);
assert.equal(practiceReport(s).average,null,'a timeout must not look like a faster clear');

// Only the escort's star is absorbed. From station 31 on, the second star
// hits the beacon in the same volley and must count as an effective hit.
for(const [count,hits,power] of [[30,1,0],[31,2,16],[60,2,24]]) for(const shield of [true,false]) {
  const ticket=structuredClone(p);ticket.campaign.cleared.length=count;
  const game=start(ticket,42,{levelId:'n01-r1',practice:'grown'}),lead=game.enemies[0];
  const source={...lead,id:100,x:52}, escort={...lead,id:101,x:244,plates:1};
  const before=source.hp;
  if(shield) protect(source,escort);
  game.enemies.push(escort,source);game.nextPack=10;
  for(let i=0;i<40;i++) tick(game);
  assert.equal(game.campaign.hits,hits);
  assert.equal(before-source.hp,power);
  assert.equal(escort.plates,Number(shield));
  assert.equal(game.campaign.absorbed,Number(shield));
  game.rt.time=120;tick(game);
  assert.equal(practiceReport(game).effective,hits-Number(shield));
}

for(const mode of ['base','grown']) {
  const game=play(mode);
  let exposure=0;
  while(!game.result) {
    if(game.rt.mode==='LEVEL_UP') choose(game,offers(game)[0]);
    else if(game.rt.mode==='WAVE_BREAK') nextWave(game);
    else {
      const live=game.enemies.filter(e=>!e.fake && e.hp>0);
      exposure+=live.length;
      tick(game,{pointerX:live.sort((a,b)=>b.y-a.y)[0]?.x??180});
    }
  }
  assert.deepEqual(settle(p,game),{earned:0,first:false});
  const report=practiceReport(game);
  assert.equal(report.won,true);
  assert.equal(report.average,exposure/60/14);
  assert.equal(report.effective>0,mode==='grown');
  assert.equal(report.mode,mode);
  assert.equal(report.seed,42);
  assert.equal(report.levelId,'n01-r1');
  assert.equal(report.shield,undefined,'do not add empty harbor rows to other stations');
  assert.deepEqual(p,original);
}
assert.equal(practiceReport(start(p,42)),null);

// Count occupied intervals, not cuts times nominal duration. A permanent
// break ends the temporary one early, and pauses do not extend it.
for(const rank of [0,1,2]) {
  const ticket=structuredClone(p);
  ticket.campaign.equipped=['cutter'];
  if(rank===2) ticket.campaign.mastered=['cutter'];
  const game=start(ticket,42,{levelId:'n03-r2',practice:rank?'grown':'base'});
  const {front}=game.campaign.pair;
  game.autoDelay=500;game.reload=game.nextPack=60;
  const hit=amount=>{
    game.bullets.push({x:front.x,y:front.y,vx:0,vy:0,amount,life:1,volley:{},hit:[]});tick(game);
  };
  hit(10);
  pause(game);for(let i=0;i<10;i++) tick(game);pause(game);
  for(let i=0;i<74;i++) tick(game);
  hit(300);assert.equal(game.campaign.pair,null);
  for(let i=0;i<10;i++) tick(game);
  game.rt.time=120;tick(game);
  const report=practiceReport(game);
  assert.deepEqual(report.shield,{rank,cuts:Number(rank>0),seconds:[0,1,1.25][rank],sideCuts:Number(rank===2)});
  game.campaign.cuts=7;
  assert.equal(report.shield.cuts,Number(rank>0));
  assert.equal(report.average,null);
}
for(const levelId of ['n03-r3','n03-r4']) {
  const game=start(p,42,{levelId,practice:'grown'});
  const expected=game.campaign.retry?{alternations:1,swapsStopped:2}:{sideCuts:0,returns:2,repairs:1};
  Object.assign(game.campaign,expected);
  game.rt.time=120;tick(game);
  assert.deepEqual(practiceReport(game).shield,{rank:0,cuts:0,seconds:0,...expected});
}
console.log('PASS: practice exposure, shield vs plate, actual cut duration, failure and non-paying summaries');

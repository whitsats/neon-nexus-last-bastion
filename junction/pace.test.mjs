import assert from 'node:assert/strict';
import { defaults, SHOTS } from './kit.js';
import { start, tick, offers, choose, nextWave, reroll, contract, pause } from './battle.js';
import { STAGES } from './campaign/progression.js';
import { validateRuntime } from './core/schema.js';

function timeline(stage,line,shot,seed,risk=false) {
  const p={...defaults(),line,shot};
  if(stage) p.campaign.cleared=STAGES.slice(0,STAGES.indexOf(stage)).map(l=>l.id);
  const s=start(p,seed,stage?{levelId:stage.id}:null);
  const picks=[],rests=[],combined=[];
  for(let i=0;i<10800 && !s.result;i++) {
    if(s.rt.mode==='RUNNING') {
      const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
      tick(s,{pointerX:lead?.x??180});
      continue;
    }
    assert.ok(validateRuntime(s.rt).ok);
    const time=+s.rt.time.toFixed(2), wave=s.rt.wave;
    if(s.rt.mode==='WAVE_BREAK') {
      rests.push(time);
      const bonus=s.cargo+(risk?contract(s).bonus:0);
      nextWave(s,risk); assert.equal(s.cargo,bonus);
      continue;
    }
    assert.equal(s.rt.mode,'LEVEL_UP');
    assert.equal(s.rt.pendingLevelUps,1);
    assert.ok(!s.zones.length && !s.dash,'no interruption during a dodge');
    picks.push(time);
    if(s.refit) { combined.push(time); assert.ok(stage); }
    const hp=s.rt.hp, choice=offers(s)[picks.length===2?1:0];
    assert.ok(choose(s,choice)); assert.equal(choose(s,choice),false);
    assert.equal(s.rt.mode,'RUNNING','one choice returns to combat');
    if(combined.at(-1)===time) {
      assert.equal(s.rt.wave,wave+1); assert.equal(s.rt.hp,Math.min(hp+12,s.rt.maxHp));
    }
    if(picks.length===2) assert.ok(s.evolved);
  }
  const events=[...picks,...rests].sort((a,b)=>a-b);
  for(let i=1;i<picks.length;i++) assert.ok(picks[i]-picks[i-1]>=(stage?4.49:9.99),String(picks));
  for(let i=1;i<events.length;i++) assert.ok(events[i]-events[i-1]>=2.49,String(events));
  assert.ok(s.result); assert.ok(picks.length<=(stage?2:[2,4,6][line]));
  if(stage || !line) {
    assert.equal(s.result,'victory'); assert.equal(picks.length,2); assert.ok(s.pulses>0);
    assert.equal(rests.length+combined.length,stage?stage.victory.waves-1:1);
    if(stage?.victory.waves===4 || stage?.zoneNumber>=2) assert.equal(combined.length,2,'no mid-fight upgrades after the fourth station');
  }
  return {picks,combined,rests,seconds:+s.rt.time.toFixed(2),pulses:s.pulses,result:s.result};
}
for(const stage of STAGES) {
  const row=timeline(stage,0,'rail',42);
  console.log(stage.id,row); assert.equal(row.combined.length,2);
}
for(const line of [0,1,2]) console.log(`trial-${line}`,timeline(null,line,'rail',42));
for(const shot of Object.keys(SHOTS)) for(let seed=0;seed<12;seed++) {
  for(const stage of STAGES) timeline(stage,0,shot,seed);
  timeline(null,0,shot,seed,seed%2===0);
}

// Many kills in one tick must not create a burst of pending modals. The
// reserve, menu age and stale-offer tokens freeze during all pauses.
const s=start(defaults(),42); s.nextPack=20; s.reload=20;
s.enemies=Array.from({length:12},(_,i)=>({id:i+2,x:180,y:330-i,hp:10,speed:30}));
tick(s); assert.equal(s.kills,12); assert.equal(s.xpBank,24);
assert.equal(s.rt.mode,'RUNNING'); assert.equal(s.rt.pendingLevelUps,0);
for(let i=0;i<300;i++) tick(s);
pause(s); const snapshot=JSON.stringify(s); for(let i=0;i<300;i++) tick(s);
assert.equal(JSON.stringify(s),snapshot); pause(s);
for(let i=0;i<300 && s.rt.mode==='RUNNING';i++) tick(s);
assert.equal(s.rt.mode,'LEVEL_UP'); assert.equal(s.rt.pendingLevelUps,1);
const old=offers(s)[0]; assert.ok(reroll(s)); assert.equal(choose(s,old),false);
assert.ok(choose(s,offers(s)[0])); assert.equal(s.rt.mode,'RUNNING');
for(let i=0;i<599;i++) tick(s);
assert.notEqual(s.rt.mode,'LEVEL_UP'); assert.ok(validateRuntime(s.rt).ok);
console.log('PASS: real-time gaps, merged repairs, short-route evolutions, cargo and reserve');

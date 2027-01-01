import assert from 'node:assert/strict';
import {load,save,settle} from '../kit.js';
import {start,tick,choose,offers,nextWave} from '../battle.js';
import {STAGES,project} from './progression.js';
import {practiceReport} from './comparison.js';

// Follow the game's next selection, never synthesize a cleared prefix. Reload
// from the serialized receipt after every departure, including chapter ends.
const data=new Map();
const store={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
const restore=()=>load(store,reason=>assert.fail(reason));
const ids=STAGES.map(stage=>stage.id);
assert.equal(ids.length,60);
assert.equal(new Set(ids).size,60);
const formations=new Map();

function travel(profile,levelId,seed,practice=null) {
  const s=start(profile,seed,{levelId,practice});
  const label=`${levelId} / ${practice??'first'} / seed ${seed}`;
  assert.equal(s.rt.seed,seed,label);
  assert.equal(s.rt.maxHp,practice==='base'?120:120+3*Math.floor(profile.campaign.cleared.length/6),label);
  let pointerX=180;
  const limit=s.campaign.level.victory.timeLimit*60+10;
  for(let step=0;step<limit && !s.result;step++) {
    if(s.rt.mode==='RUNNING' && !s.waveFrame) {
      const key=`${levelId}/${s.rt.wave}`;
      // Seed equality alone would not detect growth consuming a placement roll.
      if(practice) assert.deepEqual(s.plan,formations.get(key),`${label}: wave ${s.rt.wave}`);
      else formations.set(key,structuredClone(s.plan));
    }
    if(s.rt.mode==='LEVEL_UP') assert.ok(choose(s,offers(s)[s.rt.offerId===2?0:1]),label);
    else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
    else {
      if(s.waveFrame%24===0) {
        const lead=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y)[0];
        pointerX=lead?.x??180;
      }
      tick(s,{pointerX});
    }
  }
  assert.equal(s.result,'victory',`${label}: wave ${s.rt.wave}, leaks ${s.leaks}`);
  assert.equal(s.rt.wave,s.campaign.level.victory.waves,label);
  assert.ok(s.evolved && !s.dashes && !s.launches,label);
  return s;
}

const seeds={};
let profile=restore();
for(const [i,id] of ids.entries()) {
  assert.equal(profile.campaign.selected,id);
  // Distinct seeds catch accidental reuse of the most recent victory. Include
  // both unsigned limits: zero is a valid stored seed, not a missing value.
  const seed=i===ids.length-1?0xffffffff:i;
  const s=travel(profile,profile.campaign.selected,seed);
  assert.equal(practiceReport(s),null);
  assert.deepEqual(settle(profile,s),{first:true,earned:[4,2,2,2,3,5][i%6]});
  assert.equal(settle(profile,s),null);
  seeds[id]=seed;
  assert.ok(save(store,profile));
  profile=restore();
  assert.deepEqual(profile.campaign.cleared,ids.slice(0,i+1));
  assert.deepEqual(profile.campaign.seeds,seeds);
  assert.equal(profile.campaign.selected,ids[i+1]??id);
  if(i%6===5) assert.equal(profile.parts,18*(i+1)/6);
}
assert.equal(profile.parts,180);
assert.equal(formations.size,200);
assert.deepEqual(profile.owned,[]);assert.deepEqual(profile.talents,{});
assert.deepEqual(profile.campaign.mastered,[]);
assert.deepEqual(profile.campaign.equipped,['afterglow','cutter']);
assert.deepEqual(project(profile.campaign.cleared),{next:null,stars:10,hp:150,slots:2});

const complete=structuredClone(profile);
for(const id of ids.toReversed()) {
  for(const mode of ['base','grown']) {
    const s=travel(profile,id,profile.campaign.seeds[id],mode);
    const report=practiceReport(s);
    assert.equal(report.mode,mode);assert.equal(report.seed,seeds[id]);assert.equal(report.levelId,id);
    assert.ok(report.won && report.average>0 && Number.isFinite(report.average),id);
    assert.equal(report.effective>0,mode==='grown',id);
    assert.deepEqual(settle(profile,s),{first:false,earned:0});
    assert.deepEqual(profile,complete);
  }
}
assert.deepEqual(restore(),complete);
console.log('PASS: 60 consecutive free clears with 60 reloads, 180 parts, 10 tickets and 120 seed-matched practices');

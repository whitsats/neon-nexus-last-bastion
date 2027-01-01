import assert from 'node:assert/strict';
import {ENEMY_DEFS} from '../data/content.js';
import {start,nextWave} from '../battle.js';
import {defaults} from '../kit.js';
import {STAGES} from './progression.js';
import {roster} from './roster.js';

// Count the role the pilot actually sees, not the enemy whose budget it uses.
const specialists={
  pin:[[4,9,22],'pin','liftPin'], spider:[[8,15,21],'spider','dockSpider'],
  sac:[[10,17,45],'sac','dockSac'], bee:[[16,18,39],'bee','relay','reefBee'],
  mouse:[[26,28,50],'thief','burrowThief'], prism:[[31,33,36],'prism'],
  smith:[[34,35,41],'smith','reefSmith'], eel:[[38,40,55],'eel','reefEel'],
  crab:[[40,42,46],'crab'], worm:[[44,47,58],'worm'],
  crow:[[50,53,59],'crow','reviewCrow','coreCrow'], tower:[[56,58,59],'tower']
};
const byRole=new Map(Object.entries(specialists).flatMap(([id,[, ...roles]])=>roles.map(role=>[role,id])));
const seen=new Map(),pilot=defaults();
pilot.campaign.cleared=STAGES.map(l=>l.id);
let waves=0;
for(const [index,stage] of STAGES.entries()) {
  const s=start(pilot,42,{levelId:stage.id});
  for(let wave=1;wave<=stage.victory.waves;wave++) {
    if(wave>1) {s.rt.mode='WAVE_BREAK';nextWave(s);}
    assert.equal(s.rt.wave,wave);waves++;
    for(const pack of s.plan) {
      if(pack.boss) continue;
      const id=byRole.get(pack.role)??pack.type;
      if(!seen.has(id)) seen.set(id,new Set());
      seen.get(id).add(index+1);
    }
  }
}
const expected=new Set([...Object.values(ENEMY_DEFS).map(e=>e.id),...Object.keys(specialists)]);
assert.equal(expected.size,24);assert.equal(roster.length,24);
assert.deepEqual(new Set(seen.keys()),expected);
assert.deepEqual(new Set(roster.map(e=>e.id)),expected);
assert.equal(new Set(roster.map(e=>e.name)).size,24);
for(const [i,entry] of roster.entries()) {
  const {id,first,sprite,cue,counter}=entry,stops=seen.get(id);
  assert.equal(first,Math.min(...stops),`${id}: first station`);
  assert.ok(stops.size>=2 && sprite && cue && counter,id);
  assert.ok(!i || roster[i-1].first<=first,'sort by first encounter');
  for(const station of specialists[id]?.[0]??[]) assert.ok(stops.has(station),`${id} missing at ${station}`);
}
console.log(`PASS: ${waves} waves, 12 catalogue enemies and 12 specialists, first appearances and all scheduled reprises`);

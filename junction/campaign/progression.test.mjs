import assert from 'node:assert/strict';
import { LEVELS } from '../data/content.js';
import { project, reward, canPlay, STAGES, stationNumber, starName, starPower } from './progression.js';

const all=LEVELS.map(l=>l.id);
assert.equal(new Set(all).size,60);
const open=60;
assert.deepEqual(STAGES.map(s=>s.id),all.slice(0,open));
assert.deepEqual(STAGES.map(stationNumber),Array.from({length:open},(_,i)=>String(i+1).padStart(2,'0')));
assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(starName),['引星 I','引星 II','引星 III','引星 IV','引星 V','引星 VI','引星 VII','引星 VIII','引星 IX','引星 X']);
assert.deepEqual([0,1,2,3,4,5,6,7,8,9,10].map(starPower),[0,14,18,22,26,30,32,36,40,44,48]);
assert.deepEqual(project([all[0],all[0]]),{next:'n01-r2',stars:1,hp:120,slots:0});
assert.deepEqual(project(['junk',all[1]]),project([]));
assert.deepEqual(project([all[0],all[2]]),project([all[0]]));
for(let i=0;i<=60;i++) {
  const ids=all.slice(0,i);
  assert.deepEqual(project(ids),{next:all[i]??null,stars:Math.ceil(i/6),hp:120+3*Math.floor(i/6),slots:Number(i>=2)+Number(i>=12)});
  all.forEach((id,j)=>assert.equal(canPlay(ids,id),j<open && j<=i,id));
}
assert.equal(all.reduce((n,id)=>n+reward(id),0),180);
assert.equal(reward('unknown'),0);
console.log(`PASS: 61 campaign prefixes, ${open} playable stages`);

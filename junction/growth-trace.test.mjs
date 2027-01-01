import assert from 'node:assert/strict';
import { start, tick, nextWave } from './battle.js';
import { checkpoint } from './playtest.js';
import { traceWave } from './growth-trace.mjs';

// Watch the real opening rescue. A train can take two targets but is still
// one connected train. Reading the trace must not alter combat or RNG.
const play=levelId=>start(checkpoint(12),42,{levelId,practice:'base'});
const s=play('n01-r4'), control=play('n01-r4');
const trace=traceWave(s), pointerX=s.enemies[0].x;
for(let i=0;i<150;i++) {
  tick(s,{pointerX});tick(control,{pointerX});trace.sample();
}
const pin=trace.summary();
assert.deepEqual(s.enemies,control.enemies);
assert.deepEqual(s.rng.combat.snapshot(),control.rng.combat.snapshot());
assert.equal(pin.frames,s.campaign.enemyFrames);
assert.equal(pin.returns,1);assert.equal(pin.connected,1);
assert.equal(pin.kills,s.campaign.returnKills);assert.ok(pin.pinFrames>0 && pin.pinFrames<168);

// A visible enemy out of reach is a lost lock, an empty field is not.
const m=play('n02-r4');m.reload=m.nextPack=60;m.autoDelay=3600;
const enemy=m.enemies[0];enemy.sac=false;enemy.speed=0;enemy.x=52;
const wet=traceWave(m);
for(let i=0;i<110;i++) {
  if(i===55) m.campaign.spills.push({x:180,radius:40,until:60});
  if(i===65) enemy.x=180;
  if(i===90) enemy.y=411;
  tick(m);wet.sample();
}
const wave=wet.summary();
assert.equal(wave.entries,1);assert.equal(wave.before,48);assert.equal(wave.after,10);
assert.equal(wave.blind,65);assert.equal(wave.slow,5);
assert.equal(wave.leaks,1);assert.equal(wave.frames,91);
m.rt.mode='WAVE_BREAK';nextWave(m);
const fresh=traceWave(m);tick(m);fresh.sample();
assert.equal(fresh.summary().frames,1);assert.equal(fresh.summary().leaks,0);
assert.equal(fresh.summary().entries,0);assert.equal(fresh.summary().slow,0);
console.log('PASS: wave-local exposure, rescue coverage, mud entry windows and leak attribution');

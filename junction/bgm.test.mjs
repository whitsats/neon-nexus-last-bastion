import assert from 'node:assert/strict';
import { LEVELS } from './data/content.js';
import { TRACKS, midiToHz, themeForContext, bgm } from './bgm.js';

// 1. Validate all 7 synthesized themes are distinct and structurally sound
assert.equal(TRACKS.length, 7);
const ids = new Set(TRACKS.map(t => t.id));
assert.equal(ids.size, 7);
assert.equal(new Set(TRACKS.map(t => t.bpm)).size, 7, 'every track has a distinct tempo');

for (const t of TRACKS) {
  assert.ok(t.name && t.mood, `track ${t.id} has labels`);
  assert.ok(t.bpm >= 80 && t.bpm <= 165, `track ${t.id} bpm in range`);
  assert.equal(t.chordsA.length, 4, `${t.id} chordsA has 4 bars`);
  assert.equal(t.chordsB.length, 4, `${t.id} chordsB has 4 bars`);
  assert.equal(t.bassRoot.length, 4, `${t.id} bassRoot has 4 bars`);
  assert.equal(t.bassPat.length, 16, `${t.id} bassPat has 16 steps`);
  for (const lane of ['kick', 'snare', 'rim', 'hat']) {
    assert.equal(t[lane].length, 16, `${t.id}.${lane} has 16 steps`);
  }
  for (const bar of [...t.chordsA, ...t.chordsB]) {
    assert.ok(bar.length >= 3, `${t.id} chord has >= 3 notes`);
    for (const m of bar) {
      const hz = midiToHz(m);
      assert.ok(hz > 60 && hz < 4000, `${t.id} chord note ${m} valid Hz`);
    }
  }
  for (const phrase of [t.leadA, t.leadB]) {
    assert.ok(phrase.length >= 8, `${t.id} melody phrase has notes`);
    for (const [step, midi, len] of phrase) {
      assert.ok(step >= 0 && step < 64, `${t.id} melody step ${step} in 0..63`);
      assert.ok(midi >= 60 && midi <= 96, `${t.id} melody midi ${midi} in range`);
      assert.ok(len >= 1 && len <= 12, `${t.id} melody len ${len} valid`);
    }
  }
}

// 2. Verify every station across all 60 campaign levels + station + 3 trials maps cleanly
assert.equal(themeForContext({ inBattle: false }), 'station');
assert.equal(themeForContext({ inBattle: true, trialIndex: 0 }), 'outpost');
assert.equal(themeForContext({ inBattle: true, trialIndex: 1 }), 'outpost');
assert.equal(themeForContext({ inBattle: true, trialIndex: 2 }), 'harbor');

const seenThemes = new Set(['station']);
let bossCount = 0;
for (const level of LEVELS) {
  const id = themeForContext({ inBattle: true, level });
  assert.ok(ids.has(id), `level ${level.id} maps to known theme ${id}`);
  seenThemes.add(id);
  if (level.id.endsWith('-b')) {
    assert.equal(id, 'boss', `boss level ${level.id} uses boss theme`);
    bossCount++;
  }
}
assert.equal(bossCount, 10, 'all 10 chapter bosses use boss theme');
assert.equal(seenThemes.size, 7, 'all 7 themes are reachable in normal gameplay');

// 3. Verify Node-safe runtime state transitions (no window / no AudioContext)
assert.equal(bgm.track().id, 'station');
assert.equal(bgm.setAutoContext({ inBattle: true, level: LEVELS[17] }).id, 'boss'); // 18 工具环枢纽
assert.equal(bgm.isManual(), false);
const next = bgm.nextTrack();
assert.equal(bgm.isManual(), true);
assert.notEqual(next.id, 'boss');
bgm.setMuted(true);
assert.equal(bgm.isMuted(), true);
bgm.setMuted(false);
assert.equal(bgm.isMuted(), false);
bgm.setDucked(true);
bgm.setDucked(false);
bgm.setHidden(true);
bgm.setHidden(false);
assert.equal(bgm.setAutoContext({ inBattle: false }).id, 'station');

console.log('PASS: 7 distinct synthesized BGM themes, 60-station + 10-boss + trial mapping, Node-safe controls');

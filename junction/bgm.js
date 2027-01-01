// Zero-dependency procedural multi-theme Web Audio BGM synthesizer for Dawn Line.
// Seven distinct 8-bar (128-step) musical themes covering the twilight station,
// all 10 campaign chapters, 3 trial lines, and chapter boss encounters.
// Shares AudioContext with sfx.js, uses clock-accurate lookahead scheduling,
// smooth pause/wave-break ducking, and zero timers when muted or hidden.

import { getAudioContext, onAudioUnlock } from './sfx.js';

export const midiToHz = m => 440 * 2 ** ((m - 69) / 12);

// Each track runs a 128-step (8-bar, 16 steps/bar) cycle: bars 0-3 form phrase A,
// bars 4-7 form phrase B with melodic lift and cadence variation.
export const TRACKS = [
  {
    id: 'station',
    name: '黄昏站台',
    mood: '站台整备 · 暖暮电钢',
    bpm: 88,
    swing: 0.06,
    echo: 0.28,
    filterHz: 3800,
    chordVoice: 'epiano',
    leadVoice: 'pluck',
    bassVoice: 'warm',
    chordsA: [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59]  // Cmaj7
    ],
    chordsB: [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 64], // Em7
      [50, 53, 57, 62], // Dm7
      [48, 53, 55, 58]  // C7sus4 -> gentle turnaround to F
    ],
    bassRoot: [41, 40, 38, 36],
    bassPat: [0, -1, -1, -1, -1, -1, 0, -1, -1, -1, 7, -1, -1, -1, -1, -1],
    arpSteps: [0, 3, 6, 10, 12, 14],
    arpOrder: [0, 2, 3, 1, 2, 3],
    leadA: [
      [0, 77, 4], [6, 76, 3], [10, 72, 4],
      [16, 74, 4], [22, 72, 3], [26, 67, 4],
      [32, 69, 4], [38, 72, 3], [42, 74, 4],
      [48, 76, 6], [56, 74, 3], [60, 72, 4]
    ],
    leadB: [
      [0, 81, 4], [6, 79, 3], [10, 77, 4],
      [16, 76, 4], [22, 74, 3], [26, 72, 4],
      [32, 74, 4], [36, 77, 3], [40, 76, 3], [44, 72, 4],
      [48, 74, 5], [56, 72, 4], [60, 69, 4]
    ],
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    rim:   [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,2,0]
  },
  {
    id: 'outpost',
    name: '昼暮发车',
    mood: '前哨 / 沼泽 · 轻快疾行',
    bpm: 126,
    swing: 0.02,
    echo: 0.22,
    filterHz: 5200,
    chordVoice: 'epiano',
    leadVoice: 'lead',
    bassVoice: 'punch',
    chordsA: [
      [59, 62, 66, 69], // Bm7
      [55, 59, 62, 66], // Gmaj7
      [57, 62, 66, 69], // Dmaj7
      [57, 61, 64, 69]  // A
    ],
    chordsB: [
      [59, 62, 66, 69], // Bm7
      [55, 59, 62, 67], // G
      [54, 57, 61, 66], // F#m7
      [57, 61, 64, 67]  // A7
    ],
    bassRoot: [47, 43, 38, 45],
    bassPat: [0, -1, 12, -1, 0, -1, 7, 12, 0, -1, 12, -1, 7, -1, 12, -1],
    arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    arpOrder: [0, 1, 2, 3, 2, 1, 3, 2],
    leadA: [
      [0, 74, 3], [4, 78, 3], [8, 81, 4], [12, 78, 3],
      [16, 79, 4], [20, 78, 2], [22, 74, 3], [26, 71, 4],
      [32, 74, 3], [36, 76, 3], [40, 78, 4], [44, 81, 3],
      [48, 76, 6], [56, 74, 3], [60, 73, 4]
    ],
    leadB: [
      [0, 83, 3], [4, 81, 3], [8, 78, 4], [12, 74, 3],
      [16, 79, 4], [20, 81, 3], [24, 83, 4], [28, 79, 3],
      [32, 81, 3], [36, 78, 3], [40, 76, 3], [44, 74, 3],
      [48, 76, 4], [52, 78, 3], [56, 81, 6]
    ],
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    rim:   [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,1],
    hat:   [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,2,0]
  },
  {
    id: 'harbor',
    name: '钢铁道岔',
    mood: '工具港 / 尖塔 · 工业合成波',
    bpm: 134,
    swing: 0,
    echo: 0.24,
    filterHz: 5600,
    chordVoice: 'pad',
    leadVoice: 'lead',
    bassVoice: 'saw',
    chordsA: [
      [60, 63, 67, 70], // Cm7
      [56, 60, 63, 67], // Abmaj7
      [53, 56, 60, 63], // Fm7
      [55, 59, 62, 65]  // G7
    ],
    chordsB: [
      [60, 63, 67, 72], // Cm
      [58, 62, 65, 70], // Bb
      [56, 60, 63, 67], // Abmaj7
      [55, 59, 62, 67]  // G
    ],
    bassRoot: [36, 44, 41, 43],
    bassPat: [0, 0, 12, 0, 0, 0, 12, 7, 0, 0, 12, 0, 7, 10, 12, 0],
    arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    arpOrder: [0, 2, 1, 3, 2, 3, 1, 2],
    leadA: [
      [0, 79, 3], [4, 75, 2], [6, 77, 2], [8, 79, 4], [12, 72, 3],
      [16, 75, 3], [20, 77, 3], [24, 79, 4], [28, 82, 3],
      [32, 80, 4], [36, 79, 2], [38, 77, 2], [40, 75, 4], [44, 72, 3],
      [48, 74, 5], [54, 77, 3], [58, 79, 5]
    ],
    leadB: [
      [0, 84, 3], [4, 82, 2], [6, 79, 2], [8, 80, 4], [12, 79, 3],
      [16, 77, 3], [20, 75, 3], [24, 74, 4], [28, 77, 3],
      [32, 75, 3], [36, 79, 3], [40, 82, 4], [44, 80, 3],
      [48, 79, 4], [52, 77, 3], [56, 74, 6]
    ],
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    rim:   [0,0,0,1, 0,0,0,0, 0,0,0,1, 0,0,1,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,1]
  },
  {
    id: 'garden',
    name: '星轨迷境',
    mood: '幻觉花园 / 实验室 · 晶体梦境',
    bpm: 118,
    swing: 0.04,
    echo: 0.36,
    filterHz: 4600,
    chordVoice: 'epiano',
    leadVoice: 'pluck',
    bassVoice: 'warm',
    chordsA: [
      [61, 64, 68, 71], // C#m7
      [57, 61, 64, 68], // Amaj7
      [56, 59, 64, 66], // Eadd9
      [59, 64, 66, 71]  // Bsus4
    ],
    chordsB: [
      [61, 64, 68, 71], // C#m7
      [57, 61, 64, 68], // Amaj7
      [54, 57, 61, 64], // F#m7
      [59, 63, 66, 71]  // B
    ],
    bassRoot: [37, 45, 40, 47],
    bassPat: [0, -1, -1, 12, -1, -1, 7, -1, 0, -1, -1, -1, 7, -1, 12, -1],
    arpSteps: [0, 3, 6, 8, 11, 14],
    arpOrder: [0, 2, 3, 1, 3, 2],
    leadA: [
      [0, 80, 4], [6, 76, 3], [10, 78, 3], [14, 80, 2],
      [16, 83, 4], [22, 80, 3], [26, 76, 4],
      [32, 78, 4], [38, 76, 3], [42, 75, 4],
      [48, 76, 6], [56, 78, 3], [60, 80, 4]
    ],
    leadB: [
      [0, 85, 4], [6, 83, 3], [10, 80, 4],
      [16, 81, 4], [22, 80, 3], [26, 76, 4],
      [32, 78, 3], [36, 80, 3], [40, 83, 4], [44, 80, 3],
      [48, 78, 5], [54, 76, 3], [58, 75, 5]
    ],
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    rim:   [0,0,1,0, 0,0,1,0, 0,0,0,1, 0,0,1,0],
    hat:   [1,0,1,0, 1,1,1,0, 1,0,1,0, 1,0,2,0]
  },
  {
    id: 'reef',
    name: '深潜脉冲',
    mood: '延迟礁 / 记忆库 · 深海液态电音',
    bpm: 132,
    swing: 0.02,
    echo: 0.34,
    filterHz: 4800,
    chordVoice: 'pad',
    leadVoice: 'pluck',
    bassVoice: 'punch',
    chordsA: [
      [57, 60, 64, 71], // Am9
      [53, 57, 60, 64], // Fmaj7
      [50, 53, 57, 64], // Dm9
      [52, 55, 59, 62]  // Em7
    ],
    chordsB: [
      [57, 60, 64, 67], // Am7
      [53, 57, 60, 67], // Fadd9
      [50, 53, 57, 60], // Dm7
      [52, 56, 59, 64]  // E7
    ],
    bassRoot: [45, 41, 38, 40],
    bassPat: [0, -1, 0, -1, -1, -1, 7, -1, 0, -1, 12, -1, 7, -1, 5, -1],
    arpSteps: [0, 2, 5, 8, 10, 13],
    arpOrder: [0, 3, 2, 1, 3, 2],
    leadA: [
      [0, 81, 4], [6, 79, 3], [10, 76, 4],
      [16, 77, 4], [22, 76, 3], [26, 72, 4],
      [32, 74, 4], [38, 76, 3], [42, 79, 4],
      [48, 76, 5], [54, 74, 3], [58, 71, 5]
    ],
    leadB: [
      [0, 84, 3], [4, 83, 3], [8, 81, 4], [12, 79, 3],
      [16, 81, 4], [22, 79, 3], [26, 77, 4],
      [32, 76, 3], [36, 77, 3], [40, 79, 4], [44, 81, 3],
      [48, 79, 4], [52, 76, 4], [56, 74, 6]
    ],
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    rim:   [0,0,0,0, 0,0,0,1, 0,1,0,0, 0,0,0,0],
    hat:   [1,1,1,0, 1,1,2,0, 1,1,1,0, 1,1,2,0]
  },
  {
    id: 'core',
    name: '共识终轨',
    mood: '基准环 / 共识核心 · 终局疾驰',
    bpm: 142,
    swing: 0,
    echo: 0.25,
    filterHz: 5800,
    chordVoice: 'pad',
    leadVoice: 'lead',
    bassVoice: 'saw',
    chordsA: [
      [54, 57, 61, 64], // F#m7
      [54, 57, 62, 66], // Dmaj7
      [56, 59, 64, 68], // E
      [56, 61, 64, 68]  // C#m7
    ],
    chordsB: [
      [54, 57, 61, 66], // F#m
      [59, 62, 66, 69], // Bm7
      [54, 57, 62, 66], // Dmaj7
      [53, 56, 61, 65]  // C#7
    ],
    bassRoot: [42, 38, 40, 37],
    bassPat: [0, 0, 12, 0, 0, 12, 7, 12, 0, 0, 12, 0, 7, 0, 12, 10],
    arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    arpOrder: [0, 1, 2, 3, 3, 2, 1, 2],
    leadA: [
      [0, 78, 3], [4, 81, 3], [8, 85, 4], [12, 83, 3],
      [16, 81, 4], [20, 78, 2], [22, 81, 2], [24, 83, 5],
      [32, 80, 3], [36, 83, 3], [40, 85, 4], [44, 83, 3],
      [48, 80, 5], [54, 78, 3], [58, 76, 5]
    ],
    leadB: [
      [0, 85, 3], [4, 83, 3], [8, 81, 3], [12, 78, 3],
      [16, 83, 4], [20, 85, 3], [24, 86, 4], [28, 83, 3],
      [32, 81, 3], [36, 78, 3], [40, 81, 3], [44, 83, 3],
      [48, 85, 4], [52, 83, 3], [56, 80, 6]
    ],
    kick:  [1,0,0,1, 0,0,0,0, 1,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    rim:   [0,0,1,0, 0,0,1,0, 0,0,0,0, 0,0,1,0],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1]
  },
  {
    id: 'boss',
    name: '首领拦轨',
    mood: '首领决战 · 弗里吉亚急袭',
    bpm: 150,
    swing: 0,
    echo: 0.2,
    filterHz: 6200,
    chordVoice: 'stab',
    leadVoice: 'lead',
    bassVoice: 'saw',
    chordsA: [
      [50, 53, 57, 62], // Dm
      [51, 55, 58, 63], // Eb (Phrygian tension)
      [48, 51, 55, 60], // Cm
      [49, 55, 57, 61]  // A7
    ],
    chordsB: [
      [50, 53, 57, 62], // Dm
      [51, 55, 58, 63], // Eb
      [55, 58, 62, 65], // Gm7
      [49, 55, 57, 64]  // A7
    ],
    bassRoot: [38, 39, 36, 45],
    bassPat: [0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 7, 10, 12, 7],
    arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    arpOrder: [0, 3, 2, 1, 0, 2, 3, 1],
    leadA: [
      [0, 74, 2], [2, 75, 2], [4, 77, 3], [8, 81, 4], [12, 79, 3],
      [16, 79, 3], [20, 77, 2], [22, 75, 2], [24, 74, 4], [28, 75, 3],
      [32, 72, 3], [36, 75, 3], [40, 79, 4], [44, 77, 3],
      [48, 76, 4], [52, 73, 4], [56, 76, 6]
    ],
    leadB: [
      [0, 86, 3], [4, 84, 2], [6, 82, 2], [8, 81, 4], [12, 79, 3],
      [16, 82, 3], [20, 81, 2], [22, 79, 2], [24, 77, 4], [28, 75, 3],
      [32, 79, 3], [36, 77, 2], [38, 75, 2], [40, 74, 4], [44, 77, 3],
      [48, 76, 3], [52, 79, 3], [56, 81, 6]
    ],
    kick:  [1,0,1,0, 0,0,1,0, 1,0,1,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    rim:   [0,0,0,1, 0,0,0,0, 0,0,0,1, 0,1,0,0],
    hat:   [1,1,1,2, 1,1,1,2, 1,1,1,2, 1,1,2,1]
  }
];

const TRACK_MAP = new Map(TRACKS.map(t => [t.id, t]));

export function themeForContext({ inBattle = false, level = null, trialIndex = 0 } = {}) {
  if (!inBattle) return 'station';
  if (level) {
    if (String(level.id || '').endsWith('-b')) return 'boss';
    const z = Number(level.zoneNumber) || 1;
    if (z <= 2) return 'outpost';
    if (z <= 4) return 'harbor';
    if (z <= 6) return 'garden';
    if (z <= 8) return 'reef';
    return 'core';
  }
  return trialIndex >= 2 ? 'harbor' : 'outpost';
}

// Runtime Web Audio graph & lookahead sequencer state
let bgmMuted = false;
let ducked = false;
let hidden = false;
let currentId = 'station';
let manualOverride = false;
let timer = null;
let stepIndex = 0;
let nextNoteTime = 0;

let bus = null;      // { ctx, master, filter, dry, echoIn, delay, echoFb, noise }

function ensureBus(c) {
  if (bus && bus.ctx === c) return bus;
  try {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.18;

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4600;
    filter.Q.value = 0.7;

    const master = c.createGain();
    master.gain.value = 0.0001;

    // Subtle synced stereo-feel tape echo for chords, plucks & leads
    const echoIn = c.createGain();
    echoIn.gain.value = 0.24;
    const delay = c.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const echoLP = c.createBiquadFilter();
    echoLP.type = 'lowpass';
    echoLP.frequency.value = 2200;
    const echoFb = c.createGain();
    echoFb.gain.value = 0.28;

    echoIn.connect(delay);
    delay.connect(echoLP);
    echoLP.connect(echoFb);
    echoFb.connect(delay);
    echoLP.connect(filter);

    const dry = c.createGain();
    dry.gain.value = 1;
    dry.connect(filter);

    filter.connect(master);
    master.connect(comp);
    comp.connect(c.destination);

    // Pre-generate 0.5s white noise buffer once for crisp drums
    const len = Math.floor(c.sampleRate * 0.5);
    const noise = c.createBuffer(1, len, c.sampleRate);
    const data = noise.getChannelData(0);
    let seed = 0x51a7b3c9;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }

    bus = { ctx: c, master, filter, dry, echoIn, delay, echoFb, noise };
    applyMix(true);
    return bus;
  } catch {
    return null;
  }
}

function activeTrack() {
  return TRACK_MAP.get(currentId) || TRACKS[0];
}

function targetGain() {
  if (bgmMuted || hidden) return 0.0001;
  return ducked ? 0.14 : 0.31;
}

function applyMix(immediate = false) {
  if (!bus) return;
  const { ctx: c, master, filter, echoIn, delay } = bus;
  const t = activeTrack();
  const now = c.currentTime;
  const vol = targetGain();
  const cut = ducked ? 1250 : t.filterHz;
  const stepDur = 60 / t.bpm / 4;
  try {
    master.gain.cancelScheduledValues(now);
    filter.frequency.cancelScheduledValues(now);
    if (immediate) {
      master.gain.setValueAtTime(vol, now);
      filter.frequency.setValueAtTime(cut, now);
    } else {
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.linearRampToValueAtTime(vol, now + 0.24);
      filter.frequency.setValueAtTime(Math.max(200, filter.frequency.value), now);
      filter.frequency.exponentialRampToValueAtTime(cut, now + 0.24);
    }
    echoIn.gain.setValueAtTime(t.echo, now);
    delay.delayTime.setValueAtTime(Math.min(0.85, stepDur * 3), now); // dotted-8th echo
  } catch { /* Ignore audio param ramp errors. */ }
}

// --- Instrument voices ---

function playEPiano(b, midi, time, dur, vel = 0.06) {
  const c = b.ctx;
  const freq = midiToHz(midi);
  const osc1 = c.createOscillator();
  const osc2 = c.createOscillator();
  const g1 = c.createGain();
  const g2 = c.createGain();
  osc1.type = 'sine';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, time);
  osc2.frequency.setValueAtTime(freq * 2, time);

  g1.gain.setValueAtTime(0.0001, time);
  g1.gain.linearRampToValueAtTime(vel, time + 0.014);
  g1.gain.exponentialRampToValueAtTime(Math.max(0.0001, vel * 0.35), time + dur * 0.6);
  g1.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  g2.gain.setValueAtTime(0.0001, time);
  g2.gain.linearRampToValueAtTime(vel * 0.28, time + 0.008);
  g2.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(0.18, dur * 0.5));

  osc1.connect(g1); g1.connect(b.dry); g1.connect(b.echoIn);
  osc2.connect(g2); g2.connect(b.dry);
  osc1.start(time); osc2.start(time);
  osc1.stop(time + dur + 0.03); osc2.stop(time + dur + 0.03);
}

function playPad(b, notes, time, dur, vel = 0.032, staccato = false) {
  const c = b.ctx;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(staccato ? 2200 : 1450, time);
  if (staccato) lp.frequency.exponentialRampToValueAtTime(520, time + dur);

  const g = c.createGain();
  const atk = staccato ? 0.008 : Math.min(0.18, dur * 0.25);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vel, time + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  lp.connect(g);
  g.connect(b.dry);
  g.connect(b.echoIn);

  for (const m of notes) {
    const osc = c.createOscillator();
    osc.type = staccato ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(midiToHz(m), time);
    osc.detune.setValueAtTime(staccato ? 4 : -3, time);
    osc.connect(lp);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }
}

function playPluck(b, midi, time, dur, vel = 0.085) {
  const c = b.ctx;
  const freq = midiToHz(midi);
  const osc = c.createOscillator();
  const chime = c.createOscillator();
  const g = c.createGain();
  const cg = c.createGain();
  osc.type = 'triangle';
  chime.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);
  chime.frequency.setValueAtTime(freq * 2, time);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vel, time + 0.007);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  cg.gain.setValueAtTime(0.0001, time);
  cg.gain.linearRampToValueAtTime(vel * 0.26, time + 0.005);
  cg.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(0.11, dur * 0.45));

  osc.connect(g); chime.connect(cg); cg.connect(g);
  g.connect(b.dry); g.connect(b.echoIn);
  osc.start(time); chime.start(time);
  osc.stop(time + dur + 0.03); chime.stop(time + dur + 0.03);
}

function playLead(b, midi, time, dur, vel = 0.075) {
  const c = b.ctx;
  const freq = midiToHz(midi);
  const o1 = c.createOscillator();
  const o2 = c.createOscillator();
  const lp = c.createBiquadFilter();
  const g = c.createGain();

  o1.type = 'triangle';
  o2.type = 'sawtooth';
  o1.frequency.setValueAtTime(freq, time);
  o2.frequency.setValueAtTime(freq, time);
  o1.detune.setValueAtTime(-5, time);
  o2.detune.setValueAtTime(5, time);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2800, time);
  lp.frequency.exponentialRampToValueAtTime(1250, time + dur);

  const g2 = c.createGain();
  g2.gain.value = 0.34;
  o1.connect(lp); o2.connect(g2); g2.connect(lp);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vel, time + 0.012);
  g.gain.setValueAtTime(vel * 0.82, time + Math.max(0.02, dur * 0.72));
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  lp.connect(g); g.connect(b.dry); g.connect(b.echoIn);
  o1.start(time); o2.start(time);
  o1.stop(time + dur + 0.03); o2.stop(time + dur + 0.03);
}

function playBass(b, midi, time, dur, style = 'punch') {
  const c = b.ctx;
  const freq = midiToHz(midi);
  const sub = c.createOscillator();
  const subG = c.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, time);
  const vol = style === 'warm' ? 0.16 : 0.15;
  subG.gain.setValueAtTime(0.0001, time);
  subG.gain.linearRampToValueAtTime(vol, time + 0.01);
  subG.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  sub.connect(subG); subG.connect(b.dry);
  sub.start(time); sub.stop(time + dur + 0.02);

  if (style === 'warm') return;

  const body = c.createOscillator();
  const lp = c.createBiquadFilter();
  const g = c.createGain();
  body.type = style === 'saw' ? 'sawtooth' : 'triangle';
  body.frequency.setValueAtTime(freq, time);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(style === 'saw' ? 1050 : 760, time);
  lp.frequency.exponentialRampToValueAtTime(210, time + Math.min(0.14, dur));
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(style === 'saw' ? 0.085 : 0.075, time + 0.007);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  body.connect(lp); lp.connect(g); g.connect(b.dry);
  body.start(time); body.stop(time + dur + 0.02);
}

function playKick(b, time, accent = 1) {
  const c = b.ctx;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(138, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.24 * accent, time + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
  osc.connect(g); g.connect(b.dry);
  osc.start(time); osc.stop(time + 0.16);
}

function playSnare(b, time, soft = false) {
  const c = b.ctx;
  const src = c.createBufferSource();
  src.buffer = b.noise;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1950, time);
  bp.Q.value = 0.85;
  const g = c.createGain();
  const vol = soft ? 0.075 : 0.12;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
  src.connect(bp); bp.connect(g); g.connect(b.dry);
  src.start(time); src.stop(time + 0.12);

  const body = c.createOscillator();
  const bg = c.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(195, time);
  body.frequency.exponentialRampToValueAtTime(115, time + 0.055);
  bg.gain.setValueAtTime(vol * 0.7, time);
  bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
  body.connect(bg); bg.connect(b.dry);
  body.start(time); body.stop(time + 0.08);
}

function playHat(b, time, open = false) {
  const c = b.ctx;
  const src = c.createBufferSource();
  src.buffer = b.noise;
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(7200, time);
  const g = c.createGain();
  const dur = open ? 0.11 : 0.036;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(open ? 0.052 : 0.034, time + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(hp); hp.connect(g); g.connect(b.dry);
  src.start(time); src.stop(time + dur + 0.01);
}

function playRim(b, time) {
  const c = b.ctx;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(880, time);
  osc.frequency.exponentialRampToValueAtTime(420, time + 0.022);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.06, time + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.028);
  osc.connect(g); g.connect(b.dry);
  osc.start(time); osc.stop(time + 0.035);
}

// --- Lookahead step scheduler ---

function scheduleStep(b, t, step, time) {
  const stepDur = 60 / t.bpm / 4;
  const swingOffset = (step % 2 === 1) ? stepDur * t.swing : 0;
  const at = time + swingOffset;

  const phraseB = step >= 64;
  const pStep = step % 64;
  const bar = Math.floor(pStep / 16);
  const beat = pStep % 16;
  const chord = (phraseB ? t.chordsB : t.chordsA)[bar];

  // Chords on bar downbeat (plus rhythmic stab on beat 8 for boss)
  if (beat === 0) {
    if (t.chordVoice === 'epiano') {
      for (let i = 0; i < chord.length; i++) {
        playEPiano(b, chord[i], at + i * 0.012, stepDur * 14, 0.048);
      }
    } else if (t.chordVoice === 'stab') {
      playPad(b, chord, at, stepDur * 3.5, 0.042, true);
    } else {
      playPad(b, chord, at, stepDur * 15, 0.032, false);
    }
  } else if (t.chordVoice === 'stab' && (beat === 6 || beat === 12)) {
    playPad(b, chord, at, stepDur * 2.4, 0.034, true);
  } else if (t.chordVoice === 'epiano' && beat === 10 && t.id === 'station') {
    for (let i = 0; i < chord.length; i++) {
      playEPiano(b, chord[i], at + i * 0.01, stepDur * 5.5, 0.03);
    }
  }

  // Arpeggio layer
  const arpIdx = t.arpSteps.indexOf(beat);
  if (arpIdx !== -1) {
    const note = chord[t.arpOrder[arpIdx % t.arpOrder.length] % chord.length] + 12;
    playPluck(b, note, at, stepDur * 2.2, t.id === 'station' ? 0.036 : 0.045);
  }

  // Bassline
  const bassOffset = t.bassPat[beat];
  if (bassOffset >= 0) {
    playBass(b, t.bassRoot[bar] + bassOffset, at, stepDur * (t.id === 'station' ? 4.5 : 1.7), t.bassVoice);
  }

  // Lead melody (A phrase vs B phrase)
  const melody = phraseB ? t.leadB : t.leadA;
  for (let i = 0; i < melody.length; i++) {
    if (melody[i][0] === pStep) {
      const [, midi, len] = melody[i];
      const dur = stepDur * len * 0.92;
      if (t.leadVoice === 'pluck') playPluck(b, midi, at, dur, 0.072);
      else playLead(b, midi, at, dur, 0.068);
      break;
    }
  }

  // Percussion
  if (t.kick[beat]) playKick(b, at, t.id === 'station' ? 0.55 : 0.95);
  if (t.snare[beat]) playSnare(b, at, t.id === 'garden');
  if (t.rim[beat]) playRim(b, at);
  if (t.hat[beat]) playHat(b, at, t.hat[beat] === 2);
}

function pump() {
  if (bgmMuted || hidden) {
    stopTimer();
    return;
  }
  const c = getAudioContext(false);
  if (!c || c.state !== 'running') {
    stopTimer();
    return;
  }
  const b = ensureBus(c);
  if (!b) return;
  const t = activeTrack();
  const stepDur = 60 / t.bpm / 4;
  if (nextNoteTime < c.currentTime - 0.1) nextNoteTime = c.currentTime + 0.04;
  while (nextNoteTime < c.currentTime + 0.13) {
    scheduleStep(b, t, stepIndex, nextNoteTime);
    nextNoteTime += stepDur;
    stepIndex = (stepIndex + 1) % 128;
  }
}

function startTimer() {
  if (timer || bgmMuted || hidden) return;
  const c = getAudioContext(false);
  if (!c || c.state !== 'running') return;
  ensureBus(c);
  applyMix(false);
  nextNoteTime = c.currentTime + 0.05;
  timer = setInterval(pump, 40);
  pump();
}

function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

onAudioUnlock(c => {
  if (!bgmMuted && !hidden && c.state === 'running') startTimer();
});

export const bgm = {
  tracks: TRACKS,
  track() {
    return activeTrack();
  },
  isManual() {
    return manualOverride;
  },
  isMuted() {
    return bgmMuted;
  },
  setMuted(value) {
    bgmMuted = !!value;
    if (bgmMuted) {
      applyMix(false);
      stopTimer();
    } else {
      const c = getAudioContext(false);
      if (c && c.state === 'running') startTimer();
    }
    return bgmMuted;
  },
  setDucked(value) {
    const next = !!value;
    if (ducked === next) return;
    ducked = next;
    applyMix(false);
  },
  setHidden(value) {
    hidden = !!value;
    if (hidden) {
      applyMix(true);
      stopTimer();
    } else if (!bgmMuted) {
      const c = getAudioContext(false);
      if (c && c.state === 'running') startTimer();
    }
  },
  setTheme(id, { manual = false } = {}) {
    if (!TRACK_MAP.has(id)) return activeTrack();
    manualOverride = manual;
    if (currentId !== id) {
      currentId = id;
      stepIndex = 0;
      const c = getAudioContext(false);
      if (c && c.state === 'running') {
        ensureBus(c);
        nextNoteTime = c.currentTime + 0.06;
        applyMix(false);
      }
    }
    if (!bgmMuted && !hidden) startTimer();
    return activeTrack();
  },
  setAutoContext(info) {
    const id = themeForContext(info);
    return this.setTheme(id, { manual: false });
  },
  nextTrack() {
    const idx = TRACKS.findIndex(t => t.id === currentId);
    const next = TRACKS[(idx + 1) % TRACKS.length];
    return this.setTheme(next.id, { manual: true });
  }
};

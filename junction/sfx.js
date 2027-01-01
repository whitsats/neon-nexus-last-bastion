// Zero-dependency procedural Web Audio SFX engine for Dawn Line.
// Shares a single lazy-initialized AudioContext with bgm.js, silent when muted
// or unsupported, and never accesses storage in playtest mode.

let ctx = null;
let muted = false;
let lastShotAt = 0;
let lastHitAt = 0;
const unlockListeners = new Set();

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = !!value;
  return muted;
}

export function onAudioUnlock(fn) {
  unlockListeners.add(fn);
  return () => unlockListeners.delete(fn);
}

export function getAudioContext(create = true) {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  if (!ctx && create) {
    try { ctx = new AC(); } catch { return null; }
  }
  return ctx;
}

function notifyUnlock(c) {
  if (!c || c.state !== 'running') return;
  for (const fn of unlockListeners) {
    try { fn(c); } catch { /* Ignore audio listener glitches. */ }
  }
}

export function unlockAudio() {
  const c = getAudioContext(true);
  if (!c) return null;
  if (c.state === 'running') {
    notifyUnlock(c);
    return c;
  }
  if (c.state === 'suspended') {
    c.resume().then(() => notifyUnlock(c)).catch(() => {});
  }
  return c;
}

function audio() {
  if (muted) return null;
  const c = getAudioContext(true);
  if (!c) return null;
  if (c.state === 'suspended') c.resume().then(() => notifyUnlock(c)).catch(() => {});
  return c.state === 'running' ? c : null;
}

function tone(freq, endFreq, dur, type = 'triangle', gain = 0.08, delay = 0) {
  const c = audio();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* Ignore audio glitches in restricted contexts. */ }
}

export const sfx = {
  click() {
    tone(520, 680, 0.045, 'triangle', 0.045);
  },
  shot(kind) {
    const now = performance.now();
    if (now - lastShotAt < 75) return;
    lastShotAt = now;
    if (kind === 'rail') tone(740, 260, 0.065, 'sawtooth', 0.032);
    else if (kind === 'bounce') tone(620, 940, 0.06, 'triangle', 0.038);
    else tone(420, 180, 0.07, 'square', 0.028);
  },
  hit() {
    const now = performance.now();
    if (now - lastHitAt < 55) return;
    lastHitAt = now;
    tone(320, 160, 0.045, 'triangle', 0.04);
  },
  kill() {
    tone(540, 880, 0.08, 'triangle', 0.055);
  },
  dash() {
    tone(360, 760, 0.11, 'sine', 0.07);
    tone(220, 480, 0.09, 'triangle', 0.04, 0.02);
  },
  perfect() {
    tone(587.3, 587.3, 0.14, 'triangle', 0.085, 0);
    tone(880, 880, 0.18, 'triangle', 0.085, 0.055);
    tone(1174.7, 1318.5, 0.24, 'sine', 0.07, 0.11);
  },
  train() {
    // Classic warm railway twin-chime horn + kinetic whoosh
    tone(277.2, 277.2, 0.24, 'triangle', 0.075, 0);
    tone(349.2, 349.2, 0.28, 'triangle', 0.075, 0.04);
    tone(140, 420, 0.26, 'sawtooth', 0.035, 0.05);
  },
  skill(id) {
    if (id === 'burst') {
      tone(220, 70, 0.22, 'sawtooth', 0.07);
      tone(660, 330, 0.18, 'triangle', 0.06, 0.02);
    } else if (id === 'frost') {
      tone(1046, 1568, 0.16, 'sine', 0.06, 0);
      tone(1318, 880, 0.22, 'triangle', 0.05, 0.05);
    } else if (id === 'guard') {
      tone(440, 660, 0.14, 'sine', 0.07);
      tone(660, 880, 0.16, 'triangle', 0.05, 0.06);
    } else {
      tone(480, 960, 0.15, 'triangle', 0.065);
    }
  },
  hurt() {
    tone(190, 82, 0.18, 'sawtooth', 0.08);
    tone(130, 65, 0.2, 'square', 0.045, 0.03);
  },
  upgrade() {
    tone(523.25, 523.25, 0.1, 'triangle', 0.07, 0);
    tone(659.25, 659.25, 0.12, 'triangle', 0.07, 0.07);
    tone(783.99, 1046.5, 0.22, 'sine', 0.075, 0.14);
  },
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => tone(n, n, i === 3 ? 0.36 : 0.14, 'triangle', 0.075, i * 0.09));
  },
  defeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => tone(n, n * 0.96, 0.22, 'triangle', 0.065, i * 0.12));
  }
};

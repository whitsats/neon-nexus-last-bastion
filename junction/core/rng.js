const STREAM_NAMES = Object.freeze(['combat', 'reward', 'presentation']);

function hashSeed(seed, stream) {
  let hash = (seed >>> 0) ^ 0x811c9dc5;
  for (const char of stream) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createStream(seed, stream) {
  let state = hashSeed(seed, stream);
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min || max - min >= 2 ** 32) throw new Error('invalid RNG integer range');
      return min + Math.floor(this.next() * (max - min + 1));
    },
    pick(values) {
      if (!Array.isArray(values) || values.length === 0) throw new Error('cannot pick from an empty array');
      return values[Math.floor(this.next() * values.length)];
    },
    snapshot() {
      return state >>> 0;
    },
    restore(snapshot) {
      if (!Number.isInteger(snapshot) || snapshot < 0 || snapshot > 0xffffffff) throw new Error('invalid RNG snapshot');
      state = snapshot;
    }
  };
}

export function createRngStreams(seed = 1) {
  return Object.fromEntries(STREAM_NAMES.map((name) => [name, createStream(seed, name)]));
}

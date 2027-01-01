import { EQUIPMENT_DEFS, findEquipment, PASSIVE_DEFS, SKILL_DEFS } from './content.js';
export { freezeDeep } from './content.js';

export const BUILD_VERSION = 1;
export const MAX_RANK = 5;

export const RUN_MODES = Object.freeze(['RUNNING', 'PAUSED', 'LEVEL_UP', 'WAVE_BREAK', 'RUN_OVER']);
export const EQUIPMENT_SLOTS = Object.freeze(['weapon', 'focus', 'module', 'relic']);
export const UNIQUE_EQUIPMENT_SLOTS = Object.freeze(['weapon', 'focus']);
export const EQUIPMENT_LIMITS = Object.freeze({ weapon: 1, focus: 1, module: 4, relic: 2 });

function isPlainObject(value) {
  if (!value || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Reflect.ownKeys(value).every(key => {
    const field = Object.getOwnPropertyDescriptor(value, key);
    return typeof key === 'string' && field.enumerable && 'value' in field;
  });
}

const isId = value => typeof value === 'string' && value.trim().length > 0;
const isAmount = value => Number.isFinite(value) && value >= 0;
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isRank = value => Number.isInteger(value) && value >= 1 && value <= MAX_RANK;

function hasFields(value, fields) {
  return isPlainObject(value) && Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
}

function isMapOf(value, valid, definitions) {
  return isPlainObject(value) && Object.entries(value).every(([id, entry]) =>
    isId(id) && (!definitions || Object.hasOwn(definitions, id)) && valid(entry));
}

function isIdList(value) {
  if (!Array.isArray(value) || Reflect.ownKeys(value).length !== value.length + 1) return false;
  for (let i = 0; i < value.length; i += 1) {
    if (!isId(Object.getOwnPropertyDescriptor(value, i)?.value)) return false;
  }
  return new Set(value).size === value.length;
}

export function cloneSerializable(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createInitialBuild() {
  return {
    saveVersion: BUILD_VERSION,
    activeSlots: ['burst', 'barrier'],
    skillRanks: { burst: 1, barrier: 1 },
    skillBranches: {},
    passiveRanks: {},
    equipmentBySlot: { weapon: null, focus: null, module: [], relic: [] }
  };
}

export function createTriggerState() {
  return { seenEventIds: [], internalCooldowns: {}, waveCounts: {}, castCounts: {} };
}

// The oldest unclaimed level stays stable while more XP arrives in the same frame.
export function pendingOfferId({ level, pendingLevelUps }) {
  return pendingLevelUps > 0 ? level - pendingLevelUps + 1 : null;
}

export function createInitialRuntime({ seed = 1 } = {}) {
  return {
    saveVersion: BUILD_VERSION,
    mode: 'RUNNING',
    seed: seed >>> 0,
    time: 0,
    wave: 1,
    xp: 0,
    level: 1,
    xpToNext: 7,
    pendingLevelUps: 0,
    resonanceShards: 0,
    hp: 120,
    maxHp: 120,
    energy: 100,
    maxEnergy: 100,
    barrierRemaining: 0,
    skillCooldowns: { burst: 0, barrier: 0 },
    skillRemaining: {},
    internalCooldowns: {},
    triggerCounters: {},
    triggerState: createTriggerState(),
    offerId: null,
    lastEvent: ''
  };
}

const BUILD_FIELDS = Object.keys(createInitialBuild());
const RUNTIME_FIELDS = Object.keys(createInitialRuntime());
const TRIGGER_FIELDS = Object.keys(createTriggerState());

export function validateBuild(build, catalog = EQUIPMENT_DEFS) {
  if (!hasFields(build, BUILD_FIELDS)) return { ok: false, errors: ['invalid build fields'] };
  const errors = [];
  if (build.saveVersion !== BUILD_VERSION) errors.push('invalid build version');
  if (!isMapOf(build.skillRanks, isRank, SKILL_DEFS)) errors.push('invalid skill ranks');
  if (!isMapOf(build.skillBranches, isId, SKILL_DEFS)) errors.push('invalid skill branches');
  if (!isMapOf(build.passiveRanks, isRank, PASSIVE_DEFS)) errors.push('invalid passive ranks');
  if (!isIdList(build.activeSlots) || build.activeSlots.length !== 2 ||
      !build.activeSlots.every(id => Object.hasOwn(build.skillRanks ?? {}, id))) {
    errors.push('active slots require two distinct ranked skills');
  }
  if (!hasFields(build.equipmentBySlot, EQUIPMENT_SLOTS)) return { ok: false, errors: [...errors, 'invalid equipment slots'] };
  for (const slot of EQUIPMENT_SLOTS) {
    const value = build.equipmentBySlot[slot];
    const ids = UNIQUE_EQUIPMENT_SLOTS.includes(slot) ? (value === null ? [] : [value]) : value;
    if (!isIdList(ids) || ids.length > EQUIPMENT_LIMITS[slot] ||
        !ids.every(id => findEquipment(catalog, id)?.slot === slot)) {
      errors.push(`invalid equipment in ${slot}`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function validateRuntime(runtime) {
  if (!hasFields(runtime, RUNTIME_FIELDS)) return { ok: false, errors: ['invalid runtime fields'] };
  const errors = [];
  if (runtime.saveVersion !== BUILD_VERSION) errors.push('invalid runtime version');
  if (!RUN_MODES.includes(runtime.mode)) errors.push('invalid runtime mode');
  if (!isCount(runtime.seed) || runtime.seed > 0xffffffff) errors.push('invalid seed');
  if (!isAmount(runtime.time) || !isAmount(runtime.barrierRemaining)) errors.push('invalid timer');
  for (const field of ['wave', 'level', 'xpToNext']) {
    if (!isCount(runtime[field]) || runtime[field] < 1) errors.push(`invalid ${field}`);
  }
  if (!isCount(runtime.xp) || !isCount(runtime.xpToNext) || runtime.xp >= runtime.xpToNext) errors.push('invalid xp');
  if (!isCount(runtime.resonanceShards)) errors.push('invalid resonance count');
  if (!isCount(runtime.pendingLevelUps) || !isCount(runtime.level) || runtime.pendingLevelUps >= runtime.level ||
      (runtime.mode === 'LEVEL_UP') !== (runtime.pendingLevelUps > 0) || runtime.offerId !== pendingOfferId(runtime)) {
    errors.push('inconsistent level-up queue');
  }
  if (typeof runtime.lastEvent !== 'string') errors.push('invalid last event');
  for (const [current, max] of [['hp', 'maxHp'], ['energy', 'maxEnergy']]) {
    if (!isAmount(runtime[current]) || !isAmount(runtime[max]) || runtime[max] === 0 || runtime[current] > runtime[max]) errors.push(`invalid ${current}`);
  }
  if (!hasFields(runtime.skillCooldowns, Object.keys(SKILL_DEFS)) || !Object.values(runtime.skillCooldowns).every(isAmount) ||
      !isMapOf(runtime.skillRemaining, isAmount, SKILL_DEFS) ||
      !isMapOf(runtime.internalCooldowns, isAmount) || !isMapOf(runtime.triggerCounters, isCount)) {
    errors.push('invalid cooldowns or counters');
  }
  const state = runtime.triggerState;
  if (!hasFields(state, TRIGGER_FIELDS) || !isIdList(state.seenEventIds) || !isMapOf(state.internalCooldowns, isAmount) ||
      !isMapOf(state.waveCounts, isCount) || !isMapOf(state.castCounts, isCount)) {
    errors.push('invalid trigger state');
  }
  return { ok: errors.length === 0, errors };
}

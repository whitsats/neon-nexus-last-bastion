import { cloneSerializable, MAX_RANK, pendingOfferId, validateBuild } from './schema.js';
import { PASSIVE_DEFS } from './content.js';
import { createRngStreams } from './rng.js';

export function getXpThreshold(level) {
  return Math.ceil(7 * (1.28 ** Math.max(0, level - 1)));
}

export function awardExperience(runtime, amount) {
  if (!Number.isFinite(amount) || !Number.isSafeInteger(runtime.xp + Math.floor(amount))) {
    throw new RangeError('invalid XP award');
  }
  const next = cloneSerializable(runtime);
  next.xp += Math.max(0, Math.floor(amount));
  let levelsGained = 0;
  while (next.xp >= next.xpToNext) {
    next.xp -= next.xpToNext;
    next.level += 1;
    next.xpToNext = getXpThreshold(next.level);
    next.pendingLevelUps += 1;
    levelsGained += 1;
  }
  if (levelsGained > 0) {
    next.mode = 'LEVEL_UP';
    next.offerId = pendingOfferId(next);
  }
  return { runtime: next, levelsGained };
}

function eligibleIds(build) {
  const passives = Object.keys(PASSIVE_DEFS).filter(id => (build.passiveRanks[id] ?? 0) < MAX_RANK);
  if (passives.length) return passives;
  const skills = build.activeSlots.filter(id => build.skillRanks[id] < MAX_RANK);
  return skills.length ? skills : ['resonance'];
}

export function getOffers(seed, build, offerId) {
  if (!Number.isSafeInteger(offerId) || offerId < 1) return [];
  const pool = eligibleIds(build);
  const { reward } = createRngStreams(seed ^ Math.imul(offerId, 0x9e3779b1));
  const offers = [];
  while (pool.length && offers.length < 3) {
    const [id] = pool.splice(reward.int(0, pool.length - 1), 1);
    offers.push({ id, offerId });
  }
  return offers;
}

export function consumePendingLevelUp(runtime, offerId = runtime.offerId) {
  if (runtime.mode !== 'LEVEL_UP' || runtime.pendingLevelUps <= 0) return { ok: false, error: 'no pending level-up', runtime };
  if (offerId !== runtime.offerId) return { ok: false, error: 'stale offer', runtime };
  const next = cloneSerializable(runtime);
  next.pendingLevelUps -= 1;
  next.mode = next.pendingLevelUps > 0 ? 'LEVEL_UP' : 'RUNNING';
  next.offerId = pendingOfferId(next);
  return { ok: true, runtime: next };
}

export function selectUpgrade(runtime, build, upgrade) {
  if (!validateBuild(build).ok) return { ok: false, error: 'invalid build', runtime, build };
  if (!upgrade || upgrade.offerId !== runtime.offerId || runtime.offerId === null) {
    return { ok: false, error: 'missing or stale offer', runtime, build };
  }
  if (!getOffers(runtime.seed, build, runtime.offerId).some(offer => offer.id === upgrade.id)) {
    return { ok: false, error: 'upgrade not offered', runtime, build };
  }
  const consumed = consumePendingLevelUp(runtime, upgrade.offerId);
  if (!consumed.ok) return { ok: false, error: consumed.error, runtime, build };
  const nextBuild = cloneSerializable(build);
  const nextRuntime = consumed.runtime;
  if (upgrade.id === 'resonance') {
    nextRuntime.resonanceShards += 1;
  } else if (Object.hasOwn(PASSIVE_DEFS, upgrade.id)) {
    nextBuild.passiveRanks[upgrade.id] = (nextBuild.passiveRanks[upgrade.id] ?? 0) + 1;
  } else {
    nextBuild.skillRanks[upgrade.id] += 1;
  }
  nextRuntime.lastEvent = `upgrade:${upgrade.id}`;
  return { ok: true, runtime: nextRuntime, build: nextBuild };
}

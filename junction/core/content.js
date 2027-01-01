export function freezeDeep(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) freezeDeep(child);
  return value;
}

export const EFFECT_KINDS = Object.freeze([
  'damage',
  'chain_damage',
  'slow',
  'barrier',
  'heal',
  'energy',
  'cooldown',
  'projectile_count',
  'range',
  'duration',
  'loot_bonus'
]);

const ranks = (entries) => Object.fromEntries(entries.map(([rank, statMods]) => [rank, statMods]));

export const SKILL_DEFS = freezeDeep({
  burst: {
    id: 'burst', name: '星爆', tags: ['astral', 'burst', 'area'],
    base: { cost: 30, cooldown: 5.5, damage: 40, radius: 280 },
    rankStats: ranks([
      [1, []],
      [2, [{ stat: 'burstDamage', add: 16 }]],
      [3, [{ stat: 'burstRadius', add: 20 }]],
      [4, [{ stat: 'burstDamage', add: 14 }]],
      [5, [{ stat: 'damageMultiplier', multiply: .08 }]]
    ])
  },
  barrier: {
    id: 'barrier', name: '护幕', tags: ['guard', 'barrier', 'tempo'],
    base: { cost: 22, cooldown: 9, duration: 3.2 },
    rankStats: ranks([
      [1, []],
      [2, [{ stat: 'barrierDuration', add: .8 }]],
      [3, [{ stat: 'barrierPower', add: 8 }]],
      [4, [{ stat: 'energyOnBlock', add: 2 }]],
      [5, [{ stat: 'damageMultiplier', multiply: .05 }]]
    ])
  }
});

export const UPGRADE_DEFS = freezeDeep([
  { id: 'sharp-light', name: '锐光棱镜', tags: ['focus'], statMods: [{ stat: 'attackDamage', add: 7 }] },
  { id: 'quick-cast', name: '短脉冲', tags: ['tempo'], statMods: [{ stat: 'attackInterval', add: -.12 }] },
  { id: 'deep-reserve', name: '深层储能', tags: ['energy'], statMods: [{ stat: 'maxEnergy', add: 25 }] },
  { id: 'living-core', name: '活性核心', tags: ['survive'], statMods: [{ stat: 'maxHp', add: 20 }] },
  { id: 'quiet-steps', name: '静默步', tags: ['mobility'], statMods: [{ stat: 'moveSpeedMultiplier', add: .12 }] },
  { id: 'recovery-loop', name: '回流回路', tags: ['resource'], statMods: [{ stat: 'energyRegen', add: 2 }] }
]);

export const EQUIPMENT_DEFS = freezeDeep({
  'fracture-prism': { id: 'fracture-prism', slot: 'weapon', rarity: 'rare', tags: ['pierce', 'single'], statMods: [{ stat: 'attackDamage', add: 8 }, { stat: 'damageMultiplier', multiply: .06 }] },
  'quiet-steps-core': { id: 'quiet-steps-core', slot: 'focus', rarity: 'common', tags: ['mobility', 'survive'], statMods: [{ stat: 'moveSpeedMultiplier', add: .12 }] },
  'tide-lens': { id: 'tide-lens', slot: 'module', rarity: 'rare', tags: ['echo', 'nearby'], statMods: [{ stat: 'projectileCount', add: 1 }] },
  'return-capacitor': { id: 'return-capacitor', slot: 'module', rarity: 'rare', tags: ['guard', 'energy'], statMods: [{ stat: 'energyOnBlock', add: 5 }] },
  'afterglow-coil': { id: 'afterglow-coil', slot: 'module', rarity: 'epic', tags: ['barrier', 'tempo'], statMods: [{ stat: 'barrierDuration', add: .8 }] },
  'salvage-loop': { id: 'salvage-loop', slot: 'module', rarity: 'common', tags: ['kill', 'resource'], statMods: [{ stat: 'energyRegen', add: 1 }] },
  'context-prism': { id: 'context-prism', slot: 'module', rarity: 'rare', tags: ['context', 'focus'], statMods: [{ stat: 'attackRange', add: 24 }] },
  'reserve-cell': { id: 'reserve-cell', slot: 'module', rarity: 'common', tags: ['energy', 'resource'], statMods: [{ stat: 'maxEnergy', add: 10 }] },
  'star-chime': { id: 'star-chime', slot: 'relic', rarity: 'rare', tags: ['astral', 'cast'], statMods: [{ stat: 'skillCooldownMultiplier', multiply: -.08 }] },
  'rift-index': { id: 'rift-index', slot: 'relic', rarity: 'epic', tags: ['caster', 'risk'], statMods: [{ stat: 'rangeMultiplier', add: .1 }] }
});

export const PASSIVE_DEFS = Object.freeze(Object.fromEntries(UPGRADE_DEFS.map((upgrade) => [upgrade.id, upgrade])));

export function findEquipment(catalog, itemId) {
  return Object.values(catalog ?? {}).find(item => item?.id === itemId);
}

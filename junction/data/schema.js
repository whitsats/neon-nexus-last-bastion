export const LEVEL_TYPES = Object.freeze(['rule', 'elite', 'boss']);

export const ENEMY_ROLES = Object.freeze([
  'skirmisher',
  'swarm',
  'decoy',
  'tank',
  'ambusher',
  'orbit',
  'linked',
  'ranged',
  'teleporter',
  'field',
  'adaptive',
  'mimic'
]);

export const RULE_EFFECT_KINDS = Object.freeze([
  'spawn_decoy',
  'armor_over_time',
  'center_threat',
  'repeat_cast_hazard',
  'cooldown_tax',
  'invulnerable_window',
  'parse_ring',
  'link_shield',
  'field_growth',
  'resource_pressure'
]);

export const MODIFIER_KINDS = Object.freeze([
  'resource',
  'hazard',
  'lane',
  'streak',
  'cast_echo',
  'quota',
  'decoy_reward',
  'telegraph',
  'link',
  'service',
  'field',
  'clutter',
  'adaptation',
  'latency',
  'targeting',
  'enemy_mix'
]);

export const MODIFIER_EFFECT_KINDS = Object.freeze([
  'energy_regen_mult',
  'hazard_spawn',
  'center_bias',
  'streak_decay',
  'aftershock',
  'quota_window',
  'decoy_xp',
  'ring_interval',
  'link_bonus',
  'outage',
  'field_lifetime',
  'clutter_wave',
  'resistance_cycle',
  'latency_window',
  'target_swap',
  'enemy_flood'
]);

export const CORE_PASSIVE_KINDS = Object.freeze([
  'reveal_weakpoint',
  'target_priority',
  'slow_field',
  'edge_guard',
  'adaptive_reserve',
  'rule_buffer',
  'repeat_window',
  'pack_bonus',
  'resistance_break',
  'salvage_window',
  'safe_edge',
  'tag_weave'
]);

export const CORE_PROTOCOL_KINDS = Object.freeze([
  'reveal',
  'pulse_mark',
  'grid_lock',
  'phase_dash',
  'neutralize_tax',
  'purge_hazard',
  'mirror_cast',
  'scatter_pulse',
  'expose_pattern',
  'reclaim',
  'boundary_ring',
  'retune'
]);

export const VICTORY_KINDS = Object.freeze(['clear_waves', 'survive_and_clear', 'defeat_boss']);

export function freezeDeep(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) freezeDeep(child);
  return value;
}

export function hasAnyTag(tags, candidates) {
  return candidates.some((tag) => tags.includes(tag));
}

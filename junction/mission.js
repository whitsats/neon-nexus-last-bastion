import { CORE_DEFS, ENEMY_DEFS } from './data/content.js';
import { freezeDeep } from './core/content.js';

export const ENEMIES = Object.fromEntries(Object.values(ENEMY_DEFS).map(def => [def.id, def]));
export const LIMIT = 24;
export const PLAYER_Y = 451;

export const CREW = freezeDeep([
  { name: '阿咪', role: '镜术师', core: CORE_DEFS.twinMirror, skill: '镜像星爆', icon: 'mirror',
    hint: '2 秒后在身边追加一次星爆，不受星爆冷却影响。' },
  { name: '汐澜', role: '领航员', core: CORE_DEFS.deepDive, skill: '深潜扫描', icon: 'scan',
    hint: '揭示真身 5 秒，普攻跳过分身，真身受到的伤害提高 12%。' },
  { name: '橙夏', role: '工程师', core: CORE_DEFS.charter, skill: '净场屏障', icon: 'shield',
    hint: '清除分身和假奖励，2 秒内阻止它们再次出现。' },
  { name: '书禾', role: '档案员', core: CORE_DEFS.universalPrime, skill: '规则豁免', icon: 'book',
    hint: '解除减速，4 秒内免疫假奖励的减速。每波首次遇到分身回复 8 能量。' }
]);

import { freezeDeep, LEVEL_TYPES } from './schema.js';

const enemy = (id, name, role, budgetCost, hp, speed, damage, tags, counterTags, behavior) => ({
  id, name, role, budgetCost, hp, speed, damage, tags, counterTags, behavior
});

export const ENEMY_DEFS = freezeDeep({
  injectionLeech: enemy(
    'injection-leech', '注入蚀虫', 'skirmisher', 5, 26, 1.15, 5,
    ['injection', 'rush'], ['area', 'mobility'], { kind: 'rush', signal: '身上出现珊瑚色注入标记' }
  ),
  parseMite: enemy(
    'parse-mite', '解析螨群', 'swarm', 3, 14, 1.35, 3,
    ['parse', 'swarm'], ['area', 'chain'], { kind: 'swarm', signal: '死亡时拆成两个短命碎片' }
  ),
  confabulator: enemy(
    'confabulator', '幻觉拟态体', 'decoy', 6, 32, .8, 4,
    ['hallucination', 'decoy'], ['reveal', 'area'], { kind: 'decoy', signal: '真身有稳定紫色脉冲，分身无脉冲' }
  ),
  contextEater: enemy(
    'context-eater', '上下文蚀兽', 'tank', 14, 118, .48, 13,
    ['context', 'tank'], ['focus', 'pierce', 'control'], { kind: 'armor-stack', signal: '每次上下文腐化时外壳变亮' }
  ),
  middleLurker: enemy(
    'middle-lurker', '中段潜伏者', 'ambusher', 8, 52, .9, 9,
    ['middle', 'ambush'], ['mobility', 'reveal'], { kind: 'lane-ambush', signal: '中心线短暂出现扫描刻度' }
  ),
  loopDrone: enemy(
    'loop-drone', '工具环无人机', 'orbit', 7, 44, .72, 6,
    ['tool', 'orbit'], ['control', 'timing'], { kind: 'orbit-then-rush', signal: '连续绕行三圈后转为直冲' }
  ),
  dependencyBrute: enemy(
    'dependency-brute', '依赖重构体', 'linked', 16, 142, .42, 15,
    ['dependency', 'linked', 'tank'], ['separation', 'pierce'], { kind: 'linked-shield', signal: '连线两端同时亮起时共享护盾' }
  ),
  quotaWraith: enemy(
    'quota-wraith', '配额幽灵', 'ranged', 10, 48, .56, 8,
    ['quota', 'ranged'], ['mobility', 'burst'], { kind: 'ranged', signal: '发射前有一条青色计数弧' }
  ),
  serviceGhost: enemy(
    'service-ghost', '503 服务幽影', 'teleporter', 12, 74, .66, 11,
    ['service', 'teleport'], ['timing', 'slow', 'burst'], { kind: 'teleport', signal: '消失前留下 1 秒红色占位框' }
  ),
  memoryColossus: enemy(
    'memory-colossus', '记忆堆栈巨像', 'field', 18, 176, .36, 17,
    ['memory', 'field', 'tank'], ['area', 'mobility', 'sustain'], { kind: 'memory-field', signal: '脚下生成可清除的蓝黑记忆块' }
  ),
  benchmarkStalker: enemy(
    'benchmark-stalker', '基准过拟猎手', 'adaptive', 14, 96, .76, 12,
    ['benchmark', 'adaptive'], ['switch', 'adapt'], { kind: 'adapt-damage-tag', signal: '抗性徽记显示最近重复的攻击标签' }
  ),
  rewardMimic: enemy(
    'reward-mimic', '奖励诱饵拟像', 'mimic', 15, 88, .7, 10,
    ['reward', 'mimic'], ['reveal', 'timing', 'discipline'], { kind: 'mimic-reward', signal: '假奖励会闪烁，真奖励保持稳定' }
  )
});

export const RULE_DEFS = freezeDeep({
  promptInjection: {
    id: 'prompt-injection', name: 'Prompt Injection / 注入指令', severity: 1,
    signal: '注入蚀虫锁定一个主动技能，锁定前有珊瑚色预告。',
    effect: { kind: 'cooldown_tax', target: 'marked-skill', amount: .2, duration: 4, maxStacks: 1 },
    counterplay: '先处理带标记目标，或在标记消失前改用另一主动技能。', counterTags: ['focus', 'alternate-cast']
  },
  contextRot: {
    id: 'context-rot', name: 'Context Rot / 上下文腐化', severity: 2,
    signal: '战斗每 20 秒刷新一层腐化，所有未受击敌人外壳变亮。',
    effect: { kind: 'armor_over_time', target: 'unhit-enemies', amount: .08, interval: 20, maxStacks: 3 },
    counterplay: '保持目标轮换，不能只追一只高血敌人；聚焦构筑可在刷新前处理重装体。', counterTags: ['focus', 'tempo']
  },
  lostMiddle: {
    id: 'lost-in-the-middle', name: 'Lost in the Middle / 中段丢失', severity: 2,
    signal: '中心 120 宽度的通道会被额外敌潮占用，边路没有额外增伤。',
    effect: { kind: 'center_threat', target: 'center-lane', amount: 1.25, width: 120 },
    counterplay: '贴边走位或使用控制将中段敌人拖离中心，不强迫玩家站在中心对拼。', counterTags: ['mobility', 'control']
  },
  toolLoop: {
    id: 'tool-loop', name: 'Tool Loop / 工具循环', severity: 2,
    signal: '同一技能连续施放会留下延迟回响，回响只重复一次。',
    effect: { kind: 'repeat_cast_hazard', target: 'same-skill', amount: 1, delay: 1.4, maxRepeats: 1 },
    counterplay: '交替使用两种技能，或留一枚协议指令打断回响。', counterTags: ['alternate-cast', 'timing']
  },
  quota429: {
    id: 'quota-429', name: '429 / 配额拒绝', severity: 2,
    signal: '短时间内第三次主动施放会收到 429，下一次技能冷却被临时拉长。',
    effect: { kind: 'cooldown_tax', target: 'third-cast', amount: .35, duration: 3, window: 8 },
    counterplay: '把爆发拆成普攻与技能交替，能量多不等于要连续倾倒。', counterTags: ['tempo', 'discipline']
  },
  hallucination: {
    id: 'hallucination', name: 'Hallucination / 幻觉分身', severity: 2,
    signal: '场上会出现低血量假目标，真身有稳定脉冲，假目标击杀不掉落资源。',
    effect: { kind: 'spawn_decoy', target: 'field', amount: 2, duration: 8, maxActive: 2 },
    counterplay: '用揭示或范围技能找真身，不能只按血条最短目标索取奖励。', counterTags: ['reveal', 'area']
  },
  jsonParseError: {
    id: 'json-parse-error', name: 'JSON Parse Error / 解析环', severity: 2,
    signal: '每 9 秒生成一个有两个安全缺口的解析环，环出现后才开始计时。',
    effect: { kind: 'parse_ring', target: 'player', amount: 12, interval: 9, safeGaps: 2 },
    counterplay: '看见环再移动，不要求预判隐藏弹道；护幕可抵挡一次错误解析。', counterTags: ['mobility', 'guard']
  },
  service503: {
    id: 'service-503', name: '503 / 服务中断', severity: 3,
    signal: '每 14 秒非 Boss 敌人进入 1.2 秒不可伤害窗口，窗口前会冻结并显示红框。',
    effect: { kind: 'invulnerable_window', target: 'non-boss-enemies', duration: 1.2, interval: 14 },
    counterplay: '把技能留在窗口后，窗口内走位和回能，不会因停止输出而受罚。', counterTags: ['timing', 'sustain']
  },
  dependencyHell: {
    id: 'dependency-hell', name: 'Dependency Hell / 依赖地狱', severity: 3,
    signal: '依赖重构体以两只为一组共享护盾，连线断开后护盾不再互相转移。',
    effect: { kind: 'link_shield', target: 'linked-pack', amount: .18, maxLinks: 2 },
    counterplay: '先用穿透或控制拉开连线，再集中解决一只；不要求同时秒掉两只。', counterTags: ['separation', 'pierce']
  },
  oom: {
    id: 'oom', name: 'OOM / 记忆溢出', severity: 3,
    signal: '记忆巨像留下的场地块最多 4 个，未清除时会减缓能量恢复。',
    effect: { kind: 'field_growth', target: 'memory-fields', amount: .12, maxFields: 4 },
    counterplay: '在场地达到 3 个前清场或移动到未占用边路，避免被资源压力拖死。', counterTags: ['area', 'mobility', 'sustain']
  }
});

const modifier = (id, name, kind, severity, signal, effect, counterTags, maxStack = 1) => ({
  id, name, kind, severity, signal, effect, counterTags, maxStack
});

export const MODIFIER_DEFS = freezeDeep({
  coldStart: modifier('cold-start', '冷启动', 'resource', 1, '前 18 秒能量恢复变慢，18 秒后恢复正常。', { kind: 'energy_regen_mult', amount: .7, duration: 18 }, ['sustain']),
  injectionStatic: modifier('injection-static', '注入静电', 'hazard', 1, '带注入标记的敌人死亡时释放一圈小型静电。', { kind: 'hazard_spawn', amount: 1, radius: 32, damage: 4 }, ['focus', 'mobility']),
  middleCurrent: modifier('middle-current', '中线逆流', 'lane', 1, '中心区域内的敌人移动速度提高 12%，边路不变。', { kind: 'center_bias', amount: .12, width: 120 }, ['mobility', 'control']),
  staleBuffer: modifier('stale-buffer', '陈旧缓冲', 'streak', 1, '连续 6 秒没有击杀时，当前连击资源归零。', { kind: 'streak_decay', amount: 6 }, ['tempo', 'area']),
  retryAftershock: modifier('retry-aftershock', '重试余震', 'cast_echo', 2, '同技能回响落点出现一次可见余震，最多存在 1 个。', { kind: 'aftershock', amount: 1, delay: 1.4, radius: 42 }, ['alternate-cast', 'mobility']),
  quotaWindow: modifier('quota-window', '配额窗口', 'quota', 2, '每 20 秒有 5 秒技能成本提高 15%，窗口开始前显示倒计时。', { kind: 'quota_window', amount: .15, duration: 5, interval: 20 }, ['discipline', 'resource']),
  praiseBait: modifier('praise-bait', '顺从夸奖', 'decoy_reward', 2, '假奖励会显示更高 XP，但拾取后短暂降低移速。', { kind: 'decoy_xp', amount: 1.35, slow: .18, duration: 3 }, ['reveal', 'discipline']),
  rewardMirage: modifier('reward-mirage', '奖励海市蜃楼', 'decoy_reward', 2, '每波最多出现一个高价值假掉落，真掉落不闪烁。', { kind: 'decoy_xp', amount: 1.5, maxDecoys: 1 }, ['reveal', 'area']),
  parseFracture: modifier('parse-fracture', '解析裂纹', 'telegraph', 2, '解析环的安全缺口每波随机偏移一次，但始终有两个缺口。', { kind: 'ring_interval', amount: 1, safeGaps: 2 }, ['mobility', 'timing']),
  schemaDrift: modifier('schema-drift', 'Schema 漂移', 'targeting', 2, '每 12 秒将最近目标优先级切换为最低血量目标，切换前有黄线提示。', { kind: 'target_swap', amount: 12, target: 'lowest-hp' }, ['focus', 'timing']),
  dependencySplice: modifier('dependency-splice', '依赖拼接', 'link', 2, '相邻的非链接敌人也会短暂接入共享护盾，最多接入 1 只。', { kind: 'link_bonus', amount: .1, maxLinks: 1 }, ['separation', 'area']),
  serviceWindow: modifier('service-window', '服务窗口', 'service', 2, '503 窗口结束后的 2 秒内敌人受到的控制效果延长 20%。', { kind: 'outage', amount: .2, duration: 2 }, ['control', 'timing']),
  memoryLeak: modifier('memory-leak', '内存泄漏', 'field', 2, '记忆场每 10 秒扩大一次，最多扩大两次。', { kind: 'field_lifetime', amount: .15, interval: 10, maxStacks: 2 }, ['area', 'mobility']),
  heapFragment: modifier('heap-fragment', '堆碎片', 'clutter', 2, '每个记忆场最多生成 2 个低血碎片，碎片不掉落 XP。', { kind: 'clutter_wave', amount: 2, enemy: 'parse-mite' }, ['area', 'tempo']),
  overfitCoat: modifier('overfit-coat', '过拟合外壳', 'adaptation', 3, '同一攻击标签连续命中 4 次后，目标获得该标签 25% 抗性，切换标签即清除。', { kind: 'resistance_cycle', amount: .25, hits: 4 }, ['switch', 'adapt']),
  benchmarkScore: modifier('benchmark-score', '基准计分板', 'adaptation', 3, '每波结束按最高伤害标签生成一只对应抗性的猎手，最多一只。', { kind: 'resistance_cycle', amount: .2, hits: 0, enemy: 'benchmark-stalker' }, ['switch', 'counter']),
  slopEcho: modifier('slop-echo', 'AI Slop 回声', 'enemy_mix', 2, '每波追加一组低血杂讯体；清掉杂讯不会替代主目标进度。', { kind: 'clutter_wave', amount: 5, enemy: 'parse-mite' }, ['area', 'tempo']),
  latencyDebt: modifier('latency-debt', '延迟欠账', 'latency', 3, '敌人被击杀后 1 秒才结算资源，但不会复活或增加敌人数量。', { kind: 'latency_window', amount: 1, maxPending: 4 }, ['sustain', 'discipline']),
  contextShuffle: modifier('context-shuffle', '上下文重排', 'targeting', 2, '每波第二次精英刷新时交换两组敌潮的出现顺序，数量不变。', { kind: 'target_swap', amount: 2, target: 'pack-order' }, ['adapt', 'timing']),
  toolTimeout: modifier('tool-timeout', '工具超时', 'service', 2, '协议指令命中后有 1.5 秒冷却锁，普攻和普通技能不受影响。', { kind: 'latency_window', amount: 1.5, target: 'protocol' }, ['discipline', 'timing'])
});

export const CORE_DEFS = freezeDeep({
  deepDive: {
    id: 'deep-dive-core', name: '深潜核', passiveTags: ['focus', 'reveal'],
    passive: { kind: 'reveal_weakpoint', value: .12, description: '揭示的真身受到伤害 +12%，不提高基础伤害。' },
    protocol: { id: 'deep-scan', kind: 'reveal', cost: 20, cooldown: 18, duration: 5, maxPerWave: 2, tags: ['reveal'] }
  },
  thousandScan: {
    id: 'thousand-scan-core', name: '千巡核', passiveTags: ['range', 'tempo', 'timing'],
    passive: { kind: 'target_priority', value: .15, description: '目标切换后的首个命中获得 +15% 追踪时间。' },
    protocol: { id: 'scan-pulse', kind: 'pulse_mark', cost: 24, cooldown: 16, duration: 6, maxPerWave: 2, tags: ['mark', 'focus'] }
  },
  gridArray: {
    id: 'grid-array-core', name: '格阵核', passiveTags: ['control', 'zone'],
    passive: { kind: 'slow_field', value: .1, description: '被控制区域中的敌人额外减速 10%，不叠加移速倍率。' },
    protocol: { id: 'grid-lock', kind: 'grid_lock', cost: 28, cooldown: 20, duration: 3, maxPerWave: 2, tags: ['control', 'zone'] }
  },
  moonSail: {
    id: 'moon-sail-core', name: '月帆核', passiveTags: ['mobility', 'survive'],
    passive: { kind: 'edge_guard', value: .14, description: '贴近边路时受到的第一次伤害降低 14%，每 8 秒最多一次。' },
    protocol: { id: 'phase-dash', kind: 'phase_dash', cost: 18, cooldown: 14, duration: 1.2, maxPerWave: 3, tags: ['mobility', 'guard'] }
  },
  universalPrime: {
    id: 'universal-prime-core', name: '通用原核', passiveTags: ['flex', 'energy'],
    passive: { kind: 'adaptive_reserve', value: 8, description: '首次遇到未覆盖规则时获得 8 点能量，每波最多一次。' },
    protocol: { id: 'neutralize-tax', kind: 'neutralize_tax', cost: 30, cooldown: 22, duration: 4, maxPerWave: 1, tags: ['flex', 'resource'] }
  },
  charter: {
    id: 'charter-core', name: '宪章核', passiveTags: ['guard', 'rule'],
    passive: { kind: 'rule_buffer', value: .2, description: '每波第一次规则伤害降低 20%，不阻止规则触发。' },
    protocol: { id: 'purge-hazard', kind: 'purge_hazard', cost: 26, cooldown: 20, duration: 2, maxPerWave: 2, tags: ['guard', 'rule'] }
  },
  twinMirror: {
    id: 'twin-mirror-core', name: '双子镜核', passiveTags: ['echo', 'timing'],
    passive: { kind: 'repeat_window', value: .18, description: '在敌人服务窗口后 2 秒内，第二种技能命中 +18%。' },
    protocol: { id: 'mirror-cast', kind: 'mirror_cast', cost: 32, cooldown: 24, duration: 2, maxPerWave: 1, tags: ['echo', 'timing'] }
  },
  herd: {
    id: 'herd-core', name: '牧群核', passiveTags: ['area', 'tempo'],
    passive: { kind: 'pack_bonus', value: .1, description: '一次命中 3 个以上目标时，后续范围效果 +10%，每次施放一次。' },
    protocol: { id: 'scatter-pulse', kind: 'scatter_pulse', cost: 25, cooldown: 18, duration: 1, maxPerWave: 2, tags: ['area', 'tempo'] }
  },
  redTeam: {
    id: 'red-team-core', name: '逆证核', passiveTags: ['counter', 'adapt'],
    passive: { kind: 'resistance_break', value: .12, description: '命中正在适应的敌人时，抗性降低 12%，换标签后刷新。' },
    protocol: { id: 'expose-pattern', kind: 'expose_pattern', cost: 27, cooldown: 19, duration: 5, maxPerWave: 2, tags: ['counter', 'adapt'] }
  },
  cacheVault: {
    id: 'cache-vault-core', name: '缓存库核', passiveTags: ['resource', 'salvage'],
    passive: { kind: 'salvage_window', value: 6, description: '延迟结算的击杀每次额外返还 6 点能量，每波最多 3 次。' },
    protocol: { id: 'reclaim', kind: 'reclaim', cost: 16, cooldown: 15, duration: 4, maxPerWave: 2, tags: ['resource', 'salvage'] }
  },
  boundary: {
    id: 'boundary-core', name: '边界核', passiveTags: ['range', 'control'],
    passive: { kind: 'safe_edge', value: .16, description: '边界安全区内的敌人减速 16%，中心区域不受影响。' },
    protocol: { id: 'boundary-ring', kind: 'boundary_ring', cost: 23, cooldown: 17, duration: 4, maxPerWave: 2, tags: ['range', 'control'] }
  },
  weave: {
    id: 'weave-core', name: '编织核', passiveTags: ['combo', 'flex'],
    passive: { kind: 'tag_weave', value: .08, description: '连续使用不同标签的效果时，第二次效果强度 +8%，不叠加同标签。' },
    protocol: { id: 'retune', kind: 'retune', cost: 22, cooldown: 18, duration: 3, maxPerWave: 2, tags: ['combo', 'flex'] }
  }
});

export const ZONES = freezeDeep([
  { id: 'signal-foothold', number: 1, name: '信号前哨', theme: '预告与优先级', ruleIds: ['prompt-injection'], rewardTags: ['focus', 'reveal', 'mobility'] },
  { id: 'context-marsh', number: 2, name: '上下文沼泽', theme: '时间压力与中心危险', ruleIds: ['context-rot', 'lost-in-the-middle'], rewardTags: ['focus', 'control', 'tempo'] },
  { id: 'tool-bay', number: 3, name: '工具港', theme: '重复行为与依赖关系', ruleIds: ['tool-loop', 'dependency-hell'], rewardTags: ['alternate-cast', 'separation', 'pierce'] },
  { id: 'rate-limit-spire', number: 4, name: '限流尖塔', theme: '资源节奏与配额', ruleIds: ['quota-429'], rewardTags: ['discipline', 'resource', 'timing'] },
  { id: 'hallucination-garden', number: 5, name: '幻觉花园', theme: '真假目标与诱导奖励', ruleIds: ['hallucination'], rewardTags: ['reveal', 'area', 'discipline'] },
  { id: 'parse-lab', number: 6, name: '解析实验室', theme: '可读弹道与结构化危险', ruleIds: ['json-parse-error'], rewardTags: ['mobility', 'guard', 'timing'] },
  { id: 'latency-reef', number: 7, name: '延迟礁', theme: '服务窗口与过期威胁', ruleIds: ['service-503'], rewardTags: ['timing', 'sustain', 'control'] },
  { id: 'memory-vault', number: 8, name: '记忆库', theme: '场地占用与资源上限', ruleIds: ['oom'], rewardTags: ['area', 'mobility', 'sustain'] },
  { id: 'benchmark-ring', number: 9, name: '基准环', theme: '反单一套路与假收益', ruleIds: ['hallucination', 'context-rot'], rewardTags: ['switch', 'adapt', 'counter'] },
  { id: 'nexus-core', number: 10, name: '共识核心', theme: '多规则合成与协议取舍', ruleIds: ['tool-loop', 'service-503', 'oom'], rewardTags: ['flex', 'combo', 'rule'] }
]);

const STAGE_NUMBERS = Object.freeze({ r1: 1, r2: 2, r3: 3, r4: 4, e: 5, b: 6 });
const defaultVictory = (type) => {
  if (type === 'boss') return { kind: 'defeat_boss', waves: 4, timeLimit: 180 };
  if (type === 'elite') return { kind: 'survive_and_clear', waves: 4, timeLimit: 150 };
  return { kind: 'clear_waves', waves: 3, timeLimit: 120 };
};
const pack = (enemyId, count, wave = 'mixed') => ({ enemy: enemyId, count, wave });
const level = (zone, stage, type, title, objective, enemyPacks, rules, modifiers, rewardTags, recommendedCoreTags, extra = {}) => ({
  id: `n${String(zone.number).padStart(2, '0')}-${stage}`,
  zoneId: zone.id,
  zoneNumber: zone.number,
  stage,
  stageNumber: STAGE_NUMBERS[stage],
  type,
  title,
  objective,
  enemyPacks,
  rules,
  modifiers,
  rewardTags,
  recommendedCoreTags,
  victory: defaultVictory(type),
  ...extra
});

export const LEVELS = freezeDeep([
  // 01 信号前哨：让玩家先学会读标记，再学会换节奏。
  level(ZONES[0], 'r1', 'rule', '输入门槛', '优先处理带注入标记的蚀虫，再让普攻收尾。',
    [pack('injection-leech', 8), pack('parse-mite', 6)], ['prompt-injection'], [], ['focus', 'reveal'], ['focus', 'reveal']),
  level(ZONES[0], 'r2', 'rule', '静电回执', '处理标记目标时保持移动，避免死亡静电叠在脚下。',
    [pack('injection-leech', 10), pack('parse-mite', 8)], ['prompt-injection'], ['injection-static'], ['focus', 'mobility'], ['focus', 'mobility']),
  level(ZONES[0], 'r3', 'rule', '不要站在中间', '沿边路输出，让中心潜伏者无法把注入节奏逼成正面硬拼。',
    [pack('injection-leech', 8), pack('middle-lurker', 5), pack('parse-mite', 8)], ['prompt-injection', 'lost-in-the-middle'], ['middle-current'], ['mobility', 'control'], ['mobility', 'control']),
  level(ZONES[0], 'r4', 'rule', '冷读连线', '在标记和中心压力同时出现时轮换目标，不追求单一最高血量。',
    [pack('injection-leech', 12), pack('middle-lurker', 6), pack('parse-mite', 10)], ['prompt-injection', 'lost-in-the-middle'], ['stale-buffer'], ['tempo', 'area'], ['tempo', 'area']),
  level(ZONES[0], 'e', 'elite', '注入审计', '精英蚀虫会把注入标记带到延迟余震上，交替技能并保持边路。',
    [pack('injection-leech', 14), pack('middle-lurker', 7), pack('confabulator', 2)], ['prompt-injection', 'hallucination'], ['cold-start', 'retry-aftershock'], ['reveal', 'alternate-cast'], ['reveal', 'timing']),
  level(ZONES[0], 'b', 'boss', '首个解析器', '打断解析器的注入脉冲；聚焦揭示与范围清群都能完成，不锁定单一核心。',
    [pack('injection-leech', 16), pack('parse-mite', 14), pack('confabulator', 3)], ['prompt-injection', 'json-parse-error'], ['quota-window', 'tool-timeout'], ['focus', 'reveal', 'mobility'], ['focus', 'reveal'], { bossEnemy: 'context-eater', bossMultiplier: 1.8, counterPaths: [['focus', 'reveal'], ['area', 'mobility']] }),

  // 02 上下文沼泽：用时间和中心线教会玩家换位。
  level(ZONES[1], 'r1', 'rule', '腐化计时', '在上下文腐化刷新前轮换目标，别让重装体独占火力。',
    [pack('context-eater', 3), pack('injection-leech', 10), pack('parse-mite', 8)], ['context-rot'], ['context-shuffle'], ['focus', 'tempo'], ['focus', 'tempo']),
  level(ZONES[1], 'r2', 'rule', '中段潮汐', '边路输出能避开中心加压，但不能放任潜伏者积累。',
    [pack('context-eater', 3), pack('middle-lurker', 8), pack('parse-mite', 10)], ['lost-in-the-middle'], ['middle-current'], ['mobility', 'control'], ['mobility', 'control']),
  level(ZONES[1], 'r3', 'rule', '沼泽换位', '用控制把中心敌人拖开，再在腐化层数升高前集中击杀。',
    [pack('context-eater', 4), pack('middle-lurker', 8), pack('injection-leech', 10)], ['context-rot', 'lost-in-the-middle'], ['memory-leak'], ['control', 'focus'], ['control', 'focus']),
  level(ZONES[1], 'r4', 'rule', '丢失的重心', '中心是高压区，不是唯一输出点；边路移动和范围清理均可通过。',
    [pack('context-eater', 4), pack('middle-lurker', 10), pack('parse-mite', 14)], ['context-rot', 'lost-in-the-middle'], ['stale-buffer', 'context-shuffle'], ['area', 'mobility'], ['area', 'mobility']),
  level(ZONES[1], 'e', 'elite', '沼泽索引官', '精英巨兽会把腐化层数加到中心敌群，优先切换目标并保留一次控制。',
    [pack('context-eater', 5), pack('middle-lurker', 10), pack('confabulator', 4)], ['context-rot', 'lost-in-the-middle'], ['schema-drift', 'memory-leak'], ['focus', 'reveal', 'control'], ['focus', 'control']),
  level(ZONES[1], 'b', 'boss', '丢失中段的守门者', '守门者在中心制造腐化，贴边聚焦或范围控场都能打开安全窗口。',
    [pack('context-eater', 6), pack('middle-lurker', 12), pack('parse-mite', 16)], ['context-rot', 'lost-in-the-middle'], ['middle-current', 'dependency-splice'], ['focus', 'control', 'mobility'], ['focus', 'mobility'], { bossEnemy: 'context-eater', bossMultiplier: 2.2, counterPaths: [['focus', 'pierce'], ['mobility', 'control']] }),

  // 03 工具港：把重复施放和链接依赖变成可读的节奏题。
  level(ZONES[2], 'r1', 'rule', '第一次重试', '同一技能不要连续丢出；工具环无人机绕行时是安全回能窗口。',
    [pack('loop-drone', 8), pack('parse-mite', 10), pack('injection-leech', 8)], ['tool-loop'], ['tool-timeout'], ['alternate-cast', 'timing'], ['alternate-cast', 'timing']),
  level(ZONES[2], 'r2', 'rule', '断开依赖', '先拉开两只重构体的连线，再用穿透或集中火力击杀。',
    [pack('dependency-brute', 4), pack('loop-drone', 8), pack('parse-mite', 10)], ['dependency-hell'], ['dependency-splice'], ['separation', 'pierce'], ['separation', 'pierce']),
  level(ZONES[2], 'r3', 'rule', '循环与地狱', '交替技能打断工具回响，边路移动拆开依赖重构体。',
    [pack('dependency-brute', 4), pack('loop-drone', 10), pack('injection-leech', 10)], ['tool-loop', 'dependency-hell'], ['retry-aftershock'], ['alternate-cast', 'separation'], ['alternate-cast', 'separation']),
  level(ZONES[2], 'r4', 'rule', '港口拥堵', '不让低血碎片遮住链接预告，范围清群与单体拆链需交替。',
    [pack('dependency-brute', 5), pack('loop-drone', 12), pack('parse-mite', 18)], ['tool-loop', 'dependency-hell'], ['slop-echo', 'dependency-splice'], ['area', 'pierce'], ['area', 'pierce']),
  level(ZONES[2], 'e', 'elite', '依赖调度员', '精英调度员把一只工具无人机接入链接，先控制后穿透，禁止无限重试。',
    [pack('dependency-brute', 6), pack('loop-drone', 12), pack('confabulator', 4)], ['dependency-hell', 'tool-loop'], ['schema-drift', 'retry-aftershock'], ['separation', 'timing', 'reveal'], ['separation', 'timing']),
  level(ZONES[2], 'b', 'boss', '工具环枢纽', '枢纽每次只激活一个依赖组；拆链聚焦或范围控场都可完成。',
    [pack('dependency-brute', 7), pack('loop-drone', 14), pack('parse-mite', 20)], ['tool-loop', 'dependency-hell'], ['dependency-splice', 'tool-timeout'], ['separation', 'pierce', 'alternate-cast'], ['separation', 'alternate-cast'], { bossEnemy: 'dependency-brute', bossMultiplier: 2.25, counterPaths: [['separation', 'pierce'], ['control', 'area']] }),

  // 04 限流尖塔：不把高能量误导成无脑连按。
  level(ZONES[3], 'r1', 'rule', '429 预告', '第三次技能前停一下，配额幽灵的青色计数弧会给出安全节奏。',
    [pack('quota-wraith', 7), pack('injection-leech', 10), pack('parse-mite', 10)], ['quota-429'], ['cold-start'], ['discipline', 'timing'], ['discipline', 'timing']),
  level(ZONES[3], 'r2', 'rule', '能量不是答案', '用普攻处理低血敌人，技能留给配额幽灵的集中刷新。',
    [pack('quota-wraith', 9), pack('loop-drone', 8), pack('parse-mite', 12)], ['quota-429'], ['quota-window'], ['discipline', 'resource'], ['discipline', 'resource']),
  level(ZONES[3], 'r3', 'rule', '窗口外爆发', '配额窗口外完成爆发，窗口内走位和回能，不要因成本上涨硬交协议。',
    [pack('quota-wraith', 10), pack('middle-lurker', 8), pack('injection-leech', 12)], ['quota-429', 'lost-in-the-middle'], ['quota-window', 'middle-current'], ['timing', 'mobility'], ['timing', 'mobility']),
  level(ZONES[3], 'r4', 'rule', '尖塔节拍器', '在多组远程敌人之间切换，控制技能节奏比瞬间伤害更重要。',
    [pack('quota-wraith', 12), pack('loop-drone', 10), pack('parse-mite', 16)], ['quota-429'], ['stale-buffer', 'quota-window'], ['tempo', 'control'], ['tempo', 'control']),
  level(ZONES[3], 'e', 'elite', '配额审判', '精英幽灵缩短技能窗口但不封锁普攻；保留一次护幕应对回响。',
    [pack('quota-wraith', 14), pack('service-ghost', 3), pack('parse-mite', 14)], ['quota-429', 'service-503'], ['tool-timeout', 'latency-debt'], ['timing', 'guard', 'sustain'], ['timing', 'guard']),
  level(ZONES[3], 'b', 'boss', '限流尖塔主机', '主机周期性限流但会留下可见空档；节奏型击杀或护幕守窗均可通过。',
    [pack('quota-wraith', 16), pack('service-ghost', 4), pack('loop-drone', 14)], ['quota-429', 'service-503'], ['quota-window', 'service-window'], ['timing', 'sustain', 'control'], ['timing', 'sustain'], { bossEnemy: 'quota-wraith', bossMultiplier: 2.4, counterPaths: [['timing', 'burst'], ['guard', 'sustain']] }),

  // 05 幻觉花园：让揭示和克制贪心成为同等重要的解法。
  level(ZONES[4], 'r1', 'rule', '真假花粉', '真身有稳定脉冲，先揭示再打，不要被低血分身牵着走。',
    [pack('confabulator', 6), pack('parse-mite', 12), pack('injection-leech', 8)], ['hallucination'], ['praise-bait'], ['reveal', 'discipline'], ['reveal', 'discipline']),
  level(ZONES[4], 'r2', 'rule', '夸奖陷阱', '高 XP 闪烁物不一定是真的，优先清理真身和注入蚀虫。',
    [pack('confabulator', 8), pack('injection-leech', 10), pack('parse-mite', 14)], ['hallucination'], ['reward-mirage'], ['reveal', 'area'], ['reveal', 'area']),
  level(ZONES[4], 'r3', 'rule', '花园回声', '范围清群能处理分身，但不能让范围技能连续触发工具回响。',
    [pack('confabulator', 9), pack('loop-drone', 10), pack('parse-mite', 16)], ['hallucination', 'tool-loop'], ['slop-echo'], ['area', 'alternate-cast'], ['area', 'alternate-cast']),
  level(ZONES[4], 'r4', 'rule', '奖励不作证', '击杀顺序以战场风险为准，不以掉落数字为准。',
    [pack('confabulator', 10), pack('reward-mimic', 4), pack('middle-lurker', 10)], ['hallucination', 'lost-in-the-middle'], ['praise-bait', 'reward-mirage'], ['reveal', 'mobility'], ['reveal', 'mobility']),
  level(ZONES[4], 'e', 'elite', '顺从花王', '精英拟像会模仿最后一次技能；揭示识别真身，交替技能拆掉模仿窗口。',
    [pack('reward-mimic', 5), pack('confabulator', 10), pack('quota-wraith', 8)], ['hallucination', 'quota-429'], ['schema-drift', 'reward-mirage'], ['reveal', 'discipline', 'timing'], ['reveal', 'timing']),
  level(ZONES[4], 'b', 'boss', '幻觉园丁', '园丁制造分身和假奖励；揭示聚焦或范围控场都能让真身暴露。',
    [pack('reward-mimic', 6), pack('confabulator', 12), pack('parse-mite', 18)], ['hallucination', 'context-rot'], ['praise-bait', 'reward-mirage'], ['reveal', 'area', 'discipline'], ['reveal', 'area'], { bossEnemy: 'reward-mimic', bossMultiplier: 2.35, counterPaths: [['reveal', 'focus'], ['area', 'discipline']] }),

  // 06 解析实验室：所有危险先给信号，再测试玩家的反应和标签切换。
  level(ZONES[5], 'r1', 'rule', '解析环入门', '等解析环出现后再移动，两个安全缺口始终存在。',
    [pack('parse-mite', 16), pack('quota-wraith', 8), pack('injection-leech', 10)], ['json-parse-error'], ['parse-fracture'], ['mobility', 'timing'], ['mobility', 'timing']),
  level(ZONES[5], 'r2', 'rule', '漂移字段', '环的缺口会偏移一次，但不会消失；移动技能用于过环，不用于追击。',
    [pack('parse-mite', 18), pack('middle-lurker', 8), pack('service-ghost', 2)], ['json-parse-error'], ['schema-drift'], ['mobility', 'control'], ['mobility', 'control']),
  level(ZONES[5], 'r3', 'rule', '格式校验', '解析环与远程弹道叠加时，先读红框再读伤害数字。',
    [pack('parse-mite', 20), pack('quota-wraith', 10), pack('service-ghost', 3)], ['json-parse-error', 'service-503'], ['parse-fracture', 'service-window'], ['timing', 'guard'], ['timing', 'guard']),
  level(ZONES[5], 'r4', 'rule', '错误回滚', '保留一次护幕吃掉错误解析，其余时间用边路移动完成清场。',
    [pack('parse-mite', 24), pack('middle-lurker', 10), pack('confabulator', 6)], ['json-parse-error', 'hallucination'], ['heap-fragment', 'stale-buffer'], ['guard', 'reveal', 'area'], ['guard', 'reveal']),
  level(ZONES[5], 'e', 'elite', '解析审计员', '审计员会在环的安全缺口处放置假脉冲；真身揭示和稳定走位都能通过。',
    [pack('service-ghost', 5), pack('parse-mite', 22), pack('confabulator', 6)], ['json-parse-error', 'hallucination'], ['parse-fracture', 'schema-drift'], ['mobility', 'reveal', 'timing'], ['mobility', 'reveal']),
  level(ZONES[5], 'b', 'boss', '格式守门人', '守门人用解析环保护核心；移动过环聚焦，或控场揭示后再爆发。',
    [pack('service-ghost', 6), pack('parse-mite', 26), pack('quota-wraith', 14)], ['json-parse-error', 'service-503'], ['parse-fracture', 'service-window'], ['mobility', 'timing', 'control'], ['mobility', 'control'], { bossEnemy: 'service-ghost', bossMultiplier: 2.45, counterPaths: [['mobility', 'timing'], ['control', 'guard']] }),

  // 07 延迟礁：明确“不可伤害窗口”不是隐形惩罚，而是回能和走位时间。
  level(ZONES[6], 'r1', 'rule', '503 红框', '红框出现时停止交技能，窗口结束后再输出。',
    [pack('service-ghost', 5), pack('quota-wraith', 8), pack('parse-mite', 14)], ['service-503'], ['latency-debt'], ['timing', 'sustain'], ['timing', 'sustain']),
  level(ZONES[6], 'r2', 'rule', '延迟回收', '击杀资源会延迟 1 秒到账，提前留能量，不要把下一次技能算在未到账资源上。',
    [pack('service-ghost', 6), pack('loop-drone', 10), pack('injection-leech', 12)], ['service-503'], ['latency-debt', 'tool-timeout'], ['sustain', 'discipline'], ['sustain', 'discipline']),
  level(ZONES[6], 'r3', 'rule', '服务窗口控制', '红框结束后的短窗口内控制更强，利用它拖开敌群。',
    [pack('service-ghost', 8), pack('dependency-brute', 4), pack('parse-mite', 16)], ['service-503', 'dependency-hell'], ['service-window'], ['control', 'separation'], ['control', 'separation']),
  level(ZONES[6], 'r4', 'rule', '过期目标', '不要把爆发浪费在不可伤害窗口；让普攻处理过期前线，技能留给窗口后。',
    [pack('service-ghost', 9), pack('quota-wraith', 12), pack('middle-lurker', 12)], ['service-503', 'quota-429'], ['latency-debt', 'quota-window'], ['timing', 'mobility'], ['timing', 'mobility']),
  level(ZONES[6], 'e', 'elite', '延迟仲裁者', '仲裁者把服务窗口和依赖连线叠加，但同一时间只启用一条规则信号。',
    [pack('service-ghost', 10), pack('dependency-brute', 5), pack('loop-drone', 12)], ['service-503', 'dependency-hell'], ['service-window', 'dependency-splice'], ['control', 'separation', 'timing'], ['control', 'separation']),
  level(ZONES[6], 'b', 'boss', '503 礁主', '礁主的无敌窗口固定可读；控制留在窗口后，护幕和定时爆发均可完成。',
    [pack('service-ghost', 11), pack('quota-wraith', 14), pack('parse-mite', 22)], ['service-503', 'json-parse-error'], ['service-window', 'latency-debt'], ['timing', 'guard', 'mobility'], ['timing', 'guard'], { bossEnemy: 'service-ghost', bossMultiplier: 2.55, counterPaths: [['timing', 'burst'], ['guard', 'mobility']] }),

  // 08 记忆库：场地增长是可清理的负担，不是无限堆叠的软锁。
  level(ZONES[7], 'r1', 'rule', '首个内存块', '记忆场最多四个，第三个出现前清场或换边。',
    [pack('memory-colossus', 2), pack('parse-mite', 16), pack('middle-lurker', 8)], ['oom'], ['memory-leak'], ['area', 'mobility'], ['area', 'mobility']),
  level(ZONES[7], 'r2', 'rule', '堆碎片', '碎片不掉经验，优先保持通道和能量恢复，不被低价值目标拖走。',
    [pack('memory-colossus', 3), pack('parse-mite', 20), pack('injection-leech', 12)], ['oom'], ['heap-fragment'], ['area', 'tempo'], ['area', 'tempo']),
  level(ZONES[7], 'r3', 'rule', '泄漏路径', '内存场扩大前清理巨像，边路移动可以避开资源下降区。',
    [pack('memory-colossus', 3), pack('middle-lurker', 12), pack('loop-drone', 10)], ['oom', 'lost-in-the-middle'], ['memory-leak', 'middle-current'], ['mobility', 'control'], ['mobility', 'control']),
  level(ZONES[7], 'r4', 'rule', '满载前夜', '场地与远程敌人并置时，范围清场和护幕守窗都属于有效路线。',
    [pack('memory-colossus', 4), pack('quota-wraith', 12), pack('parse-mite', 24)], ['oom', 'service-503'], ['heap-fragment', 'latency-debt'], ['area', 'sustain', 'timing'], ['area', 'sustain']),
  level(ZONES[7], 'e', 'elite', '溢出管理员', '管理员让记忆场暂时扩大，但最多两层；打掉巨像即可停止继续泄漏。',
    [pack('memory-colossus', 5), pack('service-ghost', 6), pack('parse-mite', 20)], ['oom', 'service-503'], ['memory-leak', 'heap-fragment'], ['area', 'mobility', 'guard'], ['area', 'mobility']),
  level(ZONES[7], 'b', 'boss', 'OOM 典藏体', '典藏体不靠无限场地取胜；清场聚焦或控速边路两条路径都能维持能量。',
    [pack('memory-colossus', 6), pack('middle-lurker', 14), pack('parse-mite', 28)], ['oom', 'lost-in-the-middle'], ['memory-leak', 'heap-fragment'], ['area', 'mobility', 'sustain'], ['area', 'mobility'], { bossEnemy: 'memory-colossus', bossMultiplier: 2.5, counterPaths: [['area', 'focus'], ['mobility', 'control']] }),

  // 09 基准环：让反单一标签成为构筑能力，而不是随机惩罚。
  level(ZONES[8], 'r1', 'rule', '重复分数', '基准猎手会记录重复标签；切换攻击标签即可清除适应。',
    [pack('benchmark-stalker', 4), pack('confabulator', 8), pack('parse-mite', 16)], ['hallucination'], ['overfit-coat'], ['switch', 'reveal'], ['switch', 'reveal']),
  level(ZONES[8], 'r2', 'rule', '假收益测试', '奖励拟像会诱导高 XP 选择，先处理真目标再拿资源。',
    [pack('benchmark-stalker', 5), pack('reward-mimic', 5), pack('injection-leech', 14)], ['hallucination'], ['reward-mirage', 'praise-bait'], ['reveal', 'discipline'], ['reveal', 'discipline']),
  level(ZONES[8], 'r3', 'rule', '过拟合回路', '保持两种标签轮换，禁止单一技能覆盖全部战斗窗口。',
    [pack('benchmark-stalker', 6), pack('confabulator', 8), pack('loop-drone', 12)], ['hallucination', 'tool-loop'], ['overfit-coat', 'retry-aftershock'], ['switch', 'alternate-cast'], ['switch', 'alternate-cast']),
  level(ZONES[8], 'r4', 'rule', '基准计分板', '每波会生成一只对应最高伤害标签的猎手，但最多一只且抗性可被切换清除。',
    [pack('benchmark-stalker', 8), pack('reward-mimic', 6), pack('quota-wraith', 14)], ['hallucination', 'quota-429'], ['benchmark-score', 'schema-drift'], ['switch', 'timing', 'reveal'], ['switch', 'timing']),
  level(ZONES[8], 'e', 'elite', '过拟合评审', '评审同时记录标签与目标顺序，切换目标和标签都能减少适应。',
    [pack('benchmark-stalker', 9), pack('reward-mimic', 8), pack('confabulator', 10)], ['hallucination', 'context-rot'], ['overfit-coat', 'benchmark-score'], ['switch', 'reveal', 'focus'], ['switch', 'reveal']),
  level(ZONES[8], 'b', 'boss', '基准裁判', '裁判只对重复标签产生抗性；双标签轮换或揭示范围混合都能击破。',
    [pack('benchmark-stalker', 10), pack('reward-mimic', 8), pack('confabulator', 12)], ['hallucination', 'context-rot'], ['overfit-coat', 'benchmark-score'], ['switch', 'adapt', 'reveal'], ['switch', 'reveal'], { bossEnemy: 'benchmark-stalker', bossMultiplier: 2.55, counterPaths: [['adapt', 'reveal'], ['reveal', 'area']] }),

  // 10 共识核心：只合成已经教过的规则，限制同时生效的惩罚数量。
  level(ZONES[9], 'r1', 'rule', '共识预热', '工具回响与服务窗口先后出现，不在红框内重复施法。',
    [pack('loop-drone', 10), pack('service-ghost', 5), pack('parse-mite', 18)], ['tool-loop', 'service-503'], ['tool-timeout'], ['alternate-cast', 'timing'], ['alternate-cast', 'timing']),
  level(ZONES[9], 'r2', 'rule', '边界缓存', '服务窗口中移动到边路，OOM 场地出现后再用范围清理。',
    [pack('service-ghost', 6), pack('memory-colossus', 3), pack('parse-mite', 20)], ['service-503', 'oom'], ['memory-leak'], ['mobility', 'area', 'timing'], ['mobility', 'area']),
  level(ZONES[9], 'r3', 'rule', '三路协议', '交替技能、清场和协议指令各承担一个窗口，不把全部资源押在一键爆发。',
    [pack('loop-drone', 12), pack('memory-colossus', 4), pack('quota-wraith', 12)], ['tool-loop', 'oom', 'quota-429'], ['quota-window', 'heap-fragment'], ['alternate-cast', 'area', 'discipline'], ['alternate-cast', 'area']),
  level(ZONES[9], 'r4', 'rule', '共识压力测试', '三种已知信号按固定顺序出现，任何一种反制都不是唯一解。',
    [pack('service-ghost', 8), pack('dependency-brute', 5), pack('memory-colossus', 4), pack('parse-mite', 24)], ['service-503', 'dependency-hell', 'oom'], ['service-window', 'dependency-splice'], ['timing', 'separation', 'area'], ['timing', 'separation']),
  level(ZONES[9], 'e', 'elite', '协议仲裁者', '仲裁者在同一时刻只激活一条高压规则，读懂当前信号后再调用协议。',
    [pack('service-ghost', 9), pack('dependency-brute', 6), pack('benchmark-stalker', 6), pack('parse-mite', 18)], ['service-503', 'dependency-hell', 'context-rot'], ['tool-timeout', 'overfit-coat'], ['timing', 'separation', 'switch'], ['timing', 'separation']),
  level(ZONES[9], 'b', 'boss', 'NEXUS 最后一问', '终局 Boss 只合成三条已知语言；至少两条构筑路径可用，协议不是必选答案。',
    [pack('service-ghost', 10), pack('dependency-brute', 7), pack('memory-colossus', 5), pack('benchmark-stalker', 6), pack('parse-mite', 26)], ['tool-loop', 'service-503'], ['overfit-coat', 'latency-debt'], ['alternate-cast', 'timing', 'area', 'switch'], ['alternate-cast', 'timing'], { bossEnemy: 'benchmark-stalker', bossMultiplier: 2.8, counterPaths: [['alternate-cast', 'timing'], ['area', 'switch']] })
]);

export const CONTENT_COUNTS = freezeDeep({
  zones: ZONES.length,
  levels: LEVELS.length,
  enemies: Object.keys(ENEMY_DEFS).length,
  rules: Object.keys(RULE_DEFS).length,
  modifiers: Object.keys(MODIFIER_DEFS).length,
  cores: Object.keys(CORE_DEFS).length,
  levelTypes: LEVEL_TYPES.length
});

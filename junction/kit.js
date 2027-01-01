import { CREW } from './mission.js';
import { newCampaign, validCampaign, settleStage } from './campaign/progression.js';

export const LINES = [
  { name: '试车坪', brief: '红旗兵分两拨来。用列车扫掉一侧，回身守另一侧。', waves: 2, raids: [1,1], packs: 12, gap: 1, prize: 3,
    raid: { opening:[52,116,244,308], lanes:[52,116,180,244,308], warning:2.1, gap:1.4, speed:95, hp:58, damage:12 } },
  { name: '双岔桥', brief: '第二拨有盾源。先断紫线，或用列车穿盾。', waves: 3, raids: [2,2,2], packs: 18, gap: .9, prize: 5,
    raid: { lanes:[52,116,180,244,308], warning:2, gap:1.2, speed:115, hp:62, damage:16 } },
  { name: '末班快线', brief: '重甲纵队与盾源夹击。用霜轨断盾，留车破甲。', waves: 3, raids: [2,2,3], packs: 24, gap: .81, prize: 8,
    raid: { lanes:[52,116,180,244,308], warning:1.85, gap:1.1, speed:130, hp:62, damage:19 } }
];
export const SHOTS = {
  rail: { name:'贯穿弹', hint:'直穿三敌，适合纵队。', cd:.45, damage:27, color:'#ffdc59',
    link:'分轨', effect:'首次命中分出一枚追击邻敌的副弹' },
  bounce: { name:'跳弹', hint:'弹向附近两敌，适合分路。', cd:.47, damage:15, color:'#83fff0',
    link:'跨线', effect:'首次命中额外电击横向最远的敌人' },
  fan: { name:'霰弹', hint:'扇形三发，近身多段拆甲。', cd:.43, damage:16, color:'#ff9962',
    link:'收束', effect:'飞出一段后，散开的弹丸转向附近敌人' }
};
export const SKILLS = {
  burst: { name:'星爆', hint:'瞄准的敌人逼近、聚集或带盾时，引爆身边 195 范围，造成 62 伤害。', cost:30, cd:5.5 },
  guard: { name:'反击幕', hint:'瞄准区即将漏怪时自动防护 1.6 秒，挡怪为列车充能。生命 ≤20 时兼顾远轨和来不及闪避的红圈。', cost:24, cd:10 },
  frost: { name:'霜轨', hint:'发现伏击、重甲、护盾或密集敌群时，破伏破甲并冻结全场 2 秒，冻结期间护盾失效。', cost:28, cd:8 },
  rush: { name:'超频', hint:'敌群或突袭兵进入射程、单敌逼近时，射速翻倍并加宽瞄准 3.5 秒。', cost:26, cd:8 }
};
// Trial protocols are deliberately local, not edits to the campaign's core definitions.
export const CREWS = CREW.map((crew,i)=>({ ...crew, ...[
  { skill:'镜像', hint:'技能一冷却时准备镜像，1.2 秒后择机免费再放一次。', effect:'mirror' },
  { skill:'洞察', hint:'对准真假分身或夹击的一翼时，全宽索敌 6 秒，跳过分身，伤害 +50%。', effect:'scan' },
  { skill:'调度', hint:'瞄准多敌、重甲或盾兵时额外派车，震退清分身，不耗列车蓄力。', effect:'switch' },
  { skill:'回卷', hint:'双技能都还需冷却 1 秒以上时，重置冷却并返还 35 能量。', effect:'reset' }
][i] }));
export const SHOP = {
  fuse: { name:'紧急制动', cost:4, hint:'每局首次漏怪不扣生命。' },
  reroll: { name:'备选车票', cost:5, hint:'每局多 1 次重抽强化的机会。' },
  magnet: { name:'磁力牵引', cost:7, hint:'列车蓄满只需 5 格，原为 6 格。' }
};
// Persistent crew growth. Nodes are intentionally small and readable: the
// in-run cards remain temporary, while these upgrades change future departures.
export const TALENTS = {
  0: [
    { id:'echo-delay', name:'回声同步', cost:4, hint:'镜像协议提前 0.4 秒触发。', effect:'mirror-delay' },
    { id:'star-calibration', name:'星爆校准', cost:5, hint:'星爆冷却缩短 0.8 秒。', effect:'burst-cooldown' },
    { id:'dual-resonance', name:'双核共振', cost:7, requires:['echo-delay'], hint:'镜像星爆额外造成 22 伤害。', effect:'mirror-power' }
  ],
  1: [
    { id:'deep-scan', name:'深潜延长', cost:4, hint:'洞察协议持续时间增加 2 秒。', effect:'scan-duration' },
    { id:'true-lock', name:'真身锁定', cost:5, hint:'洞察期间伤害加成提高到 65%。', effect:'scan-power' },
    { id:'deep-reserve', name:'深潜蓄能', cost:7, requires:['deep-scan'], hint:'最大能量与开局能量增加 15。', effect:'max-energy' }
  ],
  2: [
    { id:'switch-calibration', name:'调度校准', cost:4, hint:'调度震退距离从 100 增至 140。', effect:'switch-shove' },
    { id:'switch-impact', name:'列车增压', cost:5, hint:'调度时额外震击全场 26 伤害。', effect:'switch-impact' },
    { id:'switch-buffer', name:'工程缓冲', cost:7, requires:['switch-calibration'], hint:'调度时获得 1.2 秒护幕。', effect:'switch-cover' }
  ],
  3: [
    { id:'reset-charge', name:'回卷充能', cost:4, hint:'回卷协议额外返还 15 能量。', effect:'reset-energy' },
    { id:'reset-reroute', name:'规则改道', cost:5, hint:'每波多 1 次搭档协议。', effect:'extra-protocol' },
    { id:'reset-archive', name:'档案预读', cost:7, requires:['reset-charge'], hint:'每局额外获得 1 次重抽强化机会。', effect:'extra-reroll' }
  ]
};
const KEY = 'dawn.junction.v3', LEGACY = 'dawn.junction.v1';
const readOnly = new WeakSet();
export const defaults = () => ({ version:3, mode:'campaign', campaign:newCampaign(), unlocked:0, line:0, crew:1, shot:'rail', secondary:null, skills:['burst','guard'], parts:0, owned:[], cleared:[], talents:{} });
const weapon=id=>typeof id==='string' && Object.hasOwn(SHOTS,id);
export function equipWeapon(p,slot,id) {
  if(!['shot','secondary'].includes(slot) || !(weapon(id) || (slot==='secondary' && id===null))) return false;
  const other=slot==='shot'?'secondary':'shot';
  if(id===p[other]) {
    if(!p[slot]) return false;
    p[other]=p[slot];
  }
  p[slot]=id;
  return true;
}
const index = (n,max) => Number.isInteger(n) && n >= 0 && n <= max;
const unique = a => Array.isArray(a) && new Set(a).size === a.length;
export const talentTree = crew => TALENTS[crew] || [];
export const talentName = (crew,id) => talentTree(crew).find(node=>node.id===id)?.name || id;
function validTalentMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(([key,ids])=>{
    const crew=Number(key), defs=talentTree(crew);
    return String(crew)===key && index(crew,CREWS.length-1) && unique(ids) &&
      ids.every(id=>typeof id==='string' && defs.some(node=>node.id===id));
  });
}
export function load(storage,onProblem=()=>{}) {
  try {
    const current=storage.getItem(KEY), data=current??storage.getItem(LEGACY);
    if(data==null) return defaults();
    let p=JSON.parse(data);
    if(current==null && [1,2].includes(p?.version)) {
      p={...p,version:3,mode:'campaign',campaign:newCampaign(),talents:p.version===1?{}:p.talents};
    }
    if(p?.version===3 && !Object.hasOwn(p,'secondary')) p.secondary=null;
    if (p?.version !== 3 || !['campaign','trial'].includes(p.mode) || !validCampaign(p.campaign) ||
        !index(p.unlocked,LINES.length-1) || !index(p.line,p.unlocked) || !index(p.crew,CREWS.length-1) ||
        !weapon(p.shot) || !(p.secondary===null || (weapon(p.secondary) && p.secondary!==p.shot)) || !unique(p.skills) || p.skills.length !== 2 ||
        !p.skills.every(id=>typeof id==='string' && Object.hasOwn(SKILLS,id)) || !index(p.parts,99999) ||
        !unique(p.owned) || !p.owned.every(id=>typeof id==='string' && Object.hasOwn(SHOP,id)) ||
        !unique(p.cleared) || !p.cleared.every(n=>index(n,p.unlocked)) || !validTalentMap(p.talents)) throw new Error('invalid profile');
    return p;
  } catch {
    const p=defaults();
    readOnly.add(p);
    onProblem(storage?'未能读取存档，已保留原数据。请恢复备份；本次进度不保存。':'无法访问存储，本次进度不保存。');
    return p;
  }
}
export function save(storage,profile) {
  if(readOnly.has(profile)) return false;
  try { storage.setItem(KEY, JSON.stringify(profile)); return true; } catch { return false; }
}
export function buy(p,id) {
  if (!Object.hasOwn(SHOP,id) || p.owned.includes(id) || p.parts < SHOP[id].cost) return false;
  p.parts -= SHOP[id].cost;
  p.owned.push(id);
  return true;
}
export function buyTalent(p,crew,id) {
  const node=talentTree(crew).find(item=>item.id===id);
  if (!node || !index(crew,CREWS.length-1)) return false;
  const owned=p.talents[crew] || [];
  if (owned.includes(id) || (node.requires||[]).some(req=>!owned.includes(req)) || p.parts<node.cost) return false;
  p.parts-=node.cost;
  p.talents[crew]=[...owned,id];
  return true;
}
export function settle(p,s) {
  if (s.rt.mode !== 'RUN_OVER' || !s.result || s.paid) return null;
  if (s.campaign) return settleStage(p,s);
  s.paid = true;
  const win = s.result === 'victory';
  const first = win && !p.cleared.includes(s.line);
  const earned = win ? LINES[s.line].prize + s.cargo + (first ? 1 : 0) : Math.min(3,Math.floor(s.kills/8) + s.rt.wave-1);
  if (first) p.cleared.push(s.line);
  if (win) p.unlocked = Math.min(LINES.length-1,Math.max(p.unlocked,s.line+1));
  p.parts = Math.min(99999,p.parts+earned);
  return { earned, first };
}

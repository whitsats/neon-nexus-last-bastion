import {ENEMY_DEFS} from '../data/content.js';

// The catalogue supplies names, not tactics: an enemy in the junction can
// behave differently from its budget template. No save or battle RNG here.
const regular=({id,name},first,cue,counter,sprite=id)=>({id,name,first,cue,counter,sprite});
const specialist=(id,name,first,cue,counter,sprite=id)=>({id,name,first,cue,counter,sprite});
export const roster=[
  regular(ENEMY_DEFS.injectionLeech,1,'珊瑚色标记会干扰技能。','先打带标记的那只。'),
  regular(ENEMY_DEFS.parseMite,1,'小螨从两翼快速逼近。','先拦最靠近防线的，再转身扫另一轨。'),
  regular(ENEMY_DEFS.middleLurker,3,'中线刻度亮起，潜伏时普攻打不到。','先离开中线，等它现身再打。'),
  specialist('pin','轨钉工',4,'金线连着对轨，钉头正在倒数。','锁定前拆钉，让免费列车回冲。','injection-leech'),
  regular(ENEMY_DEFS.confabulator,5,'分身挡弹，不给经验。','盯住紫环真身，横移甩开假目标。'),
  regular(ENEMY_DEFS.contextEater,7,'外壳越亮，减伤越多。','提前扫过两翼，或派车剥壳。','tank'),
  specialist('spider','渡桥蛛',8,'沿青色桥索换边，落地留泥。','起跳前拦截，或到桥索另一头等它。'),
  specialist('sac','蓄泥囊',10,'从中线漂出，破裂后原地留泥。','等它漂到边路再打，留出中线。'),
  regular(ENEMY_DEFS.loopDrone,13,'绕行三圈后沿原轨俯冲。','先清近敌，第三圈回原轨拦截。'),
  regular(ENEMY_DEFS.dependencyBrute,14,'紫线两端共享护盾。','集火一端，或用贯穿弹穿过两端。'),
  specialist('bee','补链蜂',16,'青色修复束指向重构体。','沿束找蜂，倒数结束前击破。'),
  regular(ENEMY_DEFS.quotaWraith,19,'青弧亮起，落弹锁定脚下。','横移一轨，别在击破后立刻返回。'),
  regular(ENEMY_DEFS.serviceGhost,23,'小红框标出换轨落点。','先走到落点，全场红框退去再追。'),
  specialist('mouse','盗票鼠',26,'拖着票尾沿虚线逃往对轨。','换边前截住能回能，不必追闪票。'),
  regular(ENEMY_DEFS.rewardMimic,28,'真箱露出绿脚后加速。','守住外轨，别让闪票引走火力。','chest'),
  specialist('prism','折光棱',31,'紫线会折向另一侧。','避开折线末端，或在落弹前击破。'),
  specialist('smith','错位匠',34,'橙箭头倒数后，两列敌人互换。','赶在换列前拆掉它，或去新落点拦截。'),
  specialist('eel','回港鳗',38,'尾灯沿虚线往返一次。','不用跟着横穿，在出发轨等它回游。'),
  specialist('crab','缓存蟹',40,'橙色侧盾定时换面。','绕到背面开火，或派车穿盾。'),
  regular(ENEMY_DEFS.memoryColossus,43,'蓝页占轨，压印锁定脚下。','先躲压印，站上蓝页 0.8 秒清除。','giant'),
  specialist('worm','吞页虫',44,'沿虚线爬向旧页，吞下后加速。','先清它要吃的蓝页，或途中拦截。'),
  regular(ENEMY_DEFS.benchmarkStalker,49,'同类伤害连中四次后亮抗性牌。','认准双紫环，用联动弹或列车破抗。','hunter'),
  specialist('crow','复写鸦',50,'沿虚线回放上一次射击方向。','锁定后横移，击破后仍要躲开。'),
  specialist('tower','隔离灯塔',56,'射线锁定脚下，1.3 秒后封轨。','横移一轨绕开，或击破电池解除隔离。')
];

import { CREWS, SHOTS, SKILLS, SHOP, LINES, buy, buyTalent, talentName, talentTree, load, save, settle, equipWeapon } from './kit.js';
import { STEP, start, cast, action, offers, choose, reroll, nextWave, pause, tick, modName, linkedSkills, linkPreview, contract, shotCount, upgradeProgress } from './battle.js';
import { portrait, figure, preload, draw, shotDiagram, enemyPortrait } from './render.js';
import { STAGES, canPlay, project, reward, REFINE_COST, canRefine, refine, stationNumber, starName, starPower, equipStamp, ownsStamp, stampAt } from './campaign/progression.js';
import { ZONES } from './data/content.js';
import { guides, hasMud, hasLinks } from './campaign/encounters.js';
import { roster } from './campaign/roster.js';
import { EVOLUTIONS } from './tactics.js';
import { dash, dashInfo } from './mobility.js';
import { pairing } from './crossfire.js';
import { practiceReport } from './campaign/comparison.js';
import { tagNames } from './campaign/ring.js';
import { checkpoint, viewportMeter } from './playtest.js';
import { sfx, isMuted, setMuted, unlockAudio } from './sfx.js';
import { bgm } from './bgm.js';

const $=id=>document.getElementById(id);
const rootMain=document.querySelector('main');
const hud={};
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
const text=(id,value)=>{ const el=hud[id]??$(id); if(el.textContent!==value) el.textContent=value; };
const sfxControl=()=>{
  const t=bgm.track();
  return `<div class="sfx-bar"><div class="sfx-info"><strong id="bgm-title">♪ ${t.name}</strong><small id="bgm-mood">${t.mood} · 音乐 B / 静音 M</small></div><div class="sfx-actions"><button id="bgm-next" type="button">换曲</button><button id="bgm-toggle" type="button" aria-pressed="${bgm.isMuted()}">${bgm.isMuted()?'音乐关':'音乐开'}</button><button id="sfx-toggle" type="button" aria-pressed="${isMuted()}">${isMuted()?'音效关':'音效开'}</button></div></div>`;
};
const MUTE_KEY='dawn.junction.muted.v1';
const BGM_MUTE_KEY='dawn.junction.bgmMuted.v1';
const dialog=$('panel'), arena=$('arena'), ctx=arena.getContext('2d',{alpha:false});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const params=new URLSearchParams(location.search);
const playtest=document.documentElement.hasAttribute('data-playtest') || params.get('playtest')==='1';
let storage,meter;
if(!playtest) {
  try {
    storage=window.localStorage;
    if(storage.getItem(MUTE_KEY)==='1') setMuted(true);
    if(storage.getItem(BGM_MUTE_KEY)==='1') bgm.setMuted(true);
  } catch { /* Private file contexts may deny access. */ }
}
let storageIssue='';
let profile=playtest?checkpoint(0):load(storage,msg=>storageIssue=msg);
const crew=()=>CREWS[profile.crew];
const campaign=()=>profile.mode==='campaign';
let progress=profile.campaign;
const stage=()=>STAGES.find(l=>l.id===progress.selected);
const complete=()=>progress.cleared.length===STAGES.length;
// The final encounter supplies its own links and pages outside the zone rules.
const linkedStage=l=>hasLinks(l) || l.id==='n10-b';
const pageStage=l=>l.rules.includes('oom') || l.id==='n10-b';
const chapterName=l=>ZONES.find(zone=>zone.id===l.zoneId).name;
function line() {
  if(!campaign()) return LINES[profile.line];
  const l=game?.campaign?.level??stage();
  return {name:l.title,waves:l.victory.waves,brief:guides[l.id]};
}
const protocolHint=pilot=>pilot.hint;
const held=new Set();
const support=$('support');
const trainTip='<strong>列车支援</strong>　击破真敌或用护幕挡怪充能。蓄满后横移瞄准青轨，按列车键扫穿护盾和重甲。可留到下波，打空返还蓄力。';
const beaconTip='<strong>紫线护盾</strong>　先打紫线另一端的盾源。也能用霜轨暂时断盾，或用星爆、列车直接穿盾。';
const ambushTip='<strong>中线伏击</strong>　红色刻度亮起后有 1.1 秒离开中线，也可等金窗冲刺。潜伏时普攻打不到，用列车击破或霜轨逼它现身。';
const pinTip='<strong>金钉回冲</strong>　沿金线找轨钉工，2.8 秒内击破，对侧自动发出一辆免费慢车。来不及拆就自己守住对侧。';
const relayTip='<strong>余辉接力</strong>　金线亮起或破囊留泥后，横移一轨，接下来 4 秒扩大瞄准范围并让潜伏者现身。无需精修。';
const auditTip='<strong>注入审计</strong>　前 18 秒基础回能七折。真假混队看双层紫环，假标记不会干扰技能。打掉真标记或连续触发同一技能时，脚下会出现余震，1.4 秒后扣 6 生命。';
const parserTip='<strong>首个解析器</strong>　亮核蓄力时，普攻命中两轮或派车命中一次即可打断，霜轨抵一轮。错过会干扰技能并放环。半血换边先放环，1.6 秒内进入任一青色缺口，或等金窗冲刺。穿环或打断后，攻击亮核多造成 50% 伤害。';
const quotaTip='每 20 秒有 5 秒双技耗能增加 15%，搭档协议冷却多 1.5 秒。';
const rotTip='<strong>上下文蚀兽</strong>　第一击拆甲。每 20 秒，期间未受击的敌人获得一层亮壳，每层减伤 8%，最多三层。倒计时前先扫两翼的空心菱形，列车、霜轨或破城钉能剥壳。';
const tideTip='<strong>渡桥蛛</strong>　沿青色桥索，1.2 秒后跳到对侧。提前击破可截断桥索，否则到落点拦截。落点同轨留泥 3 秒，步行减速 35%，冲刺照常。';
const floodTip='<strong>泄泥口</strong>　左侧泥区每 10 秒向两边扩大一次，最多两次。右侧一直可走。泥中步行慢 35%，冲刺不减速。';
const sacTip='<strong>蓄泥囊</strong>　从中线漂向箭头一侧，击破后原地留泥 4 秒。先击破其他敌人，6 秒内打破下一只囊即可排泥，留泥缩短到 2 秒。也可以让它漂到边路再打。';
const indexTip='<strong>黄线索敌</strong>　每 12 秒，黄线落点出现 1 血分身，普攻优先追瞄准区内最低血量的目标，持续 3 秒。提前横移把黄线留在虚线外，或用洞察识破。蚀兽还在时会给中路真敌加一层亮壳。';
const gateTip='<strong>双盾墙</strong>　每面盾墙为守门者减伤 35%，紫线还会短暂保护一只螨。贯穿弹穿墙打到本体就能断开连线，也能直接击破盾墙。霜轨断盾后，趁冻结移到任一外轨，免费回冲一次。';
const surgeTip='<strong>交替洪潮</strong>　半血换边，洪潮轮流淹没中线两侧。1.6 秒内站上最外轨，或等金窗冲刺。中招扣 12 生命，潮退留泥 2.5 秒并给中路敌人加壳。趁退潮集火。';
const droneTip='<strong>工具环无人机</strong>　绕行三圈后沿原轨直冲。趁它绕行时清掉逼近的敌人，再回到它下方拦截。霜轨能暂停绕行。';
const echoTip='<strong>工具回响</strong>　同一普通技能连续自动触发时，脚下会出现红圈。1.4 秒后扣 6 生命，横移出圈或等金窗冲刺。搭档协议若在落地前触发，会打断回响。';
const linkTip='<strong>共享护盾</strong>　两只依赖重构体连线时各减伤 18%。用同一枚贯穿弹穿过两端，或让霜轨推开后端来断链。也能集火击破一端，或派车穿盾。';
const spliceTip='侧面虚线会让一只拼接螨减伤 10%，持续 2 秒。';
const retryTip='<strong>交替断链</strong>　自动协战换用另一技能时，能拆掉共盾并打断尚未落地的回响。回响落地 1.4 秒后，原地还有一次余震，扣 6 生命。等小圈消失再回来。';
const beeTip='<strong>补链蜂</strong>　青色箭头指向修复目标。2.4 秒内击破蜂，对侧免费回冲；否则它为存活的重构体回复最多 44 生命。霜轨能暂停倒计时。';
const noiseTip='<strong>杂讯体</strong>　每波 5 只，能挡子弹，但不计入击破、经验、列车蓄力或漏防。让回冲车扫过去，自己追真敌。';
const baitTip='<strong>黄线假端</strong>　每 12 秒切换为低血优先，持续 3 秒。切换前有 1.5 秒打掉黄线上的 1 血假端，否则重构体可能换接无人机。';
const anchorTip='<strong>旋转双锚</strong>　双锚共盾时，枢纽减伤 50%。移到绞盘下方，等双锚排成一列用贯穿弹断链。霜轨冻住转臂，但锚击不会停，1.5 秒内走出圈可避开 12 伤害。';
const reconnectTip='<strong>重连蜂</strong>　枢纽半血换边。2.4 秒内截蜂，阻止它和枢纽共盾。霜轨能暂停倒计时，趁冻结靠近，让星爆自动收尾。截蜂不发回冲车。';
const portTips={
  'n03-r1':[echoTip+'本站协议冷却多 1.5 秒。'],
  'n03-r2':[linkTip+spliceTip],
  'n03-r3':[retryTip,echoTip,linkTip,tideTip],
  'n03-r4':[beeTip,noiseTip,linkTip+spliceTip,echoTip],
  'n03-e':[baitTip,retryTip,echoTip,linkTip,sacTip],
  'n03-b':[anchorTip,reconnectTip,linkTip+spliceTip,echoTip+'本站协议冷却多 1.5 秒。']
};
const harborGuide=id=>[...portTips[id],droneTip].map(text=>`<p class="tip">${text}</p>`).join('');
const cutterTip='每波首次命中共享护盾时，切断连线 1 秒。列车直接穿盾，不触发剪线。';
const cutMasterTip='每波首次命中共享护盾时，切断连线 2 秒，另切断一道修复束；没有修复束时断开拼接螨。列车不消耗剪线。';
const tempoTip='<strong>429 限流</strong>　配额幽灵发出青弧后，1.2 秒内离开脚下红圈。8 秒内第三次付费双技的冷却增加 35%，随后重新计数。派车、协议和镜像不计次。';
const priceTip='<strong>配额窗口</strong>　每 20 秒有 5 秒双技耗能增加 15%。等平价再靠近触发星爆。';
const serviceTip='<strong>503 停伤</strong>　红框标出幽影换轨落点。每 14 秒全场预告后，小怪停步且免伤 1.2 秒。此时先走位，主机仍能受伤和开炮。';
const cannonTip='<strong>计数炮</strong>　平价靠近让星爆命中炮口，或让反击幕挡炮，两种方法都能打开 2 秒破绽。也能走出红圈躲开 14 伤害。半血换边，先截幽影。';
const chainTip='<strong>三连击</strong>　累计击破三只回 6 能量，间隔满 6 秒清零。拆金钉让回冲帮忙续击。';
const beatTip='开局或上次付费双技后等满 8 秒，下一次先扣费再返还 5 能量。';
const liftTips={
  r1:['前 18 秒基础回能七折。青弧出手后，即使击破幽灵也要躲开。'],
  r2:[priceTip,droneTip],r3:[priceTip,tideTip,ambushTip],r4:[chainTip,pinTip,priceTip,droneTip],
  e:[serviceTip,'击破经验和列车蓄力延迟 1 秒到账，协议冷却多 1.5 秒。'],
  b:[cannonTip,priceTip,serviceTip+'解封后 2 秒内触发霜轨，冻结延长 20%。',droneTip]
};
const spireGuide=l=>[tempoTip,...liftTips[l.stage]].map(text=>`<p class="tip">${text}</p>`).join('');
const flowerTip='<strong>真假花粉</strong>　双紫环标出真花。假花会挡弹，但不给经验、零件或列车蓄力。误击后 4 秒内，战报按轮统计重新命中真敌的普攻。';
const mouseTip='<strong>盗票鼠</strong>　沿虚线逃往对轨，2.4 秒内截住最多回 8 能量。来不及就守住终点，别追闪票。';
const chestTip='<strong>奖励诱饵拟像</strong>　真箱不闪，0.8 秒后露出绿脚并加速。闪票展开后会吸引火力；守住外轨，等它消失。';
const gardenIndexTip='<strong>黄线索敌</strong>　每 12 秒改追低血目标 3 秒。黄线预告假票落点，横移让它离开瞄准区。';
const gardenerTip='<strong>幻觉园丁</strong>　认准双紫环。普攻命中三次切根，列车抵两次；也可靠近让星爆清花。破绽持续 2.5 秒，伤害增加 50%。半血换边，落粉会更快。';
const sightTip='每波首次误击假花或闪票，普攻跳过假目标 2 秒。';
const gardenTips={
  r1:['走出落粉圈。误击假花会让步行减速 18%，持续 3 秒。'],r2:[mouseTip],
  r3:[echoTip,'每波 5 只杂讯挡弹但没有收益。用跳弹试探，或追双紫环。',droneTip],
  r4:[chestTip,mouseTip,ambushTip],e:[gardenIndexTip,tempoTip],b:[gardenerTip,chestTip,'每 20 秒未受击的敌人会叠亮壳，先扫两翼。']
};
const gardenGuide=l=>[flowerTip,...gardenTips[l.stage]].map(text=>`<p class="tip">${text}</p>`).join('');
const slipTip='每波首次走进缺口过环，获得 1 秒超频。已有超频时取较长时间。';
const prismTip='<strong>折光棱</strong>　紫线会折向另一侧。离开折线末端的落点，或在落弹前击破棱镜。';
const labService='<strong>503 停伤</strong>　看红框找幽影的落点。每 14 秒，非首领停步且免伤 1.2 秒，趁机对准缺口。';
const smithTip='<strong>错位匠</strong>　橙箭头亮起 1.8 秒后，两条外轨的敌人互换。霜轨能暂停倒数。';
const rollbackTip='换列前拆掉金闸，让列车沿对轨回冲。两枚碎片不掉落。每三连击回 6 能量，间隔满 6 秒清零。';
const keeperTip='<strong>格式守门人</strong>　走缺口，或在起环时用霜轨控住护卫，再用反击幕挡环。核心露出破绽 2.5 秒，伤害提高 50%。半血换边，第二环缺口反向。';
const labTips={
  r1:[prismTip],r2:['黄线每 12 秒让普攻改追低血敌人 3 秒，不放分身。先过偏移缺口再追击。'],
  r3:[labService,prismTip],r4:[smithTip,rollbackTip],
  e:['低血影子会在缺口上发出假脉冲。等缺口移稳再追双紫环。',smithTip+'本站没有回冲车。'],
  b:[keeperTip,labService,prismTip]
};
const labGuide=l=>['<strong>双缺口</strong>　环落下时站在任一青色缺口。若有偏移箭头，看箭头终点。',...labTips[l.stage]].map(text=>`<p class="tip">${text}</p>`).join('');
const waitTip='每波首次解除全场停伤后，下一轮普攻追踪真敌。';
const reefService='<strong>503 红框</strong>　小红框标出幽影换轨的落点。每 14 秒，全场红框让非首领停步且免伤 1.2 秒。先走位，解封再打。';
const debtTip='<strong>资源在途</strong>　击破经验和列车蓄力晚 1 秒到账。看上方在途数，蓄满再派车。';
const eelTip='<strong>回港鳗</strong>　尾灯沿虚线往返一次，再从原轨直冲。先截尾灯，或在原轨等它回游。';
const crabTip='<strong>缓存蟹</strong>　橙盾每 1.5 秒换面。从背面射击再击破，或用列车穿盾击破，金闸就会向对轨发车。';
const controlTip='全场解封后 2 秒内触发霜轨，冻结延长 20%。';
const lordTip='<strong>503 礁主</strong>　潜水时停火。离开撞击圈再追实线真落点，或用反击幕接撞后换边反打。两种反制都能多打 50% 伤害。半血后先出残影，别跟着虚线走。';
const reefTips={
  r1:[debtTip,'青弧锁定脚下，走出红圈或等金窗冲刺。'],
  r2:[eelTip,'幽影换轨后，离开脚下的余浪圈。本站协议冷却多 1.5 秒。',debtTip,droneTip],
  r3:['幽影落点会掀起余浪，别等在圈内。'+controlTip,beeTip,linkTip],
  r4:[crabTip,eelTip,tempoTip,priceTip,debtTip],
  e:['<strong>落点拼接</strong>　幽影落地时会连上重构体，侧线还会保护无人机。先截换轨，再避开脚下的余浪。'+controlTip,smithTip,linkTip,droneTip],
  b:[lordTip,'前三波先走青色缺口。'+controlTip,eelTip,crabTip,debtTip]
};
const reefGuide=l=>[reefService,...reefTips[l.stage]].map(text=>`<p class="tip">${text}</p>`).join('');
const clearTip='每波首次清除记忆块时修复 4 生命。满血也消耗次数，过量不转盾。';
const pageTip='<strong>记忆巨像</strong>　最多占四轨。站在蓝页上时，每块使基础回能降低 12%，青色空轨不减。停留 0.8 秒、星爆或列车都能清块，每块返还最多 6 能量。';
const pressTip='<strong>压印</strong>　红圈锁定后横移一轨，或等金窗冲刺。即使巨像倒下，已发出的压印仍会落地。';
const leakTip='每 10 秒蓝页加宽 15%，最多两次。击破巨像，阻止它再落块。';
const wormTip='<strong>吞页虫</strong>　沿虚线爬向旧页，吞下后加速且增加 60 生命。先清目标页就能阻止它。每页最多掉两片碎片，碎片没有经验。';
const curatorTip='<strong>OOM 典藏体</strong>　先占外轨，半血后封中线。星爆清页后追核，2.5 秒内伤害提高 50%；或用霜轨冻住巨像，从空轨侧击典藏体，伤害提高 60%。';
const vaultTips={r1:[leakTip],r2:[wormTip],r3:[sacTip,leakTip,droneTip],r4:[crabTip,reefService,debtTip],
  e:['<strong>溢出管理员</strong>　旧页每半秒抛出碎片，红框内仍可清场。',wormTip,reefService,leakTip],b:[curatorTip,ambushTip,leakTip]};
const vaultGuide=l=>[pageTip,pressTip,...vaultTips[l.stage]].map(text=>`<p class="tip">${text}</p>`).join('');
const shiftTip='普攻与技能交替命中真敌时附伤 8 点，冷却 4 秒。联动弹算技能，附伤不计连击。';
const hunterTip='<strong>基准过拟猎手</strong>　同一标签连续命中 4 次，之后减伤 25%。普攻、技能、引星、列车之间切换即可破抗。联动弹也算技能。认准双紫环。';
const crowTip='<strong>复写鸦</strong>　记录上一发的射击方向，沿虚线回放。锁定后有 1.3 秒横移，击破鸦翼不能撤回已发出的攻击。';
const scoreTip='<strong>计分板</strong>　按实际伤害排名。下一波只有首只猎手继承最高标签的 20% 抗性，不增加敌人数。';
const judgeTip='<strong>基准裁判</strong>　躲开裁决，切换标签重击真身，伤害提高 40%。半血后换边并留下假裁判，清影揭示真身后 4 秒内伤害提高 60%。';
const ringTips={r1:['猎线锁定后走开一轨，或等金窗冲刺。假身不提供经验。'],r2:[crowTip,mouseTip,chestTip],
  r3:[echoTip,'轮换双技也能打断回响。回响落地后，原地会再震一次。',droneTip],r4:[scoreTip,gardenIndexTip,tempoTip],
  e:['<strong>过拟合评审</strong>　假猎手只有 1 血。每 20 秒，未受击的真敌叠一层亮壳，先扫两侧。',crowTip,scoreTip],b:[judgeTip,scoreTip,'每 20 秒未受击的真敌会叠亮壳。']};
const ringGuide=l=>[hunterTip,...ringTips[l.stage]].map(text=>`<p class="tip">${text}</p>`).join('');
const handoffTip='每波首次施放技能一，技能二的剩余冷却缩短 1 秒。已就绪时不存次数，不影响搭档协议。';
const handoffMasterTip='双向生效：每波两项技能首次施放时，各为另一项缩短最多 1 秒冷却。不影响搭档协议。';
const towerTip='<strong>隔离灯塔</strong>　射线锁定脚下，1.3 秒后封轨。击破电池可解除射线；也能横移一轨绕开。留在封锁区时，普攻只能瞄准射程内的灯塔。';
const arbiterTip='<strong>协议仲裁者</strong>　每 4 秒切换一次指令。共盾时打穿两端，护甲时用多段攻击，抗性时换伤害标签。新指令会替换旧指令。';
const corePhases=['拆链：贯穿两端或击破护卫，再追核心。','半血换边：清页后等解封，再靠近打星爆。','剩 25%：换标签破抗，瞄准核心派出已充满的末车。'];
const nexusTip='<strong>NEXUS 最后一问</strong>　共识脉冲锁定后横移一轨，或等金窗冲刺。'+corePhases.map((tip,i)=>`<br><strong>${i+1}</strong>　${tip}`).join('');
const coreTips={
  r1:[reefService,echoTip,eelTip,droneTip,'本站搭档协议冷却多 1.5 秒。'],
  r2:[towerTip,pageTip,pressTip,leakTip,reefService],
  r3:['<strong>三路协议</strong>　第一波避开回响，第二波优先清页，第三波留意限流。',echoTip,pageTip,tempoTip,priceTip],
  r4:[linkTip+spliceTip,pageTip,wormTip,towerTip,reefService+controlTip],
  e:[arbiterTip,towerTip,crowTip,'每 20 秒未受击的敌人叠一层亮壳。搭档协议冷却多 1.5 秒。'],
  b:[nexusTip,linkTip,pageTip,hunterTip,reefService,echoTip,debtTip]
};
const coreGuide=l=>coreTips[l.stage].map(text=>`<p class="tip">${text}</p>`).join('');
const chapterGuide=l=>({3:()=>harborGuide(l.id),4:()=>spireGuide(l),5:()=>gardenGuide(l),6:()=>labGuide(l),7:()=>reefGuide(l),8:()=>vaultGuide(l),9:()=>ringGuide(l),10:()=>coreGuide(l)})[l.zoneNumber]?.();
const starDamage=stars=>stars>=6?`双星分击 2×${starPower(stars)/2}，目标不足时合击`:`${starPower(stars||1)} 伤害`;
const starBadge=split=>split?`<span class="twin">${icon('star')}${icon('star')}</span>`:`<span>${icon('star')}</span>`;
const stampNames={afterglow:'余辉',boots:'泥靴',cutter:'剪线',beat:'节拍',sight:'真视',slip:'穿隙',wait:'候车',clear:'清障',shift:'换挡',relay:'接力'};
const skins=['','marsh','harbor','spire','garden','lab','reef','vault','ring','core'];
const ticket=l=>`<div class="souvenir ${skins[l.zoneNumber-1]}"><strong>${String(l.zoneNumber).padStart(2,'0')}</strong><div><b>${chapterName(l)} · 纪念票</b><small>全章通车　主线生命 ${120+3*(l.zoneNumber-1)} → ${120+3*l.zoneNumber}</small></div></div>`;
const pairTip='<strong>双武器</strong>　站台可免费加装副武器。主武器每命中真敌 3 轮联射一次，无合适目标就保留。互换主副能改变招式。';
const stick=$('stick');
const dashKeys=[[$('dash-left'),-1,'左冲'],[$('dash-right'),1,'右冲']];
const tipKey=()=>campaign()?'dawn.campaign.controls.v4':'dawn.junction.controls.v4';
const seenTips=new Set();
let art,game,ready=false,lastFrame,pointer,pointerX,stickAxis=0,acc=0;
let replay=null;
let seedParam=params.get('seed')??(playtest?'42':null);
function freshSeed() {
  if(seedParam!==null && /^\d{1,10}$/.test(seedParam)) {
    const seed=Number(seedParam)>>>0; seedParam=null; return seed;
  }
  return crypto.getRandomValues(new Uint32Array(1))[0];
}
function persist() {
  if(playtest) return;
  if(!save(storage,profile)) {
    $('problem').hidden=false;
    text('problem',storageIssue||'此浏览器无法保存，进度仅本次有效。');
  }
}
function setStick(axis) {
  if(axis===stickAxis) return;
  stickAxis=axis;
  stick.setAttribute('aria-valuenow',String(axis));
  stick.setAttribute('aria-valuetext',['向左','停止','向右'][axis+1]);
}
function syncKeyboard() {
  if(pointer) return;
  const left=held.has('a')||held.has('arrowleft');
  const right=held.has('d')||held.has('arrowright');
  setStick(Number(right)-Number(left));
}
function releaseMove() {
  const active=pointer;
  pointer=pointerX=undefined;
  syncKeyboard();
  if(active?.surface.hasPointerCapture(active.id)) active.surface.releasePointerCapture(active.id);
}
function resetInput() {
  held.clear();
  releaseMove();
  lastFrame=undefined;
  acc=0;
}
function button(parent,html,fn,style,pressed) {
  const b=document.createElement('button');
  b.innerHTML=html; b.className=style||''; b.disabled=!fn;
  if(pressed!==undefined) b.setAttribute('aria-pressed',String(pressed));
  if(fn) b.addEventListener('click',fn);
  $(parent).append(b);
  return b;
}
function modal(title,body,buttons,context=line().name,badge='') {
  resetInput();
  text('panel-title',title); text('context',context); text('badge',badge);
  $('detail').innerHTML=body;
  $('options').replaceChildren();
  for(const [html,fn,style,selected] of buttons) button('options',html,fn,style,selected);
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  $('options').querySelector('button:enabled')?.focus({preventScroll:true});
}
const close=()=>dialog.close();
function pickPass(initial=false) {
  const tickets=[
    [0,'01','从头出发','第一次来？从信号前哨开始。'],
    [10,'11',STAGES[10].title,'从第二章末段出发，前十站已通过。'],
    [11,'12',STAGES[11].title,'直接挑战第二章首领。'],
    [12,'★','两章通车后','自由选站，试换配装或对比练习。']
  ];
  const actions=tickets.map(([count,no,title,note])=>[
    `<b>${no}</b><span><strong>${title}</strong><small>${note}</small></span>`,()=>{
      profile=checkpoint(count);progress=profile.campaign;
      replay=null;seedParam=params.get('seed')??'42';seenTips.clear();station();
    },'offer checkpoint'
  ]);
  if(!initial) actions.push(['保留当前车票',close,'back']);
  modal('选择试玩起点',`<p>试玩不会读取或修改正式存档。${initial?'刷新后重新选票。':'选新票会清空本次试玩进度。'}</p>`,
    actions,'曙光防线','临时车票');
}
function frameReport() {
  if(!meter) return '';
  const c=game.campaign, samples=meter.summary();
  const mode=c?.practice==='base'?'原始练习':c?.practice==='grown'?'成长练习':'主线';
  const station=c?`${mode} ${stationNumber(c.level)}`:`试炼 ${line().name}`;
  const state=game.rt.mode==='PAUSED'?`第 ${game.rt.wave} 波暂停`:game.result==='victory'?'通关':'失守';
  const run=`${station} · 种子 ${game.rt.seed}`;
  const heading=`<b>试玩记录</b>　${run}`;
  if(!samples.length) return `<p id="frame-report">${heading}<br>暂无连续战斗帧</p>`;
  const rows=[];
  const views=samples.map(({width,height,count,interval,work,slow})=>{
    const view=`${width>height?'横屏':'竖屏'} ${width} × ${height}`;
    const gap=interval.toFixed(1), cost=work.toFixed(1);
    // Match PLAYTEST.md; device and human observations must be filled in by hand.
    rows.push(`| | ${view} | ${run} · ${state} | ${count} | ${gap} / ${cost} | ${slow} | |`);
    return `<div class="frame-view"><div><strong>${view}　${count} 帧</strong><span>超过 50 ms：${slow} 次</span></div>帧间隔 ${gap} ms · 脚本 ${cost} ms（P95）</div>`;
  }).join('');
  return `<section id="frame-report"><div class="frame-head"><div><b>试玩记录</b><br>${run}</div>
    <button id="copy-frames" type="button">复制帧数据</button></div><span id="copy-status" role="status"></span>
    <textarea id="frame-rows" aria-label="本局帧数据" readonly hidden rows="3">${rows.join('\n')}</textarea>${views}</section>`;
}
async function copyFrames() {
  const field=$('frame-rows'),status=$('copy-status');
  try {
    await navigator.clipboard.writeText(field.value);
    field.hidden=true;
    status.textContent='已复制，可粘贴到记录单。';
  } catch {
    if(!field.isConnected || !dialog.open) return;
    status.textContent='请手动复制下方文字。';
    field.hidden=false;
    field.focus();field.select();
  }
}
function controlTips() {
  const names=profile.skills.map(id=>SKILLS[id].name).join('、');
  return `<div class="control-tips">
    <p class="touch-tip"><strong>左手移动</strong>　按摇杆，松手停下。点上方「左冲」「右冲」快速换轨。也可以拖动战场。</p>
    <p class="touch-tip"><strong>右手发车</strong>　横移瞄准，点亮起的列车键。蓄满也不会自动发车。</p>
    <p class="keys-tip"><strong>左右移动</strong>　A / D 或 ← / →，也能拖动战场。Q 左冲，E 右冲。空格或 4 发车。</p>
    <p><strong>自动协战</strong>　瞄准敌人就会开火。${names}和${crew().name}的${crew().skill}按战况自动触发，不用按键。</p>
    <p><strong>完美闪避</strong>　离开红色预警区，或在区内等金色「闪」再冲刺，获得 1.5 秒超频，列车充 1 格。冲刺冷却 2.4 秒，不能挡漏怪。</p>
    <p>${trainTip}</p>
  </div>`;
}
function firstDeparture() {
  const key=tipKey();
  try { if(storage?.getItem(key)==='1') seenTips.add(key); } catch { /* Session only. */ }
  if(seenTips.has(key)) return depart();
  const tip=campaign()?`<strong>${line().name}</strong>　${line().brief} 漏掉一只扣 20 生命。`:
    '<strong>红旗突袭</strong>　敌人分两拨进场。等一侧聚齐再发车，转身守另一侧。';
  modal('操作提示',`${controlTips()}<p class="tip">${tip}</p>`,
    [['开始战斗',()=>{
      seenTips.add(key);
      try { storage?.setItem(key,'1'); } catch { /* This page still remembers. */ }
      depart();
    },'gold']],line().name,'首次出发');
}
function fieldGuide() {
  return `<details id="roster"><summary>敌人图鉴 · ${roster.length} 种</summary>
    <ol>${roster.map(e=>`<li data-enemy="${e.id}">
      <canvas aria-hidden="true" width="128" height="128"></canvas>
      <div><strong>${e.name}</strong><small>首见 ${String(e.first).padStart(2,'0')} 站</small>
      <span>${e.cue}</span>${e.counter}</div></li>`).join('')}</ol></details>`;
}
function paintGuide() {
  if(!art || !$('roster')?.open) return;
  $('roster').querySelectorAll('canvas').forEach((canvas,i)=>enemyPortrait(canvas,art,roster[i]));
  $('roster').ontoggle=null;
}
function guide() {
  if(campaign()) {
    modal('作战指南',`${fieldGuide()}${sfxControl()}${controlTips()}
    <p class="tip"><strong>移动瞄准</strong>　横移到敌人下方自动射击，漏掉一只扣 20 生命。本站 ${line().waves} 波，限时 ${stage().victory.timeLimit} 秒，停站修复 12 生命。</p>
    ${chapterGuide(stage())??(stage().zoneNumber===2?`<p class="tip">${rotTip}</p><p class="tip">${tideTip}</p><p class="tip">${ambushTip}</p>
    <p class="tip">${floodTip}</p><p class="tip">${pinTip}</p><p class="tip">${sacTip}</p>
    <p class="tip">${indexTip}</p><p class="tip">${gateTip}</p><p class="tip">${surgeTip}</p>`:`<p class="tip">${beaconTip}</p>
    <p class="tip"><strong>珊瑚色标记</strong>　先打标记蚀虫。它蓄势 1.9 秒后，指定技能在 4 秒内触发会多等 20% 冷却。</p>
    <p class="tip"><strong>红圈</strong>　第一关每波开场锁定你的位置，1 秒后落弹。第二关改为标记怪倒下后同轨放电，预警 0.9 秒。最后 0.25 秒从圈内冲刺可完美闪避，已开幕时不触发。</p>
    <p class="tip">${ambushTip}</p><p class="tip">${pinTip}</p>
    <p class="tip">${auditTip}</p><p class="tip">${parserTip}${quotaTip}</p>`)}
    <p class="tip">${pairTip}</p>
    <p class="tip"><strong>永久成长</strong>　每章第一站升级引星，第二站送章印，第四站开放精修。点「成长」换章印或同种对比。重打胜利或战败前完成一波得 1 零件；练习、放弃无收益。</p>
    <p class="tip"><strong>武器进化</strong>　每关最多选两次。弹道和技能各选一次，解锁进化齐射，每 3 轮触发。配对技能可备好下一发，联动延长至 4 秒。波末选卡后直接修复发车。</p>`,[['知道了',close,'gold']],chapterName(stage()));
    $('roster').ontoggle=paintGuide;
    return;
  }
  modal('作战指南',`
    ${sfxControl()}${controlTips()}
    <p class="tip"><strong>自动射击</strong>　紫环是真身，分身不伤防线也不给经验。</p>
    <p class="tip">${beaconTip}</p>
    <p class="tip">${pairTip}</p>
    <p class="tip"><strong>点击票面的配装槽</strong>　主副武器、两个技能可自由改装。搭档协议每波 2 次，每次 20 能量，冷却 12 秒。点暂停或按 P、Esc 可查看强化。</p>
    <p class="tip"><strong>红旗突袭</strong>　两拨增援各有预警。让列车扫掉一拨，另一拨留给星爆或护幕。</p>
    <p class="tip"><strong>锁定弹</strong>　红圈锁定后不再跟随，1 秒后落弹。最后 0.25 秒从圈内冲刺可完美闪避，已开幕时不触发。</p>
    <p class="tip"><strong>弹道联动</strong>　施技改变弹道 2 秒。强化弹道和一项技能即可进化，每 3 轮一次。配对技能备好下一发并联动 4 秒。当前为${SHOTS[profile.shot].link}：${SHOTS[profile.shot].effect}。</p>
    <p class="tip"><strong>局内与局外</strong>　战斗中积攒经验，强化至少间隔 10 秒，出站重置。技能树永久保留。押运须通关才发奖。战败每击破 8 敌或每过一波得 1 件，最多 3 件；主动放弃没有收益。</p>`,[['知道了',close,'gold']],'日落站台');
}
function talentPanel() {
  const crewIndex=profile.crew, pilot=crew(), defs=talentTree(crewIndex), owned=profile.talents[crewIndex] || [];
  const level=owned.length+1;
  const nodes=defs.map(node=>{
    const unlocked=owned.includes(node.id);
    const missing=(node.requires||[]).filter(id=>!owned.includes(id));
    const need=node.cost-profile.parts;
    const can=!unlocked && !missing.length && need<=0;
    const state=unlocked?'已解锁':missing.length?`需要${missing.map(id=>talentName(crewIndex,id)).join('、')}`:need>0?`还差 ${need} 零件`:`解锁 · ${node.cost} 零件`;
    const requires=missing.length?`<em>前置：${missing.map(id=>talentName(crewIndex,id)).join('、')}</em>`:'';
    const note=node.hint;
    return [`${icon('bolt')}<span><strong>${node.name}</strong><small>${note}</small>${requires}<em class="talent-state">${state}</em></span>`,can?()=>{ if(buyTalent(profile,crewIndex,node.id)){ persist(); stationView(); talentPanel(); } }:null,`talent-node${unlocked?' unlocked':''}`,unlocked];
  });
  modal(`${pilot.name} · 核心技能树`,
    `<div class="talent-summary"><b>核心等级 ${level}</b><span>已解锁 ${owned.length}/${defs.length}</span><span>可用零件 ${profile.parts}</span></div>
     <p class="tip">这些节点会保留到下一局。局内的随机强化仍只持续当前出发，二者叠加生效。</p>`,
    [...nodes,['返回站台',close,'back']],'局外成长',`${owned.length}/${defs.length}`);
}
function workshop() {
  const items=Object.entries(SHOP).map(([id,d])=>{
    const owned=profile.owned.includes(id), need=d.cost-profile.parts;
    const label=owned?'已安装':need>0?`${d.cost} 零件 · 缺 ${need}`:`安装 · ${d.cost} 零件`;
    return [`${icon(owned?'check':'nut')}<span><strong>${d.name}</strong><em>${label}</em><small>${d.hint}</small></span>`,
      owned || need>0 ? null : ()=>{ if(buy(profile,id)){ persist(); stationView(); workshop(); } },'offer'];
  });
  modal('站台工坊','<p>主线和试炼通用。原防撞缓冲、磁力扳道已自动换成紧急制动、磁力牵引。</p>',
    [...items,['返回站台',close,'back']],'检修车间',`${profile.parts} 零件`);
}
function loadout(slot) {
  const finish=()=>{persist(); close(); stationView(); $('kit').children[slot].focus({preventScroll:true});};
  if(slot<2) {
    const key=slot?'secondary':'shot', selected=profile[key];
    const items=[];
    for(const [id,info] of Object.entries(SHOTS)) {
      const preview={...profile};
      if(!equipWeapon(preview,key,id)) continue;
      const combo=pairing(preview), swap=slot?id===profile.shot:id===profile.secondary;
      const tag=id===selected?'已装备':swap?'互换主副':'';
      const note=slot?'':`<small>${info.hint} 联动 · ${info.link}：${info.effect}</small><small>进化 · ${EVOLUTIONS[id].name}：${EVOLUTIONS[id].hint}</small>`;
      const pair=combo?`<small class="link-hint">${SHOTS[preview.shot].name} ＋ ${SHOTS[preview.secondary].name} → ${combo.name}</small><small>${combo.hint}</small>`:'';
      items.push([`${shotDiagram(id)}<span><strong>${info.name}</strong><em>${tag}</em>${note}${pair}</span>`,()=>{
        equipWeapon(profile,key,id); finish();
      },'offer',selected===id]);
    }
    if(slot && selected) items.push(['卸下副武器',()=>{equipWeapon(profile,key,null);finish();},'aux']);
    return modal(slot?'副武器 · 组合联射':'主武器 · 选择弹道',slot?
      `主武器：${SHOTS[profile.shot].name}。每命中真敌 3 轮自动联射，不耗能。没有合适目标时保留，不占强化次数。`:
      '实线是普攻，紫色虚线是技能联动。只有主武器参与强化和进化。',
      [...items,['取消',close,'back']],'出发整备');
  }
  const index=slot-2, selected=profile.skills[index];
  const items=Object.entries(SKILLS).map(([id,info])=>{
    const swap=profile.skills[1-index]===id;
    const tag=id===selected?'已装备':swap?'互换位置':'';
    return [`${icon(id)}<span><strong>${info.name}</strong><em>${tag}</em><small>${info.hint}</small><small>${info.cost} 能量 · 冷却 ${info.cd} 秒</small></span>`,()=>{
      if(swap) profile.skills.reverse();
      else profile.skills[index]=id;
      finish();
    },'offer',selected===id];
  });
  modal(`技能 ${index+1} · ${SKILLS[selected].name}`,`自动触发，联动${SHOTS[profile.shot].link} 2 秒。点另一槽的技能可换位。`,
    [...items,['取消',close,'back']],'出发整备');
}
function changeStamp(id,slot) {
  if(!equipStamp(progress,id,slot)) return;
  persist();stationView();logbook();
}
function replaceStamp(id) {
  const choices=progress.equipped.map((old,slot)=>[
    `替换槽 ${slot+1} · ${stampNames[old]}`,()=>changeStamp(id,slot),'aux'
  ]);
  modal(`换上${stampNames[id]}`,'<p>选择要取下的章印。另一槽不变，已购精修保留。</p>',
    [...choices,['取消',logbook,'back']],'列车成长','免费换装');
}
function freeTravel() {
  station();
  $('chapter').click();
}
function album(bosses,hp) {
  const income=progress.cleared.reduce((n,id)=>n+reward(id),0);
  return `<section id="album" aria-labelledby="album-name">
    <header>${icon('terminus')}<div><h3 id="album-name">全线通车纪念册</h3>
    ${progress.cleared.length} 站 · ${bosses.length} 张纪念票 · ${hp} 生命</div></header>
    <p>首通共获 ${income} 零件 · 已精修 ${progress.mastered.length}/${bosses.length} 枚章印</p>
    <p>点票回访首领站，或用「自由选站」重走任一站。</p>
    <div class="ticket-stubs">${bosses.map(l=>`<button class="souvenir ${skins[l.zoneNumber-1]}" data-visit="${l.id}" aria-label="${chapterName(l)}纪念票，回访 ${stationNumber(l)} ${l.title}">
      <strong>${String(l.zoneNumber).padStart(2,'0')}</strong><span><b>${chapterName(l)}</b><small>第 ${stationNumber(l)} 站</small></span></button>`).join('')}</div>
  </section>`;
}
function logbook() {
  const l=stage(),seed=progress.seeds[l.id];
  const {stars,slots,hp}=project(progress.cleared);
  const lit=progress.equipped.includes('afterglow');
  const boots=progress.equipped.includes('boots'), unlocked=ownsStamp(progress,'boots');
  const mastered=progress.mastered.includes('afterglow'),bootMaster=progress.mastered.includes('boots');
  const cutMaster=progress.mastered.includes('cutter'),beatMaster=progress.mastered.includes('beat');
  const sightMaster=progress.mastered.includes('sight'),slipMaster=progress.mastered.includes('slip');
  const waitMaster=progress.mastered.includes('wait'),clearMaster=progress.mastered.includes('clear');
  const shiftMaster=progress.mastered.includes('shift'),relayMaster=progress.mastered.includes('relay');
  const actions=[];
  if(seed!==undefined) {
    actions.push(['原始配置 · 不带成长',()=>depart(seed,{levelId:l.id,practice:'base'}),'aux base'],
      ['当前成长 · 同种练习',()=>depart(seed,{levelId:l.id,practice:'grown'}),'gold']);
  }
  if(complete()) actions.push(['自由选站',freeTravel,'aux free']);
  for(const [id,name] of Object.entries(stampNames)) {
    if(!ownsStamp(progress,id)) continue;
    const slot=progress.equipped.indexOf(id),on=slot>=0,full=progress.equipped.length===slots;
    const verb=on?'卸下':full?'换上':'装备';
    actions.push([verb+name,()=>{
      if(on) changeStamp(null,slot);
      else if(full && slots===2) replaceStamp(id);
      else changeStamp(id);
    },'aux',on]);
    if(canRefine(progress,id)) {
      const lack=REFINE_COST-profile.parts;
      actions.push([`精修${name} · ${REFINE_COST} 零件${lack>0?`（还差 ${lack} 件）`:''}`,lack>0?null:()=>{
        if(refine(profile,id)) { persist(); stationView(); logbook(); }
      },'aux refine']);
    }
  }
  const bosses=STAGES.filter(t=>t.type==='boss' && progress.cleared.includes(t.id));
  const tickets=complete()?album(bosses,hp):bosses.map(ticket).join('');
  const slotsTip=slots===2?`槽 1 · ${stampNames[progress.equipped[0]]??'空'}　槽 2 · ${stampNames[progress.equipped[1]]??'空'}<br>换装免费，卸下不丢精修。`:'首通 12 开放第二槽，换装免费。';
  modal('列车成长',`${tickets}<div class="stamp">${starBadge(stars>=6)}<div><b>${stars?'已安装':'首通 01'} · ${starName(stars)}</b>每波首轮有效命中追击${stars>=6?'真敌':'另一名真敌'}，${starDamage(stars)}。之后每命中 12 轮再触发。</div></div>
    ${unlocked?`<p class="tip"><strong>章印 ${progress.equipped.length}/${slots}</strong>　${slotsTip}</p>`:''}
    <p class="tip"><strong>${slots?(lit?'已装备':'未装备'):'首通 02'} · 余辉${mastered?'（已精修）':''}</strong>　引星命中后${mastered?'描边 4 秒，额外照亮最近一敌':'描边 2 秒'}，提前看见伏击和标记倒计时。只在主线生效。</p>
    ${slots?`<p class="tip">${relayTip}</p>`:''}
    ${mastered?'':`<p class="tip">首通 04 可精修余辉：描边 2 → 4 秒，额外照亮最近一敌，不追加伤害。${progress.cleared.includes('n01-b')?'':'首通 06 前，装备余辉进入首领关即可免费试用，失败可再试。'}</p>`}
    ${progress.cleared.includes('n01-b')?`<p class="tip"><strong>${unlocked?(boots?'已装备':'未装备'):'首通 08'} · 泥靴${bootMaster?'（已精修）':''}</strong>　${bootMaster?'每波最多两次，间隔至少 5 秒，离开再入泥才触发。每次免减速 2 秒。':'每波首次入泥免减速 2 秒。首通 10 可精修为每波两次，间隔至少 5 秒。'}${hasMud(l.id)?'本站有泥带。':'本站没有泥带。'}${!bootMaster && slots===1?'首通 12 前，装备泥靴挑战守门者可免费试用精修。':''}</p>`:''}
    ${slots===2?`<p class="tip"><strong>${ownsStamp(progress,'cutter')?(progress.equipped.includes('cutter')?'已装备':'未装备'):'首通 14'} · 剪线${cutMaster?'（已精修）':''}</strong>　${cutMaster?cutMasterTip:cutterTip+'首通 16 可精修为 2 秒，再切断一道修复束或拼接螨。'}${linkedStage(l)?'本站有共享护盾。':'本站没有共享护盾。'}${!cutMaster && !progress.cleared.includes('n03-b')?'首通 18 前，装备剪线挑战枢纽可免费试用精修，失败可再试。':''}</p>`:''}
    ${progress.cleared.includes('n03-b')?`<p class="tip"><strong>${ownsStamp(progress,'beat')?(progress.equipped.includes('beat')?'已装备':'未装备'):'首通 20'} · 节拍${beatMaster?'（已精修）':''}</strong>　${beatMaster?'开局或上次付费双技后等满 8 秒，下一次先扣费再返还 9 能量。':beatTip+'首通 22 可精修为 9 能量。'}${!beatMaster && !progress.cleared.includes('n04-b')?'首通 24 前，装备节拍挑战主机可免费试用精修，失败可再试。':''}</p>`:''}
    ${progress.cleared.includes('n04-b')?`<p class="tip"><strong>${ownsStamp(progress,'sight')?(progress.equipped.includes('sight')?'已装备':'未装备'):'首通 26'} · 真视${sightMaster?'（已精修）':''}</strong>　${sightMaster?'每波首次误击后，普攻跳过假目标 4 秒，描边一名真敌。':sightTip+'首通 28 可精修为 4 秒，并描边一名真敌。'}${!sightMaster && !progress.cleared.includes('n05-b')?'首通 30 前，装备真视挑战园丁可免费试用精修。':''}</p>`:''}
    ${progress.cleared.includes('n05-b')?`<p class="tip"><strong>${ownsStamp(progress,'slip')?(progress.equipped.includes('slip')?'已装备':'未装备'):'首通 32'} · 穿隙${slipMaster?'（已精修）':''}</strong>　${slipMaster?'每波首次走进缺口过环，获得 2 秒超频。已有超频时取较长时间。':slipTip+'首通 34 后可花 10 零件精修为 2 秒。'}${!slipMaster && !progress.cleared.includes('n06-b')?'首通 36 前，装备穿隙挑战守门人可免费试用精修。':''}</p>`:''}
    ${progress.cleared.includes('n06-b')?`<p class="tip"><strong>${ownsStamp(progress,'wait')?(progress.equipped.includes('wait')?'已装备':'未装备'):'首通 38'} · 候车${waitMaster?'（已精修）':''}</strong>　${waitMaster?'每波首次解封后，4 秒内最多 3 轮普攻追踪真敌。':waitTip+'首通 40 可精修为 4 秒内最多 3 轮。'}${!waitMaster && !progress.cleared.includes('n07-b')?'首通 42 前，装备候车挑战礁主可免费试用精修。':''}</p>`:''}
    ${progress.cleared.includes('n07-b')?`<p class="tip"><strong>${ownsStamp(progress,'clear')?(progress.equipped.includes('clear')?'已装备':'未装备'):'首通 44'} · 清障${clearMaster?'（已精修）':''}</strong>　${clearMaster?'每波前两次清除记忆块各修复 4 生命。满血也消耗次数，过量不转盾。':clearTip+'首通 46 可精修为每波两次。'}${!clearMaster && !progress.cleared.includes('n08-b')?'首通 48 前，装备清障挑战典藏体可免费试用精修。':''}</p>`:''}
    ${progress.cleared.includes('n08-b')?`<p class="tip"><strong>${ownsStamp(progress,'shift')?(progress.equipped.includes('shift')?'已装备':'未装备'):'首通 50'} · 换挡${shiftMaster?'（已精修）':''}</strong>　${shiftMaster?'普攻与技能交替命中真敌时附伤 14 点，冷却 4 秒。联动弹算技能，附伤不计连击。':shiftTip+'首通 52 可精修为 14 点。'}${!shiftMaster && !progress.cleared.includes('n09-b')?'首通 54 前，装备换挡挑战裁判可免费试用精修。':''}</p>`:''}
    ${progress.cleared.includes('n09-b')?`<p class="tip"><strong>${ownsStamp(progress,'relay')?(progress.equipped.includes('relay')?'已装备':'未装备'):'首通 56'} · 接力${relayMaster?'（已精修）':''}</strong>　${relayMaster?handoffMasterTip:handoffTip+'首通 58 可精修为双向接力。'}${!relayMaster && !complete()?'首通 60 前，装备接力挑战最后一问可免费试用精修。':''}</p>`:''}
    <p class="tip">${seed===undefined?'通关本站后，可用相同敌群对比成长前后的表现。':`本站种子 ${seed}。原始配置暂时关闭引星、章印、工坊和搭档节点，保留弹道和技能。两种练习都不结算。`}</p>`,
    [...actions,['返回站台',close,'back']],chapterName(l),`已通过 ${progress.cleared.length}/${STAGES.length}`);
  if(complete()) for(const b of $('album').querySelectorAll('[data-visit]')) {
    b.onclick=()=>{ close();selectStage(bosses.find(t=>t.id===b.dataset.visit)); };
  }
}
function selectStage(l) {
  if(!canPlay(progress.cleared,l.id)) return;
  if(progress.selected!==l.id) replay=null;
  progress.selected=l.id; persist(); stationView();
  $('lines').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
}
function chapterSwitch(current) {
  const chapters=new Map();
  for(const l of STAGES) if(canPlay(progress.cleared,l.id)) chapters.set(l.zoneNumber,l);
  if(chapters.size<2) return;
  const control=$('chapter');
  control.hidden=false;
  if(chapters.size===2) {
    const back=current.zoneNumber===2,other=chapters.get(back?1:2);
    const name=back?'回第一章':'去第二章';
    control.innerHTML=`${name}<small>${back?'01–06':'07–12'}</small>`;
    control.setAttribute('aria-label',`${name} · ${chapterName(other)}`);
    control.onclick=()=>selectStage(other);
    return;
  }
  const label=complete()?'自由选站':'换章';
  control.innerHTML=`${label}<small>${chapterName(current)}</small>`;
  control.setAttribute('aria-label',`${label} · 当前为${chapterName(current)}`);
  control.onclick=()=>{
    const choices=Array.from(chapters.values(),last=>{
      const stops=STAGES.filter(l=>l.zoneNumber===last.zoneNumber);
      const range=`${stationNumber(stops[0])}–${stationNumber(stops.at(-1))}`;
      const name=`第${'一二三四五六七八九十'[last.zoneNumber-1]}章 · ${chapterName(last)}`;
      return [`<b>${range}</b><span><strong>${name}</strong><small>前往 ${stationNumber(last)} ${last.title}</small></span>`,
        ()=>{ close();selectStage(last); },'offer chapter-stop',current.zoneNumber===last.zoneNumber];
    });
    modal(complete()?'自由选站':'选择章节',complete()?'<p>全线通车。先选章节，再点票面上的任意一站。打开「成长」可同种练习。</p>':'<p>选章后停在该章已开放的最后一站。</p>',[...choices,['取消',close,'back']],'主线战役',chapterName(current));
  };
}
function campaignStops() {
  const current=stage();
  chapterSwitch(current);
  $('lines').setAttribute('aria-label',`${chapterName(current)} · 选择车站`);
  STAGES.forEach((l,i)=>{
    if(l.zoneNumber!==current.zoneNumber) return;
    const locked=!canPlay(progress.cleared,l.id), cleared=progress.cleared.includes(l.id);
    const mark=locked?icon('lock'):cleared?icon('check'):'';
    const short=['门槛','静电','伏击','连线','精英','首领','腐化','潮汐','换位','重心','索引','守门','重试','依赖','循环','拥堵','调度','枢纽','青弧','能量','窗口','节拍','审判','主机','花粉','陷阱','回声','诱饵','花王','园丁','入环','漂移','校验','回滚','审计','守门','红框','回收','解封','过期','仲裁','礁主','内存','碎片','泄漏','满载','溢出','典藏','重复','假票','回路','计分','评审','裁判','预热','边界','三路','压力','仲裁','终点'][i]??l.title;
    const stop=button('lines',`<span>${mark}${stationNumber(l)}<span class="stop-name"> ${short}</span></span>`,locked?null:()=>selectStage(l),'',progress.selected===l.id);
    stop.dataset.stage=l.id;
    const name=`${stationNumber(l)} ${l.title}`;
    stop.setAttribute('aria-label',`${name}${locked?'，未开放':cleared?'，已通关':''}`);
    stop.title=locked?`${name} · 通过 ${STAGES[i-1].title} 后开放`:name;
  });
  const l=current,cleared=progress.cleared.includes(l.id);
  const name=stampNames[stampAt(l)],following=STAGES[STAGES.indexOf(l)+1];
  const prize={r1:starName(l.zoneNumber),r2:`章印 · ${name}`,r3:`解锁${following?.title}`,r4:`开放${name}精修`,
    e:l.zoneNumber===1?'解锁首领战':`解锁${following?.title}`,b:l.zoneNumber===2?'第二槽与生命 +3':'纪念票与生命 +3'}[l.stage];
  const demoId=l.stage==='b' && stampAt(l);
  const demo=demoId && !cleared && !progress.mastered.includes(demoId);
  const stamp=progress.equipped.map(id=>{
    const state=id==='boots' && !hasMud(l.id)?'（无泥带）':id==='cutter' && !linkedStage(l)?'（无共盾）':id==='clear' && !pageStage(l)?'（无记忆块）':progress.mastered.includes(id)?'已精修':'已装';
    return ` · ${stampNames[id]}${state}`;
  }).join('');
  const status=demo?(progress.equipped.includes(demoId)?`${stampNames[demoId]}精修免费试用中`:`到成长页装备${stampNames[demoId]}可试用精修`):
    progress.cleared.length?`${starName(project(progress.cleared).stars)} 已装${stamp}`:'首通安装引星，自动追击另一轨的敌人';
  $('brief').innerHTML=`<b>${stationNumber(l)} ${l.title} · ${l.victory.waves} 波</b>${guides[l.id]}`;
  $('route-rule').innerHTML=`<strong>${cleared?'重打 +1 零件':`首通 +${reward(l.id)} 零件 · ${prize}`}</strong>　${status}`;
}
function trialStops() {
  $('lines').setAttribute('aria-label','道岔试炼 · 选择车站');
  LINES.forEach((l,i)=>{
    const locked=i>profile.unlocked;
    const mark=locked?icon('lock'):profile.cleared.includes(i)?icon('check'):'';
    const stop=button('lines',`<span>${mark}${l.name}</span>`,locked?null:()=>{
      if(profile.line!==i) replay=null;
      profile.line=i; persist(); stationView(); $('lines').children[i].focus({preventScroll:true});
    },'',profile.line===i);
    if(locked) stop.title=`通过${LINES[i-1].name}后开放`;
  });
  const l=line();
  $('brief').innerHTML=`<b>${l.waves} 波 · ${l.prize} 零件</b>${l.brief}`;
  $('route-rule').innerHTML='<strong>列车支援</strong>　击破充能，横移瞄准青轨，空格或点列车发车。';
}
function stationView() {
  $('lines').replaceChildren();
  $('campaign-tab').setAttribute('aria-pressed',String(campaign()));
  $('trial-tab').setAttribute('aria-pressed',String(!campaign()));
  $('lines').classList.toggle('journey',campaign());
  skins.forEach((skin,i)=>{if(skin) $('lines').classList.toggle(skin,campaign() && stage().zoneNumber===i+1);});
  $('chapter').hidden=true;
  $('logbook').hidden=!campaign();
  if(campaign()) campaignStops(); else trialStops();
  rootMain.dataset.zone=campaign()?String(stage().zoneNumber):'1';
  rootMain.dataset.crew=String(profile.crew);
  const l=line(),pilot=crew(),core=profile.talents[profile.crew] || [];
  text('parts',String(profile.parts));
  $('crew').replaceChildren();
  CREWS.forEach((d,i)=>button('crew',`<img src="${portrait(d)}" alt="">${d.name}${icon('check')}`,()=>selectCrew(i),'',i===profile.crew));
  if($('figure').alt!==pilot.name) {
    $('figure').src=figure(pilot); $('figure').alt=pilot.name;
    $('figure').classList.remove('arrive'); void $('figure').offsetWidth; $('figure').classList.add('arrive');
  }
  text('name',pilot.name); text('role',pilot.role);
  $('talent').innerHTML=`<b>自动 · ${pilot.skill}</b>${protocolHint(pilot)}<br><span class="core-level">核心等级 ${core.length+1} · 已解锁 ${core.length}/${talentTree(profile.crew).length}</span>`;
  $('kit').replaceChildren();
  const combo=pairing(profile);
  [profile.shot,profile.secondary,...profile.skills].forEach((id,i)=>{
    const title=['主武器',combo?`副·${combo.name}`:'副武器','自动 1','自动 2'][i];
    const name=id?(i<2?SHOTS:SKILLS)[id].name:'添加';
    const slot=button('kit',`<small>${title}</small><span>${id?icon(id):'＋'}${name}</span>`,()=>loadout(i),i===1?'secondary':'');
    if(i===1) slot.setAttribute('aria-label',combo?`副武器 ${name} · ${combo.name}，点击改装`:'添加副武器，解锁组合联射');
  });
  if(ready) text('depart',`${replay===null?'出发':'同种出发'} · ${l.name}`);
  $('seed-mode').hidden=replay===null;
  if(replay!==null) text('seed-mode',`种子 ${replay} · 切换随机`);
  for(const tab of $('modes').children) tab.hidden=replay!==null;
}
function selectCrew(i) {
  profile.crew=i; persist(); sfx.click(); stationView(); $('crew').children[i].focus({preventScroll:true});
}
function persistAudio() {
  if(playtest) return;
  try {
    storage?.setItem(MUTE_KEY,isMuted()?'1':'0');
    storage?.setItem(BGM_MUTE_KEY,bgm.isMuted()?'1':'0');
  } catch {}
}
function refreshAudioBar() {
  const t=bgm.track();
  const title=$('bgm-title'), mood=$('bgm-mood');
  if(title) title.textContent=`♪ ${t.name}`;
  if(mood) mood.textContent=`${t.mood} · 音乐 B / 静音 M`;
  const bBtn=$('bgm-toggle');
  if(bBtn) {
    bBtn.setAttribute('aria-pressed',String(bgm.isMuted()));
    bBtn.textContent=bgm.isMuted()?'音乐关':'音乐开';
  }
  const sBtn=$('sfx-toggle');
  if(sBtn) {
    sBtn.setAttribute('aria-pressed',String(isMuted()));
    sBtn.textContent=isMuted()?'音效关':'音效开';
  }
}
function toggleSfx() {
  unlockAudio();
  const next=setMuted(!isMuted());
  persistAudio();
  refreshAudioBar();
  if(!next) sfx.click();
}
function toggleBgm() {
  unlockAudio();
  bgm.setMuted(!bgm.isMuted());
  persistAudio();
  refreshAudioBar();
}
function cycleBgm() {
  unlockAudio();
  if(bgm.isMuted()) { bgm.setMuted(false); persistAudio(); }
  bgm.nextTrack();
  sfx.click();
  refreshAudioBar();
}
function toggleMasterAudio() {
  unlockAudio();
  const muteAll=!isMuted() || !bgm.isMuted();
  setMuted(muteAll);
  bgm.setMuted(muteAll);
  persistAudio();
  refreshAudioBar();
  if(!muteAll) sfx.click();
}
function station() {
  resetInput(); game=null; meter=null; close(); $('battle').hidden=true; $('station').hidden=false;
  bgm.setAutoContext({inBattle:false}); bgm.setDucked(false);
  stationView(); $('start').focus({preventScroll:true});
}
const trialLabel=arena.getAttribute('aria-label');
let lastAudio=null;
function depart(seed=replay??freshSeed(),mission=campaign()?{levelId:progress.selected}:null,previous=null) {
  if(!art) return;
  unlockAudio();
  replay=null;
  resetInput(); close(); game=start(profile,seed,mission);
  lastAudio={hp:game.rt.hp,kills:0,casts:0,perfects:0,bullets:0};
  bgm.setAutoContext({inBattle:true,level:mission?game.campaign.level:null,trialIndex:profile.line});
  bgm.setDucked(false);
  rootMain.dataset.zone=mission?String(game.campaign.level.zoneNumber):'1';
  if(playtest) meter=viewportMeter();
  if(previous) game.previousPractice=previous;
  arena.setAttribute('aria-label',mission?`主线 ${line().name}。${trialLabel}${line().brief}`:`${trialLabel}优先击破紫线的盾源。`);
  $('battle').setAttribute('aria-label',mission?'主线战斗':'道岔战斗');
  $('station').hidden=true; $('battle').hidden=false;
  $('weapon').innerHTML=`${icon(game.shot)}<span id="ammo"></span><span id="linked"></span>`;
  $('weapon').style.setProperty('--ammo',SHOTS[game.shot].color);
  $('auto-slots').innerHTML=[...game.skills,'protocol'].map(id=>
    `<span data-auto="${id}">${action(game,id).name}</span>`).join('');
  for(const id of ['wave','score','life','level','power','health','charge','xp-bar','weapon','ammo','linked','auto-log','auto-slots','train-state','train-cue']) {
    hud[id]=$(id);
  }
  hud._cool=''; hud._hp=''; hud._en=''; hud._xp='';
  hud._dash=dashKeys.map(([b])=>b.querySelector('b'));
  refresh(); $('pause').focus({preventScroll:true});
}
function refresh() {
  const s=game, r=s.rt;
  draw(ctx,art,s,reduced.matches);
  if(lastAudio) {
    if(r.hp<lastAudio.hp) sfx.hurt();
    else if(s.perfects>lastAudio.perfects) sfx.perfect();
    else if(s.casts>lastAudio.casts && s.lastAuto) sfx.skill(s.lastAuto.id);
    else if(s.kills>lastAudio.kills) sfx.kill();
    else if(s.bullets.length>lastAudio.bullets) sfx.shot(s.shot);
    lastAudio.hp=r.hp; lastAudio.kills=s.kills; lastAudio.casts=s.casts;
    lastAudio.perfects=s.perfects; lastAudio.bullets=s.bullets.length;
  }
  text('wave',`${line().name}  ${r.wave}/${line().waves}`);
  text('score',s.campaign?`引星 ${s.campaign.hits}　击破 ${s.kills}/${s.campaign.total}`:`派车 ${s.launches}　击破 ${s.kills}`);
  text('life',`${r.hp}/${r.maxHp}`); text('level',`Lv.${r.level}`);
  text('power',String(Math.floor(r.energy)));
  const hpScale=`scaleX(${r.hp/r.maxHp})`;
  if(hud._hp!==hpScale) { hud._hp=hpScale; hud.health.style.transform=hpScale; }
  const enScale=`scaleX(${r.energy/r.maxEnergy})`;
  if(hud._en!==enScale) { hud._en=enScale; hud.charge.style.transform=enScale; }
  const xpScale=`scaleX(${upgradeProgress(s)})`;
  if(hud._xp!==xpScale) { hud._xp=xpScale; hud['xp-bar'].style.transform=xpScale; }
  const linked=linkedSkills(s);
  const mode=SHOTS[s.shot].link;
  const count=shotCount(s);
  const pattern={rail:`穿${count}敌`,bounce:`跳${count-1}次`,fan:`${count}发`}[s.shot];
  text('ammo',s.evolved?EVOLUTIONS[s.shot].name:`${SHOTS[s.shot].name} ${pattern}`);
  const combo=pairing(s);
  const pairState=combo?`${combo.name} ${s.salvoFlash?'发射':s.primer===3?'待发':s.primer+'/3'}`:'';
  text('linked',s.link && !s.salvoFlash?`${mode} ${s.link.toFixed(1)}s`:pairState || (s.evolved?s.untilPulse?`再射 ${s.untilPulse} 轮`:'齐射就绪':`自动${mode}`));
  hud.weapon.classList.toggle('salvo',!!s.salvoFlash);
  hud.weapon.classList.toggle('evolved',s.evolved);
  hud.weapon.classList.toggle('active',s.link>0);
  for(let i=0;i<dashKeys.length;i++) {
    const [b,dir,name]=dashKeys[i];
    const {reason,perfect}=dashInfo(s,dir);
    b.disabled=!!reason;
    b.classList.toggle('perfect',perfect);
    const label=reason || (perfect?'闪':name);
    const caption=hud._dash[i];
    if(caption.textContent!==label) {
      caption.textContent=label;
      b.setAttribute('aria-label',`${dir<0?'向左':'向右'}冲刺${reason?' · '+reason:perfect?' · 完美闪避':''}`);
    }
  }
  const recent=s.lastAuto?.id;
  text('auto-log',recent?`自动 · ${recent==='protocol'?s.crew.skill:SKILLS[recent].name}触发`:'自动协战');
  for(const slot of hud['auto-slots'].children) {
    const id=slot.dataset.auto;
    slot.classList.toggle('connected',linked.includes(id));
    slot.classList.toggle('active',recent===id);
    slot.classList.toggle('cooling',s.cooldowns[id]>0 || (id==='protocol' && !s.protocols));
  }
  const a=action(s,'support');
  support.classList.toggle('full',a.full);
  support.disabled=!!a.reason;
  text('train-state',a.full?'列车就绪':'列车蓄力');
  text('train-cue',a.reason || a.cue);
  const cool=`${100*s.charge/s.capacity}%`;
  if(hud._cool!==cool) { hud._cool=cool; support.style.setProperty('--cool',cool); }
}
function buildInfo() {
  const mods=Object.entries(game.ranks).map(([id,n])=>`${modName(id)}${n>1?` ×${n}`:''}`);
  const skills=linkedSkills(game).map(id=>SKILLS[id].name);
  const ammo=SHOTS[game.shot];
  const active=skills.length?`，${skills.join('、')}延长至 4 秒`:'';
  const talents=game.talents?.map(id=>talentName(profile.crew,id)).join('、');
  const evo=EVOLUTIONS[game.shot];
  const pair=pairing(game);
  const extra=pair?`<br><strong>副武器 ${SHOTS[game.secondary].name} · ${pair.name} ×${game.salvos}</strong>　${pair.hint} 蓄能 ${game.primer}/3。`:'';
  const note=game.evolved?`${evo.name} · 已触发 ${game.pulses} 次，配对技能备好下一发`:`弹道与一项技能各强化一次 → ${evo.name}`;
  return `<p class="build">${crew().name} · ${ammo.name} · ${game.skills.map(id=>SKILLS[id].name).join(' / ')}${extra}<br>核心：${talents || '尚未解锁'}<br>${mods.join('、') || '尚未获得局内强化'}<br>施技触发${ammo.link} 2 秒${active}。<br><strong>${note}</strong></p>`;
}
function upgrade() {
  const s=game;
  const evo=EVOLUTIONS[s.shot];
  const items=offers(s).map(m=>{
    const source=SHOTS[m.source]||SKILLS[m.source];
    const skills=linkPreview(s,m.source).map(id=>SKILLS[id].name);
    const link=skills.length?`<small class="link-hint">${s.evolved?'':`进化为${evo.name} · `}延长联动：${skills.join('、')} 2 → 4 秒</small>`:'';
    return [`${icon(source?m.source:'nut')}<span><strong>${m.name} ${m.level>1?`×${m.level}`:''}</strong><em>${source?.name||'通用'}</em><small>${m.hint}</small>${link}</span>`,()=>{
      if(choose(s,m)) sync();
    },link&&!s.evolved?'offer evolve':'offer'];
  });
  const rule=s.evolved?'每 3 轮触发，施放配对技能立即备好下一发。':'各选一次弹道和技能，即可进化。每 3 轮触发。';
  const repair=Math.min(12,s.rt.maxHp-s.rt.hp);
  const refit=s.refit?`<p class="balance">${repair?`修复 +${repair}`:'生命已满'} · 列车 ${s.charge}/${s.capacity} · 选好即进入第 ${s.rt.wave+1} 波</p>
    <p class="tip">${waveHint(s)}</p>`:'';
  modal('选择强化',`${refit}<div class="shot-note">${shotDiagram(s.shot)}<span><strong>${evo.name}</strong>：${evo.hint}。<br>${rule}</span></div>`,
    [...items,[`重抽 · 剩余 ${s.tickets} 次`,s.tickets?()=>{ if(reroll(s)) upgrade(); }:null,'aux']],
    `第 ${s.rt.wave} 波${s.refit?' · 波间整备':''}`, `Lv.${s.rt.offerId}`);
}
function waveHint(s) {
  if(s.campaign.consensus) {
    const {id,finale,arbiter}=s.campaign;
    if(finale) return s.rt.wave===3?nexusTip:'先贯穿共盾两端，再拦截两翼。看到红框时换轨清页。';
    if(arbiter) return arbiterTip;
    if(id==='n10-r3') return s.rt.wave===1?'第二波先清记忆块。停留 0.8 秒、星爆或派车都能清页。':`第三波留意限流。${tempoTip}`;
    return guides[id];
  }
  if(s.campaign.ring) {
    const {leadingTag,scoring,judge,id}=s.campaign;
    const boss=judge && s.rt.wave===3;
    const preview=scoring && leadingTag?`<strong>下波${boss?'裁判':'首只猎手'} · ${tagNames[leadingTag]}抗性 20%</strong>　换标签即可破抗。<br>`:'';
    return preview+(boss?judgeTip:guides[id]);
  }
  if(s.campaign.vault) {
    const {level,curator,id}=s.campaign;
    if(curator) return s.rt.wave===3?curatorTip:pressTip;
    if(id==='n08-r1' && s.rt.wave===1) return '第二波没有巨像，趁空轨回能，注意拦截两翼。';
    return guides[id]+'<br>'+vaultTips[level.stage][0];
  }
  if(s.campaign.reef) {
    const {level,lord,id}=s.campaign;
    if(lord) return s.rt.wave===3?lordTip:s.rt.wave===1?crabTip:'先过青色缺口。留意红框，等解封再追击幽影。';
    return guides[id]+'<br>'+reefTips[level.stage][0];
  }
  if(s.campaign.lab) {
    const {level,keeper,id}=s.campaign;
    return keeper && s.rt.wave===3?keeperTip:guides[id]+'<br>'+(keeper?labService:labTips[level.stage][0]);
  }
  if(s.campaign.garden) {
    if(s.campaign.gardener) return s.rt.wave===3?gardenerTip:chestTip;
    return guides[s.campaign.id]+'<br>'+gardenTips[s.campaign.level.stage][0];
  }
  if(s.campaign.level.zoneNumber===4) {
    if(s.campaign.spire && s.rt.wave===3) return cannonTip;
    return guides[s.campaign.id]+'<br>'+liftTips[s.campaign.level.stage][0];
  }
  if(s.campaign.dispatcher) return s.rt.wave===3?'末波先拆共盾。黄线亮起时清掉假端，躲开回响和后续余震。':'下一波有蓄泥囊。先清小怪再破囊排泥，看黄线找假端，别让无人机接盾。';
  if(s.campaign.hub) return s.rt.wave===3?`${anchorTip}<br>${reconnectTip}`:'下一波重构体开场连线，侧面虚线会保护一只螨。贯穿纵队后，转身守另一侧。';
  if(s.campaign.retry) return s.rt.wave===1?'下一波没有共盾。看桥索找落点，躲回响后别急着回原轨，还有一次余震。':'重构体与无人机夹击。贯穿两端或让双技交替断链，留意渡桥蛛换边。';
  if(s.campaign.noise) return s.rt.wave===1?'下一波两只重构体会共享护盾。先截补链蜂，让对面回冲车扫掉杂讯。':'从青色箭头的起点找蜂，或沿护盾纵队贯穿两端。回响出现时先走出圈。';
  if(s.campaign.toolLoop) return s.rt.wave===1?echoTip:'无人机绕行三圈后会直冲。先拦逼近的敌人，看到回响圈再换轨。';
  if(s.campaign.links) return s.rt.wave===1?'下一波没有共享护盾，先守两翼，留意无人机转为直冲的时机。':'末波重构体再次连线。让贯穿弹穿过两端，或集火一端解除共享护盾。';
  if(s.campaign.index) return s.rt.wave===3?'末波有两只蚀兽。抢在黄线落下前清掉重装，防止中路加壳。':'黄线落下后，普攻会追低血目标 3 秒。横移把分身留在瞄准虚线外，或让洞察跳过它。';
  if(s.campaign.gate) return s.rt.wave===3?`${gateTip}<br>${surgeTip}`:'下一波涨潮两次，间隔 5.5 秒。先上外轨躲洪潮，再穿过泥带。精修泥靴离开再入泥可触发第二次。';
  if(s.campaign.flood) return s.rt.wave===1?'泥区已向中线扩张。躲过刻度后拆金钉，回冲车会帮你守另一侧。':'最后一波有两只蚀兽。泥靴次数按波恢复，冲刺穿泥，留车剥甲。';
  if(s.campaign.sacs) return s.rt.wave===1?'先打边轨的螨群。亮起「排泥」后，6 秒内打破泥囊，泥带只留 2 秒。':'两只蚀兽分守两侧。注意尾队换序，别在泥带里等中线伏击。';
  if(s.campaign.rot) return s.rt.wave===1?'第二波末段两翼会换序。倒计时归零前，先打带空心菱形的敌人，破甲也算命中。':'蚀兽身后还有两翼夹击。先拆外甲，换轨扫过小怪，再回头收尾。';
  if(s.campaign.tide) return s.rt.wave===1?'这次先有中线伏击。留在刻度外，等渡桥蛛拉索时再瞄准它。':'桥索和伏击会交错出现。优先躲开刻度带，冲刺穿泥不会减速。';
  if(s.campaign.audit) return s.rt.wave===1?'真身混在标记队里。找紫环，击破标记后离开脚下余震。':'出现真假标记！双层紫环才是真身。假标记不干扰，也不会留下余震。';
  if(s.campaign.parser) return s.rt.wave===3?parserTip:'解析环会换位。先清逼近的敌人，再走进任一青色缺口。';
  if(s.campaign.pins) return s.rt.wave===1?'下一波先有伏击，再找金钉。拆掉一侧就交给回冲车。':'金钉和伏击会同时出现，贴边拆钉，留车破伏。';
  if(s.campaign.ambush) return s.rt.wave===1?'下一波两次伏击。站在刻度外侧，等潜伏者钻出再打。':'两翼夹击！留一辆列车，提前打掉中线潜伏者。';
  return s.rt.wave===1?beaconTip:s.campaign.electric?'末波留意静电，出圈或等「闪」再冲刺。':'末波从两翼进场，先移向带标记的一侧。';
}
const firstPerks=['镜像延迟 1.2 → 0.8 秒','洞察 6 → 8 秒','震退距离 100 → 140','回卷返能 35 → 50'];
const dashReport=s=>`<p>自动施技 ${s.casts} 次 · ${s.crew.skill} ${s.protocolCasts} 次 · 护幕挡怪 ${s.blocked} 只</p><p>冲刺 ${s.dashes} 次 · 完美闪避 ${s.perfects} 次${!s.campaign || s.campaign.id==='n01-r1'?` · 锁定弹伤害 ${s.lockLoss}`:''}</p>`;
const milestones=[
  ['永久安装 · 引星 I','每波首次命中，金星会追击另一名真敌，造成 14 伤害。'],
  ['永久章印 · 余辉','已自动装备。引星为目标描边 2 秒，提前显示伏击和标记倒计时。'],
  ['开放 · 冷读连线','打掉金钉，让对侧列车回冲。装备余辉时，金线亮起后横移一轨可提前破伏。'],
  ['开放 · 余辉精修','在「成长」花 10 零件，描边延长至 4 秒，并照亮最近的另一名敌人。'],
  ['开放 · 首个解析器','首通 06 前，装备余辉即可免费试用精修。描边延长到 4 秒，额外照亮一敌。已购效果不重复叠加。'],
  ['信号前哨 · 全章通车','第二章「上下文沼泽」已开放。下一局主线满血出发。试炼和原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 II','追击伤害 14 → 18，下一局主线生效。回到第一章也能用。'],
  ['永久章印 · 泥靴','每波首次进入泥带，免减速 2 秒。'],
  ['开放 · 丢失的重心','下一站有蓄泥囊。先清小怪再破囊，能缩短留泥时间。'],
  ['开放 · 泥靴精修','在「成长」花 10 零件，每波可免减速两次。间隔至少 5 秒，离开再入泥才触发。'],
  ['开放 · 丢失中段的守门者','首通 12 前，装备泥靴进入首领战可免费试用精修。失败可再试，已购不叠加。'],
  ['上下文沼泽 · 全章通车','第三章「工具港」和第二章印槽已开放。点「成长」装上另一枚章印，余辉和泥靴可同时生效。'],
  ['永久升级 · 引星 III','追击伤害 18 → 22，下一局主线生效。回到前两章也能用。'],
  ['永久章印 · 剪线',cutterTip],
  ['开放 · 港口拥堵','看青色修复束，先截补链蜂，回冲车会扫掉对轨杂讯。'],
  ['开放 · 剪线精修','在「成长」花 10 零件，断线延长至 2 秒，额外切断一道修复束或拼接螨。'],
  ['开放 · 工具环枢纽','首通 18 前，装备剪线可免费试用精修。失败可再试，已购不叠加。'],
  ['工具港 · 全章通车','第四章「限流尖塔」已开放。下一局主线以 129 生命出发，原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 IV','追击伤害 22 → 26，下一局主线生效。'],
  ['永久章印 · 节拍',beatTip],
  ['开放 · 尖塔节拍器',chainTip],
  ['开放 · 节拍精修','在「成长」花 10 零件，单次返能从 5 提升至 9。'],
  ['开放 · 限流尖塔主机','首通 24 前，装备节拍可免费试用精修。失败可再试，已购不叠加。'],
  ['限流尖塔 · 全章通车','第五章「幻觉花园」已开放。下一局主线以 132 生命出发，原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 V','追击伤害 26 → 30，下一局主线生效。'],
  ['永久章印 · 真视',sightTip],
  ['开放 · 奖励不作证',chestTip],
  ['开放 · 真视精修','在「成长」花 10 零件，跳过假目标的时间从 2 秒延长到 4 秒，并描边一名真敌。'],
  ['开放 · 幻觉园丁','首通 30 前，装备真视可免费试用精修。失败可再试，已购不叠加。'],
  ['幻觉花园 · 全章通车','第六章「解析实验室」已开放。下一局主线以 135 生命出发，原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 VI',`追击总伤害 30 → 32。${starDamage(6)}，下一局主线生效。`],
  ['永久章印 · 穿隙',slipTip],
  ['开放 · 错误回滚',rollbackTip],
  ['开放 · 穿隙精修','在「成长」花 10 零件，穿隙超频从 1 秒延长到 2 秒。'],
  ['开放 · 格式守门人','首通 36 前，装备穿隙可免费试用精修。失败可再试，已购不叠加。'],
  ['解析实验室 · 全章通车','第七章「延迟礁」已开放。下一局主线以 138 生命出发，原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 VII',`追击总伤害 32 → 36。${starDamage(7)}，下一局主线生效。`],
  ['永久章印 · 候车',waitTip],
  ['开放 · 过期目标',crabTip],
  ['开放 · 候车精修','在「成长」花 10 零件，解封追踪从 1 轮增加到 4 秒内最多 3 轮。'],
  ['开放 · 503 礁主','首通 42 前，装备候车可免费试用精修。失败可再试，已购不叠加。'],
  ['延迟礁 · 全章通车','第八章「记忆库」已开放。下一局主线以 141 生命出发，原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 VIII',`追击总伤害 36 → 40。${starDamage(8)}，下一局主线生效。`],
  ['永久章印 · 清障',clearTip],
  ['开放 · 满载前夜','全场停伤时仍可清块，列车还能拆掉缓存蟹的侧盾。'],
  ['开放 · 清障精修','在「成长」花 10 零件，每波前两次清块各修复 4 生命。'],
  ['开放 · OOM 典藏体','首通 48 前，装备清障可免费试用精修。失败可再试，已购不叠加。'],
  ['记忆库 · 全章通车','第九章「基准环」已开放。下一局主线以 144 生命出发，原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 IX',`追击总伤害 40 → 44。${starDamage(9)}，下一局主线生效。`],
  ['永久章印 · 换挡',shiftTip],
  ['开放 · 基准计分板','留心结波的最高伤害标签。下一波首只猎手会继承对应抗性。'],
  ['开放 · 换挡精修','在「成长」花 10 零件，交替命中附伤从 8 提升至 14。'],
  ['开放 · 基准裁判','首通 54 前，装备换挡可免费试用精修。失败可再试，已购不叠加。'],
  ['基准环 · 全章通车','第十章「共识核心」已开放。下一局主线以 147 生命出发，原始配置练习仍为 120 生命。'],
  ['永久升级 · 引星 X',`追击总伤害 44 → 48。${starDamage(10)}，下一局主线生效。`],
  ['永久章印 · 接力',handoffTip],
  ['开放 · 共识压力测试','先贯穿紫链，再清掉闸边的蓝页。红框期间也能派车。'],
  ['开放 · 接力精修','在「成长」花 10 零件，让技能二也能为技能一缩短冷却。'],
  ['开放 · NEXUS 最后一问','首通 60 前，装备接力可免费试用双向精修。失败可再试，已购不叠加。'],
  ['共识核心 · 全线通车','全线通车！十张纪念票已集齐。回站打开「成长」，点票回访首领，或自由选站挑战同一种子。']
];
function coreReport(c) {
  const rows=[];
  if(c.relayStamp) {
    const [forward,back]=c.relayUses;
    rows.push(`接力 1 → 2 ${forward} 次${c.relayMaster?` · 2 → 1 ${back} 次`:''} · 实际缩短 ${c.relaySaved.toFixed(2)} 秒`);
  }
  if(c.consensus && ['r2','r4','e'].includes(c.level.stage)) rows.push(`击破电池 ${c.batteries} 次 · 隔离 ${c.locks} 次 · 射线伤害 ${c.isolationLoss}`);
  if(c.arbiter) rows.push(`仲裁切换 ${c.orders} 次 · 破抗 ${c.breaksMade} 次 · 回放伤害 ${c.copyLoss}`);
  if(c.finale) rows.push(`拆链追核 ${c.chainBreaks} 次 · 解封命中 ${c.openHits} 次`,
    `换标签重击 ${c.switchedHits} 次 · 末车命中 ${c.lastTrains} 次 · 脉冲伤害 ${c.pulseLoss}`);
  if(c.relayLoan) rows.push('本局免费试用接力精修，未扣零件。');
  return rows.length?`<p>${rows.join('<br>')}</p>`:'';
}
function ringReport(c) {
  if(!c.ring && !c.shiftStamp) return '';
  const rows=[];
  if(c.ring) rows.push(`首次抗性 ${contactTime(c.firstResist)} · 亮牌 ${c.resists} 次 · 破抗 ${c.breaksMade} 次`,
    `普攻误击假目标 ${c.misfires} 次 · 假体经验 0`);
  if(c.ring || c.shiftStamp) rows.push(`换挡触发 ${c.shiftUses} 次 · 实际附伤 ${Math.round(c.shiftDamage)} 点`);
  if(c.scoring) rows.push(`继承抗性 ${c.inherited} 次 · 本波最高 ${tagNames[c.leadingTag]??'—'}`);
  if(c.copies) rows.push(`复写回放 ${c.copies} 次 · 回放伤害 ${c.copyLoss}`);
  if(c.id==='n09-r2') rows.push(`截鼠 ${c.caught} 次 · 误击闪票 ${c.fooled} 次 · 假票收益 0`);
  if(c.ring && c.index) rows.push(`黄线切换 ${c.swaps} 次`);
  if(c.id==='n09-r1') rows.push(`猎线伤害 ${c.verdictLoss}`);
  if(c.judge) rows.push(`轮换重击 ${c.rotations} 次 · 清影揭示 ${c.unmasked} 次 · 易伤命中 ${c.exploits} 次 · 裁决伤害 ${c.verdictLoss}`);
  if(c.shiftLoan) rows.push('本局免费试用换挡精修，未扣零件。');
  return `<p>${rows.join('<br>')}</p>`;
}
function vaultReport(c) {
  if(!c.vault) return '';
  const rows=[`记忆块峰值 ${c.peakBlocks}/4 · 清除 ${c.clears} 页 · 实收能量 ${Math.round(c.clearEnergy)}`,
    `星爆清页 ${c.blastClears} · 列车清页 ${c.sweeps} · 压印伤害 ${c.pressLoss}`,
    `清障触发 ${c.clearUses} 次 · 实际修复 ${c.repaired} 生命`];
  if(c.expanding) rows.push(`蓝页扩张 ${c.expansions} 次`);
  if(c.heap) rows.push(`碎片 ${c.fragments} 片 · 碎片经验 0`);
  if(c.id==='n08-r2' || c.id==='n08-e') rows.push(`吞页虫吃掉 ${c.eaten} 页`);
  if(c.id==='n08-r4') rows.push(`金闸回冲 ${c.returns} 次 · 在途峰值 ${c.peakDebt} 份`);
  if(c.curator) rows.push(`范围破锁 ${c.breaches} 次 · 追核 ${c.focusHits} 击 · 空轨侧击 ${c.coldHits} 次`);
  if(c.clearLoan) rows.push('本局免费试用清障精修，未扣零件。');
  return `<p>${rows.join('<br>')}</p>`;
}
const contactTime=frames=>frames==null?'—':`${(frames/60).toFixed(2)} 秒`;
function reefReport(c) {
  if(!c.reef && !(c.wait && c.service)) return '';
  const rows=[`候车触发 ${c.waitUses} 次 · 追踪 ${c.waitShots} 轮 · 命中 ${c.waitHits} 轮`,
    `解封后首击 ${contactTime(c.firstHits[0])}`];
  if(c.reef && c.latency) rows.push(`在途峰值 ${c.peakDebt} 份 · 仍在途 ${c.debt.reduce((n,t)=>n+t.count,0)} 份`);
  if(c.tails || c.swims) rows.push(`截尾灯 ${c.tails} 次 · 折返 ${c.swims} 次`);
  if(c.wakes) rows.push(`余浪 ${c.wakes} 次 · 余浪伤害 ${c.wakeLoss}`);
  if(c.id==='n07-r3') rows.push(`截蜂回冲 ${c.returns} 次 · 敌方修复 ${c.repairs} 次`);
  if(c.id==='n07-r4' || c.lord) rows.push(`侧盾换面 ${c.turns} 次 · 背击 ${c.backs} 次 · 金闸回冲 ${c.returns} 次`);
  if(c.id==='n07-e') rows.push(`落点拼接 ${c.splices} 次 · 换列 ${c.flips} 次`);
  if(c.lord) rows.push(`真点追击 ${c.landings} 次 · 换边反打 ${c.ripostes} 次 · 撞击伤害 ${c.crashLoss}`,`换位残影 ${c.feints} 次 · 环伤 ${c.ringLoss}`);
  if(c.waitLoan) rows.push('本局免费试用候车精修，未扣零件。');
  return `<p>${rows.join('<br>')}</p>`;
}
function labReport(c) {
  if(!c.lab) return '';
  const rows=[`无伤穿环 ${c.passed} 次 · 护幕挡环 ${c.ringBlocks} 次 · 环伤 ${c.ringLoss}`,
    `穿隙触发 ${c.slipUses} 次 · 穿隙中射击 ${c.slipShots} 轮 / 总射击 ${c.shots} 轮`];
  if(c.bends) rows.push(`折射 ${c.bends} 次 · 折射伤害 ${c.prismLoss}`);
  if(c.index) rows.push(`黄线切换 ${c.swaps} 次`);
  if(c.heap || c.flips) rows.push(`换列 ${c.flips} 次`+(c.heap?` · 金闸回冲 ${c.returns} 次 · 回冲击破 ${c.returnKills} 只 · 三连击 ${c.cycles} 次`:''));
  if(c.keeper) rows.push(`穿环追核 ${c.focusGaps} 次 · 冻卫挡环 ${c.coldBlocks} 次 · 第二环 ${c.doubles} 次`);
  if(c.slipLoan) rows.push('本局免费试用穿隙精修，未扣零件。');
  return `<p>${rows.join('<br>')}</p>`;
}
function gardenReport(c) {
  if(!c.garden) return '';
  const rows=[`误击假目标 ${c.misfires} 次 · 纠偏命中 ${c.corrected} 轮（误击后 4 秒内）`];
  if(c.sight) rows.push(`真视触发 ${c.sightUses} 次 · 每次 ${c.sightMaster?4:2} 秒`);
  if(c.pollen) rows.push(`落粉 ${c.pollen} 次 · 落粉伤害 ${c.pollenLoss}`);
  if(c.caught+c.escaped) rows.push(`截鼠 ${c.caught} 次 · 换边 ${c.escaped} 次 · 实收 ${Math.floor(c.mouseEnergy)} 能量`);
  if(c.mirage) rows.push(`误击闪票 ${c.fooled} 次 · 放弃假奖励 ${c.ignored} 次 · 假票收益 0`);
  if(c.index) rows.push(`黄线切换 ${c.swaps} 次`);
  if(c.gardener) rows.push(`切根 ${c.roots} 次 · 星爆清花 ${c.blooms} 次 · 破绽 ${c.exposed} 次`);
  if(c.sightLoan) rows.push('本局免费试用真视精修，未扣零件。');
  return `<p>${rows.join('<br>')}</p>`;
}
function tempoReport(c) {
  const rows=[];
  if(c.quota) rows.push(`限流 ${c.overloads} 次 · 额外耗能 ${c.extraCost} · 青弧伤害 ${c.arcLoss}`);
  if(c.beat) rows.push(`节拍触发 ${c.beatUses} 次 · 返能 ${c.refunded}`);
  if(c.id==='n04-r4') rows.push(`三连击 ${c.cycles} 次`);
  if(c.service) rows.push(`换轨 ${c.warps} 次 · 停伤 ${c.outages} 次 · 停伤空爆 ${c.emptyBursts} 次`);
  if(c.latency) rows.push(`延迟到账 ${c.delivered} 份`);
  if(c.spire) rows.push(`计数炮 ${c.cannons} 次 · 炮伤 ${c.cannonLoss}`,`星爆打断 ${c.vents} 次 · 护幕挡炮 ${c.parries} 次`);
  if(c.beatLoan) rows.push('本局免费试用节拍精修，未扣零件。');
  return rows.length?`<p>${rows.join('<br>')}</p>`:'';
}
function harborReport(c) {
  if(!c.toolLoop && !c.links && c.id!=='n10-r3') return '';
  const rows=[`无人机直冲 ${c.rushes} 次`];
  if(c.toolLoop || c.id==='n10-r3') rows.push(`工具回响 ${c.echoes} 次 · 协议打断 ${c.cancelled} 次 · 回响伤害 ${c.echoLoss}`);
  if(c.retry) rows.push(`交替打断 ${c.swapsStopped} 次 · 余震 ${c.shocks} 次 · 余震伤害 ${c.shockLoss}`);
  if(c.links) rows.push(`贯穿断链 ${c.pierces} 次 · 拉开断链 ${c.splits} 次`+
    (c.retry?` · 交替断链 ${c.alternations} 次`:'')+` · 剪线 ${c.cuts} 次`+(c.cutMaster?` · 支线切断 ${c.sideCuts} 次`:''));
  if(c.noise && c.links) rows.push(`截蜂回冲 ${c.returns} 次 · 扫除杂讯 ${c.swept} 只 · 回冲击破 ${c.returnKills} 只 · 敌方修复 ${c.repairs} 次`);
  if(c.dispatcher) rows.push(`最长连续无盾 ${(c.longestBare/60).toFixed(2)} 秒 · 清除假端 ${c.disarmed} 次 · 换接无人机 ${c.reroutes} 次`);
  if(c.hub) rows.push(`穿过双锚 ${c.hubPierces} 次 · 冻蜂星爆 ${c.frozenBursts} 次 · 锚击伤害 ${c.anchorLoss}`,
    `截断重连 ${c.interrupted} 次 · 敌方重连 ${c.reconnects} 次`);
  return `<p>${rows.join('<br>')}</p>`;
}
function comparison(current,previous) {
  if(!current) return '';
  const time=r=>r.won?`${r.average.toFixed(2)} 秒`:'—';
  if(!previous) return `<p>真敌平均在场 ${time(current)} · 有效追击 ${current.effective} 次<br>换另一组练习，结算时并排对比。</p>`;
  const [base,grown]=current.mode==='base'?[current,previous]:[previous,current];
  const row=(title,format)=>`<tr><th scope="row">${title}</th><td>${format(base)}</td><td>${format(grown)}</td></tr>`;
  let shieldRows='';
  if(current.shield) {
    const cut=r=>r.mode==='base'?'关闭':!r.shield.rank?'未装':`${r.shield.rank===2?'精修':'普通'} ×${r.shield.cuts}`;
    shieldRows=row('剪线触发',cut)+row('断口累计',r=>`${r.shield.seconds.toFixed(2)} 秒`);
    if('sideCuts' in current.shield) shieldRows+=row('支线切断',r=>r.shield.sideCuts);
    if('alternations' in current.shield) shieldRows+=row('交替断链',r=>r.shield.alternations)+row('交替打断',r=>r.shield.swapsStopped);
    if('returns' in current.shield) shieldRows+=row('截蜂回冲',r=>r.shield.returns)+row('敌方修复',r=>r.shield.repairs);
    if('longestBare' in current.shield) shieldRows+=row('最长连续无盾',r=>`${r.shield.longestBare.toFixed(2)} 秒`)+
      row('清除假端',r=>r.shield.disarmed)+row('换接无人机',r=>r.shield.reroutes);
    if('hubPierces' in current.shield) shieldRows+=row('穿过双锚',r=>r.shield.hubPierces)+row('冻蜂星爆',r=>r.shield.frozenBursts)+
      row('截断重连',r=>r.shield.interrupted)+row('敌方重连',r=>r.shield.reconnects);
  }
  const tempoRows=Object.entries({overloads:'限流次数',extraCost:'额外耗能',refunded:'节拍返能',arcLoss:'青弧伤害',emptyBursts:'停伤空爆',vents:'星爆打断',parries:'护幕挡炮',cannonLoss:'炮伤'})
    .filter(([key])=>current.tempo?.[key]!==undefined).map(([key,title])=>row(title,r=>r.tempo[key])).join('');
  const gardenRows=Object.entries({misfires:'误击假目标',corrected:'纠偏命中轮数',sight:'真视触发',fooled:'误击闪票',ignored:'放弃假奖励',caught:'截鼠',roots:'切根',blooms:'星爆清花',pollenLoss:'落粉伤害'})
    .filter(([key])=>current.garden?.[key]!==undefined).map(([key,title])=>row(title,r=>r.garden[key])).join('');
  const labRows=Object.entries({passed:'无伤穿环',blocked:'护幕挡环',uses:'穿隙触发',shots:'总射击轮数',boosted:'穿隙中射击',loss:'环伤',gaps:'穿环追核',cold:'冻卫挡环'})
    .filter(([key])=>current.lab?.[key]!==undefined).map(([key,title])=>row(title,r=>r.lab[key])).join('');
  const reefRows=Object.entries({outages:'停伤次数',tracked:'追踪轮数',contacts:'追踪命中',first:'解封后首击',peak:'在途峰值',delivered:'延迟到账',landings:'真点追击',ripostes:'换边反打',loss:'撞击伤害'})
    .filter(([key])=>current.reef?.[key]!==undefined).map(([key,title])=>row(title,r=>key==='first'?contactTime(r.reef.first):r.reef[key])).join('');
  const vaultRows=Object.entries({peak:'记忆块峰值',clears:'清除页数',energy:'实收能量',repaired:'实际修复',loss:'压印伤害',breaches:'范围破锁',focus:'追核命中',cold:'空轨侧击'})
    .filter(([key])=>current.vault?.[key]!==undefined).map(([key,title])=>row(title,r=>r.vault[key])).join('');
  const ringRows=Object.entries({resists:'抗性亮牌',breaks:'破抗次数',misfires:'误击假目标',shiftDamage:'换挡附伤',loss:'猎线与回放伤害',rotations:'轮换重击',unmasked:'清影揭示'})
    .filter(([key])=>current.ring?.[key]!==undefined).map(([key,title])=>row(title,r=>r.ring[key])).join('');
  const coreRows=Object.entries({saved:'接力缩短',batteries:'击破电池',locks:'隔离次数',loss:'射线与脉冲伤害',open:'解封命中',switches:'换标签重击',trains:'末车命中'})
    .filter(([key])=>grown.core?.[key]!==undefined)
    .map(([key,title])=>row(title,r=>key==='saved'?`${(r.core?.saved??0).toFixed(2)} 秒`:r.core[key])).join('');
  return `<table id="comparison"><thead><tr><th scope="col">同种练习</th><th scope="col">原始${current===base?' · 本局':''}</th><th scope="col">成长${current===grown?' · 本局':''}</th></tr></thead><tbody>
    ${row('战果',r=>r.won?'守住':'失守')}${row('真敌平均在场',time)}${row('有效追击',r=>r.effective)}${row('引星击破',r=>r.starKills)}
    ${shieldRows}${tempoRows}${gardenRows}${labRows}${reefRows}${vaultRows}${ringRows}${coreRows}
    ${row('漏防',r=>r.leaks)}${row('剩余生命',r=>r.hp)}${row('战斗用时',r=>`${r.seconds.toFixed(1)} 秒`)}
    </tbody></table><p class="compare-note">种子 ${current.seed} · 敌群相同，走位和选卡可能不同。平均在场不含等怪时间，失守不计算。${shieldRows?'断口只计剪线生效时间，彻底断链后停计。':''}${current.shield?.longestBare!==undefined?'连续无盾只计重构体在场且无共盾的最长一段。':''}</p>`;
}
function campaignResult(receipt,bought=false) {
  const s=game,c=s.campaign,won=s.result==='victory', seed=s.rt.seed;
  const report=practiceReport(s);
  const index=STAGES.indexOf(c.level),next=STAGES[index+1], first=receipt.first;
  const tip=c.timeout?'时间耗尽，追着最前方的敌人移动。':!won?line().brief:
    next?`下一站 · ${next.title}。${guides[next.id]}`:'终点站 · 同种练习不消耗零件，也不改写通关记录。';
  const title=c.practice?'练习战报':!won?'防线失守':first?'首通奖励':'车站已守住';
  const [stamp,description]=milestones[index];
  const gift=c.level.stage==='r2' && c.level.zoneNumber>1?stampAt(c.level):null;
  const equip=!gift?'':progress.equipped.includes(gift)?'已自动装入空槽。':
    `章印槽已满，保留${progress.equipped.map(id=>stampNames[id]).join('和')}。点「成长」可免费${progress.equipped.length===2?'选择替换哪一槽':'换装'}。`;
  const unlock=!first?'':c.level.type==='boss'?`${ticket(c.level)}<p>${description}</p>`:`<div class="stamp">${starBadge(c.level.stage==='r1' && c.level.zoneNumber>=6)}<div><b>${stamp}</b>${description}${equip}</div></div>`;
  const node=talentTree(profile.crew)[0], canBuy=first && !bought && profile.parts>=node.cost && !(profile.talents[profile.crew]||[]).includes(node.id);
  const actions=[];
  if(c.practice) {
    const base=c.practice==='base';
    actions.push([base?'换当前成长 · 同种练习':'换原始配置 · 同种练习',()=>depart(seed,{levelId:c.id,practice:base?'grown':'base'},report),'gold']);
  } else {
    if(!won) actions.push(['同种重试',()=>depart(seed,{levelId:c.id}),'gold']);
    else {
      if(next) actions.push([`前往 ${stationNumber(next)} · ${next.title}`,()=>{progress.selected=next.id; persist(); depart();},'gold']);
      if(!next || c.gate || (c.level.zoneNumber>=3 && ['r2','r4','b'].includes(c.level.stage))) actions.push(['回站查看成长',()=>{progress.selected=c.id; persist(); station();logbook();},next?'aux growth':'gold growth']);
    }
    if(canBuy) actions.push([`解锁${node.name} · ${node.cost} 零件<small>${firstPerks[profile.crew]}</small>`,()=>{
      if(buyTalent(profile,profile.crew,node.id)) { persist(); campaignResult(receipt,true); }
    },'purchase aux']);
    if(won) actions.push(['对比 · 同种原始配置',()=>depart(seed,{levelId:c.id,practice:'base'}),'aux base']);
    else actions.push(['换种再战',()=>depart(freshSeed(),{levelId:c.id}),'aux']);
  }
  const balance=c.practice?`${won?'守住防线':'防线失守'} · 练习不结算`:`零件 +${receipt.earned}　库存 ${profile.parts}`;
  const label=c.practice?(c.practice==='base'?'原始配置':'当前成长'):`第 ${stationNumber(c.level)} 关`;
  modal(title,`${unlock}<p class="balance">${balance}</p>${comparison(report,s.previousPractice)}
    ${bought?`<p class="learned">已解锁${node.name} · ${firstPerks[profile.crew]}</p>`:''}
    <dl><div><dt>击破</dt><dd>${s.kills}/${c.total}</dd></div><div><dt>引星追击</dt><dd>${c.hits}</dd></div><div><dt>引星击破</dt><dd>${c.starKills}</dd></div></dl>
    <div class="report-log">
    <p>${s.rt.time.toFixed(1)} 秒 · 漏防 ${s.leaks}${c.level.zoneNumber===1?` · 受到干扰 ${c.taxes} 次`:''}${c.electric?`<br>避开静电 ${c.dodged} 次 · 电伤 ${c.staticLoss}`:''}${c.afterglow?` · 引星描边 ${c.reveals} 次`:''}</p>
    ${c.afterglow && (c.pins || c.sacs)?`<p>余辉接力 ${c.relays} 次</p>`:''}
    ${c.rot?`<p>腐化刷新 ${c.rotChecks} 次 · 未受击敌人累计 ${c.unhit} 只</p>`:''}
    ${c.bridge?`<p>截断桥索 ${c.stopped} 次 · 渡桥 ${c.jumps} 次</p>`:''}
    ${c.flood?`<p>泥区扩张 ${c.expansions} 次</p>`:''}
    ${c.sacs?`<p>破囊 ${c.bursts} 次 · 排泥 ${c.drained} 次</p>`:''}
    ${c.index && !c.garden && !c.lab && !c.ring?`<p>索敌切换 ${c.swaps} 次 · 普攻误击分身 ${c.misfires} 次</p>`:''}
    ${c.gate?`<p>盾墙解除 ${c.severed}/2 · 贯穿 ${c.through} 次 · 边轨回冲 ${c.returns} 次</p><p>洪潮 ${c.surges} 次 · 洪潮伤害 ${c.surgeLoss} · 回冲击破 ${c.returnKills} 只</p>${c.bootLoan?'<p>本局免费试用泥靴精修，未扣零件。</p>':''}`:''}
    ${hasMud(c.id)?`<p>减速 ${(c.slowFrames/60).toFixed(1)} 秒${c.boots?` · 泥靴触发 ${c.bootUses} 次 · 各波 ${c.bootWaves.slice(0,s.rt.wave).join(' / ')}`:''}</p>`:''}
    ${c.ambush?`<p>避开伏击 ${c.avoided} 次 · 破伏 ${c.intercepts} 次 · 伏击伤害 ${c.ambushLoss}</p>`:''}
    ${c.pins?`<p>拆钉回冲 ${c.returns} 次 · 回冲击破 ${c.returnKills} 只</p>`:''}
    ${c.audit?`<p>普攻误击分身 ${c.misfires} 次 · 余震伤害 ${c.shockLoss}</p>`:''}
    ${c.parser?`<p>打断脉冲 ${c.breaks} 次 · 走过缺口 ${c.passed} 次 · 环伤 ${c.ringLoss}</p>${c.loan?'<p>本局免费试用余辉精修，未扣零件。</p>':''}`:''}
    ${harborReport(c)}${tempoReport(c)}${gardenReport(c)}${labReport(c)}${reefReport(c)}${vaultReport(c)}${ringReport(c)}${coreReport(c)}
    ${c.cutLoan?'<p>本局免费试用剪线精修，未扣零件。</p>':''}
    <p>派车 ${s.launches} 次 · 列车击破 ${s.supportKills-c.returnKills}${c.level.zoneNumber===1 && c.level.stageNumber<=2?` · 盾源击破 ${s.broken}`:''}${s.evolved?` · ${EVOLUTIONS[s.shot].name} ×${s.pulses}`:''}</p>
    ${s.secondary?`<p>${SHOTS[s.shot].name} ＋ ${SHOTS[s.secondary].name} · ${pairing(s).name} ×${s.salvos}</p>`:''}
    ${dashReport(s)}
    </div>
    ${c.practice?'':`<p>${tip}</p>`}${frameReport()}
    ${$('problem').hidden?'':'<p>本次进度未保存，请勿刷新。</p>'}
    <details><summary>本局战报 · 随机强化不保留</summary>${buildInfo()}<p>种子 ${seed}</p></details>`,
    [...actions,['返回站台',station,'back']],c.level.title,label);
}
function result() {
  const s=game, win=s.result==='victory', receipt=settle(profile,s);
  if(!receipt) return;
  if(!s.campaign?.practice) persist();
  if(s.campaign) return campaignResult(receipt);
  const tip=win?(s.line===2?'三站全线通车！试试换套配装挑战同一种子。':`可以前往${LINES[s.line+1].name}，或重打本站赚零件。`):
      s.raidLeaks?'红旗突袭漏防。留一辆车给第二拨，瞄准紫线护盾兵发车。':
      s.line===2?'重甲漏防。换霜轨破甲，或让霰弹近距离多段命中。':'试试用跳弹打两侧，移动到逼近的敌人下方。';
  const buttons=[];
  if(win && s.line<2) buttons.push([`整备 · ${LINES[s.line+1].name}`,()=>{ profile.line=s.line+1; persist(); station(); },'gold']);
  buttons.push(['同种重试',()=>depart(s.rt.seed),buttons.length?'aux':'gold'],['换种再战',()=>depart(),'aux'],['回站改装 · 保留种子',()=>{ replay=s.rt.seed; station(); },'back']);
  modal(win?'列车已到站':'防线失守',`<p>${tip}</p>
    <dl><div><dt>派车</dt><dd>${s.launches}</dd></div><div><dt>列车击破</dt><dd>${s.supportKills}</dd></div><div><dt>漏怪</dt><dd>${s.leaks}</dd></div></dl>
    <p>突袭漏防 ${s.raidLeaks} 只</p>
    ${dashReport(s)}${frameReport()}
    <p>零件 +${receipt.earned}${receipt.first?'（含首通 +1）':''} · 库存 ${profile.parts}</p>${buildInfo()}<p>种子 ${s.rt.seed}</p>`,buttons,line().name,`第 ${s.rt.wave} 波`);
}
function toggle() { pause(game); sync(); }
function battleNotes(s) {
  const c=s.campaign;
  if(!c) return `<p>${beaconTip}</p><p>列车击破 ${s.supportKills} · 盾源击破 ${s.broken}</p>`;
  const advice=c.index?`${indexTip}</p><p>${floodTip}`:c.gate?`${gateTip}</p><p>${surgeTip}`:
    c.flood?floodTip:c.sacs?sacTip:c.rot?rotTip:c.tide?tideTip:c.parser?parserTip+quotaTip:c.audit?auditTip:c.ambush?ambushTip:beaconTip;
  const stamp=(c.loan?' · 余辉精修试用':c.refined?' · 余辉已精修':c.afterglow?' · 余辉已装':'')+
    (c.boots?` · 泥靴${c.bootLoan?'精修试用':c.bootMaster?'已精修':''}${hasMud(c.id)?`：本波 ${c.bootWaves[s.rt.wave-1]}/${c.bootMaster?2:1} 次，累计 ${c.bootUses} 次`:'（无泥带）'}`:'')+
    (c.cutter?` · 剪线${c.cutLoan?'精修试用':c.cutMaster?'已精修':'已装'}${c.links?'':'（无共盾）'}`:'')+
    (c.beat?` · 节拍${c.beatLoan?'精修试用':c.beatMaster?'已精修':'已装'}`:'')+
    (c.sight?` · 真视${c.sightLoan?'精修试用':c.sightMaster?'已精修':'已装'}`:'')+
    (c.slip?` · 穿隙${c.slipLoan?'精修试用':c.slipMaster?'已精修':'已装'}`:'')+
    (c.wait?` · 候车${c.waitLoan?'精修试用':c.waitMaster?'已精修':'已装'}${c.service?'':'（无停伤）'}`:'')+
    (c.clear?` · 清障${c.clearLoan?'精修试用':c.clearMaster?'已精修':'已装'}${c.vault?'':'（无记忆块）'}`:'')+
    (c.shiftStamp?` · 换挡${c.shiftLoan?'精修试用':c.shiftMaster?'已精修':'已装'}`:'')+
    (c.relayStamp?` · 接力${c.relayLoan?'精修试用':c.relayMaster?'已精修':'已装'}`:'');
  const growth=c.practice==='base'?'原始配置 · 永久成长关闭':c.growth.stars?
    `${starName(c.growth.stars)} · ${starDamage(c.growth.stars)} · 已追击 ${c.hits} 次${stamp}`:'首通后永久安装引星。';
  return `${chapterGuide(c.level)??`<p>${advice}</p>`}${c.pins && !c.quota?`<p>${pinTip}</p>`:''}${c.ambush && hasMud(c.id) && !c.quota?`<p>${ambushTip}</p>`:''}
    ${c.afterglow && (c.pins || c.sacs)?`<p>${relayTip}已接力 ${c.relays} 次。</p>`:''}
    ${c.rot && (c.flood || c.sacs || c.gate)?`<p>${rotTip}</p>`:''}${harborReport(c)}${tempoReport(c)}${gardenReport(c)}${labReport(c)}${reefReport(c)}${vaultReport(c)}${ringReport(c)}${coreReport(c)}<p>${growth}</p>
    ${c.links && c.cutter?`<p>${c.cutMaster?cutMasterTip:cutterTip}</p>`:''}`;
}
function sync() {
  refresh();
  const s=game;
  switch(s.rt.mode) {
    case 'RUNNING': bgm.setDucked(false); if(dialog.open) { close(); resetInput(); } break;
    case 'LEVEL_UP': bgm.setDucked(true); upgrade(); break;
    case 'WAVE_BREAK': {
      bgm.setDucked(true);
      if(s.campaign) {
        const c=s.campaign, next=s.rt.wave+1;
        const reminder=waveHint(s);
        const repair=Math.min(12,s.rt.maxHp-s.rt.hp);
        modal('波间整备',`<p>${reminder}</p><p>生命 ${s.rt.hp}/${s.rt.maxHp} · 击破 ${s.kills}/${c.total} · 列车 ${s.charge}/${s.capacity}</p>
          <p>${c.growth.stars?`引星已追击 ${c.hits} 次，击破 ${c.starKills} 只。下一波重新就绪。`:'局内强化保留到本关结束。'}</p>`,
          [[`${repair?`修复 +${repair}`:'生命已满'} · 进入第 ${next} 波`,()=>{nextWave(s);sync();},'gold']],
          line().name,`第 ${s.rt.wave} 波结束`);
        break;
      }
      const deal=contract(s);
      modal('下一段怎么走？',`<p>生命 ${s.rt.hp}/120 · 下波 ${line().raids[s.rt.wave]} 次突袭 · 列车 ${s.charge}/${s.capacity}</p><p>${beaconTip}</p><p class="tip"><strong>${deal.name}</strong>　${deal.note}</p><p>押运不修复，仅下一波受影响。通关才发放额外零件。</p>${buildInfo()}`,
        [[s.rt.hp===120?'稳妥发车 · 生命已满':`停站修复 · +${Math.min(24,120-s.rt.hp)} 生命`,()=>{ nextWave(s); sync(); },'gold'],[`接下押运 · +${deal.bonus} 零件`,()=>{ nextWave(s,true); sync(); },'aux']],line().name,`第 ${s.rt.wave} 波结束`);
      break;
    }
    case 'PAUSED':
      bgm.setDucked(true);
      modal('战斗暂停',`${frameReport()}${controlTips()}${sfxControl()}<p>${s.risk?`押运 · ${s.risk.name}：${s.risk.note}`:line().brief}</p>${battleNotes(s)}
        <div class="shot-note">${shotDiagram(s.shot)}<span>${SHOTS[s.shot].link}：${SHOTS[s.shot].effect}。</span></div>
        ${s.skills.map(id=>`<p class="tip"><strong>${SKILLS[id].name} · ${action(s,id).cost} 能量 · ${action(s,id).reason || '待命'}</strong>　${SKILLS[id].hint}</p>`).join('')}
        <p class="tip"><strong>${s.crew.skill} · 本波剩 ${s.protocols} 次</strong>　${protocolHint(s.crew)}</p>${dashReport(s)}${buildInfo()}<p>种子 ${s.rt.seed}</p>`,
        [['继续战斗',toggle,'gold resume'],['放弃本局，不带回零件',station,'back']],line().name,`第 ${s.rt.wave} 波`);
      break;
    case 'RUN_OVER': bgm.setDucked(true); if(s.result==='victory') sfx.victory(); else sfx.defeat(); result(); break;
  }
}
function launch() { unlockAudio(); if(game && cast(game,'support')) { sfx.train(); sync(); } }
support.addEventListener('pointerdown',e=>{
  if(e.button!==0 || support.disabled) return;
  e.preventDefault(); launch();
});
support.addEventListener('click',e=>{ if(e.detail===0) launch(); });
function sprint(dir) { unlockAudio(); if(game && dash(game,dir)) { sfx.dash(); refresh(); } }
for(const [b,dir] of dashKeys) {
  // Commit on press, not release. Never take capture from the steering finger
  // or let a delayed synthetic click spend a second cooldown.
  b.addEventListener('pointerdown',e=>{
    if(e.button!==0 || b.disabled) return;
    e.preventDefault(); sprint(dir);
  });
  b.addEventListener('click',e=>{ if(e.detail===0) sprint(dir); });
}
function frame(now) {
  if(game?.rt.mode==='RUNNING') {
    const width=meter && innerWidth,height=meter && innerHeight;
    const previous=lastFrame, begin=meter?performance.now():0;
    acc+=Math.min(.25,Math.max(0,(now-(lastFrame??now))/1000)); lastFrame=now;
    while(acc>=STEP && game.rt.mode==='RUNNING') { tick(game,{axis:stickAxis,pointerX}); acc-=STEP; }
    if(game.rt.mode==='RUNNING') {
      refresh();
      meter?.add(previous,now,performance.now()-begin,width,height);
    } else sync();
  }
  requestAnimationFrame(frame);
}
// Only the steering finger owns capture. Dash and launch never steal it.
for(const surface of [arena,stick]) {
  const owns=e=>pointer?.id===e.pointerId && pointer.surface===surface;
  function aim(e) {
    if(!owns(e)) return;
    const rect=surface.getBoundingClientRect();
    const fraction=(e.clientX-rect.left)/rect.width;
    if(surface===arena) { setStick(0); pointerX=360*fraction; }
    else setStick(fraction<.42?-1:fraction>.58?1:0);
  }
  surface.addEventListener('pointerdown',e=>{
    if(pointer || e.button!==0 || game?.rt.mode!=='RUNNING') return;
    surface.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,surface};
    aim(e);
  });
  surface.addEventListener('pointermove',aim);
  for(const kind of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(kind,e=>{
    if(owns(e)) releaseMove();
  });
}
matchMedia('(orientation:landscape)').addEventListener('change',resetInput);
dialog.addEventListener('cancel',e=>{
  if(!game) return;
  e.preventDefault(); if(game.rt.mode==='PAUSED') toggle();
});
window.addEventListener('keydown',e=>{
  if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  const k=e.key.toLowerCase();
  if(k==='m') { e.preventDefault(); toggleMasterAudio(); return; }
  if(k==='b') { e.preventDefault(); toggleBgm(); return; }
  if(!game) {
    if(!dialog.open && ['arrowleft','arrowright'].includes(k)) selectCrew((profile.crew+(k==='arrowleft'?3:1))%4);
    return;
  }
  if(['escape','p'].includes(k) && ['RUNNING','PAUSED'].includes(game.rt.mode)) { e.preventDefault(); toggle(); }
  else if(game.rt.mode==='RUNNING') {
    if(['a','d','arrowleft','arrowright'].includes(k)) { e.preventDefault(); held.add(k); syncKeyboard(); }
    if(k==='q'||k==='e') { e.preventDefault(); sprint(k==='q'?-1:1); }
    if(k===' ' || k==='4') { e.preventDefault(); launch(); }
  }
});
window.addEventListener('keyup',e=>{ if(held.delete(e.key.toLowerCase())) syncKeyboard(); });
function leave() { resetInput(); if(game?.rt.mode==='RUNNING') toggle(); }
window.addEventListener('blur',leave);
document.addEventListener('visibilitychange',()=>{ bgm.setHidden(document.hidden); if(document.hidden) leave(); });
window.addEventListener('pointerdown',()=>{ if(!isMuted() || !bgm.isMuted()) unlockAudio(); },{passive:true,capture:true});
$('help').onclick=guide; $('talents').onclick=talentPanel; $('shop').onclick=workshop; $('pause').onclick=toggle;
$('logbook').onclick=logbook;
for(const mode of ['campaign','trial']) $(`${mode}-tab`).onclick=()=>{
  profile.mode=mode; replay=null; persist(); stationView();
};
$('seed-mode').onclick=()=>{ replay=null; stationView(); $('start').focus({preventScroll:true}); };
$('start').onclick=()=>art?firstDeparture():location.reload();
$('detail').addEventListener('click',e=>{
  if(e.target.id==='sfx-toggle') toggleSfx();
  else if(e.target.id==='bgm-toggle') toggleBgm();
  else if(e.target.id==='bgm-next') cycleBgm();
  else if(playtest && e.target.id==='copy-frames') copyFrames();
});
if(playtest) {
  $('brand').hidden=true;$('pick-pass').hidden=false;
  $('pick-pass').onclick=()=>pickPass();
  document.title='曙光防线 · 两章试玩（不存档）';
}
stationView(); persist();
preload().then(images=>{
  art=images; ready=true; text('depart',`出发 · ${line().name}`); $('start').disabled=false;
  paintGuide();
  if(playtest) pickPass(true);
  requestAnimationFrame(frame);
}).catch(()=>{
  $('problem').hidden=false; text('problem','素材未能加载，请重新打开完整的离线包。');
  text('depart','重新加载'); $('start').disabled=false;
});

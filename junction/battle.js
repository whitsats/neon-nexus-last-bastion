import { createInitialRuntime } from './core/schema.js';
import { awardExperience, consumePendingLevelUp } from './core/level-up.js';
import { createRngStreams } from './core/rng.js';
import { ENEMIES, PLAYER_Y, LIMIT } from './mission.js';
import { CREWS, LINES, SHOTS, SKILLS } from './kit.js';
import { campaignRun, encounter, tax } from './campaign/encounters.js';
import { resetEffects, relayStep, signalStep, countVolley, launchStar, interrupt, decoys, aftershock, regenFactor, skillCost, quotaTime, protocolLock } from './campaign/effects.js';
import { mountParser, stagger, parseHit } from './campaign/bosses.js';
import { mountGate, attachWall, severWall, freezeWalls, pierceWall, gateHit, gateStep } from './campaign/gate.js';
import { rotDefense, marshKill } from './campaign/marsh.js';
import { DIVE_FRAME, dock, addNoise, repairStep, orbitStep, toolCast, freezePair, piercePair, sharedHit, linkStep, leavePair, measureBare } from './campaign/harbor.js';
import { mountHub, hubStep, hubHit, relayKill, reconnect } from './campaign/hub.js';
import { liftEntry, liftStep, mainframeHit, rateFactor, paidSkill, serviceStep, stopped, frostFactor, holdReward, bufferKill } from './campaign/spire.js';
import { inZone, movePilot, warnStatic, zoneStep } from './mobility.js';
import { aimTrain, onTrack, protect, shieldSource, EVOLUTIONS, evolveVolley, flyDrone } from './tactics.js';
import { crossfire, mineStep } from './crossfire.js';
import { plant, gardenStep, gardenKill, gardenerHit, inspectHit, seesThrough } from './campaign/garden.js';
import { labEntry, labStep, keeperHit } from './campaign/lab.js';
import { reefEntry, reefStep, shellHit, lordHit, recordContact } from './campaign/reef.js';
import { vaultEntry, vaultStep, clearBlocks, curatorHit } from './campaign/vault.js';
import { ringEntry, ringStep, ringHit, revealJudge, recordDirection } from './campaign/ring.js';
import {resetCore,coreEntry,coreStep,handOff,breakBattery,nexusHit} from './campaign/core.js';

export const STEP = 1/60;
const dec = t => t <= STEP + 1e-8 ? 0 : t - STEP;
const range = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const point = s => ({x:s.x,y:PLAYER_Y});
const rank = (s,id) => s.ranks[id] || 0;
const hasTalent = (s,id) => s.talents?.includes(id) || false;
const track = s => LINES[s.line];
const FREEZE = 2;
const CONTRACTS = [
  { id:'rush', name:'加急货运', note:'出怪间隔缩短 15%。密集阵型适合贯穿或跳弹。', bonus:2 },
  { id:'express', name:'急行突袭', note:'红旗预警缩短 0.6 秒，提前储备列车。', bonus:3 },
  { id:'blackout', name:'停电区间', note:'基础回能减半。提前蓄能，或靠回卷补给。', bonus:2 },
  { id:'armour', name:'装甲押运', note:'每四队的领头敌额外带 2 层甲。霜轨可直接破甲。', bonus:3 }
];
// Stable at the break. Inspecting an offer or rerolling a level must not
// advance the next wave's enemy placement or feed back into upgrade draws.
export function contract(s) {
  const rng=createRngStreams(s.rt.seed ^ Math.imul(s.rt.wave,0x43b0d7e5)).reward;
  return rng.pick(CONTRACTS);
}

// One projectile, one equipped skill and one general option per batch. Effect
// variants are additive; no card can require a weapon the player didn't bring.
const MODS = {
  rail: [['pierce','长轨','多穿 1 个目标，后续命中再加 12 伤害'], ['wide','宽轨','弹宽 +8，伤害 +5']],
  bounce: [['chain','接力','多弹 1 次，弹跳半径 +28'], ['surge','感应电弧','每次弹跳后追加 9 伤害']],
  fan: [['pellets','花火','多 1 发侧弹，并提高全弹伤害 2 点'],['slug','贴身齐射','近处命中多造成 12 伤害']],
  burst: [['nova','余震','星爆范围 +28，伤害 +18'],['drain','回流','星爆每击中一名真敌回 4 能量，上限 16']],
  guard: [['thorns','反冲','开幕时全屏造成 22 伤害'],['hold','长明','护幕多持续 0.7 秒，冷却减少 1 秒']],
  frost: [['shatter','碎冰','冰冻期间每次命中多造成 18 伤害'],['winter','霜降','延长冻结 0.6 秒，施放时全场 16 伤害']],
  rush: [['turbo','红线','超频时子弹伤害 +12'],['fuel','续燃','超频延长 1 秒，期间每秒多回 3 能量']],
  general: [['speed','加速机芯','基础射速 +20%'],['power','硬芯弹头','子弹伤害 +6'],['repair','随车维修','立即修复 30 点，每辆车首次命中真敌再修复 5 点'],['battery','蓄能飞轮','每秒回能 +1.5，立刻补充 25 能量'],['spark','转轨火花','每辆车首次命中真敌时全屏追加 26 伤害']]
};
export const modName = id => Object.values(MODS).flat().find(m=>m[0]===id)?.[1];
const modified = (s,key) => MODS[key].some(([id])=>rank(s,id)>0);
export const linkedSkills = s => modified(s,s.shot) ? s.skills.filter(id=>modified(s,id)) : [];
export function linkPreview(s,source) {
  if (source==='general' || modified(s,source)) return [];
  if (source===s.shot) return s.skills.filter(id=>modified(s,id));
  return modified(s,s.shot) ? [source] : [];
}
export function offers(s) {
  const batch = s.rt.offerId;
  if (s.rt.mode !== 'LEVEL_UP') return [];
  const {reward} = createRngStreams(s.rt.seed ^ Math.imul(batch,0x9e3779b1));
  // Offer IDs are the levels reached: the first two are 2 and 3.
  const groups = [[s.shot],s.campaign && batch<=3 ? [s.skills[batch-2]] : s.skills,['general']];
  return groups.map(group=>{
    const all = group.flatMap(k=>MODS[k].map(([id,name,hint])=>({id,name,hint,source:k})));
    const candidates = all.filter(m=>rank(s,m.id)<2);
    // Keep capped effects (e.g. cooldowns) from being offered past their limit.
    const pool = candidates.length ? candidates : all.filter(m=>!['hold','winter','fuel'].includes(m.id));
    const index = (reward.int(0,pool.length-1)+s.roll)%pool.length;
    const m = pool[index];
    return {...m, batch, roll:s.roll, level:rank(s,m.id)+1};
  });
}
export function reroll(s) {
  if (s.rt.mode !== 'LEVEL_UP' || s.tickets<=0) return false;
  s.roll++; s.tickets--;
  return true;
}
export function choose(s,offer) {
  if (!offer || !offers(s).some(m=>m.id===offer.id && m.batch===offer.batch && m.roll===offer.roll)) return false;
  s.rt = consumePendingLevelUp(s.rt,offer.batch).runtime;
  s.roll = 0;
  s.ranks[offer.id] = rank(s,offer.id)+1;
  if(!s.evolved && linkedSkills(s).length) {
    s.evolved=true;
    notify(s,`武器进化 · ${EVOLUTIONS[s.shot].name}`);
  }
  if (offer.id==='repair') heal(s,30);
  if (offer.id==='battery') energy(s,25);
  if(s.refit && s.rt.mode==='RUNNING') {
    s.rt.mode='WAVE_BREAK';
    nextWave(s);
  } else check(s);
  return true;
}

export function start(profile,seed,mission=null) {
  const campaign=mission?campaignRun(profile,mission):null;
  const {line,crew:crewIndex,shot,skills} = profile;
  const base=campaign?.practice==='base';
  const owned=base?[]:profile.owned;
  const talents=base?[]:[...(profile.talents?.[crewIndex] || [])];
  const rt=createInitialRuntime({seed});
  if(campaign) rt.hp=rt.maxHp=campaign.growth.hp;
  if (talents.includes('deep-reserve')) {
    rt.maxEnergy=115;
    rt.energy=115;
  }
  const s = {
    rt, rng:createRngStreams(seed), line, campaign, crew:CREWS[crewIndex], shot, skills:[...skills], talents,
    secondary:profile.secondary??null, primer:0, salvos:0, salvoFlash:0,
    cooldowns:{ [skills[0]]:0, [skills[1]]:0, protocol:0 }, guard:0, rush:0, frost:0, scan:0, mirror:0,
    ranks:{}, link:0, tickets:1+Number(owned.includes('reroll'))+Number(talents.includes('reset-archive')), roll:0,
    xpBank:0, lastPick:null, refit:false, pickLimit:campaign?2:[2,4,6][line],
    fuse:owned.includes('fuse'), charge:3, capacity:owned.includes('magnet')?5:6,
    enemies:[], bullets:[], fx:[], trains:[], x:180, reload:0, serial:0, kills:0, leaks:0,
    casts:0, protocolCasts:0, autoDelay:0, blocked:0, raidLeaks:0, leakLoss:0, launches:0, supportKills:0,
    evolved:false, untilPulse:0, pulses:0, broken:0,
    dashes:0, perfects:0, dashCooldown:0, lockLoss:0,
    cargo:0, risk:null, result:null, paid:false
  };
  beginWave(s);
  return s;
}
function beginWave(s) {
  s.elapsed = 0; s.sent = 0; s.raid = null; s.raidIndex = 0; s.protocols = 2;
  s.waveFrame=0; s.zones=[]; s.dash=null; s.perfectFlash=0;
  if (hasTalent(s,'reset-reroute')) s.protocols++;
  s.notice=null; s.lastAuto=null; s.echoReady=false; s.refit=false;
  s.enemies=[]; s.bullets=[]; s.trains=[]; s.fx=[]; s.traces=[]; s.mines=[];
  s.guard=s.frost=s.rush=s.scan=s.mirror=s.link=s.salvoFlash=0;
  s.nextPack=0; s.nextRaid=3;
  if(s.campaign) {
    resetEffects(s.campaign);
    resetCore(s);
    s.flanks=[];
    s.plan=encounter(s);
    deployGroup(s);
    if(s.campaign.noise) addNoise(s);
    const bait=s.campaign.preview?.bait;
    if(bait?.hp>0) s.enemies.push(bait);
    return;
  }
  // Draw the entire schedule before any combat action. Abilities never shift it.
  const rng=s.rng.combat, lanes=[52,116,180,244,308];
  const n=track(s).packs+(s.rt.wave-1)*2;
  let anchor;
  s.plan=Array.from({length:n},(_,i)=>{
    if(i%4===0) anchor=rng.pick(lanes);
    const x=s.line===1 ? rng.pick(i%2?[52,116]:[244,308]) : s.line===2 && i%4<3 ? anchor : rng.pick(lanes);
    const type= i%6===2 ? 'confabulator' : rng.pick(['injection-leech','parse-mite','parse-mite']);
    const escort = s.line===2 && i%4!==3 ? x : s.line===1 && i%3===0 ? 180 : null;
    return { x,type,escort, decoy: x===180?rng.pick([52,308]):360-x };
  });
  s.flanks=Array.from({length:track(s).raids[s.rt.wave-1]},()=>rng.pick([52,308]));
  deploy(s);
}
function deployGroup(s) {
  do { deploy(s); } while(!s.nextPack && s.sent<s.plan.length);
}
function deploy(s) {
  const pack=s.plan[s.sent++];
  const {x,type,decoy,escort}=pack;
  const def=ENEMIES[type];
  if(s.campaign) {
    const hp=def.hp+pack.bonusHp;
    const e={id:++s.serial,type,x,y:pack.y,hp,maxHp:hp,speed:def.speed*pack.pace,
      marked:pack.mark,slot:pack.slot,signal:pack.mark?1.9:0};
    if(pack.buried) { e.buried=true; e.tell=60; }
    if(pack.swapped) notify(s,`尾队换序 · 先看${x<180?'左':'右'}轨`);
    if(pack.tank) { e.plates=s.frost?0:1; e.tank=true; e.radius=26; }
    if(pack.spider) { e.spider=true; e.jump=72; e.bridgeX=360-x; }
    if(pack.sac) { e.sac=true; e.drift=0; e.bank=x; e.x=180; }
    if(pack.pin) { e.pin=168; e.returnX=360-x; }
    if(pack.pin && s.campaign.afterglow) s.campaign.relayFrom=s.x;
    if(pack.boss) {
      if(s.campaign.gate) mountGate(s,e);
      else if(s.campaign.parser) mountParser(s,e);
      else if(s.campaign.hub) mountHub(s,e);
    }
    if(pack.wall || pack.splice) attachWall(s,e,pack);
    if(s.campaign.level.zoneNumber===3 || pack.role==='drone') dock(s,e,pack.role);
    if(s.campaign.level.zoneNumber===4) liftEntry(s,e,pack);
    s.enemies.push(e);
    if(s.campaign.consensus) coreEntry(s,e,pack);
    else if(s.campaign.garden) plant(s,e,pack);
    else if(s.campaign.lab) labEntry(s,e,pack);
    else if(s.campaign.reef) reefEntry(s,e,pack);
    else if(s.campaign.vault) vaultEntry(s,e,pack);
    else if(s.campaign.ring) ringEntry(s,e,pack);
    else if(type==='confabulator' || (s.campaign.audit && s.rt.wave>=3 && e.marked)) decoys(s,e);
    // The last drone is deployed by the hub transition, not the wave clock.
    s.nextPack=['relay','reserve'].includes(s.plan[s.sent]?.role)?Infinity:pack.gap;
    if(pack.escort) {
      // Deploy together: an intervening upgrade cannot orphan a shield.
      deploy(s);
      protect(s.enemies.at(-1),e);
    }
    return;
  }
  const hp=def.hp+ [0,13,38][s.line] + (s.rt.wave-1)*4;
  const e={id:++s.serial,type,x,y:32,hp,maxHp:hp,speed:def.speed*(56+s.line*13+(s.rt.wave-1)*4)};
  s.enemies.push(e);
  if (escort!==null) {
    const escortHp=s.line===2?48:32;
    s.enemies.push({...e,id:++s.serial,x:escort,y:-14,type:'parse-mite',hp:escortHp,maxHp:escortHp});
  }
  if (type==='confabulator') s.enemies.push({...e,x:decoy,id:++s.serial,hp:1,maxHp:1,fake:true});
  // Split volleys knock off a plate per pellet; frost strips all plates.
  // Attach after copying the escort so only the lead unit wears armour.
  if (s.sent%4===1) e.plates=(s.line===2?4:0)+(s.risk?.id==='armour'?2:0);
  s.nextPack = track(s).gap*(s.risk?.id==='rush' ? .85 : 1);
}
function heal(s,v) { s.rt.hp=Math.min(s.rt.maxHp,s.rt.hp+v); }
function energy(s,v) { s.rt.energy=Math.min(s.rt.maxEnergy,s.rt.energy+v); }
function fx(s,kind,x,y,text='',radius=0) {
  if (s.fx.length>=32) s.fx.shift();
  s.fx.push({kind,x,y,text,radius,life:.55,drift:s.rng.presentation.int(-6,6)});
}
function notify(s,text) { s.notice={text,life:1.25}; }
function hurt(s,amount,zone=null) {
  if (s.guard>0) return;
  if (!zone && s.fuse) { s.fuse=false; fx(s,'ok',180,365,'紧急制动 · 免伤'); return; }
  if(zone?.electric) s.campaign.staticLoss+=amount;
  else if(zone?.ambush) s.campaign.ambushLoss+=amount;
  else if(zone?.shock) s.campaign.shockLoss+=amount;
  else if(zone?.toolEcho) s.campaign.echoLoss+=amount;
  else if(zone?.gaps) s.campaign.ringLoss+=amount;
  else if(zone?.surge) s.campaign.surgeLoss+=amount;
  else if(zone?.anchor) s.campaign.anchorLoss+=amount;
  else if(zone?.arcShot) s.campaign.arcLoss+=amount;
  else if(zone?.refract) s.campaign.prismLoss+=amount;
  else if(zone?.wake) s.campaign.wakeLoss+=amount;
  else if(zone?.crash) s.campaign.crashLoss+=amount;
  else if(zone?.press) s.campaign.pressLoss+=amount;
  else if(zone?.copyShot) s.campaign.copyLoss+=amount;
  else if(zone?.verdict) s.campaign.verdictLoss+=amount;
  else if(zone?.isolation) s.campaign.isolationLoss+=amount;
  else if(zone?.pulse) s.campaign.pulseLoss+=amount;
  else if(zone?.cannon) s.campaign.cannonLoss+=amount;
  else if(zone?.pollen) s.campaign.pollenLoss+=amount;
  else if(zone) s.lockLoss+=amount;
  else s.leakLoss+=amount;
  s.rt.hp=Math.max(0,s.rt.hp-amount);
  fx(s,'hurt',s.x,390,`${zone?.name??'漏防'} −${amount}`);
  if (!s.rt.hp) { s.result='defeat'; s.rt.mode='RUN_OVER'; }
}
function charge(s) { s.charge=Math.min(s.capacity,s.charge+1); }
function damage(s,e,amount,kind='normal',tag=kind==='normal' || kind==='bore'?'gun':kind==='burst'?'skill':kind) {
  if (e.hp<=0 || (e.buried && kind!=='star' && kind!=='train')) return;
  if(stopped(s,e)) {
    if(kind==='star') s.campaign.absorbed++;
    return;
  }
  if((kind==='normal' || kind==='star') && shieldSource(s,e)) {
    if(kind==='star') s.campaign.absorbed++;
    fx(s,'shield',e.x,e.y-18,'护盾'); return;
  }
  if(s.campaign?.rot) e.touched=true;
  if (e.plates && !s.frost) {
    e.plates--;
    fx(s,'ok',e.x,e.y-20,e.plates?`甲 ${e.plates}`:'破甲');
    return;
  }
  amount+=s.frost>0?18*rank(s,'shatter'):0;
  if(e.rot) amount*=1-rotDefense(e);
  // Old bosses own their half-health gates. Include the stamp in their
  // damage input, never append it after a phase has clipped the hit.
  if(s.campaign?.ring || s.campaign?.shiftStamp || e.hunter) amount=ringHit(s,e,amount,tag,fx);
  if(e.gate || e.splice) amount=gateHit(s,e,amount,kind);
  if(s.campaign?.pair) amount=sharedHit(s,e,amount,kind);
  if(e.hub) amount=hubHit(s,e,amount,kind,deploy);
  if(e.mainframe) amount=mainframeHit(s,e,amount,kind,quotaTime(s)>0,deploy);
  if(e.gardener) amount=gardenerHit(s,e,amount,kind);
  if(e.keeper) amount=keeperHit(s,e,amount,deploy);
  if(e.lord) amount=lordHit(s,e,amount);
  if(e.curator) amount=curatorHit(s,e,amount,kind);
  if(e.nexus) amount=nexusHit(s,e,amount,kind,tag);
  if(e.boss && s.campaign.parser) amount=parseHit(s,e,amount);
  else e.hp-=amount;
  fx(s,'hit',e.x,e.y-16,e.noise?'杂讯':e.fragment?'碎片':e.fake?'分身':`${Math.round(amount)}`);
  if(e.hp>0) return;
  if(e.reflection) revealJudge(s,e);
  if(e.fake) return;
  if(e.tower) {breakBattery(s,e);fx(s,'ok',e.x,e.y+24,'电池击破 · 射线解除');}
  if(s.campaign?.garden || s.campaign?.ring) gardenKill(s,e,fx);
  if(e.crow || e.hunter) fx(s,'ok',e.x,e.y+24,e.crow?'鸦翼折断':e.judge?'裁判退场':'猎手击破');
  if(e.wall) severWall(s,e);
  if(s.campaign?.pair) leavePair(s,e);
  if(e.relay) relayKill(s,e,kind);
  else if(e.bee) {
    if(e.beam) { s.campaign.returns++;dispatch(s,e.returnX,false,true); }
    fx(s,'ok',e.x,e.y+22,e.beam?'截蜂 · 回冲':'补链蜂击破');
  } else if(e.orbit!==undefined) fx(s,'ok',e.x,e.y+22,e.orbit<DIVE_FRAME?'截停绕行':'拦下直冲');
  if(e.type==='dependency-brute') fx(s,'ok',e.x,e.y+24,e.hub?'枢纽停转':'重构体击破');
  if(e.buried) interrupt(s,e);
  if(s.campaign?.sacs) marshKill(s,e,fx);
  if(e.spider) {
    if(e.jump) s.campaign.stopped++;
    fx(s,'ok',e.x,e.y+20,e.jump?'截断桥索':'渡桥蛛击破');
  }
  if(e.tank) fx(s,'ok',e.x,e.y+22,'蚀兽击破');
  if(e.prism) {
    s.zones=s.zones.filter(z=>z.source!==e);fx(s,'ok',e.x,e.y+24,'截断折光');
  } else if(e.eel) {
    if(e.sail) s.campaign.tails++;
    fx(s,'ok',e.x,e.y+24,e.sail?'截断尾灯':'回港鳗击破');
  } else if(e.crab) {
    if(e.openBack || kind==='train') {s.campaign.returns++;dispatch(s,e.returnX,false,true);}
    fx(s,'ok',e.x,e.y+24,e.openBack || kind==='train'?'金闸回冲':'缓存蟹击破');
  } else if(e.type==='quota-wraith') fx(s,'ok',e.x,e.y+24,e.mainframe?'主机停转':'配额解除');
  else if(e.type==='service-ghost') fx(s,'ok',e.x,e.y+24,e.lord?'礁主退潮':e.keeper?'守门人退场':e.escort?'护卫击破':e.warp?'截断换轨':'幽影击破');
  if(e.smith) fx(s,'ok',e.x,e.y+24,e.pin?'截停换列':'错位匠击破');
  if(e.pin && (!e.smith || s.campaign.heap)) {
    s.campaign.returns++;
    dispatch(s,e.returnX,false,true);
    fx(s,'ok',e.x,e.y+18,'拆钉 · 回车');
  }
  if(s.campaign?.electric && e.marked) warnStatic(s,e.x);
  if(s.campaign?.audit && e.marked) aftershock(s);
  if(kind==='train') s.supportKills++;
  if(e.beacon) { s.broken++; fx(s,'ok',e.x,e.y+20,'盾源击破'); }
  s.kills++;
  if(s.campaign?.buffer) bufferKill(s);
  if(s.campaign?.latency) holdReward(s,kind==='train');
  else {
    if(kind!=='train') charge(s);
    s.xpBank+=2;
  }
}
function area(s,amount,radius=Infinity,kind='normal',tag) {
  let count=0;
  for(const e of s.enemies) if(e.hp>0 && range(point(s),e)<=radius) {
    damage(s,e,amount,kind,tag);
    if (!e.fake && !stopped(s,e)) count++;
  }
  return count;
}
function dispatch(s,x,paid=false,rescue=false) {
  if(s.campaign?.vault) clearBlocks(s,x,83,'train');
  s.trains.push({x,y:414,hit:[],kills:0,paid,rescue,connected:false});
  if(!rescue) s.launches++;
}
function connect(s,t) {
  // Delay perks until the first real collision. A refunded miss must not
  // grant free repairs or a screen-wide attack, even if a decoy was hit.
  t.connected=true;
  heal(s,5*rank(s,'repair'));
  if (rank(s,'spark')) area(s,26*rank(s,'spark'),Infinity,'train');
}
function finishTrain(s,t) {
  if(t.paid && !t.connected) {
    s.charge=s.capacity;
    notify(s,'列车未命中 · 蓄力已返还');
  }
}
// The raid clock never depends on a launch, a kill or a frozen enemy.
function raidStep(s) {
  if(!s.raid && s.raidIndex<s.flanks.length && s.elapsed>=s.nextRaid) {
    const {opening,lanes,warning}=track(s).raid;
    const formation=s.rt.wave===1 && opening ? opening : lanes;
    const rail=s.flanks[s.raidIndex++];
    s.raid={lanes:formation.filter(x=>Math.abs(x-rail)<84),
      follow:formation.filter(x=>Math.abs(x-rail)>=84),left:warning-(s.risk?.id==='express' ? .6 : 0)};
    s.nextRaid=s.elapsed+(s.line===2?7.2:8);
    return;
  }
  const r=s.raid;
  if(!r) return;
  r.left=dec(r.left);
  if(r.left || s.enemies.length+r.lanes.length>LIMIT) return;
  const {speed,hp,gap}=track(s).raid;
  const group=r.lanes.map(x=>({id:++s.serial,type:'injection-leech',x,y:42,hp,maxHp:hp,speed,raider:true}));
  if(!r.follow && group.length===3) {
    const source=group.find(e=>e.x===180), escort=group.find(e=>Math.abs(e.x-180)===128);
    source.hp=source.maxHp=34;
    escort.y=85;
    protect(source,escort);
  }
  s.enemies.push(...group);
  s.raid=r.follow ? {lanes:r.follow,left:gap} : null;
}

export const burstRadius=s=>195+28*rank(s,'nova');
export const inBurst=(s,e)=>!e.fake && e.hp>0 && range(e,point(s))<=burstRadius(s);
export const guardDuration=s=>1.6+.7*rank(s,'hold');
export function action(s,id) {
  if(id==='support') {
    const aim=aimTrain(s);
    return {...aim,name:'列车',cue:aim.reason?'':`发车 ×${aim.targets}`,left:s.capacity-s.charge,cd:s.capacity};
  }
  const protocol=id==='protocol';
  if (!protocol && !s.skills.includes(id)) return null;
  const info=protocol ? {name:s.crew.skill,cost:20,cd:12+(s.campaign?.protocolDelay?protocolLock:0)} :
    {...SKILLS[id],cost:skillCost(s,SKILLS[id].cost)};
  const talentCd=id==='burst' && hasTalent(s,'star-calibration') ? .8 : 0;
  const taxed=s.campaign?.penalty?.id===id;
  const cd=Math.max(.2,info.cd-(id==='guard'?rank(s,'hold'):0)-talentCd)*(taxed?1+tax.amount:1)*(protocol?1:rateFactor(s));
  const left=s.cooldowns[id];
  const targets=id==='burst'?s.enemies.filter(e=>inBurst(s,e)).length:0;
  const empty=id==='burst' && !targets;
  const prime=empty && linkedSkills(s).includes(id);
  const reason=protocol && !s.protocols ? '已用完' : left>0 ? `${Math.ceil(left)} 秒` : s.rt.energy<info.cost ? '缺能量' :
    protocol && s.crew.effect==='switch' && !aimTrain(s).targets ? '移向敌群' :
    empty && !prime ? '等待入圈' : '';
  let cue='';
  if(!reason) {
    if(id==='burst' && targets) cue=`入圈 ×${targets}`;
    if(id==='guard') {
      const cover=guardDuration(s)-s.frost-.05;
      const danger=s.zones.find(z=>!z.evade && z.frames*STEP<guardDuration(s) && inZone(s,z));
      if(danger) cue=danger.ambush?'挡下伏击':danger.electric?'挡下静电':danger.toolEcho?'挡下回响':'挡锁定弹';
      else if(s.enemies.some(e=>!e.fake && e.y>330 && e.y+cover*e.speed>=411)) cue='拦住漏怪';
    }
    if(id==='frost') {
      const plates=s.enemies.filter(e=>e.plates || e.rot).length;
      if(plates) cue=`破甲 ×${plates}`;
      else if(s.enemies.some(e=>e.relay && e.beam)) cue='冻结重连';
      else if(s.campaign?.pair) cue=s.campaign.pair.front.anchor?'冻结双锚':'拉开断链';
      else if(s.enemies.some(e=>shieldSource(s,e))) cue='冻结断盾';
      else if(s.enemies.some(e=>e.raider)) cue='冻住突袭';
    }
    if(id==='rush' && s.enemies.filter(e=>!e.fake).length>=3) cue='加速清场';
    if(protocol) {
      if(s.crew.effect==='switch') cue='额外派车';
      if(s.crew.effect==='reset' && s.skills.every(k=>s.cooldowns[k]>1)) cue='重置双技';
      if(s.crew.effect==='scan' && s.enemies.some(e=>e.fake)) cue='识破分身';
    }
  }
  return {...info,cd,left,reason,prime,cue:taxed?'冷却 +20%':cue};
}
function applySkill(s,id,mirrored=false) {
  const duration=linkedSkills(s).includes(id)?4:2;
  if(duration===4) s.untilPulse=0;
  s.link=Math.max(s.link,duration);
  let outcome;
  switch(id) {
    case 'burst': {
      const r=burstRadius(s);
      const cleared=s.campaign?.vault?clearBlocks(s,s.x,r,'burst'):0;
      const hits=area(s,62+18*rank(s,'nova')+(mirrored && hasTalent(s,'dual-resonance')?22:0),r,'burst');
      if(!hits && s.campaign?.outage) s.campaign.emptyBursts++;
      energy(s,Math.min(16,4*rank(s,'drain')*hits));
      fx(s,'burst',s.x,PLAYER_Y,'',r);
      outcome=cleared?`清除 ${cleared} 页`:hits?`命中 ${hits}`:'预热';
      break;
    }
    case 'guard':
      s.guard=guardDuration(s);
      outcome=`无伤 ${s.guard.toFixed(1)} 秒`;
      if (rank(s,'thorns')) area(s,22*rank(s,'thorns'),Infinity,'normal','skill');
      break;
    case 'frost':
      s.frost=(FREEZE+.6*rank(s,'winter'))*frostFactor(s);
      if(s.campaign?.gate) freezeWalls(s);
      if(s.campaign?.pair) freezePair(s);
      outcome=`冻结 ${s.enemies.filter(e=>!e.fake && !e.boss).length} 敌`;
      for (const e of s.enemies) {
        e.plates=0; e.rot=0;
        if(e.boss && s.campaign.parser) stagger(s,e,1);
        if(e.keeper && s.enemies.some(t=>t.escort && t.hp>0)) e.chilled=true;
      }
      if (rank(s,'winter')) area(s,16*rank(s,'winter'),Infinity,'normal','skill');
      break;
    case 'rush':
      s.rush=3.5+rank(s,'fuel'); s.reload=0;
      outcome='双倍射速';
      break;
  }
  notify(s,`${mirrored?'镜像':'自动'}${SKILLS[id].name} · ${outcome} / ${SHOTS[s.shot].link} ${+s.link.toFixed(1)}s`);
}
export function cast(s,id) {
  if(!resolveCast(s,id)) return false;
  check(s);
  return true;
}
// Inside tick finish the whole combat frame before checking the wave boundary.
function resolveCast(s,id) {
  if(s.rt.mode!=='RUNNING') return false;
  const info=action(s,id);
  if(!info || info.reason) return false;
  if(id==='support') {
    s.charge=0;
    dispatch(s,info.x,true);
    notify(s,`支援发车 · 覆盖 ${info.targets} 敌`);
    return true;
  }
  s.rt.energy-=info.cost;
  s.cooldowns[id]=info.cd;
  const toolEffect=s.campaign?.toolLoop && toolCast(s,id);
  if(id!=='protocol') {
    if(s.campaign) paidSkill(s,info.cost-SKILLS[id].cost);
    if(s.campaign?.audit) {
      if(s.campaign.lastSkill===id) aftershock(s);
      s.campaign.lastSkill=id;
    }
    s.casts++; applySkill(s,id);
    if(s.campaign?.relayStamp) handOff(s,id);
  }
  else {
    s.protocols--; s.protocolCasts++;
    let outcome;
    switch(s.crew.effect) {
      case 'mirror': s.mirror=hasTalent(s,'echo-delay')?.8:1.2; outcome=`${s.mirror.toFixed(1)} 秒后备好${SKILLS[s.skills[0]].name}`; break;
      case 'scan': s.scan=hasTalent(s,'deep-scan')?8:6; outcome=`全场索敌 · 伤害 +${hasTalent(s,'true-lock')?65:50}%`; break;
      case 'switch': {
        const {x}=aimTrain(s), distance=hasTalent(s,'switch-calibration')?140:100;
        for(const e of s.enemies) if(!e.boss && onTrack(x,e)) e.y=Math.min(e.y,Math.max(24,e.y-distance));
        outcome=`额外派车 · 震退 ${distance}`;
        for(const e of s.enemies) {
          if(e.fakeEnd) e.hp=0;
          if(e.reflection && e.hp>0) revealJudge(s,e);
        }
        s.enemies=s.enemies.filter(e=>!e.fake);
        dispatch(s,x);
        if(hasTalent(s,'switch-buffer')) s.guard=Math.max(s.guard,1.2);
        if(hasTalent(s,'switch-impact')) area(s,26,Infinity,'normal','train');
        break;
      }
      case 'reset':
        for(const key of s.skills) s.cooldowns[key]=0;
        const refund=35+(hasTalent(s,'reset-charge')?15:0);
        outcome=`技能冷却清零 · 回能 ${Math.floor(Math.min(refund,s.rt.maxEnergy-s.rt.energy))}`;
        energy(s,refund); break;
    }
    notify(s,`自动${s.crew.skill} · ${outcome}`);
  }
  if(toolEffect) notify(s,toolEffect);
  s.lastAuto={id,life:1.2};
  s.autoDelay=36;
  return true;
}

// A protocol never spends the pilot's charged train. Predict only from the
// visible field, not future packs, player inputs or any of the RNG streams.
function wantsProtocol(s,live,marked,leak) {
  if(!s.protocols || s.cooldowns.protocol || !live.length) return false;
  switch(s.crew.effect) {
    case 'mirror': {
      const id=s.skills[0], delay=hasTalent(s,'echo-delay')?.8:1.2;
      if(s.mirror || s.echoReady || s.cooldowns[id]<=delay) return false;
      if(id==='burst') return live.some(e=>{
        const y=e.y+e.speed*Math.max(0,delay-s.frost);
        return y<411 && inBurst(s,{...e,y});
      });
      return s[id]<=delay && (live.length>=2 || leak);
    }
    case 'scan':
      // Aim down one of the contested lanes; a decoy on the other side
      // of the board must not keep a stationary centre pilot scanning.
      return !s.scan && (s.enemies.some(e=>e.fake && e.hp>0 && Math.abs(e.x-s.x)<=48) ||
        live.some(e=>Math.abs(e.x-s.x)<=48 && (e.mimic || e.type==='confabulator' || live.some(t=>Math.abs(e.x-t.x)>=192 && t.y>130))));
    case 'switch': {
      if(s.trains.length || (hasTalent(s,'switch-buffer') && s.zones.length)) return false;
      const {targets,x}=aimTrain(s);
      return targets>=2 || marked.some(e=>onTrack(x,e));
    }
    case 'reset': return s.skills.every(id=>s.cooldowns[id]>1);
  }
}
function autoStep(s) {
  if(s.lastAuto && !(s.lastAuto.life=dec(s.lastAuto.life))) s.lastAuto=null;
  if(s.mirror && !(s.mirror=dec(s.mirror))) s.echoReady=true;
  if(s.autoDelay && --s.autoDelay) return;
  const live=s.enemies.filter(e=>!e.fake && !e.buried && e.hp>0 && !stopped(s,e));
  const leak=!s.frost && live.some(e=>e.y+e.speed*.22>=411 &&
    (Math.abs(e.x-s.x)<=lockWidth(s) || s.rt.hp<=20));
  const circle=s.zones.some(z=>!z.evade && inZone(s,z));
  // Leave all 15 gold frames to the player. Only rescue a stranded pilot
  // from a circle at critical health when a dash cannot recharge in time.
  const rescue=s.rt.hp<=20 && s.zones.some(z=>!z.evade && z.frames<=3 && s.dashCooldown>=z.frames && inZone(s,z));
  const parry=s.zones.some(z=>(z.cannon || z.crash || z.source?.keeper) && z.frames<=18 && !z.evade && inZone(s,z));
  const cover=!s.guard && (parry || rescue || (leak && !s.fuse && (!circle || s.dashCooldown)));
  // Steering picks the trigger target, not the blast footprint. A pilot
  // parked in the centre cannot detonate both outer lanes unattended.
  const near=live.filter(e=>inBurst(s,e) && Math.abs(e.x-s.x)<=lockWidth(s));
  const reach=live.some(e=>Math.abs(e.x-s.x)<=145);
  const first=s.skills[0];
  // An echo whose target disappeared waits for a valid one, never into
  // another wave. It doesn't pay again or start another skill cooldown.
  if(s.echoReady && (first==='guard'?cover:first==='burst'?near.length:
    first==='rush'?reach && !s.rush:live.length && !s.frost)) {
    applySkill(s,first,true);
    s.echoReady=false; s.lastAuto={id:'protocol',life:1.2}; s.autoDelay=36;
    return;
  }
  if(cover && resolveCast(s,'guard')) return;
  if(!s.frost && (s.zones.some(z=>z.ambush && !z.evade) || live.some(e=>e.escort || e.giant || (e.boss && e.state==='pulse'))) && resolveCast(s,'frost')) return;
  if(s.campaign?.vault && s.campaign.blocks.some(b=>Math.abs(b.x-s.x)<32) && resolveCast(s,'burst')) return;
  if(!live.length) return;
  const marked=live.filter(e=>e.plates || e.rot || shieldSource(s,e));
  if(!s.frost && (marked.length || s.campaign?.pair || live.some(e=>e.relay && e.beam)) && resolveCast(s,'frost')) return;
  if((near.length>=2 || near.some(e=>e.y>=330 || e.lord || e.root || e.judge || e.nexus || shieldSource(s,e) || (e.mainframe && s.zones.some(z=>z.cannon)))) && resolveCast(s,'burst')) return;
  if(wantsProtocol(s,live,marked,leak) && resolveCast(s,'protocol')) return;
  if(!s.frost && (live.length>=4 || live.filter(e=>e.raider).length>=2) && resolveCast(s,'frost')) return;
  if(!s.rush && reach && (live.length>=2 || live.some(e=>e.raider || e.y>=300))) resolveCast(s,'rush');
}

// Auto-aim chooses only the initial velocity. A round may miss, pass through,
// or change heading on impact. A single round never hits the same body twice.
export const lockWidth=s=>s.scan?360:(s.rush || s.campaign?.litUntil)?145:84;
export const shotCount=s=>3+rank(s,{rail:'pierce',bounce:'chain',fan:'pellets'}[s.shot]);
export function aimTarget(s) {
  const width=lockWidth(s);
  const barrier=s.campaign?.barrier;
  if(barrier && Math.abs(s.x-barrier.x)<=34) {
    const e=barrier.source;
    return e.hp>0 && !stopped(s,e) && Math.abs(s.x-e.x)<=width?e:null;
  }
  if(s.campaign?.tracking) return s.enemies.filter(e=>!e.buried && !e.unfold && !e.fake && e.hp>0 && !stopped(s,e)).sort((a,b)=>b.y-a.y)[0];
  return s.enemies.filter(e=>!e.buried && !e.unfold && e.hp>0 && !stopped(s,e) && (!e.fake || !seesThrough(s)) && Math.abs(e.x-s.x)<=width)
    .sort((a,b)=>s.campaign?.lowest?a.hp-b.hp || b.y-a.y:b.y-a.y)[0];
}
function fire(s) {
  if(s.reload>0) return;
  const target=aimTarget(s);
  if(!target) return;
  if(s.campaign) {
    s.campaign.shots++;
    if(s.campaign.ring || s.campaign.arbiter) recordDirection(s,target);
    if(s.campaign.slipUntil>s.waveFrame) s.campaign.slipShots++;
  }
  const shot=SHOTS[s.shot];
  const a=Math.atan2(target.y-PLAYER_Y,target.x-s.x);
  const amount=(shot.damage+rank(s,'power')*6+rank(s,'wide')*5+2*rank(s,'pellets')+(s.rush?rank(s,'turbo')*12:0))*(s.scan?(hasTalent(s,'true-lock')?1.65:1.5):1);
  const count=s.shot==='fan'?shotCount(s):1;
  const volley=s.campaign || s.secondary?{counted:false,primed:false}:null;
  if(s.campaign?.tracking) {
    volley.seek=target.id;s.campaign.tracking--;s.campaign.waitShots++;
  }
  for(let i=0;i<count;i++) {
    const angle=a+(i-(count-1)/2)*.16;
    s.bullets.push({x:s.x,y:PLAYER_Y,vx:Math.cos(angle)*760,vy:Math.sin(angle)*760,
      amount,volley,hit:[],life:1.6,scan:!!s.scan,linked:s.link>0,origin:s.x,fromX:s.x,fromY:PLAYER_Y});
  }
  evolveVolley(s,target,amount,damage,fx);
  s.reload=shot.cd/(1+.2*rank(s,'speed'))/(s.rush?2:1);
}
// Record segments at actual corners and impacts, not predicted target positions.
// This cosmetic history is bounded and never consumes a combat RNG draw.
function trace(s,b,corner=false) {
  if(s.traces.length>=48) s.traces.shift();
  const {fromX,fromY,x,y,fork,turned,linked}=b;
  s.traces.push({fromX,fromY,x,y,fork,turned,linked,corner,life:.3});
  b.fromX=x; b.fromY=y;
}
function redirect(b,e) {
  const a=Math.atan2(e.y-b.y,e.x-b.x);
  b.vx=Math.cos(a)*760; b.vy=Math.sin(a)*760;
}
function onLinkedHit(s,b,spawned) {
  const others=s.enemies.filter(t=>!t.fake && !t.buried && t.hp>0 && !b.hit.includes(t.id));
  if(!others.length) return;
  if(s.shot==='rail') {
    const next=others.sort((a,c)=>range(a,b)-range(c,b))[0];
    const fork={...b,fromX:b.x,fromY:b.y,amount:b.amount*.7,hit:[...b.hit],fork:true,linked:false};
    redirect(fork,next);
    spawned.push(fork);
  } else if(s.shot==='bounce') {
    const far=others.sort((a,c)=>Math.abs(c.x-b.x)-Math.abs(a.x-b.x))[0];
    fx(s,'arc',b.x,b.y);
    Object.assign(s.fx.at(-1),{endX:far.x,endY:far.y});
    damage(s,far,b.amount*.8,'normal','skill');
  }
}
function fly(s,b,spawned) {
  if(b.drone) return flyDrone(s,b,STEP,damage);
  if(b.volley?.seek && !b.hit.length && !b.fork) {
    const target=s.enemies.find(e=>e.id===b.volley.seek && !e.fake && e.hp>0 && !stopped(s,e) && !e.buried && !e.unfold);
    if(target) redirect(b,target);
  }
  b.x+=b.vx*STEP; b.y+=b.vy*STEP; b.life=dec(b.life);
  if (!b.life || b.x<0 || b.x>360 || b.y<0 || b.y>480) return false;
  const canHit=e=>e.hp>0 && !e.buried && !e.unfold && !stopped(s,e) && !(e.fake && (b.scan || s.campaign?.seeUntil>s.waveFrame)) && !b.hit.includes(e.id);
  if (b.linked && s.shot==='fan' && !b.turned && b.life<=1.44) {
    const next=s.enemies.filter(canHit).sort((a,c)=>range(a,b)-range(c,b))[0];
    if(next) { trace(s,b,true); b.turned=true; redirect(b,next); }
  }
  for (const e of s.enemies) {
    if(!canHit(e) || range(b,e)>(e.radius??20)+8*rank(s,'wide')) continue;
    b.hit.push(e.id);
    const close=range({x:b.origin,y:PLAYER_Y},e)<150;
    if(s.campaign && !b.fork && !shieldSource(s,e)) {
      if(s.campaign.service && !e.fake) recordContact(s,b);
      inspectHit(s,e,b);
      if(e.wall && s.shot==='rail') b.wallId=e.id;
      if(s.campaign.pair && s.shot==='rail') piercePair(s,b,e);
      if(e.boss && s.campaign.parser && !b.volley.staggered) {
        b.volley.staggered=true;
        stagger(s,e,1);
      }
      countVolley(s.campaign,b,e);
    }
    if(s.secondary && !b.fork) crossfire(s,b.volley,e,damage,fx);
    const bore=e.gate && e.phase===1 && b.wallId && !b.fork;
    if(bore) pierceWall(s,b);
    const power=b.amount+(close?12*rank(s,'slug'):0);
    damage(s,e,e.crab?shellHit(s,e,b.origin,power):power,bore?'bore':'normal',b.linked || b.fork?'skill':'gun');
    if(s.shot==='fan' || b.fork) return false;
    if(b.linked && b.hit.length===1) onLinkedHit(s,b,spawned);
    if(s.shot==='rail') {
      if(b.hit.length>=shotCount(s)) return false;
      b.amount+=12*rank(s,'pierce');
    } else {
      if(b.hit.length>=shotCount(s)) return false;
      const next=s.enemies.filter(canHit).sort((a,c)=>range(a,b)-range(c,b))[0];
      if(!next || range(next,b)>205+28*rank(s,'chain')) return false;
      trace(s,b,true);
      redirect(b,next);
      b.amount+=9*rank(s,'surge');
      break;
    }
  }
  return true;
}
// Store XP, not pending dialogs. Only hand Phase 0 one threshold after the
// full hit batch. Its queue, deterministic batch IDs and stale checks stand.
export const upgradeProgress=s=>s.rt.level>s.pickLimit?1:Math.min(1,(s.rt.xp+s.xpBank)/s.rt.xpToNext);
function tryOffer(s,refit=false) {
  const r=s.rt, need=r.xpToNext-r.xp;
  if(r.level>s.pickLimit || s.xpBank<need) return false;
  if(s.lastPick!==null && r.time-s.lastPick+1e-8<(s.campaign?4.5:10)) return false;
  if(!refit) {
    if(s.dash || s.zones.length || s.raid || s.elapsed+1e-8<2.5) return false;
    if(s.campaign) {
      // Short teaching waves can combine repair and upgrade. A delayed
      // second pick may still land in combat, never on the victory screen.
      if(s.campaign.level.victory.waves===4 || s.campaign.level.zoneNumber>=2) return false;
      if(r.wave<s.campaign.level.victory.waves && (s.campaign.ambush || s.elapsed<7)) return false;
      if(s.sent===s.plan.length) return false;
    } else {
      if(r.time+1e-8<7) return false;
      // Keep a safe distance from the separate cargo decision, even on rush.
      const gap=track(s).gap*(s.risk?.id==='rush' ? .85 : 1);
      const remaining=s.plan.length-s.sent;
      if(!remaining || s.nextPack+(remaining-1)*gap<2.5) return false;
    }
  }
  s.xpBank-=need;
  s.lastPick=r.time; s.refit=refit;
  s.rt=awardExperience(r,need).runtime;
  return true;
}
function check(s) {
  s.enemies=s.enemies.filter(e=>e.hp>0);
  if(s.rt.mode!=='RUNNING') return;
  if(s.sent<s.plan.length || s.raidIndex<s.flanks.length || s.raid || s.zones.length || s.campaign?.deferredEcho || s.campaign?.debt.length || s.enemies.some(e=>!e.fake)) {
    tryOffer(s);
    return;
  }
  for(const t of s.trains) finishTrain(s,t);
  s.trains=[];
  const waves=s.campaign?.level.victory.waves??track(s).waves;
  if(s.rt.wave===waves) { s.result='victory'; s.rt.mode='RUN_OVER'; return; }
  if(s.campaign) {
    s.xpBank+=2; // Completion credit: one missed target needn't cost evolution.
    if(tryOffer(s,true)) return;
  }
  s.rt.mode='WAVE_BREAK';
}
export function nextWave(s,risk=false) {
  if(s.rt.mode!=='WAVE_BREAK') return;
  s.risk=risk && !s.campaign?contract(s):null;
  if(s.risk) s.cargo+=s.risk.bonus;
  else heal(s,s.campaign?12:24);
  s.rt.wave++; s.rt.mode='RUNNING';
  beginWave(s);
}
export function pause(s) {
  if(s.rt.mode==='RUNNING') s.rt.mode='PAUSED';
  else if(s.rt.mode==='PAUSED') s.rt.mode='RUNNING';
}
export function tick(s,{axis=0,pointerX}={}) {
  if(s.rt.mode!=='RUNNING') return;
  s.rt.time+=STEP; s.elapsed+=STEP;
  if(s.campaign && s.rt.time>s.campaign.level.victory.timeLimit+1e-8) {
    s.campaign.timeout=true; s.result='defeat'; s.rt.mode='RUN_OVER'; return;
  }
  // Integral of the live population: a unit entering and leaving on the
  // same tick contributes zero. Count before auto skills can kill anything.
  if(s.campaign?.practice) {
    for(const e of s.enemies) if(e.hp>0 && !e.fake) s.campaign.enemyFrames++;
    // Only the elapsed interval counts. A permanent break can close a cut
    // early, including on the very shot that would have opened it.
    if(s.campaign.pair?.cutUntil>s.waveFrame) s.campaign.cutFrames++;
  }
  if(s.campaign?.dispatcher) measureBare(s);
  movePilot(s,STEP,axis,pointerX);
  if(s.campaign?.afterglow) relayStep(s);
  const baseRegen=s.risk?.id==='blackout'?2:4*regenFactor(s);
  energy(s,(baseRegen+1.5*rank(s,'battery')+(s.rush?3*rank(s,'fuel'):0))*STEP);
  for(const key of Object.keys(s.cooldowns)) s.cooldowns[key]=dec(s.cooldowns[key]);
  for(const id of ['guard','frost','rush','scan','reload','nextPack','link','salvoFlash']) s[id]=dec(s[id]);
  s.fx=s.fx.filter(f=>(f.life=dec(f.life))>0);
  s.traces=s.traces.filter(t=>(t.life=dec(t.life))>0);
  if(s.notice && !(s.notice.life=dec(s.notice.life))) s.notice=null;
  if(s.campaign?.pair) linkStep(s);
  if(s.campaign?.service) serviceStep(s);
  if(s.campaign?.garden || s.campaign?.ring) gardenStep(s,notify);
  if(s.campaign?.ring) ringStep(s);
  if(s.campaign?.lab) labStep(s);
  if(s.campaign?.reef) reefStep(s);
  if(s.campaign?.consensus) coreStep(s);
  if(s.campaign?.vault) vaultStep(s);
  autoStep(s);
  if(s.campaign) signalStep(s,STEP,notify);
  else raidStep(s);
  if(s.campaign?.gate) gateStep(s,dispatch);
  if(s.campaign?.hub && s.rt.wave===s.campaign.level.victory.waves) hubStep(s);
  if((s.campaign?.quota || s.campaign?.lab) && !s.campaign.reef) liftStep(s);
  zoneStep(s,hurt,notify,charge);
  if(s.result) return;
  if(!s.nextPack && s.sent<s.plan.length && s.enemies.length+3+(s.raid?.lanes.length??0)<=LIMIT) deployGroup(s);
  for(const e of s.enemies) {
    if(e.hp<=0 || e.buried) continue;
    if(!s.frost && !e.pin && !e.beam && !stopped(s,e)) {
      if(e.orbit!==undefined && e.orbit<DIVE_FRAME) orbitStep(s,e);
      else e.y+=e.speed*STEP;
    }
    if(e.y>=411) {
      if(e.wall) severWall(s,e);
      if(s.campaign?.pair) leavePair(s,e);
      e.hp=0;
      if(!e.fake && s.guard) { s.blocked++; charge(s); fx(s,'ok',e.x,395,'挡下'); }
      else if(!e.fake) {
        s.leaks++;
        if(e.raider) s.raidLeaks++;
        hurt(s,s.campaign?20:e.raider?track(s).raid.damage:9+2*s.line);
      }
      if(s.result) return;
    }
  }
  for(const t of s.trains) {
    t.y-=STEP*(t.rescue?280:650);
    for(const e of s.enemies) if(e.hp>0 && !stopped(s,e) && onTrack(t.x,e) && Math.abs(t.y-e.y)<30 && !t.hit.includes(e.id)) {
      t.hit.push(e.id); e.plates=0; e.rot=0;
      if(e.boss && s.campaign.parser) stagger(s,e,2);
      damage(s,e,100,'train');
      if(t.rescue && e.noise && e.hp<=0) s.campaign.swept++;
      if(!e.fake && e.hp<=0) {
        if(t.rescue) s.campaign.returnKills++;
        notify(s,`${t.rescue?'回冲':'列车'}击破 ×${++t.kills}`);
      }
      if(!e.fake && !t.connected) connect(s,t);
    }
    if(t.y<=0) finishTrain(s,t);
  }
  s.trains=s.trains.filter(t=>t.y>0);
  if(s.mines.length) mineStep(s,damage,fx);
  fire(s);
  // Secondary bullets join after the entire hit batch, never re-enter the cast.
  const spawned=[];
  s.bullets=s.bullets.filter(b=>{
    if(fly(s,b,spawned)) return true;
    trace(s,b);
    return false;
  });
  s.bullets.push(...spawned);
  if(s.campaign) {
    launchStar(s,damage,notify);
    // Give trains, projectiles and stars the same final tick as auto skills.
    for(const e of s.enemies) if(e.beam && e.hp>0 && !stopped(s,e)) {
      if(e.relay) reconnect(s,e);
      else repairStep(s,e);
    }
  }
  check(s);
}

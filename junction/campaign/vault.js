import { MODIFIER_DEFS, RULE_DEFS } from '../data/content.js';
import { LIMIT } from '../mission.js';
import { reefEntry, reefStep } from './reef.js';

const field=RULE_DEFS.oom.effect, leak=MODIFIER_DEFS.memoryLeak.effect, heap=MODIFIER_DEFS.heapFragment.effect;
const rails=[52,116,180,244,308];
const radius=c=>22*(1+leak.amount*c.expansions);
const inside=(s,b)=>Math.abs(s.x-b.x)<=b.radius;
export const fieldFactor=s=>s.campaign?.vault && s.campaign.blocks.some(b=>inside(s,b))?
  1-field.amount*s.campaign.blocks.length:1;

export function vaultState(level,profile,practice) {
  const {equipped,mastered,cleared}=profile.campaign;
  const clear=practice!=='base' && equipped.includes('clear'),curator=level.id==='n08-b';
  const clearLoan=curator && clear && !practice && !mastered.includes('clear') && !cleared.includes(level.id);
  const vault=level.rules.includes(RULE_DEFS.oom.id) || level.id==='n10-b';
  return {vault,curator,clear,clearLoan,clearMaster:clear && (clearLoan || mastered.includes('clear')),
    expanding:level.modifiers.includes(MODIFIER_DEFS.memoryLeak.id),pages:0,peakBlocks:0,clears:0,clearUses:0,
    repaired:0,clearEnergy:0,eaten:0,fragments:0,pressLoss:0,breaches:0,focusHits:0,coldHits:0,freeFrames:0,
    sweeps:0,blastClears:0};
}
export function resetVault(c) {
  if(!c.vault) return;
  c.blocks=[];c.pendingBlocks=[];c.clearWave=0;c.openUntil=0;
}

// Nearest vacant rail, with the requested side winning ties. Never cover
// the last escape route, even on a phase change or a delayed deployment.
export function requestBlock(s,x) {
  const c=s.campaign;
  if(c.blocks.length>=field.maxFields) {
    if(!c.pendingBlocks.includes(x)) c.pendingBlocks.push(x);
    return;
  }
  const free=rails.filter(lane=>!c.blocks.some(b=>b.x===lane));
  const lane=free.reduce((a,b)=>Math.abs(a-x)<=Math.abs(b-x)?a:b);
  c.blocks.push({x:lane,radius:radius(c),page:++c.pages,hold:0,age:0,spawned:0});
  c.peakBlocks=Math.max(c.peakBlocks,c.blocks.length);
}
export function clearBlocks(s,x,width,kind) {
  const c=s.campaign,rt=s.rt;
  const removed=c.blocks.filter(b=>Math.abs(b.x-x)<=width);
  if(!removed.length) return 0;
  c.blocks=c.blocks.filter(b=>!removed.includes(b));
  const before=rt.hp,energy=rt.energy;
  for(const b of removed) {
    c.clears++;
    rt.energy=Math.min(rt.maxEnergy,rt.energy+6);
    if(c.clear && c.clearWave<(c.clearMaster?2:1)) {
      c.clearWave++;c.clearUses++;rt.hp=Math.min(rt.maxHp,rt.hp+4);
    }
  }
  c.repaired+=rt.hp-before;c.clearEnergy+=rt.energy-energy;
  if(kind==='train') c.sweeps+=removed.length;
  if(kind==='burst') c.blastClears+=removed.length;
  if(s.enemies.some(e=>e.curator && e.hp>0)) {
    c.openUntil=s.waveFrame+150;
    if(kind==='burst' || kind==='train') c.breaches++;
  }
  s.notice={text:`清除 ${removed.length} 页 · 回能 +${Math.round(rt.energy-energy)}${rt.hp>before?` · 修复 +${rt.hp-before}`:''}`,life:1.2};
  return removed.length;
}

export function vaultEntry(s,e,pack) {
  const c=s.campaign;
  if(pack.boss) {
    const hp=e.hp*c.level.bossMultiplier*3;
    Object.assign(e,{curator:true,boss:true,phase:1,radius:34,hp,maxHp:hp,y:276,speed:0,pressAt:60});
    requestBlock(s,e.x);
  } else if(pack.role==='colossus') {
    Object.assign(e,{giant:true,radius:26,y:126,pressAt:s.waveFrame+42});
    requestBlock(s,e.x);
  } else if(pack.role==='worm') {
    Object.assign(e,{worm:true,hp:36,maxHp:36,y:94});
  } else if(c.service) reefEntry(s,e,pack);
}

function feed(s,e) {
  const c=s.campaign;
  if(e.feeding && !c.blocks.includes(e.meal)) {e.feeding=0;e.meal=null;}
  if(!e.feeding) {
    if(!c.blocks.length || busy(s)) return;
    e.meal=c.blocks[0];e.feeding=144;
  }
  e.x+=(e.meal.x-e.x)/e.feeding;
  if(!--e.feeding) {
    c.blocks.splice(c.blocks.indexOf(e.meal),1);c.eaten++;
    e.meal=null;e.fed=true;e.hp+=60;e.maxHp+=60;e.radius=26;e.speed*=1.25;
    s.notice={text:'吞页虫长大 · 优先拦截',life:1.2};
  }
}
const busy=s=>s.zones.length || s.enemies.some(e=>e.hp>0 && (e.warp || e.flip || e.feeding));
function shed(s,b) {
  const c=s.campaign;
  // The administrator ejects both scraps early. Removing the source
  // cancels undelivered scraps; a full scene defers, never drops, a spawn.
  const interval=c.id==='n08-e'?30:66;
  if(b.spawned>=heap.amount || b.age<(b.spawned+1)*interval || s.enemies.length>=LIMIT) return;
  // Both scraps belong to this drawer. Keep them outside the adjacent
  // lane's 48px scan trigger, even on the inner pair of rails.
  const x=b.x+(b.spawned++?-12:12);
  s.enemies.push({id:++s.serial,type:heap.enemy,x,y:202,speed:42,hp:1,maxHp:1,ttl:150,fragment:true,fake:true});
  c.fragments++;
}
export function vaultStep(s) {
  const c=s.campaign,frame=s.waveFrame;
  if(c.pendingBlocks.length && c.blocks.length<field.maxFields) requestBlock(s,c.pendingBlocks.shift());
  if(c.expanding && c.expansions<leak.maxStacks && Math.round(s.rt.time*60)>=(c.expansions+1)*leak.interval*60) {
    c.expansions++;
    for(const b of c.blocks) b.radius=radius(c);
  }
  if(!c.blocks.some(b=>inside(s,b))) c.freeFrames++;
  for(const b of c.blocks) {
    b.age++;b.hold=inside(s,b)?b.hold+1:0;
    if(b.hold===48) clearBlocks(s,b.x,0,'stand');
    else if(c.heap && !c.outage) shed(s,b);
  }
  if(c.service) reefStep(s);
  if(c.outage) return;
  for(const e of s.enemies) {
    if(e.hp<=0 || (s.frost && !e.boss)) continue;
    if(e.worm && !e.fed) feed(s,e);
    if(frame>=e.pressAt && !busy(s)) {
      // A launched press lands even after the giant is killed, but only a
      // living source can leave another page. The impact never tracks.
      s.zones.push({name:'压印',press:true,x:s.x,radius:48,frames:66,duration:66,damage:e.curator?12:7,source:e,created:frame});
      e.pressAt=frame+(e.curator?240:198);
    }
  }
}
export function landPress(s,z) {
  // Start a second stack on the opposite bank. Dropping it under a
  // stationary pilot fed both free repairs and automatic fragment scans.
  if(z.source.hp>0) requestBlock(s,z.source.phase===2?180:360-z.source.x);
}
export function curatorHit(s,e,amount,kind) {
  const c=s.campaign;
  if(s.frost && s.enemies.some(t=>t.giant && t.hp>0) && !c.blocks.some(b=>inside(s,b))) {
    c.coldHits++;amount*=1.6;
  } else if(s.waveFrame<c.openUntil) {
    if(kind==='normal') c.focusHits++;
    amount*=1.5;
  } else if(c.blocks.length) amount*=.7;
  const limit=e.hp-(e.phase===1?e.maxHp/2:0);
  if(amount<limit) return amount;
  s.zones=s.zones.filter(z=>z.source!==e);
  if(e.phase===1) {
    Object.assign(e,{phase:2,x:180,pressAt:s.waveFrame+36});
    c.openUntil=0;c.pendingBlocks=[];c.blocks=[];requestBlock(s,180);
    s.notice={text:'典藏体移至中线 · 从空轨侧击',life:1.5};
  }
  return limit;
}

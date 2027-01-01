import { ENEMY_DEFS, MODIFIER_DEFS, RULE_DEFS } from '../data/content.js';
import { warnRing } from './bosses.js';

const period=RULE_DEFS.jsonParseError.effect.interval*60;
const debris=MODIFIER_DEFS.heapFragment.effect,illusion=RULE_DEFS.hallucination.effect;
export function labState(level,profile,practice) {
  const {equipped,mastered,cleared}=profile.campaign;
  const lab=level.zoneNumber===6,keeper=level.id==='n06-b';
  const slip=practice!=='base' && equipped.includes('slip');
  const slipLoan=keeper && slip && !practice && !mastered.includes('slip') && !cleared.includes(level.id);
  return {lab,keeper,slip,slipLoan,slipMaster:slip && (slipLoan || mastered.includes('slip')),
    shift:level.modifiers.includes(MODIFIER_DEFS.parseFracture.id) || level.id==='n06-r2',
    heap:level.modifiers.includes(MODIFIER_DEFS.heapFragment.id),buffer:level.modifiers.includes(MODIFIER_DEFS.staleBuffer.id),
    slipUses:0,slipShots:0,shots:0,ringBlocks:0,focusGaps:0,coldBlocks:0,doubles:0,
    bends:0,prismLoss:0,flips:0,shadows:0,shifts:0};
}

// A yellow index or red service frame owns one slot for its entire cycle.
// Queue other tells, including warps, rather than ever replacing a live one.
export const railBusy=s=>s.zones.length || s.enemies.some(e=>e.hp>0 && (e.warp || e.pin));
function copy(s,x,y,fragment=false) {
  const c=s.campaign;
  if(!fragment) {
    const images=s.enemies.filter(e=>e.hp>0 && e.fake && !e.fragment);
    if(images.length>=illusion.maxActive) images[0].hp=0;
    c.shadows++;
  }
  s.enemies.push({id:++s.serial,hp:1,maxHp:1,x,y,speed:0,fake:true,fragment,shadow:!fragment,
    ttl:illusion.duration*60,type:fragment?debris.enemy:'confabulator'});
}
export function labEntry(s,e,pack) {
  const c=s.campaign;
  if(pack.boss) {
    const hp=4*Math.round(e.hp*c.level.bossMultiplier);
    Object.assign(e,{boss:true,keeper:true,hp,maxHp:hp,phase:1,radius:32,y:156,speed:0,nextRing:1,openUntil:0});
  } else if(pack.role==='escort' || pack.role==='reserve') {
    Object.assign(e,{escort:true,y:250,speed:0});
  } else if(pack.role==='prism') {e.prism=true;e.chargeArc=12;}
  else if(pack.role==='smith') {
    Object.assign(e,{smith:true,pin:108,returnX:360-e.x,y:138,hp:42,maxHp:42});
    if(c.heap) {
      if(c.afterglow) c.relayFrom=s.x;
      for(let i=0;i<debris.amount;i++) copy(s,116+i*128,192,true);
    }
  } else if(pack.role==='mirror') {e.mimic=true;copy(s,360-e.x,e.y+42);}
  else if(pack.role==='ghost') {e.destination=360-e.x;e.waiting=true;}
  else if(pack.role==='wraith') e.chargeArc=12;
}

function startRing(s,core) {
  const c=s.campaign,z=warnRing(s,core);
  if(core) {
    z.second=!!core.returning;
    if(z.second) {c.doubles++;core.returning=false;z.gaps=z.gaps.map(x=>360-x).reverse();}
    else core.cycleStart=s.waveFrame;
    core.nextRing=core.cycleStart+period;
    core.chilled=!!s.frost && s.enemies.some(t=>t.escort && t.hp>0);
  } else c.nextRing+=period;
  if(c.shift && !c.shifted) {
    z.destinations=z.gaps.map(x=>360-x).reverse();
    c.shifted=true;
  }
  if(c.id==='n06-e') copy(s,(z.destinations??z.gaps)[0],244);
}
export function labStep(s) {
  const c=s.campaign;
  const core=s.enemies.find(e=>e.keeper && e.hp>0);
  if(!railBusy(s) && s.waveFrame>=(core?.nextRing??c.nextRing)) startRing(s,core);
  const ring=s.zones.find(z=>z.destinations);
  if(ring && ring.frames===66) {ring.gaps=ring.destinations;delete ring.destinations;c.shifts++;}
  for(const e of s.enemies) {
    if(e.hp<=0) continue;
    if(e.keeper && e.state==='open' && e.openUntil<=s.waveFrame) e.state='closed';
    if(!e.smith || !e.pin || s.frost || --e.pin) continue;
    for(const t of s.enemies) if(!t.fake && t.hp>0 && (t.x===52 || t.x===308)) t.x=360-t.x;
    c.flips++;s.notice={text:'两列互换 · 追橙色箭头',life:1.2};
  }
}
export function refract(s,e) {
  const x=Math.abs(s.x-e.x)<32?360-e.x:s.x;
  s.zones.push({name:'折射',refract:true,source:e,x,bend:360-e.x,radius:38,damage:ENEMY_DEFS.quotaWraith.damage,
    frames:72,duration:72,created:s.waveFrame});
  s.campaign.bends++;
}
export function keeperHit(s,e,amount,deploy) {
  const escort=s.enemies.some(t=>t.escort && t.hp>0);
  amount*=e.state==='open'?1.5:escort && !s.frost?.16:.4;
  const limit=e.hp-(e.phase===1?e.maxHp/2:0);
  if(amount<limit) return amount;
  s.zones=s.zones.filter(z=>z.source!==e);
  if(e.phase===1) {
    Object.assign(e,{phase:2,x:360-e.x,state:'closed',nextRing:s.waveFrame+1,openUntil:0,chilled:false});
    deploy(s);s.notice={text:'换边 · 连过两环，第二环缺口反向',life:1.4};
  }
  return limit;
}

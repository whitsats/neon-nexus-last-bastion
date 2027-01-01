import { RULE_DEFS, MODIFIER_DEFS, ENEMY_DEFS } from '../data/content.js';
import { railBusy, refract } from './lab.js';
import { released } from './reef.js';

const rate=RULE_DEFS.quota429.effect, service=RULE_DEFS.service503.effect;
const debt=MODIFIER_DEFS.latencyDebt.effect, grace=MODIFIER_DEFS.serviceWindow.effect;
const clock=s=>Math.round(s.rt.time*60);
const span=rate.window*60;
export function tempoState(level,profile,practice) {
  const {equipped,mastered,cleared}=profile.campaign;
  const mod=m=>level.modifiers.includes(m.id);
  const spire=level.id==='n04-b',beat=practice!=='base' && equipped.includes('beat');
  const beatLoan=spire && beat && !practice && !mastered.includes('beat') && !cleared.includes(level.id);
  return {
    spire,beat,beatLoan,beatMaster:beat && (beatLoan || mastered.includes('beat')),
    quota:level.rules.includes(RULE_DEFS.quota429.id),price:mod(MODIFIER_DEFS.quotaWindow),cold:mod(MODIFIER_DEFS.coldStart),
    service:level.rules.includes(RULE_DEFS.service503.id),control:mod(MODIFIER_DEFS.serviceWindow),latency:mod(MODIFIER_DEFS.latencyDebt),
    castTimes:[],lastPaid:0,overloads:0,rateUntil:0,extraCost:0,refunded:0,beatUses:0,
    redAlert:0,outage:0,outages:0,warps:0,emptyBursts:0,controlLeft:0,debt:[],delivered:0,
    arcShots:0,arcLoss:0,cannons:0,cannonLoss:0,parries:0,vents:0,streak:0,streakUntil:0,cycles:0
  };
}

// The cooldown preview is pure: polling a ready skill must not consume a beat.
export const beats=s=>s.campaign.castTimes.filter(t=>clock(s)-t<span).length;
export const beatWait=s=>Math.max(0,s.campaign.lastPaid+span-clock(s));
export const rateFactor=s=>s.campaign?.quota && beats(s)>=2?1+rate.amount:1;
export function paidSkill(s,surcharge) {
  const c=s.campaign,now=clock(s);
  c.extraCost+=surcharge;
  if(c.beat && !beatWait(s)) {
    const actual=Math.min(c.beatMaster?9:5,s.rt.maxEnergy-s.rt.energy);
    s.rt.energy+=actual;c.refunded+=actual;c.beatUses++;
  }
  c.lastPaid=now;
  if(!c.quota) return;
  c.castTimes=c.castTimes.filter(t=>now-t<span);
  c.castTimes.push(now);
  if(c.castTimes.length===3) {
    c.castTimes=[];c.overloads++;c.rateUntil=now+rate.duration*60;
  }
}

// Resources travel independently of the defeated enemy. Coalesce simultaneous
// drops; a saturated fourth cart waits for its newest passenger, never pays early.
export function holdReward(s,train) {
  const c=s.campaign,at=clock(s)+debt.amount*60;
  let cart=c.debt.at(-1);
  if(cart?.at!==at && c.debt.length<debt.maxPending) {
    cart={at,count:0,charge:0};c.debt.push(cart);
  }
  cart.at=at;cart.count++;cart.charge+=Number(!train);
  c.peakDebt=Math.max(c.peakDebt,c.debt.reduce((n,t)=>n+t.count,0));
}
export function serviceStep(s) {
  const c=s.campaign,now=clock(s),period=service.interval*60,age=now%period;
  while(c.debt[0]?.at<=now) {
    const cart=c.debt.shift();s.xpBank+=2*cart.count;c.delivered+=cart.count;
    s.charge=Math.min(s.capacity,s.charge+cart.charge);
  }
  const duration=service.duration*60;
  c.redAlert=age>=period-60?period-age:0;
  const previous=c.outage;
  c.outage=now>=period && age<duration?duration-age:0;
  if(c.outage===duration) c.outages++;
  if(previous && !c.outage) released(s);
  if(c.tracking && s.waveFrame>=c.trackUntil) c.tracking=0;
  c.controlLeft=c.control && now>=period && age>=duration?Math.max(0,duration+grace.duration*60-age):0;
}
export const frostFactor=s=>s.campaign?.controlLeft?1+grace.amount:1;
export const stopped=(s,e)=>e.boss?!!e.diving:!!s.campaign?.outage;
export function bufferKill(s) {
  const c=s.campaign;
  c.streakUntil=clock(s)+MODIFIER_DEFS.staleBuffer.effect.amount*60;
  if(++c.streak===3) {
    c.streak=0;c.cycles++;
    s.rt.energy=Math.min(s.rt.maxEnergy,s.rt.energy+6);
  }
}
export function liftEntry(s,e,pack) {
  if(pack.boss) {
    const hp=4*Math.round(e.hp*s.campaign.level.bossMultiplier);
    // From the pilot rail (451), the base 195 blast reaches the muzzle
    // from its own lane or one lane over, not from the centre.
    Object.assign(e,{boss:true,mainframe:true,radius:32,y:272,speed:0,hp,maxHp:hp,phase:1,nextCannon:1,openUntil:0});
  } else if(pack.type==='quota-wraith') e.chargeArc=12;
  else if(pack.type==='service-ghost') {
    // A late arc (e.g. after frost) owns the one non-503 warning slot.
    // Do not erase that shot or shorten the ghost's visible countdown.
    e.destination=360-e.x;
    if(s.zones.some(z=>z.arcShot)) e.waiting=true;
    else e.warp=60;
  }
}
export function liftStep(s) {
  const c=s.campaign;
  if(c.streak && c.streakUntil<=clock(s)) c.streak=0;
  for(const e of s.enemies) {
    if(e.hp<=0) continue;
    if(e.mainframe) {
      if(s.waveFrame>=e.nextCannon && !s.enemies.some(t=>t.warp)) {
        const frames=e.phase===1?144:102;
        s.zones.push({name:'计数炮',cannon:true,source:e,x:s.x,radius:54,damage:14,frames,duration:frames,created:s.waveFrame});
        c.cannons++;e.nextCannon=s.waveFrame+frames+120;
      }
      continue;
    }
    if(s.frost || c.outage) continue;
    if(e.waiting) {
      if(c.lab?!railBusy(s):!s.zones.some(z=>z.arcShot)) { e.waiting=false;e.warp=60; }
      continue;
    }
    if(e.warp && !--e.warp) {
      e.x=e.destination;e.y+=48;c.warps++;
    }
    if(!e.chargeArc || --e.chargeArc) continue;
    if(c.lab && railBusy(s)) {e.chargeArc=1;continue;}
    if(e.prism) {refract(s,e);continue;}
    // Reserve room for the fixed red-frame clock and scripted aid/ambush.
    // The shot is already airborne; killing its owner won't erase the cue.
    if(s.zones.some(z=>z.arcShot || z.cannon) || s.enemies.some(t=>t.warp || t.waiting)) {e.chargeArc=1;continue;}
    s.zones.push({name:'青弧',arcShot:true,source:e,x:s.x,radius:38,damage:ENEMY_DEFS.quotaWraith.damage,
      frames:72,duration:72,created:s.waveFrame});
    c.arcShots++;
  }
}

// A vent shot is a burst aimed at the mainframe outside the price window.
// Guarding the impact opens the same shutter without needing a damage skill.
export function mainframeHit(s,e,amount,kind,expensive,deploy) {
  const c=s.campaign,charging=s.zones.some(z=>z.cannon);
  if(charging && kind==='burst' && !expensive) {
    s.zones=s.zones.filter(z=>!z.cannon);c.vents++;e.openUntil=s.waveFrame+120;
  }
  amount*=e.openUntil>s.waveFrame ? 1.5 : charging ? .38 : 1;
  const limit=e.hp-(e.phase===1?e.maxHp/2:0);
  if(amount<limit) return amount;
  s.zones=s.zones.filter(z=>z.source!==e);
  if(e.phase===1) {
    e.x=360-e.x;e.phase=2;e.openUntil=0;e.nextCannon=s.waveFrame+90;
    deploy(s);
    s.notice={text:'主机换边 · 拦截红框落点',life:1.25};
  }
  return limit;
}

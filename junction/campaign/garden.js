import { RULE_DEFS, MODIFIER_DEFS } from '../data/content.js';

const praise=MODIFIER_DEFS.praiseBait.effect;
const illusion=RULE_DEFS.hallucination.effect;
export function gardenState(level,profile,practice) {
  const {equipped,mastered,cleared}=profile.campaign;
  const garden=level.zoneNumber===5,gardener=level.id==='n05-b';
  const sight=practice!=='base' && equipped.includes('sight');
  const sightLoan=gardener && sight && !practice && !mastered.includes('sight') && !cleared.includes(level.id);
  return {garden,gardener,sight,sightLoan,sightMaster:sight && (sightLoan || mastered.includes('sight')),
    praise:level.modifiers.includes(MODIFIER_DEFS.praiseBait.id),mirage:level.modifiers.includes(MODIFIER_DEFS.rewardMirage.id),
    sightUses:0,corrected:0,fooled:0,ignored:0,caught:0,escaped:0,mouseEnergy:0,
    pollen:0,pollenLoss:0,roots:0,blooms:0,exposed:0};
}
export const seesThrough=s=>!!s.scan || s.campaign?.seeUntil>s.waveFrame;
export const pollenFactor=s=>s.campaign?.slowUntil>=s.waveFrame?1-praise.slow:1;
export function resetGarden(c) {
  c.sightUsed=false;c.seeUntil=0;c.slowUntil=0;c.correctUntil=0;
}

// A promise is a short-lived target, never a pickup or a source of XP. The
// yellow clock has priority over ordinary flowers when both slots are full.
const decoys=s=>s.enemies.filter(e=>e.hp>0 && e.fake && !e.noise);
function seed(s,x,y,properties={}) {
  const e={id:++s.serial,x,y,type:'confabulator',fake:true,hp:1,maxHp:1,speed:0,ttl:illusion.duration*60,...properties};
  s.enemies.push(e);return e;
}
export function fakeTicket(s,x=180,indexed=false) {
  const live=decoys(s);
  const current=live.find(t=>t.ticket);
  if(current && !indexed) return;
  if(indexed && current) current.hp=0;
  else if(live.length>=illusion.maxActive) live[0].hp=0;
  seed(s,x,indexed?130:217,{ticket:true,indexed,ttl:indexed?180:144,unfold:indexed?0:36});
}
function growRoot(s,e) {
  e.root=3;e.openUntil=0;
  // The opposite flower carries the armour; the near one can be pruned
  // along with the real core by a single burst. Neither counts as a kill.
  seed(s,360-e.x,218,{flower:true,plates:1,ttl:600});
  seed(s,e.x<180?116:244,316,{flower:true,plates:1,ttl:600});
}
export function plant(s,e,pack) {
  const c=s.campaign;
  if(pack.boss) {
    const hp=4*Math.round(e.hp*c.level.bossMultiplier);
    Object.assign(e,{boss:true,gardener:true,phase:1,y:285,radius:33,speed:0,hp,maxHp:hp,nextPollen:1});
    growRoot(s,e);
  } else if(pack.role==='mirror') {
    e.mimic=true;
    const free=illusion.maxActive-decoys(s).length;
    for(const x of [360-e.x,e.x<180?116:244].slice(0,Math.min(free,illusion.amount))) {
      seed(s,x,e.y+30,{speed:e.speed,original:e.id});
    }
  } else if(pack.role==='thief' || pack.role==='burrowThief') {
    Object.assign(e,{thief:true,flight:144,destination:360-e.x,y:118});
    fakeTicket(s,e.destination);
  } else if(pack.role==='chest') {
    e.chest=true;e.feet=48;e.y=104;
    if(c.mirage && !c.index) fakeTicket(s);
  } else if(pack.role==='wraith') e.chargeArc=12;
}

export function gardenStep(s,notify) {
  const c=s.campaign;
  for(const e of s.enemies) {
    if(e.hp<=0) continue;
    if(e.unfold) e.unfold--;
    if(e.ticket && e.ttl===1) c.ignored++;
    if(e.flight && !s.frost && !--e.flight) {
      e.x=e.destination;e.speed*=1.4;c.escaped++;notify(s,'盗票鼠换边 · 拦住它');
    }
    if(e.feet && !s.frost && !--e.feet) e.speed*=1.45;
    if(e.gardener && !e.root && e.openUntil<=s.waveFrame) growRoot(s,e);
  }
  // In the elite the yellow marker and the 429 arc fill both slots. In
  // the burrows use ambushes instead of stacking pollen on a fleeing mouse.
  if(!c.garden || c.index || c.ambush || s.zones.some(z=>z.pollen)) return;
  const core=s.enemies.find(e=>e.gardener && e.hp>0);
  if(core?s.waveFrame<core.nextPollen:(s.waveFrame-24)%198!==0 || !s.enemies.some(e=>!e.fake && e.hp>0)) return;
  const frames=core?.phase===2?60:78;
  s.zones.push({name:'落粉',pollen:true,x:s.x,radius:40,damage:core?11:6,frames,duration:frames,created:s.waveFrame});
  c.pollen++;
  if(core) core.nextPollen=s.waveFrame+frames+90;
}

// Only the main gun's actual collisions count as mistakes or corrections.
// Skip fake targets in both the reticle and the in-flight collision loop.
export function inspectHit(s,e,b) {
  const c=s.campaign;
  if(!e.fake) {
    if(c.correctUntil>s.waveFrame && b.volley && !b.volley.corrected) {c.corrected++;b.volley.corrected=true;}
    return;
  }
  if(e.noise || e.fakeEnd) return;
  c.misfires++;
  if(e.ticket) c.fooled++;
  if(c.praise) c.slowUntil=s.waveFrame+praise.duration*60;
  c.correctUntil=s.waveFrame+240;
  if(!c.sight || c.sightUsed) return;
  c.sightUsed=true;c.sightUses++;c.seeUntil=s.waveFrame+(c.sightMaster?240:120);
  if(c.sightMaster) {
    const original=s.enemies.find(t=>t.id===e.original && t.hp>0) || s.enemies.find(t=>!t.fake && t.hp>0 && !t.buried);
    if(original) original.glow=4;
  }
}
export function gardenKill(s,e,fx) {
  const c=s.campaign;
  if(e.flight) {
    const gain=Math.min(8,s.rt.maxEnergy-s.rt.energy);s.rt.energy+=gain;c.caught++;c.mouseEnergy+=gain;
    fx(s,'ok',e.x,e.y+25,`截鼠 · +${Math.floor(gain)} 能量`);
  } else if(e.thief || e.chest || e.gardener) fx(s,'ok',e.x,e.y+25,e.gardener?'园丁退场':e.thief?'拦下盗票鼠':'拟像击破');
}
function clearFlowers(s) {
  for(const t of s.enemies) if(t.flower) t.hp=0;
}
export function gardenerHit(s,e,amount,kind) {
  const c=s.campaign;
  if(e.root && kind==='burst') {c.blooms++;e.root=0;}
  else if(e.root && (kind==='normal' || kind==='train')) {
    e.root=Math.max(0,e.root-(kind==='train'?2:1));
    if(!e.root) c.roots++;
  }
  if(!e.root && !e.openUntil) {
    e.openUntil=s.waveFrame+150;clearFlowers(s);c.exposed++;
    s.notice={text:kind==='burst'?'星爆清花 · 追击真核':'切断花根 · 追击真核',life:1.1};
  }
  amount*=e.root ? .42 : 1.5;
  const limit=e.hp-(e.phase===1?e.maxHp/2:0);
  if(amount<limit) return amount;
  clearFlowers(s);s.zones=s.zones.filter(z=>!z.pollen);
  if(e.phase===1) {
    e.phase=2;e.x=360-e.x;e.nextPollen=s.waveFrame+72;growRoot(s,e);
    s.notice={text:'园丁换边 · 找双紫环',life:1.25};
  }
  return limit;
}

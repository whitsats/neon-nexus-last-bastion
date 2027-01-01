import { tax } from './encounters.js';
import { SKILLS } from '../kit.js';
import { ENEMY_DEFS, RULE_DEFS, MODIFIER_DEFS } from '../data/content.js';
import { parserStep } from './bosses.js';
import { starPower } from './progression.js';
import { bridgeStep, driftStep, refreshShells, resetMarsh } from './marsh.js';
import { reroute } from './harbor.js';
import { fakeTicket, resetGarden } from './garden.js';
import { resetReef } from './reef.js';
import { resetVault, fieldFactor } from './vault.js';
import { resetRing } from './ring.js';

const cold=MODIFIER_DEFS.coldStart.effect, echo=MODIFIER_DEFS.retryAftershock.effect;
const quota=MODIFIER_DEFS.quotaWindow.effect;
const indexPeriod=MODIFIER_DEFS.schemaDrift.effect.amount*60;
export const protocolLock=MODIFIER_DEFS.toolTimeout.effect.amount;
export const regenFactor=s=>(s.campaign?.cold && s.rt.time<=cold.duration+1e-8?cold.amount:1)*fieldFactor(s);
// Round the clock once so the UI and skill cost agree on boundary frames.
export function quotaTime(s) {
  const t=Math.round(s.rt.time*60)/60;
  if(!s.campaign?.price) return 0;
  const age=t%quota.interval;
  return t>=quota.interval && age<quota.duration ? quota.duration-age : age-quota.interval;
}
export const skillCost=(s,cost)=>quotaTime(s)>0?Math.ceil(cost*(1+quota.amount)):cost;

export function aftershock(s,x=s.x) {
  if(s.zones.some(z=>z.shock)) return;
  const frames=Math.round(echo.delay*60);
  s.zones.push({name:'余震',shock:true,x,radius:echo.radius,damage:6,frames,duration:frames,created:s.waveFrame});
  s.campaign.shocks++;
}
export function decoys(s,e) {
  const {maxActive,duration}=RULE_DEFS.hallucination.effect;
  const free=maxActive-s.enemies.filter(t=>t.fake && t.hp>0).length;
  const n=s.campaign.audit && !e.marked?free:Math.min(1,free);
  if(n<=0) return;
  e.mimic=true;
  const lanes=[360-e.x,(540-e.x)/2];
  for(const x of lanes.slice(0,n)) {
    // A copied mark is purely visual. It must not tax a skill or start a
    // second aftershock, even when both images expire on the same tick.
    s.enemies.push({...e,x,id:++s.serial,hp:1,maxHp:1,fake:true,signal:0,ttl:duration*60});
  }
}

// The index terminal keeps one image of the wave's mimic. Its telegraph is
// fixed before the swap, so leaving its lane actually changes the outcome.
function indexStep(s) {
  const c=s.campaign,frame=Math.round(s.rt.time*60),age=frame%indexPeriod;
  c.lowest=frame>=indexPeriod && age<180;
  if(age===indexPeriod-90) {
    const front=s.enemies.filter(t=>t.hp>0 && !t.fake && !t.buried).sort((a,b)=>b.y-a.y)[0];
    c.preview={x:(front?.x??s.x)<180?116:244,at:frame+90};
    if(c.dispatcher) {
      // Unlike the index terminal, this decoy is already vulnerable during
      // the countdown. Its lifetime follows the clock across wave breaks.
      // An outer rail demands a choice; both inner rails are in range at rest.
      c.preview.x=360-(s.plan.find(e=>e.role==='solo')?.x??s.plan[0].x);
      const bait={id:++s.serial,type:'confabulator',x:c.preview.x,y:242,speed:0,hp:1,maxHp:1,fake:true,fakeEnd:true,ttl:91};
      c.preview.bait=bait;s.enemies.push(bait);
    }
  }
  if(!c.preview || frame<c.preview.at) return;
  const {x,bait}=c.preview;c.preview=null;c.swaps++;
  if(c.dispatcher) {reroute(s,bait);return;}
  if(c.garden || c.ring) {fakeTicket(s,x,true);return;}
  if(c.lab) return; // The auditor plants shadows on the gaps, not the yellow marker.
  // One regular image per wave plus this short-lived copy, never a reward.
  s.enemies.push({id:++s.serial,type:'confabulator',x,y:95,speed:0,hp:1,maxHp:1,fake:true,indexed:true,ttl:180});
  if(s.enemies.some(t=>t.tank && t.hp>0) && !s.frost) {
    for(const t of s.enemies) if(t.hp>0 && !t.fake && t.x===180) {
      t.rot=Math.min(RULE_DEFS.contextRot.effect.maxStacks,(t.rot||0)+1);
    }
  }
}

const ambush={name:'中线伏击',ambush:true,duration:66,radius:RULE_DEFS.lostMiddle.effect.width/2,damage:ENEMY_DEFS.middleLurker.damage};
export function emerge(e) {
  e.buried=false;
  e.y=160;
}
export function interrupt(s,e) {
  if(!e.buried) return;
  s.zones=s.zones.filter(z=>z.source!==e);
  s.campaign.intercepts++;
  emerge(e);
}

export function resetEffects(c) {
  c.arcs=[]; c.penalty=null; c.volleys=0; c.ready=!!c.growth.stars; c.pending=null;
  c.lastSkill=null; c.relayFrom=null; c.litUntil=0;
  c.pair=null;c.cutUsed=false;c.bare=0;
  c.slipUsed=false;c.slipUntil=0;
  resetReef(c);
  resetVault(c);
  resetRing(c);
  c.nextRing=c.id==='n06-r3'?276:150;c.shifted=false;
  resetGarden(c);
  resetMarsh(c);
}

// A pin's gold line or a fresh spill arms one crossing. Use displacement
// from that signal, not accumulated travel: wiggling in place won't count.
// Resolve before both auto skills and gunfire so their reticles agree.
export function relayStep(s) {
  const c=s.campaign;
  if(c.litUntil && s.waveFrame>=c.litUntil) c.litUntil=0;
  if(c.relayFrom!==null && Math.abs(s.x-c.relayFrom)>=64) {
    c.relayFrom=null;
    c.litUntil=s.waveFrame+240;
    c.relays++;
  }
}

export function signalStep(s,dt,notify) {
  const c=s.campaign;
  if(c.penalty && (c.penalty.left-=dt)<=0) c.penalty=null;
  if(c.parser) parserStep(s,tax);
  if(c.rot) refreshShells(s,notify);
  for(const e of s.enemies) {
    if(e.hp<=0) continue;
    if(e.fake && !--e.ttl) { e.hp=0;continue; }
    if(e.glow>0) e.glow-=dt;
    if(e.jump) bridgeStep(s,e,notify);
    if(e.sac) driftStep(s,e);
    if(e.pin && !e.smith && !s.frost && !--e.pin) notify(s,'金钉已锁 · 自行守住对侧');
    if(e.buried) {
      if(s.frost) interrupt(s,e);
      else if(c.litUntil) {
        interrupt(s,e);
        e.glow=c.refined?4:2;
        notify(s,'余辉破伏 · 瞄准中线');
      } else if(e.tell>0 && !((c.lab || c.vault) && e.tell===1 && (s.zones.length || s.enemies.some(t=>t.warp || t.pin))) && --e.tell===0) {
        s.zones.push({...ambush,x:e.x,source:e,frames:ambush.duration,created:s.waveFrame});
      }
    }
    if(e.signal>0 && !s.frost && (e.signal-=dt)<=0) {
      c.penalty={id:s.skills[e.slot],left:tax.duration};
      c.taxes++;
      notify(s,`${SKILLS[c.penalty.id].name}受干扰 · 冷却 +20%`);
    }
  }
  if(c.index) indexStep(s);
  c.arcs=c.arcs.filter(a=>(a.life-=dt)>0);
}

// All pellets of a volley share this token. Forks, shockwaves and the stars
// themselves never feed the passive. Resolve only after the whole hit batch.
export function countVolley(c,b,e) {
  if(!c.growth.stars || !b.volley || b.volley.counted || e.fake) return;
  b.volley.counted=true;
  if(c.volleys++%12===0) c.ready=true;
  if(c.ready && !c.pending) c.pending={x:e.x,y:e.y,id:e.id};
}

export function launchStar(s,damage,notify) {
  const c=s.campaign, from=c.pending;
  if(!from) return;
  c.pending=null;
  const distance=e=>Math.hypot(e.x-from.x,e.y-from.y);
  const live=s.enemies.filter(e=>!e.fake && e.hp>0).sort((a,b)=>
    Number(a.id===from.id)-Number(b.id===from.id) || distance(a)-distance(b));
  if(!live.length) return; // Hold one charge until the next effective shot.
  c.ready=false;
  const count=c.growth.stars>=6?2:1,power=starPower(c.growth.stars)/count;
  const targets=live.slice(0,count);
  if(c.afterglow) {
    const lit=[...targets];
    if(c.refined && live.length>count) {
      const dist=e=>Math.hypot(e.x-targets[0].x,e.y-targets[0].y);
      lit.push(live.slice(count).sort((a,b)=>dist(a)-dist(b))[0]);
    }
    for(const e of lit) {e.glow=c.refined?4:2;c.reveals++;}
  }
  let fired=0,kills=0;
  for(let i=0;i<count;i++) {
    const target=targets[i]??targets[0];
    if(target.hp<=0) continue;
    c.hits++;fired++;
    c.arcs.push({from,x:target.x,y:target.y,life:.78,second:i===1});
    damage(s,target,power,'star');
    if(target.hp<=0) {c.starKills++;kills++;}
  }
  notify(s,`${c.afterglow?'余辉显形 · ':''}引星追击  ${fired>1?'2 × ':''}${power} 点${kills?'  击破！':''}`);
}

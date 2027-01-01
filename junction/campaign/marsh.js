import { RULE_DEFS, MODIFIER_DEFS } from '../data/content.js';

const rot=RULE_DEFS.contextRot.effect;
const period=rot.interval*60;
const leak=MODIFIER_DEFS.memoryLeak.effect,buffer=MODIFIER_DEFS.staleBuffer.effect;
const bankRadius=56;
export const floodTime=s=>s.campaign.expansions>=leak.maxStacks?null:
  leak.interval*(s.campaign.expansions+1)-Math.round(s.rt.time*60)/60;
export const rotTime=s=>(period-Math.round(s.rt.time*60)%period)/60;
export const rotDefense=e=>(e.rot||0)*rot.amount;
export const untouched=e=>e.hp>0 && !e.fake && !e.touched;

// A refresh is tied to the mission clock, not the current wave. A hit on
// the sacrificial plate counts; an outline without damage does not.
export function refreshShells(s,notify) {
  if(Math.round(s.rt.time*60)%period) return;
  const c=s.campaign;
  let missed=0;
  for(const e of s.enemies) {
    if(untouched(e)) {
      e.rot=Math.min(rot.maxStacks,(e.rot||0)+1);
      missed++;
    }
    e.touched=false;
  }
  c.rotChecks++; c.unhit+=missed;
  notify(s,missed?`腐化 · ${missed} 只未受击，外壳变亮`:'已扫清两翼 · 没有新增亮壳');
}

export function bridgeStep(s,e,notify) {
  if(s.frost || --e.jump) return;
  e.x=e.bridgeX; e.y+=64;
  s.campaign.jumps++;
  s.campaign.mud={x:e.x,radius:36,until:s.waveFrame+180};
  notify(s,'渡桥蛛落地 · 泥带减速，冲刺不受影响');
}

export function resetMarsh(c) {
  // The viaduct outlet runs for the whole mission. A bridge landing or a
  // ruptured sac, in contrast, only leaves terrain for the current wave.
  if(c.flood) c.mud??={x:116,radius:bankRadius,until:Infinity};
  else c.mud=null;
  c.spills=[];c.drainUntil=0;
  c.inMud=false;c.bootReady=c.boots;c.bootAgain=0;c.bootUntil=0;
}

export function driftStep(s,e) {
  if(s.frost || e.x===e.bank) return;
  // Show the tied sac in the centre first; drift independently of vertical
  // knockback so a train hit always spills at the visible impact position.
  if(++e.drift>36) e.x=180+(e.bank-180)*Math.min(1,(e.drift-36)/84);
}

export function marshKill(s,e,fx) {
  const c=s.campaign;
  if(!e.sac) {
    // Only the local drain reserve goes stale. Never reset the charged
    // train or the crossfire primer when the player waits out a warning.
    c.drainUntil=s.waveFrame+buffer.amount*60;
    return;
  }
  const drained=c.drainUntil>s.waveFrame;
  if(c.afterglow) c.relayFrom=s.x;
  c.bursts++;if(drained) c.drained++;
  c.drainUntil=0;
  c.spills.push({x:e.x,radius:40,until:s.waveFrame+(drained?120:240)});
  fx(s,'ok',e.x,e.y+24,drained?'排泥 · 留泥 2 秒':'破囊 · 留泥 4 秒');
}

function terrainStep(s,c) {
  if(c.flood && c.expansions<leak.maxStacks && floodTime(s)<=0) {
    c.expansions++;
    c.mud.radius=bankRadius*(1+leak.amount*c.expansions);
    s.notice={text:`泄泥口扩张 ${c.expansions}/${leak.maxStacks} · 右侧可通行`,life:1.25};
  }
  if(c.mud && s.waveFrame>c.mud.until) c.mud=null;
  if(c.spills.length) c.spills=c.spills.filter(m=>s.waveFrame<=m.until);
}

// Mud is terrain, not a damaging zone: no gold window, no guard cost and
// no delay to the wave ending. Test at the start of each movement tick.
export function walkingFactor(s,traveling) {
  const c=s.campaign;
  if(!c || !(c.bridge || c.flood || c.sacs || c.gate)) return 1;
  terrainStep(s,c);
  if(s.waveFrame===c.bootAgain) c.bootReady=true;
  const inside=m=>Math.abs(s.x-m.x)<=m.radius;
  const wasInMud=c.inMud;
  c.inMud=c.mud?inside(c.mud):c.spills.some(inside);
  if(!c.inMud) return 1;
  if(!wasInMud && c.bootReady) {
    c.bootReady=false; c.bootUses++; c.bootUntil=s.waveFrame+120;
    const uses=++c.bootWaves[s.rt.wave-1];
    if(c.bootMaster && !c.bootAgain) c.bootAgain=s.waveFrame+300;
    s.notice={text:`泥靴 · 免减速 2 秒${c.bootMaster?` · 本波第 ${uses} 次`:''}`,life:1.25};
  }
  if(s.waveFrame<c.bootUntil || traveling) return 1;
  c.slowFrames++;
  return .65;
}

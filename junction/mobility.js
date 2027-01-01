import { discharge } from './campaign/encounters.js';
import { emerge, aftershock } from './campaign/effects.js';
import { finishRing } from './campaign/bosses.js';
import { finishSurge } from './campaign/gate.js';
import { walkingFactor } from './campaign/marsh.js';
import { pollenFactor } from './campaign/garden.js';
import { arrive } from './campaign/reef.js';
import { landPress } from './campaign/vault.js';
import { isolateLane } from './campaign/core.js';

// Durations here are integer combat ticks. The gold cue and the input window
// see exactly the same 15 frames, including the one just before impact.
const TRAVEL=8, DISTANCE=96, COOLDOWN=144, WINDOW=15;
const STATIC={name:'静电',electric:true,duration:54,radius:discharge.radius,damage:discharge.damage};
const LOCK={name:'锁定弹',electric:false,duration:60,radius:32,damage:4};
const clamp=x=>Math.max(26,Math.min(334,x));
export const inZone=(s,z)=>z.gaps?!z.gaps.some(x=>Math.abs(s.x-x)<=z.radius):Math.abs(s.x-z.x)<=z.radius;
export const canPerfect=(s,z)=>!s.guard && !s.dashCooldown && z.frames>0 && z.frames<=WINDOW && inZone(s,z);

export function dashInfo(s,dir) {
  const to=clamp(s.x+dir*DISTANCE);
  const reason=s.dashCooldown?`${(Math.ceil(s.dashCooldown/6)/10).toFixed(1)}s`:
    Math.abs(to-s.x)<24?'到边':'';
  return {to,reason,perfect:!reason && s.zones.some(z=>canPerfect(s,z))};
}

export function dash(s,dir) {
  if(s.rt.mode!=='RUNNING' || (dir!==-1 && dir!==1)) return false;
  const {to,reason}=dashInfo(s,dir);
  if(reason) return false;
  const move={from:s.x,to,age:0,awarded:false};
  // Only threats at takeoff qualify. All matching circles share one reward,
  // even if they land on different frames after movement has already ended.
  for(const z of s.zones) if(canPerfect(s,z)) z.evade=move;
  s.dash=move; s.dashes++; s.dashCooldown=COOLDOWN;
  return true;
}

export function movePilot(s,step,axis,pointerX) {
  s.waveFrame++;
  if(s.dashCooldown) s.dashCooldown--;
  if(s.perfectFlash) s.perfectFlash--;
  const d=s.dash, traveling=d && ++d.age<=TRAVEL;
  const factor=walkingFactor(s,traveling)*pollenFactor(s);
  if(traveling) {
    s.x=d.from+(d.to-d.from)*d.age/TRAVEL;
    return;
  }
  if(d && d.age>=WINDOW) s.dash=null;
  const move=235*step*factor, dx=Number.isFinite(pointerX)?pointerX-s.x:axis*move;
  s.x=clamp(s.x+Math.max(-move,Math.min(move,dx)));
}

export function warnStatic(s,x) {
  s.zones.push({...STATIC,x,frames:STATIC.duration,created:s.waveFrame});
}

export function zoneStep(s,hurt,notify,charge) {
  let impact;
  if(s.zones.length) s.zones=s.zones.filter(z=>{
    // Auto skills can kill before this step; bullets hit afterwards. Neither
    // should spend a tick of warning before the circle has been rendered.
    if(z.created===s.waveFrame) return true;
    if(--z.frames>0) return true;
    if(s.result) return false;
    if(z.ambush) emerge(z.source);
    if(z.surge) finishSurge(s,z);
    if(z.gaps) finishRing(s,z,!inZone(s,z));
    if(z.crash) arrive(s,z,inZone(s,z));
    if(z.press) landPress(s,z);
    if(z.isolation) isolateLane(s,z);
    if(z.cannon && !z.evade && s.guard && inZone(s,z)) {
      s.campaign.parries++;z.source.openUntil=s.waveFrame+120;
    }
    if(z.toolEcho && s.campaign.retry) impact=z.x;
    if(!z.evade && !s.guard && inZone(s,z)) {
      hurt(s,z.damage,z);
      return false;
    }
    if(z.electric) s.campaign.dodged++;
    if(z.ambush) s.campaign.avoided++;
    if(z.evade) {
      if(!z.evade.awarded) {
        z.evade.awarded=true;
        s.perfects++; s.perfectFlash=66;
        s.perfectCharged=s.charge<s.capacity;
        s.rush=Math.max(1.5,s.rush);
        charge(s);
      }
    } else notify(s,s.guard?`反击幕 · ${z.name}已挡下`:`避开${z.name}`);
    return false;
  });
  // Append only after the old queue has been filtered. Dodging the initial
  // echo does not move its aftershock onto the pilot's new rail.
  if(!s.result && impact!==undefined) aftershock(s,impact);
  if(s.result || (s.campaign && s.campaign.id!=='n01-r1') || s.sent>=s.plan.length) return;
  if(s.waveFrame===60 || (!s.campaign && s.waveFrame%480===60)) {
    s.zones.push({...LOCK,x:s.x,frames:LOCK.duration});
  }
}

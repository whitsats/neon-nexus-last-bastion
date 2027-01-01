import { RULE_DEFS, MODIFIER_DEFS, ENEMY_DEFS } from '../data/content.js';

const echoFrames=Math.round(RULE_DEFS.toolLoop.effect.delay*60);
const shared=RULE_DEFS.dependencyHell.effect, splice=MODIFIER_DEFS.dependencySplice.effect;
export const TURN_FRAMES=48, DIVE_FRAME=3*TURN_FRAMES;
export const orbitAngle=frame=>2*Math.PI*frame/TURN_FRAMES;

// Only successful, paid casts enter the history. A mirror, a train or the
// delayed impact itself cannot create another paid cast or an echo chain.
export function toolCast(s,id) {
  const c=s.campaign, pending=s.zones.find(z=>z.toolEcho);
  if(id==='protocol') {
    if(pending) {
      s.zones=s.zones.filter(z=>z!==pending);
      c.cancelled++;
      return '搭档协议 · 回响已打断';
    }
    return;
  }
  if(c.retry && c.lastSkill && id!==c.lastSkill) {
    const linked=!!c.pair;
    if(pending) {
      s.zones=s.zones.filter(z=>z!==pending);
      c.swapsStopped++;
    }
    if(linked) { c.alternations++;unlink(s); }
    c.lastSkill=id;
    if(linked) return pending?'双技交替 · 断链并打断回响':'双技交替 · 共享护盾解除';
    if(pending) return '双技交替 · 回响已打断';
    return;
  }
  // Keep a warning slot free for the dispatcher's absolute yellow clock.
  if(id===c.lastSkill && !pending && !(c.dispatcher && s.zones.some(z=>z.shock))) {
    // Half a dash covers the radius. Walking one rail also clears it, while
    // merely finishing the short approach to a target may still leave it live.
    const echo={name:'工具回响',toolEcho:true,x:s.x,radius:48,damage:ENEMY_DEFS.loopDrone.damage,
      frames:echoFrames,duration:echoFrames,created:s.waveFrame};
    if(c.consensus && (s.zones.length || s.enemies.some(e=>e.warp || e.sail || e.feeding))) {
      if(c.deferredEcho) return;
      c.deferredEcho=echo;
    } else s.zones.push(echo);
    c.echoes++;
  }
  c.lastSkill=id;
}

export function dock(s,e,role) {
  const c=s.campaign;
  if(role==='relay') {
    e.relay=true;e.beam=DIVE_FRAME;e.born=s.waveFrame;
  } else if(role==='bee') {
    // Only one worker per opening. It replaces a drone, not a bonus spawn.
    e.bee=true;e.beam=DIVE_FRAME;e.returnX=360-e.x;
    e.repairTarget=s.enemies.find(t=>t.type==='dependency-brute' && t.x===e.returnX);
  } else if(role==='solo') {
    e.radius=26;e.solo=true;
  } else if(e.type==='loop-drone' && !e.sac) {
    e.orbit=0;e.railX=e.x;e.speed*=2.25;
  } else if(role==='front') {
    e.radius=26;
    c.pair=dependency(e,null);
  } else if(role==='rear') {
    e.radius=26;c.pair.rear=e;
  } else if(role==='tether' && c.level.modifiers.includes(MODIFIER_DEFS.dependencySplice.id)) {
    const pair=c.pair;
    pair.extra=e;pair.extraUntil=s.waveFrame+120;
    e.freeSpeed=e.speed;e.speed=pair.rear.speed;
  }
  if(c.hub && s.rt.wave===c.level.victory.waves && (role==='front' || role==='rear')) {
    e.anchor=role==='front'?1:-1;e.freeSpeed=e.speed;e.speed=0;
  }
}

export const dependency=(front,rear)=>({front,rear,extra:null,extraUntil:0,cutUntil:0});

// Sample elapsed combat intervals, including permanent breaks, not just
// stamp time. A gap between groups must never extend the previous streak.
export function measureBare(s) {
  const c=s.campaign;
  const exposed=(!c.pair || s.waveFrame<c.pair.cutUntil) && s.enemies.some(e=>e.hp>0 && e.type==='dependency-brute');
  c.bare=exposed?c.bare+1:0;
  c.longestBare=Math.max(c.longestBare,c.bare);
}

export function reroute(s,bait) {
  const c=s.campaign;
  if(bait.hp<=0) {c.disarmed++;return;}
  bait.hp=0;
  const candidates=s.enemies.filter(e=>e.hp>0 && !e.fake && !e.severed && !e.sac).sort((a,b)=>a.hp-b.hp);
  const front=candidates.find(e=>e.type==='dependency-brute'),rear=candidates.find(e=>e.type==='loop-drone');
  if(!front || !rear || c.pair?.rear===rear) return;
  // Move the socket, not the drone's position or health. A live stamp cut
  // on the old group lasts until its original deadline.
  const cutUntil=c.pair?.cutUntil??0;
  c.pair=dependency(front,rear);c.pair.cutUntil=cutUntil;c.reroutes++;
  s.notice={text:'调度换接 · 先断无人机',life:1.25};
}

// Only at wave start, after the 2- or 4-body formation and before combat.
// The little scraps use the non-paying decoy path, not the main wave plan.
export function addNoise(s) {
  const {amount,enemy}=MODIFIER_DEFS.slopEcho.effect;
  const returnX=s.campaign.garden?360-s.plan[0].x:s.enemies.find(e=>e.bee).returnX;
  for(let i=0;i<amount;i++) {
    const x=returnX+(i%2?Math.sign(180-returnX)*64:0);
    s.enemies.push({id:++s.serial,type:enemy,x,y:224+31*i,speed:9,radius:12,hp:1,maxHp:1,
      noise:true,fake:true,ttl:240});
  }
}

export function repairStep(s,e) {
  if(s.frost || --e.beam) return;
  const target=e.repairTarget;
  if(!target || target.hp<=0 || target.hp>=target.maxHp) return;
  const restored=Math.min(target.maxHp-target.hp,ENEMY_DEFS.loopDrone.hp);
  target.hp+=restored;s.campaign.repairs++;
  s.notice={text:`补链蜂 · 重构体修复 ${Math.round(restored)} 点`,life:1.25};
}

// Apply just the vertical change on the orbit, not an absolute y, so an
// intervening knockback remains effective after the next revolution.
export function orbitStep(s,e) {
  const previous=orbitAngle(e.orbit),angle=orbitAngle(++e.orbit);
  e.y+=14*(Math.cos(previous)-Math.cos(angle));
  if(e.orbit===DIVE_FRAME) {
    e.x=e.railX;s.campaign.rushes++;
  } else e.x=e.railX+18*Math.sin(angle);
}

function release(pair) {
  if(!pair.extra) return;
  pair.extra.speed=pair.extra.freeSpeed;pair.extra=null;
}
export function unlink(s) {
  const {pair,dispatcher}=s.campaign;
  if(!pair) return;
  if(dispatcher) pair.front.severed=pair.rear.severed=true;
  release(pair);
  s.campaign.pair=null;
}
export function leavePair(s,e) {
  const pair=s.campaign.pair;
  if(e===pair.extra) release(pair);
  else if(e===pair.front || e===pair.rear) unlink(s);
}
export function linkStep(s) {
  const pair=s.campaign.pair;
  if(s.waveFrame>=pair.extraUntil) release(pair);
  if(!pair.front.hub && Math.abs(pair.front.y-pair.rear.y)>=104) {
    s.campaign.splits++;unlink(s);
    s.notice={text:'拉开断链 · 集火重构体',life:1.25};
  }
}
export function freezePair(s) {
  const {front,rear}=s.campaign.pair;
  if(front.anchor) return; // Freeze the rotating arm in place for a through shot.
  if(front.hub) {s.campaign.splits++;unlink(s);return;}
  rear.y=Math.max(32,rear.y-40);
  linkStep(s);
}
// Check the actual collision history of one main projectile. Forks copy
// that history, but never count as a through shot on their own.
export function piercePair(s,b,e) {
  const {front,rear}=s.campaign.pair;
  if((e===front && b.hit.includes(rear.id)) || (e===rear && b.hit.includes(front.id))) {
    if(front.anchor) s.campaign.hubPierces++;
    s.campaign.pierces++;unlink(s);
    s.notice={text:'贯穿断链 · 共享护盾解除',life:1.25};
  }
}
export function sharedHit(s,e,amount,kind) {
  const c=s.campaign;
  linkStep(s); // A knockback can have changed the gap in this very hit batch.
  const pair=c.pair;
  if(!pair || kind==='train' || (e!==pair.front && e!==pair.rear && e!==pair.extra)) return amount;
  if(c.cutter && !c.cutUsed) {
    c.cutUsed=true;c.cuts++;pair.cutUntil=s.waveFrame+(c.cutMaster?120:60);
    if(c.cutMaster) {
      // Sever one branch, even if the main link later comes back. The
      // worker's interception timer is independent of the repair target.
      const bee=s.enemies.find(t=>t.hp>0 && t.beam && t.repairTarget===pair.front);
      if(bee) { bee.repairTarget=null;c.sideCuts++; }
      else if(pair.extra) { release(pair);c.sideCuts++; }
    }
  }
  if(s.waveFrame<pair.cutUntil) return amount;
  return amount*(1-(e===pair.extra?splice:shared).amount);
}

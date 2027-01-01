import { MODIFIER_DEFS, RULE_DEFS } from '../data/content.js';

const splice=MODIFIER_DEFS.dependencySplice.effect;
const halfWidth=RULE_DEFS.lostMiddle.effect.width/2;

// Both shield towers are real, marching context eaters from the last pack.
// The core and the attached mite don't add new targets to the catalogue.
export function mountGate(s,e) {
  const hp=2*Math.round(e.maxHp*s.campaign.level.bossMultiplier);
  Object.assign(e,{boss:true,gate:true,radius:34,y:104,speed:0,hp,maxHp:hp,phase:1});
}
export function attachWall(s,e,pack) {
  if(pack.wall) e.wall=true;
  if(pack.splice) {
    const wall=s.enemies.find(t=>t.wall && Math.abs(t.x-e.x)<=64);
    // A shielded sprinter travels with its escort, rather than overtaking
    // both towers before the pilot can cross over from the leading column.
    if(wall) {
      e.splice=wall.id;e.linkUntil=s.waveFrame+120;
      e.freeSpeed=e.speed;e.speed=wall.speed;
    }
  }
}
function releaseMite(e) {
  e.splice=null;e.speed=e.freeSpeed;
}
export function severWall(s,e) {
  if(!e?.wall) return;
  e.wall=false;s.campaign.severed++;
  for(const t of s.enemies) if(t.splice===e.id) releaseMite(t);
}
export function freezeWalls(s) {
  const core=s.enemies.find(e=>e.gate && e.phase===1 && e.hp>0);
  if(!core || !s.enemies.some(e=>e.wall)) return;
  for(const e of s.enemies) severWall(s,e);
  core.counter=true;
}
export function pierceWall(s,b) {
  severWall(s,s.enemies.find(t=>t.id===b.wallId));
  s.campaign.through++;
  s.notice={text:'贯穿盾墙 · 直击守门者',life:1.25};
}
function surge(s,source,side) {
  // Cover the central 120 units plus the near inner track. Both outer
  // tracks remain safe even on the wide side (distance 96 > radius 92).
  s.zones.push({name:'洪潮',surge:true,source,x:180+32*side,radius:halfWidth+32,
    frames:96,duration:96,damage:12,created:s.waveFrame});
  if(source) source.frames=216;
  s.campaign.surges++;
}
export function finishSurge(s,z) {
  s.campaign.mud={x:z.x,radius:z.radius,until:s.waveFrame+150};
  for(const e of s.enemies) if(e.hp>0 && !e.fake && Math.abs(e.x-180)<=halfWidth) {
    e.rot=Math.min(RULE_DEFS.contextRot.effect.maxStacks,(e.rot||0)+1);
  }
}
export function gateHit(s,e,amount,kind) {
  if(e.splice && kind!=='train') return amount*(1-splice.amount);
  if(!e.gate) return amount;
  if(e.phase===1 && kind!=='bore' && kind!=='train') {
    const walls=s.enemies.filter(t=>t.wall).length;
    amount=amount*(100-35*walls)/100;
  }
  if(e.phase===2 && s.zones.some(z=>z.source===e)) amount*=.4;
  const loss=Math.min(amount,e.hp-(e.phase===1?e.maxHp/2:0));
  if(e.hp-loss===e.maxHp/2 && e.phase===1) {
    for(const t of s.enemies) severWall(s,t);
    e.phase=2;e.counter=false;e.x=360-e.x;
    e.side=Math.sign(e.x-180);
    surge(s,e,e.side);
  } else if(loss===e.hp) {
    s.zones=s.zones.filter(z=>z.source!==e);
    s.campaign.mud=null;
  }
  return loss;
}
export function gateStep(s,dispatch) {
  if(s.rt.wave<s.campaign.level.victory.waves) {
    // Teach a single front, then alternate banks 5.5s apart. The first
    // puddle recedes before the second one and the boot loan can recharge.
    const side=s.rt.wave===2?1:-1;
    if(s.waveFrame===96) surge(s,null,side);
    if(s.rt.wave>1 && s.waveFrame===426) surge(s,null,-side);
    return;
  }
  const core=s.enemies.find(e=>e.gate && e.hp>0);
  if(!core) return;
  for(const e of s.enemies) if(e.splice && s.waveFrame>=e.linkUntil) releaseMite(e);
  if(core.counter) {
    if(!s.frost) core.counter=false;
    else if(Math.abs(s.x-180)>=104) {
      core.counter=false;s.campaign.returns++;
      dispatch(s,core.x,false,true);
      s.notice={text:'边轨回冲 · 直奔守门者',life:1.25};
    }
  }
  if(core.phase===2 && !--core.frames) {
    core.side*=-1;
    surge(s,core,core.side);
  }
}

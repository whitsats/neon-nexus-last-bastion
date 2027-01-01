import { RULE_DEFS, ENEMY_DEFS } from '../data/content.js';
import { dock, dependency } from './harbor.js';
import { warnRing } from './bosses.js';

export function reefState(level,profile,practice) {
  const {equipped,mastered,cleared}=profile.campaign;
  const reef=level.zoneNumber===7,lord=level.id==='n07-b';
  const wait=practice!=='base' && equipped.includes('wait');
  const waitLoan=lord && wait && !practice && !mastered.includes('wait') && !cleared.includes(level.id);
  return {reef,lord,wait,waitLoan,waitMaster:wait && (waitLoan || mastered.includes('wait')),
    waitUses:0,waitShots:0,waitHits:0,firstHits:[],peakDebt:0,swims:0,tails:0,turns:0,backs:0,sideHits:0,
    wakes:0,wakeLoss:0,splices:0,crashes:0,feints:0,braces:0,landings:0,ripostes:0,crashLoss:0};
}
export function resetReef(c) {
  c.waitUsed=false;c.tracking=0;c.trackUntil=0;c.releaseFrame=null;c.wakeAt=null;c.wakeX=null;
}
export function released(s) {
  const c=s.campaign;
  c.releaseFrame=s.waveFrame;
  if(!c.wait || c.waitUsed) return;
  c.waitUses++;c.waitUsed=true;c.tracking=c.waitMaster?3:1;
  c.trackUntil=c.waitMaster?s.waveFrame+240:Infinity;
}
export function recordContact(s,b) {
  const c=s.campaign;
  if(c.releaseFrame!==null && c.releaseFrame!==undefined) {
    c.firstHits.push(s.waveFrame-c.releaseFrame);c.releaseFrame=null;
  }
  if(b.volley?.seek && !b.volley.tracked) {b.volley.tracked=true;c.waitHits++;}
}
export function reefEntry(s,e,pack) {
  const role=pack.role,c=s.campaign;
  if(pack.boss) {
    const hp=4*Math.round(e.hp*c.level.bossMultiplier);
    Object.assign(e,{boss:true,lord:true,phase:1,speed:0,y:270,radius:34,hp,maxHp:hp,nextDive:1});
  } else if(role==='eel' || role==='reefEel') {
    Object.assign(e,{eel:true,bank:e.x,y:113,speed:0,cruise:e.speed,queued:'sail',hp:48,maxHp:48});
  } else if(role==='crab') {
    Object.assign(e,{crab:true,face:Math.sign(180-e.x),queued:'flip',y:110,hp:66,maxHp:66,returnX:360-e.x});
  } else if(role==='reefSmith') {
    Object.assign(e,{smith:true,queued:'pin',returnX:360-e.x,hp:42,maxHp:42,y:138});
  } else if(role==='reefBee') {
    dock(s,e,'bee');e.y=190;e.hp=e.maxHp=44;
  } else if(role==='ghost') { e.destination=360-e.x;e.queued='warp'; }
  else if(role==='wraith') e.chargeArc=12;
  else if(role==='front' || role==='rear' || role==='solo') dock(s,e,role);
  if(e.queued && !busy(s) && !s.frost && !c.outage) beginTell(s,e);
}

// One lane-action slot. The absolute 503 clock owns the other slot even
// when its border is dark. Don't replace a warning on a later spawn.
const busy=s=>s.zones.length || s.enemies.some(e=>e.hp>0 && (e.warp || e.sail || e.flip || e.pin || e.beam || e.feeding));
function impact(s,name,kind,x,frames,damage,source) {
  s.zones.push({name,[kind]:true,x,frames,duration:frames,damage,source,radius:kind==='crash'?56:40,created:s.waveFrame});
}
function linkLanding(s,e) {
  const c=s.campaign;
  if(!c.links || c.pair) return;
  const anchor=s.enemies.find(t=>t.solo && t.hp>0);
  if(!anchor) return;
  c.pair=dependency(anchor,e);c.splices++;e.y=anchor.y-70;
  const extra=s.enemies.find(t=>t.orbit!==undefined && t.hp>0);
  if(extra) {
    c.pair.extra=extra;c.pair.extraUntil=s.waveFrame+120;
    extra.freeSpeed=extra.speed;extra.speed=e.speed;
  }
}
function advance(s,e) {
  const c=s.campaign;
  if(e.sail) {
    e.sail--;const age=144-e.sail;
    e.x=e.bank+(360-2*e.bank)*Math.min(age,144-age)/72;
    if(!e.sail) {e.speed=e.cruise;c.swims++;}
  } else if(e.flip && !--e.flip) {
    e.face*=-1;c.turns++;e.queued='flip';
  } else if(e.warp && !--e.warp) {
    e.x=e.destination;e.y+=48;c.warps++;linkLanding(s,e);
  } else if(e.pin && !--e.pin) {
    for(const t of s.enemies) if(!t.fake && t.hp>0 && (t.x===52 || t.x===308)) {
      t.x=360-t.x;if(t.destination) t.destination=360-t.x;
    }
    c.flips++;s.notice={text:'错位换列 · 看新落点',life:1.2};
  }
  if(e.chargeArc && !--e.chargeArc) e.queued='arc';
}
export function reefStep(s) {
  const c=s.campaign,frame=s.waveFrame;
  const core=s.enemies.find(e=>e.lord && e.hp>0);
  if(core) {
    if(frame>=core.nextDive && !s.zones.length) {
      core.diving=true;core.response=null;
      if(core.phase===2 && !core.feint) { core.feint=frame+48;core.echoX=360-core.x; }
      if(core.feint && frame<core.feint) return;
      const x=core.feint?core.x:360-core.x;
      if(core.feint) {c.feints++;core.feint=0;}
      impact(s,'撞击','crash',x,102,16,core);c.crashes++;
    }
    return;
  }
  if(!s.frost && !c.outage) for(const e of s.enemies) if(e.hp>0) advance(s,e);
  if(busy(s)) return;
  if(c.lord && frame>=c.nextRing && s.sent<s.plan.length) {
    warnRing(s,null);c.nextRing=frame+RULE_DEFS.jsonParseError.effect.interval*60;return;
  }
  if(c.wakeAt && frame>=c.wakeAt) {
    c.wakeAt=null;c.wakes++;impact(s,'余浪','wake',c.wakeX??s.x,66,6);return;
  }
  if(s.frost || c.outage) return;
  const next=s.enemies.find(e=>e.hp>0 && e.queued);
  if(next) beginTell(s,next);
}
function beginTell(s,next) {
  const c=s.campaign,frame=s.waveFrame;
  const key=next.queued;next.queued=null;
  if(key==='arc') {
    impact(s,'青弧','arcShot',s.x,72,ENEMY_DEFS.quotaWraith.damage,next);c.arcShots++;
  } else {
    next[key]={warp:60,sail:144,flip:90,pin:108}[key];
    if(key==='warp' && (c.links || c.id==='n07-r2') && !c.wakeAt) {
      c.wakeAt=frame+60;
      // The control lesson tests waiting at the announced destination. Keep
      // the marker even if the pilot intercepts the ghost before it lands.
      c.wakeX=c.id==='n07-r3'?next.destination:null;
    }
  }
}
export function shellHit(s,e,origin,amount) {
  if(origin===e.x) return amount;
  if((origin-e.x)*e.face>0) {s.campaign.sideHits++;return amount*.35;}
  e.openBack=true;s.campaign.backs++;return amount*1.5;
}
export function arrive(s,z,inside) {
  const c=s.campaign,e=z.source;
  const brace=inside && s.guard && !z.evade;
  e.diving=false;e.punished=false;e.x=brace?360-z.x:z.x;e.nextDive=s.waveFrame+156;
  e.response=brace?'counter':!inside || z.evade?'timed':null;
  if(brace) c.braces++;
}
export function lordHit(s,e,amount) {
  if(e.response) {
    if(!e.punished) {
      if(e.response==='counter') s.campaign.ripostes++;else s.campaign.landings++;
      e.punished=true;
    }
    amount*=1.5;
  }
  const limit=e.hp-(e.phase===1?e.maxHp/2:0);
  if(amount<limit) return amount;
  s.zones=s.zones.filter(z=>z.source!==e);
  if(e.phase===1) {
    Object.assign(e,{phase:2,x:360-e.x,diving:true,nextDive:s.waveFrame+1,response:null});
    s.notice={text:'两次换位 · 看实线真落点',life:1.4};
  }
  return limit;
}

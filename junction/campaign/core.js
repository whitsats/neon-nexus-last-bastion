import {RULE_DEFS} from '../data/content.js';
import {dependency,dock,unlink} from './harbor.js';
import {reefEntry,reefStep} from './reef.js';
import {requestBlock,vaultEntry} from './vault.js';
import {ringEntry,ringStep} from './ring.js';

const period=RULE_DEFS.service503.effect.interval*60;
export const orders=['共盾 · 拆开两端','护甲 · 多段破甲','抗性 · 换标签'];
export function coreState(level,profile,practice) {
  const {equipped,mastered,cleared}=profile.campaign;
  const relayStamp=practice!=='base' && equipped.includes('relay'),finale=level.id==='n10-b';
  const relayLoan=finale && relayStamp && !practice && !mastered.includes('relay') && !cleared.includes(level.id);
  return {consensus:level.zoneNumber===10,arbiter:level.id==='n10-e',finale,
    relayStamp,relayLoan,relayMaster:relayStamp && (relayLoan || mastered.includes('relay')),
    relaySaved:0,relayUses:[0,0],batteries:0,isolationLoss:0,locks:0,orders:0,
    pulseLoss:0,lastTrains:0,chainBreaks:0,openHits:0,switchedHits:0,finalBursts:0};
}
export function resetCore(s) {
  const c=s.campaign;
  if(c.relayStamp) c.handed=[false,false];
  if(!c.consensus) return;
  c.barrier=null;c.deferredEcho=null;c.order=0;c.nextOrder=240;c.slope=null;
  if(c.id==='n10-r3') {
    c.toolLoop=s.rt.wave===1;c.quota=c.price=s.rt.wave===3;
  }
}
// Only paid casts enter here. A ready receiver cannot bank unused time.
export function handOff(s,id) {
  const c=s.campaign,i=s.skills.indexOf(id);
  if(c.handed[i] || (i===1 && !c.relayMaster)) return;
  c.handed[i]=true;
  const to=s.skills[1-i],saved=Math.min(1,s.cooldowns[to]);
  if(!saved) return;
  s.cooldowns[to]-=saved;c.relayUses[i]++;c.relaySaved+=saved;
  s.notice={text:`接力 ${i+1} → ${2-i} · 冷却 −${saved.toFixed(1)} 秒`,life:1.25};
}

function tune(e,c) {
  e.plates=c.order===1?1:0;
  e.hunter=c.order===2;e.streakHits=0;e.resist=e.hunter?.25:0;e.tag=e.hunter?'gun':null;
  if(e.hunter) c.resists++;
}
function arbitrate(s) {
  const c=s.campaign;
  if(c.pair) unlink(s);
  c.order=(c.order+1)%orders.length;c.orders++;c.nextOrder+=240;
  const live=s.enemies.filter(e=>e.hp>0 && !e.fake);
  for(const e of live) tune(e,c);
  if(!c.order && live.length>=2) c.pair=dependency(live[0],live[1]);
  s.notice={text:`仲裁 · ${orders[c.order]}`,life:1.2};
}

export function coreEntry(s,e,pack) {
  const c=s.campaign,role=pack.role;
  if(pack.boss) {
    const hp=5*Math.round(e.hp*c.level.bossMultiplier);
    Object.assign(e,{boss:true,nexus:true,hp,maxHp:hp,phase:1,y:268,radius:34,speed:0,nextPulse:12});
  } else if(role==='solo' && c.finale) {
    const core=s.enemies.find(t=>t.nexus);
    Object.assign(e,{radius:26,y:332,speed:0});c.pair=dependency(e,core);
  } else if(role==='tower') {
    Object.assign(e,{tower:true,hp:108,maxHp:108,speed:30,y:112,nextRay:s.waveFrame+1});
  } else if(role==='coreCrow') {
    Object.assign(e,{crow:true,hp:42,maxHp:42,y:100,record:15});
  } else if(role==='hunter') ringEntry(s,e,pack);
  else if(role==='colossus' || role==='worm') vaultEntry(s,e,pack);
  else if(role==='front' || role==='rear' || role==='solo' || role==='tether') dock(s,e,role);
  else if(role==='reefEel' || (role==='ghost' && !c.arbiter)) reefEntry(s,e,pack);
  else if(role==='wraith' && c.quota) e.chargeArc=12;
  if(c.arbiter) tune(e,c);
}

export const telling=s=>s.enemies.some(e=>e.hp>0 && (e.warp || e.sail || e.feeding));
function warn(s,e,isolation) {
  const frames=isolation?78:e.phase===3?66:84;
  s.zones.push({name:isolation?'隔离射线':'共识脉冲',isolation,pulse:!isolation,source:e,
    x:s.x,radius:isolation?34:42,damage:isolation?8:11,duration:frames,frames,created:s.waveFrame});
}
export function coreStep(s) {
  const c=s.campaign,frame=s.waveFrame;
  if(c.barrier && (c.barrier.until<=frame || c.barrier.source.hp<=0)) c.barrier=null;
  if(c.arbiter && frame>=c.nextOrder) arbitrate(s);
  if(c.id==='n10-r1') reefStep(s);
  if(s.zones.length || telling(s)) return;
  if(c.deferredEcho) {
    s.zones.push({...c.deferredEcho,created:frame});c.deferredEcho=null;return;
  }
  // Arbitration always occupies one cue. Never start a 78-frame shot that
  // would collide with the red border's fixed 60-frame advance notice.
  if(c.arbiter && (c.outage || Math.round(s.rt.time*60)%period>=period-138)) return;
  const boss=s.enemies.find(e=>e.nexus && e.hp>0);
  if(boss && frame>=boss.nextPulse) {
    warn(s,boss,false);boss.nextPulse=frame+222;return;
  }
  if(s.frost || c.outage) return;
  const tower=s.enemies.find(e=>e.hp>0 && e.nextRay<=frame);
  if(tower) {warn(s,tower,true);tower.nextRay=frame+240;return;}
  if(c.arbiter) ringStep(s);
}
export function isolateLane(s,z) {
  if(z.source.hp<=0 || z.evade) return;
  s.campaign.barrier={x:z.x,source:z.source,until:s.waveFrame+96};s.campaign.locks++;
}
export function breakBattery(s,e) {
  const c=s.campaign;
  s.zones=s.zones.filter(z=>z.source!==e);
  if(c.barrier?.source===e) c.barrier=null;
  c.batteries++;
}

// Shared damage is applied before this gate. A second hit in the same
// volley sees the new phase, but the first hit never carries overkill.
export function nexusHit(s,e,amount,kind,tag) {
  const c=s.campaign,frame=s.waveFrame;
  if(e.phase===1) {
    if(c.pair) amount*=.35;
    else if(!c.chainBreaks) c.chainBreaks++;
  } else if(e.phase===2) {
    if(frame<e.release || c.blocks.length) amount*=.35;
    else {c.openHits++;amount*=1.5;}
  } else {
    if(e.lastTag!==tag) {amount*=1.5;c.switchedHits++;}
    if(kind==='train') {amount*=1.8;c.lastTrains++;}
    if(kind==='burst') c.finalBursts++;
  }
  e.lastTag=tag;
  const limit=e.hp-e.maxHp*[0,.5,.25,0][e.phase];
  if(amount<limit) return amount;
  s.zones=s.zones.filter(z=>z.source!==e);
  if(e.phase===3) return limit;
  if(c.pair) unlink(s);
  e.phase++;e.x=360-e.x;c.blocks=[];c.pendingBlocks=[];
  if(e.phase===2) {
    e.release=frame+72;e.nextPulse=e.release+24;
    requestBlock(s,e.x);requestBlock(s,180);
    s.notice={text:'核心换边 · 清页后等解封',life:1.4};
  } else {
    Object.assign(e,{hunter:true,tag,resist:.25,streakHits:0,nextPulse:frame+24});
    c.resists++;s.charge=s.capacity;
    s.notice={text:'最后一问 · 换标签，末车已满',life:1.4};
  }
  return limit;
}

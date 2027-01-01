import { RULE_DEFS, MODIFIER_DEFS } from '../data/content.js';
import { LIMIT, PLAYER_Y } from '../mission.js';
import { plant } from './garden.js';

const coat=MODIFIER_DEFS.overfitCoat.effect,score=MODIFIER_DEFS.benchmarkScore.effect;
const ghosts=RULE_DEFS.hallucination.effect;
export const tagNames={gun:'普攻',skill:'技能',star:'引星',train:'列车'};
const clock=s=>Math.round(s.rt.time*60);
export function ringState(level,profile,practice) {
  const {equipped,mastered,cleared}=profile.campaign;
  const shiftStamp=practice!=='base' && equipped.includes('shift'),judge=level.id==='n09-b';
  const shiftLoan=judge && shiftStamp && !practice && !mastered.includes('shift') && !cleared.includes(level.id);
  return {ring:level.zoneNumber===9,judge,scoring:level.modifiers.includes(MODIFIER_DEFS.benchmarkScore.id),
    shiftStamp,shiftLoan,shiftMaster:shiftStamp && (shiftLoan || mastered.includes('shift')),
    shiftUses:0,shiftDamage:0,nextShift:0,firstResist:null,resists:0,breaksMade:0,inherited:0,
    copyLoss:0,verdictLoss:0,copies:0,verdicts:0,rotations:0,unmasked:0,exploits:0};
}
export function resetRing(c) {
  c.previousHit=null;
  if(!c.ring) return;
  c.incomingTag=c.scoring?c.leadingTag:null;c.leadingTag=null;c.damageByTag={};c.slope=null;
}
function adapt(s,e,tag,factor) {
  const c=s.campaign;
  e.tag=tag;e.resist=factor;c.resists++;c.firstResist??=clock(s);
}
function image(s,e) {
  if(s.enemies.length>=LIMIT || s.enemies.filter(t=>t.fake && t.hp>0).length>=ghosts.maxActive) return false;
  const hp=e.judge?22:1;
  s.enemies.push({id:++s.serial,original:e.id,type:e.type,x:360-e.x,y:e.judge?324:e.y+36,speed:e.speed,
    ttl:e.judge?720:ghosts.duration*60,hp,maxHp:hp,fake:true,fakeHunter:!e.judge,reflection:!!e.judge,radius:e.judge?30:20,
    // 24 frames to notice the swap plus 38 to leave the expanded 145px
    // auto-aim cone. The copy solidifies as the next verdict starts.
    unfold:e.judge?72:0});
  return true;
}
export function ringEntry(s,e,pack) {
  const c=s.campaign;
  if(pack.role==='crow' || pack.role==='reviewCrow') {
    Object.assign(e,{crow:true,y:100,record:15});
  } else if(e.type==='benchmark-stalker') {
    // The opening hunter must survive four ordinary hits even after the
    // automatic twin star. Later hunters keep the catalogue's normal HP.
    const hp=pack.boss?4*Math.round(e.hp*c.level.bossMultiplier):e.hp+(s.sent===1?72:0);
    Object.assign(e,{hunter:true,mimic:true,hp,maxHp:hp,streakHits:0,resist:0});
    if(pack.boss) Object.assign(e,{boss:true,judge:true,phase:1,radius:33,y:302,speed:0,openUntil:0,nextVerdict:1});
    else if(c.id==='n09-r1') e.nextVerdict=s.waveFrame+16;
    if(c.incomingTag) {adapt(s,e,c.incomingTag,score.amount);c.incomingTag=null;c.inherited++;}
    if(c.id==='n09-e') image(s,e);
  } else plant(s,e,pack);
}

// Capture the aim at launch, not the pilot's position one second later.
// Reflect that vector from the crow to the player's rail. At cold start
// (no shot yet), a straight sightline to the pilot is the fallback.
export function recordDirection(s,target) {
  s.campaign.slope=(s.x-target.x)/(PLAYER_Y-target.y);
}
export function ringStep(s) {
  const c=s.campaign;
  for(const e of s.enemies) {
    if(e.hp<=0 || e.fake) continue;
    if(e.judge && e.needsImage && image(s,e)) e.needsImage=false;
    if(s.zones.length || (s.frost && !e.boss)) continue;
    if(e.record && !--e.record) {
      const x=c.slope===null?s.x:Math.max(26,Math.min(334,e.x+c.slope*(PLAYER_Y-e.y)));
      s.zones.push({name:'复写回放',copyShot:true,x,fromX:e.x,fromY:e.y,radius:39,damage:9,
        duration:78,frames:78,created:s.waveFrame});c.copies++;
    } else if(e.nextVerdict<=s.waveFrame) {
      const frames=e.phase===2?66:84;
      s.zones.push({name:e.judge?'裁决':'猎线',verdict:true,source:e,x:s.x,radius:40,damage:e.judge?12:6,
        duration:frames,frames,created:s.waveFrame});c.verdicts++;
      e.nextVerdict=e.judge?s.waveFrame+frames+150:Infinity;
    }
  }
}
export function revealJudge(s,e) {
  const core=s.enemies.find(t=>t.id===e.original && t.judge && t.hp>0);
  if(!core) return;
  core.openUntil=s.waveFrame+240;core.glow=4;s.campaign.unmasked++;
  s.zones=s.zones.filter(z=>z.source!==core);
  s.notice={text:'假裁判碎裂 · 真身易伤 4 秒',life:1.25};
}
function finishPhase(s,e,tag) {
  const c=s.campaign;
  s.zones=s.zones.filter(z=>z.source!==e);
  if(e.phase===1) {
    e.phase=2;e.x=360-e.x;e.nextVerdict=s.waveFrame+72;
    e.streakHits=0;e.resist=0;e.tag=null;
    adapt(s,e,c.leadingTag??tag,score.amount);
    e.needsImage=!image(s,e);
    s.notice={text:'裁判换边 · 追紫环或先拆镜像',life:1.25};
  } else for(const t of s.enemies) if(t.reflection) t.hp=0;
}

// Hit processing is deliberately non-recursive. Neither excess damage nor
// the stamp itself feeds the scoreboard, four-hit streak or next switch.
export function ringHit(s,e,amount,tag,fx) {
  const c=s.campaign;
  // Let shots already in flight pass through the forming image. In particular
  // the phase-changing rail or burst must not also count as clearing the copy.
  if(e.reflection && e.unfold) return 0;
  if(e.fake || amount<=0) return amount;
  const switched=e.tag && e.tag!==tag;
  if(e.hunter) {
    if(switched) {
      if(e.resist) {c.breaksMade++;fx(s,'ok',e.x,e.y+28,'换招破抗');}
      e.streakHits=0;e.resist=0;
    }
    amount*=1-e.resist;
    e.tag=tag;
    if(++e.streakHits===coat.hits && e.hp>amount) adapt(s,e,tag,coat.amount);
  }
  const ceiling=e.boss && e.phase===1?e.hp-e.maxHp/2:e.hp;
  if(e.judge) {
    if(e.openUntil>s.waveFrame) {amount*=1.6;c.exploits++;}
    else if(switched) {amount*=1.4;c.rotations++;}
  }
  if(c.scoring) {
    const totals=c.damageByTag;
    totals[tag]=(totals[tag]||0)+Math.min(ceiling,amount);
    if(!c.leadingTag || totals[tag]>totals[c.leadingTag]) c.leadingTag=tag;
  }
  if(c.shiftStamp && (tag==='gun' || tag==='skill')) {
    if(c.previousHit && c.previousHit!==tag && clock(s)>=c.nextShift && amount<ceiling) {
      const extra=Math.min(ceiling-amount,c.shiftMaster?14:8);
      c.nextShift=clock(s)+240;c.shiftUses++;c.shiftDamage+=extra;
      fx(s,'ok',e.x,e.y+18,`换挡 +${Math.round(extra)}`);
      amount+=extra;
    }
    c.previousHit=tag;
  }
  if(e.judge && amount>=ceiling) {finishPhase(s,e,tag);return ceiling;}
  return amount;
}

import { RULE_DEFS } from '../data/content.js';

const ring=RULE_DEFS.jsonParseError.effect;
const PULSE=180, OPEN=180;

// The chapter finale uses a separate core for each half. The engine still
// sees a single target and settles the kill, XP and train charge only once.
export function mountParser(s,e) {
  const hp=2*Math.round(e.maxHp*s.campaign.level.bossMultiplier);
  // The fixed rotor is wider than a mobile enemy. With four fan pellets
  // the central pair otherwise straddles it by 28px for the entire fight.
  Object.assign(e,{boss:true,radius:32,y:104,speed:0,hp,maxHp:hp,phase:1,state:'pulse',frames:PULSE,stagger:0});
}

export function warnRing(s,source) {
  // Staggered openings, one on either side. The furthest point from its
  // nearest opening is 96 units (0.41s on foot); the tell lasts 1.6s.
  const left=source?(source.x<180)===(source.phase===1):s.plan[0].x<180;
  const gaps=left?[52,244]:[116,308];
  s.zones.push({name:'解析环',gaps,source,radius:32,frames:96,duration:96,damage:ring.amount,created:s.waveFrame});
  if(source) source.state='ring';
  return s.zones.at(-1);
}

function expose(e) {
  e.state='open';e.frames=OPEN;
}
export function stagger(s,e,amount) {
  if(e.state!=='pulse' || e.hp<=0) return;
  e.stagger+=amount;
  if(e.stagger>=2) {
    expose(e);s.campaign.breaks++;
    s.notice={text:'脉冲打断 · 亮核受伤 +50%',life:1.25};
  }
}
export function parseHit(s,e,amount) {
  const mult=e.state==='ring'?.25:e.state==='open'?1.5:1;
  const loss=Math.min(e.hp-(e.phase===1?e.maxHp/2:0),amount*mult);
  e.hp-=loss;
  if(e.hp===0 || (e.phase===1 && e.hp<=e.maxHp/2)) {
    s.zones=s.zones.filter(z=>z.source!==e);
    if(e.hp>0) {
      e.phase=2;e.x=360-e.x;
      warnRing(s,e);
    }
  }
  return loss;
}

export function parserStep(s,tax) {
  if(s.rt.wave<s.campaign.level.victory.waves) {
    if((s.waveFrame-150)%(ring.interval*60)===0) warnRing(s,null);
    return;
  }
  const e=s.enemies.find(t=>t.boss && t.hp>0);
  if(!e || e.state==='ring' || --e.frames>0) return;
  if(e.state==='open') {
    e.x=360-e.x;e.stagger=0;e.frames=PULSE;e.state='pulse';
  } else {
    s.campaign.penalty={id:s.skills[e.phase-1],left:tax.duration};
    s.campaign.taxes++;
    warnRing(s,e);
  }
}

export function finishRing(s,z,insideGap) {
  const c=s.campaign;
  if(insideGap && !z.evade) {
    c.passed++;
    if(c.slip && !c.slipUsed) {
      c.slipUsed=true;c.slipUses++;
      const seconds=c.slipMaster?2:1;
      c.slipUntil=s.waveFrame+60*seconds;
      s.rush=Math.max(s.rush,seconds);
    }
  } else if(s.guard && !z.evade) c.ringBlocks++;
  if(!z.source) return;
  if(z.source.keeper) {
    const e=z.source;
    if(insideGap && !z.evade) c.focusGaps++;
    if(!insideGap && !z.evade && s.guard && e.chilled) c.coldBlocks++;
    const safe=insideGap || z.evade || (s.guard && e.chilled);
    e.state=safe?'open':'closed';e.openUntil=safe?s.waveFrame+150:0;
    // The zone queue is being filtered; schedule the return on the next tick.
    if(e.phase===2 && !z.second) {e.returning=true;e.nextRing=s.waveFrame+1;}
    return;
  }
  if(insideGap || z.evade) expose(z.source);
  else {
    z.source.state='pulse';z.source.stagger=0;z.source.frames=PULSE;
  }
}

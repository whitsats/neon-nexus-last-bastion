import { dependency, unlink } from './harbor.js';

export function mountHub(s,e) {
  const hp=2*Math.round(e.maxHp*s.campaign.level.bossMultiplier);
  Object.assign(e,{boss:true,hub:true,radius:34,y:96,speed:0,hp,maxHp:hp,phase:1,turn:0,nextStrike:1});
}

// Only the arm freezes. The winch continues winding up a strike at the
// pilot's last position, even after the two real anchor enemies separate.
export function hubStep(s) {
  const core=s.enemies.find(e=>e.hub && e.hp>0);
  if(!core) return;
  if(core.phase===1 && !s.frost) {
    const angle=++core.turn*Math.PI/120;
    for(const e of s.enemies) if(e.anchor) {
      e.x=core.x+e.anchor*42*Math.sin(angle);
      e.y=220+e.anchor*42*Math.cos(angle);
    }
  }
  if(s.waveFrame>=core.nextStrike && !s.enemies.some(e=>e.beam && e.hp>0)) {
    s.zones.push({name:'锚击',anchor:true,source:core,x:s.x,radius:48,damage:12,
      frames:90,duration:90,created:s.waveFrame});
    core.nextStrike=s.waveFrame+180;
  }
}

export function hubHit(s,core,amount,kind,deploy) {
  const pair=s.campaign.pair;
  if(pair?.front.anchor && s.waveFrame>=pair.cutUntil && kind!=='train') amount*=.5;
  const loss=Math.min(amount,core.hp-(core.phase===1?core.maxHp/2:0));
  if(core.hp-loss===(core.phase===1?core.maxHp/2:0)) {
    unlink(s);
    s.zones=s.zones.filter(z=>z.source!==core);
    if(core.phase===1) {
      core.phase=2;core.x=360-core.x;core.nextStrike=s.waveFrame+145;
      // Release surviving guards; they still count in the wave budget.
      for(const e of s.enemies) if(e.anchor) {e.anchor=0;e.speed=e.freeSpeed;}
      deploy(s);
      s.notice={text:'枢纽换边 · 截蜂阻止重连',life:1.25};
    } else {
      for(const e of s.enemies) if(e.relay) e.beam=0;
    }
  }
  return loss;
}

export function relayKill(s,e,kind) {
  if(!e.beam) return;
  e.beam=0;s.campaign.interrupted++;
  if(s.frost && kind==='burst') s.campaign.frozenBursts++;
  s.notice={text:'截断重连 · 集火枢纽',life:1.25};
}

// The spawn tick isn't a full interval. All hits, including the passive
// star at the end of the last visible tick, precede reconnection.
export function reconnect(s,e) {
  if(s.waveFrame===e.born || s.frost || --e.beam) return;
  const core=s.enemies.find(t=>t.hub && t.hp>0);
  if(!core) return;
  s.campaign.pair=dependency(core,e);s.campaign.reconnects++;
  s.notice={text:'枢纽重连 · 击破补链蜂',life:1.25};
}

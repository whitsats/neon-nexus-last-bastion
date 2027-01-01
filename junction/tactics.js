// The reticle, button and collision share the same footprint. Dispatch
// snapshots a track; later movement cannot bend the train's trajectory.
export const onTrack=(x,e)=>Math.abs(e.x-x)<84;
export function aimTrain(s) {
  const x=180+64*Math.round((s.x-180)/64);
  const targets=s.enemies.filter(e=>!e.fake && e.hp>0 && onTrack(x,e)).length;
  const full=s.charge>=s.capacity;
  return {x,targets,full,reason:!full?`${s.charge}/${s.capacity}`:!targets?'移向敌群':''};
}

export function protect(source,escort) {
  source.beacon=true;
  escort.sourceId=source.id;
}
export function shieldSource(s,e) {
  if(!e.sourceId || s.frost) return null;
  return s.enemies.find(b=>b.id===e.sourceId && b.hp>0 && b.beacon);
}

export const EVOLUTIONS={
  rail:{name:'轨道歼灭炮',hint:'纵向激光贯穿目标所在列'},
  bounce:{name:'雷霆网络',hint:'闪电依次击中最多 4 名真敌'},
  fan:{name:'蜂群风暴',hint:'追加 3 枚追踪弹，分头追敌'}
};

// Secondary attacks are not basic volleys: no recursion or free star charges.
export function evolveVolley(s,target,amount,damage,fx) {
  if(!s.evolved) return;
  if(s.untilPulse>0) { s.untilPulse--; return; }
  s.untilPulse=2; s.pulses++;
  const enemies=s.enemies.filter(e=>!e.fake && !e.buried && e.hp>0);
  if(s.shot==='rail') {
    fx(s,'beam',target.x,0);
    for(const e of enemies) if(Math.abs(e.x-target.x)<32) damage(s,e,amount);
  } else if(s.shot==='bounce') {
    let from={x:s.x,y:415};
    for(let n=0;n<4 && enemies.length;n++) {
      const dist=e=>Math.hypot(e.x-from.x,e.y-from.y);
      enemies.sort((a,b)=>dist(a)-dist(b));
      const to=enemies.shift();
      fx(s,'arc',from.x,from.y);
      Object.assign(s.fx.at(-1),{endX:to.x,endY:to.y});
      damage(s,to,amount); from=to;
    }
  } else if(enemies.length) {
    for(let i=0;i<3;i++) s.bullets.push({drone:true,seek:enemies[i%enemies.length].id,
      x:s.x,y:419,fromX:s.x,fromY:419,vx:(i-1)*440,vy:-400,amount:amount+6,life:1.6});
  }
}

export function flyDrone(s,b,dt,damage) {
  const live=e=>!e.fake && !e.buried && e.hp>0;
  const e=s.enemies.find(t=>t.id===b.seek && live(t))??s.enemies.find(live);
  if(!e || (b.life-=dt)<=0) return false;
  b.seek=e.id;
  if(b.life<1.5) {
    const angle=Math.atan2(e.y-b.y,e.x-b.x);
    b.vx=590*Math.cos(angle); b.vy=590*Math.sin(angle);
  }
  b.x+=b.vx*dt; b.y+=b.vy*dt;
  if(Math.hypot(e.x-b.x,e.y-b.y)>18) return true;
  damage(s,e,b.amount); return false;
}

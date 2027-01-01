import { shieldSource } from './tactics.js';

// Order matters: a rail impact and a bounce impact use the same two parts
// very differently. The loadout preview and battle use the same definitions.
const pairs={
  'rail-bounce':{name:'折轨雷',hint:'电击横向最远的另一名敌人，造成 20 伤害。',power:20,shape:'arc',
    select:(at,live)=>live.filter(e=>e!==at).sort((a,b)=>Math.abs(b.x-at.x)-Math.abs(a.x-at.x)).slice(0,1)},
  'rail-fan':{name:'燕尾雷',hint:'向附近三轨各布一枚雷，留存 3 秒，首个触雷的敌人受 24 伤害。',power:24,shape:'mines',
    select:at=>[at]},
  'bounce-rail':{name:'横断光',hint:'横扫命中点前后 46 范围内的一整排敌人，各 14 伤害。',power:14,shape:'row',
    select:(at,live)=>live.filter(e=>Math.abs(e.y-at.y)<=46)},
  'bounce-fan':{name:'震荡弹',hint:'震退命中点周围 96 范围内的敌人 40 距离，各 16 伤害。',power:16,shape:'wave',
    select:(at,live)=>live.filter(e=>Math.hypot(e.x-at.x,e.y-at.y)<=96)},
  'fan-rail':{name:'破城钉',hint:'打掉命中目标的全部护甲，再追加 24 伤害。',power:24,shape:'stake',
    select:at=>[at]},
  'fan-bounce':{name:'双翼电',hint:'向命中点左右各放一道电弧，击中各侧最近的敌人，造成 15 伤害。',power:15,shape:'arc',
    select:(at,live)=>{
      const distance=e=>Math.hypot(e.x-at.x,e.y-at.y);
      live.sort((a,b)=>distance(a)-distance(b));
      return [live.find(e=>e.x<at.x),live.find(e=>e.x>at.x)].filter(Boolean);
    }}
};
export const pairing=({shot,secondary})=>pairs[`${shot}-${secondary}`]??null;

// Trap the next formation even if a rail round one-shots the only enemy.
// At a wall shift the pattern inwards rather than wasting the outer mine.
function spread(s,at,fx) {
  const mid=180+64*Math.max(-1,Math.min(1,Math.round((at.x-180)/64)));
  for(const dx of [-64,0,64]) {
    const x=mid+dx,y=Math.max(120,at.y-42)+(dx?24:0);
    fx(s,'spray',at.x,at.y);
    Object.assign(s.fx.at(-1),{endX:x,endY:y});
    s.mines.push({x,y,frames:180});
  }
  if(s.mines.length>9) s.mines.splice(0,s.mines.length-9);
}
export function mineStep(s,damage,fx) {
  s.mines=s.mines.filter(m=>{
    const e=s.enemies.find(e=>e.hp>0 && !e.fake && !e.buried && !shieldSource(s,e) && Math.hypot(m.x-e.x,m.y-e.y)<=28);
    if(!e) return --m.frames>0;
    fx(s,'burst',m.x,m.y,'',32);
    damage(s,e,pairs['rail-fan'].power);
    return false;
  });
}

// Called only on primary projectile contact, before dealing the main hit.
// Reserve a full charge if the field cannot provide a valid secondary target.
export function crossfire(s,volley,at,damage,fx) {
  if(!s.secondary || !volley || volley.primed || at.fake || at.buried || shieldSource(s,at)) return;
  volley.primed=true;
  s.primer=Math.min(3,s.primer+1);
  if(s.primer<3) return;
  const combo=pairing(s);
  const live=s.enemies.filter(e=>e.hp>0 && !e.buried && !e.fake && !shieldSource(s,e));
  const targets=combo.select(at,live);
  if(!targets.length) return;
  s.primer=0; s.salvos++; s.salvoFlash=.7;
  const {x,y}=at;
  if(combo.shape==='mines') {
    spread(s,at,fx);
    fx(s,'ok',x,Math.max(50,y-34),combo.name);
    return;
  }
  if(combo.shape==='row') fx(s,'row',x,y);
  if(combo.shape==='wave') fx(s,'wave',x,y,'',96);
  if(combo.shape==='stake') fx(s,'stake',x,y);
  for(const e of targets) {
    if(combo.shape==='stake') { e.plates=0; e.rot=0; }
    if(combo.shape==='wave' && !e.boss) e.y=Math.min(e.y,Math.max(24,e.y-40));
    if(combo.shape==='arc') {
      fx(s,combo.shape,x,y);
      Object.assign(s.fx.at(-1),{endX:e.x,endY:e.y});
    }
    damage(s,e,combo.power);
  }
  fx(s,'ok',x,Math.max(50,y-34),combo.name);
}

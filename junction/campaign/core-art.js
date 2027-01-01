import { PLAYER_Y } from '../mission.js';
import { orders } from './core.js';
import { tagNames } from './ring.js';
import { fieldFactor } from './vault.js';
import { linGrad, radGrad, glow, pill, statusStrip, edgeVignette } from './art-helpers.js';

const ink='#07172b',steel='#184467',cyan='#72efff',amber='#ffbe62',white='#fff6df',violet='#debaff';
const seconds=n=>`${(Math.ceil(n/6)/10).toFixed(1)}s`;
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
function line(c,color,width,...points) {
  c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++) c.lineTo(...points[i]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function hex(c,x,y,r,color) {
  c.beginPath();
  for(let i=0;i<6;i++) c.lineTo(x+Math.sin(i*Math.PI/3)*r,y-Math.cos(i*Math.PI/3)*r);
  c.closePath();c.fillStyle=color;c.fill();
}
function tile(w,h,paint) {
  const canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';paint(c);return canvas;
}
// Five independent rails pass through a single relay hub. Only the thin
// signal wires converge: the playable tracks stay aligned all the way down.
function bus(c) {
  rect(c,0,0,360,500,ink);
  rect(c,0,0,360,414,linGrad(c,0,0,0,414,[[0,'#0e2d4f'],[.5,'#09203b'],[1,'#051224']],ink));
  for(const x of [52,116,180,244,308]) {
    rect(c,x-28,0,56,412,linGrad(c,x-28,0,x+28,0,[[0,'#0b223b'],[.5,'#153b5e'],[1,'#0b223b']],'#102e4c'));
    for(const d of [-1,1]) rect(c,x+22*d-1,0,2,411,'#477ea3');
    for(let y=36;y<405;y+=38) {
      line(c,steel,4,[x-19,y],[x-10,y+6],[x+10,y+6],[x+19,y]);
      rect(c,x-4,y+4,8,4,'#4d98b8');
    }
    const port=180+(x-180)/5;
    for(const d of [-1,1]) {
      const path=[[x,216+d*180],[x,216+d*(48+Math.abs(x-port))],[port,216+d*48],[port,216]];
      line(c,ink,7,...path);line(c,'#4ba2c7',2,...path);
    }
    rect(c,x-24,409,48,4,steel);rect(c,x-8,410,16,2,cyan);
  }
  glow(c,180,216,115,'#72efff2e','#72efff00');
  glow(c,180,216,52,'#ffbe6228','#ffbe6200');
  for(const [r,color] of [[65,ink],[60,'#4ca5c4'],[57,steel],[45,ink],[40,'#1e5278'],[30,'#54b5d6'],[23,ink]]) hex(c,180,216,r,color);
  hex(c,180,216,10,'#72efff33');
  edgeVignette(c,360,414,'#030b17');
  for(let y=44;y<410;y+=52) for(const x of [10,350]) {
    glow(c,x,y,14,'#ffbe6230','transparent');
    hex(c,x,y,10,steel);hex(c,x,y,6,'#f0ad63');hex(c,x,y,3.5,ink);
  }
  rect(c,0,412,360,88,linGrad(c,0,412,0,500,[[0,'#0c2440'],[1,'#040f1e']],ink));
  rect(c,0,412,360,2.5,cyan);
}
function tower(c) {
  glow(c,28,31,26,'#ffbe6238','transparent');
  for(const x of [7,44]) {
    pill(c,x-3,15,11,35,3,ink);
    rect(c,x,18,5,27,linGrad(c,0,18,0,45,[[0,white],[.4,cyan],[1,steel]],cyan));
    rect(c,x,29,5,11,steel);
  }
  pill(c,24,2,8,17,2,ink);rect(c,26,3,4,10,white);
  for(const r of [8,14]) line(c,amber,3,[28-r,5+r/2],[28,3+r],[28+r,5+r/2]);
  hex(c,28,31,24,ink);
  hex(c,28,31,21,radGrad(c,22,23,2,28,31,21,[[0,'#ffe7ab'],[.55,amber],[1,'#a86425']],amber));
  hex(c,28,31,17,steel);hex(c,28,31,14,ink);
  pill(c,21,22,14,20,2,white);rect(c,25,19,6,3,white);rect(c,23,24,10,16,ink);
  for(const y of [26,31,36]) rect(c,24,y,8,3,amber);
}
// The shield, page stack and split crystal are readable without animation
// or colour. Draw each phase once and keep one 96px target on the field.
function nexus(c,phase) {
  const color=[null,violet,cyan,amber][phase];
  glow(c,48,48,47,color+'44','transparent');
  for(let i=0;i<6;i++) {
    c.save();c.translate(48,48);c.rotate(i*Math.PI/3);
    line(c,ink,15,[-17,-34],[0,-41],[17,-34]);
    line(c,steel,10,[-17,-34],[0,-41],[17,-34]);
    line(c,color,3.5,[-15,-36],[0,-42],[15,-36]);
    pill(c,-4,-45,8,8,2,ink);rect(c,-2,-44,4,5,white);c.restore();
  }
  hex(c,48,48,36,ink);
  hex(c,48,48,31,radGrad(c,40,36,4,48,48,31,[[0,white],[.45,color],[1,steel]],color));
  hex(c,48,48,27,steel);hex(c,48,48,22,ink);
  glow(c,48,48,18,color+'55','transparent');
  if(phase===1) {
    for(const x of [32,48]) {pill(c,x,39,16,18,3,violet);rect(c,x+3,42,10,12,ink);}
    rect(c,40,46,16,4,white);
  } else if(phase===2) {
    for(const i of [2,1,0]) {
      pill(c,35+3*i,34+3*i,20,23,2,ink);rect(c,37+3*i,36+3*i,16,19,cyan);
    }
    for(const y of [41,46,51]) rect(c,40,y,10,2,steel);
  } else {
    line(c,amber,8,[41,36],[34,48],[41,60]);line(c,amber,8,[55,36],[62,48],[55,60]);
    hex(c,48,48,8,white);
  }
}
export const coreArt=()=>({bus:tile(360,500,bus),tower:tile(56,56,tower),
  nexus:[1,2,3].map(phase=>tile(96,96,c=>nexus(c,phase)))});

export function coreCue(s,boss) {
  const r=s.campaign;
  if(boss) {
    if(boss.phase===1) return r.pair?'紫链护核 · 贯穿两端或打掉前卫':'拆链成功 · 集火核心';
    if(boss.phase===2) return r.blocks.length?'清掉所有蓝页 · 停留、星爆或派车':
      s.waveFrame<boss.release?'蓝页已清 · 等待解封':'核心解封 · 集火伤害 +50%';
    return s.charge===s.capacity?'换标签破抗 · 对准核心发末车':'换标签重击 · 交替普攻和技能';
  }
  if(r.outage) return r.blocks?.length?'红框停伤 · 仍可清页或派车':'红框停伤 · 先换轨等解封';
  if(r.barrier) return '封线内只瞄电池 · 横移换线';
  if(s.zones.some(z=>z.copyShot)) return '复写回放 · 避开虚线落点';
  if(s.enemies.some(e=>e.tower)) return '拆掉灯塔电池 · 或提前换线';
  if(s.enemies.some(e=>e.sail)) return '拦截回港鳗 · 虚线指向返航点';
  if(s.enemies.some(e=>e.warp)) return '幽影即将换轨 · 去红框拦截';
  if(r.pair) return '贯穿拆链 · 或用霜轨拉开两端';
  if(s.enemies.some(e=>e.feeding)) return '截住吞页虫 · 或抢先清页';
  if(r.quota) return '留意限流 · 第三次施技加冷却';
  if(r.blocks?.length) return '蓝页停留 0.8 秒 · 或用星爆清页';
  if(r.arbiter) return ['共盾已断 · 集火前排','每个弹片都能破甲','换标签 · 联动弹也算技能'][r.order];
  return r.toolLoop?'双技交替 · 同技连用才会回响':'优先拦截两翼 · 留意蓝页';
}
export function coreBar(c,s,label) {
  const r=s.campaign,parts=[];
  if(r.arbiter) parts.push(`仲裁 · ${orders[r.order]}　${seconds(r.nextOrder-s.waveFrame)}`);
  if(r.vault && (r.id!=='n10-r3' || s.rt.wave!==1)) {
    parts.push(`记忆块 ${r.blocks.length}/4`);
    if(r.blocks.length) parts.push(`回能 ${Math.round(100*fieldFactor(s))}%`);
    if(r.clear) parts.push(`清障 ${(r.clearMaster?2:1)-r.clearWave} 次`);
  }
  if(r.latency && r.debt.length) parts.push(`在途 ${r.debt.reduce((n,t)=>n+t.count,0)}`);
  if(r.relayStamp) {
    const routes=[!r.handed[0]?'1→2':'',r.relayMaster && !r.handed[1]?'2→1':''].filter(Boolean);
    parts.push(`接力${r.relayLoan?'试用':''} ${routes.join('/') || '已用'} −${r.relaySaved.toFixed(1)}s`);
  }
  if(!parts.length) return;
  const row=r.quota || r.beat || r.sight || (r.wait && r.service);
  const y=row?(r.service || (r.sight && (r.quota || r.beat))?81:54):35;
  statusStrip(c,y,'#07172bdb','#72efff55');
  label(c,180,y,parts.join('　'),white,12);
}
export function corePaths(c,s,label) {
  c.save();
  for(const z of s.zones) if(z.isolation || z.pulse) {
    const color=z.evade?cyan:z.isolation?amber:violet;
    const {x,y}=z.source,t=1-z.frames/z.duration;
    c.setLineDash(z.isolation?[9,4]:[2,5]);line(c,color,3,[x,y],[z.x,PLAYER_Y]);c.setLineDash([]);
    const px=x+(z.x-x)*t,py=y+(PLAYER_Y-y)*t;
    glow(c,px,py,12,color+'88','transparent');
    hex(c,px,py,6,color);
  }
  const b=s.campaign.barrier;
  if(b) {
    // The live fence uses the same ±34px interval as aimTarget, not a
    // rounded track centre. A pilot can stand just beyond either edge.
    rect(c,b.x-34,90,68,386,'#ffad4329');
    for(const d of [-1,1]) rect(c,b.x+d*34-1,90,2,386,amber);
    rect(c,b.x-34,325,68,8,ink);
    for(let x=b.x-30;x<b.x+34;x+=10) line(c,amber,3,[x-2,331],[x+2,327]);
    label(c,b.x,314,`封线 ${seconds(b.until-s.waveFrame)}`,amber,12);
  }
  c.restore();
}
export function coreBody(c,art,e,s,label,ring) {
  const {x,y,phase}=e;
  if(e.tower) {
    c.drawImage(art.tower,x-28,y-28,56,56);label(c,x,y+35,'灯塔电池',amber,12);return;
  }
  const r=s.campaign,color=[null,violet,cyan,amber][phase];
  c.drawImage(art.nexus?.[phase-1],x-48,y-48,96,96);
  if(phase===1 && r.pair && r.pair.cutUntil<=s.waveFrame) ring(c,x,y,46,violet,3);
  pill(c,x-44,y-57,88,10,4,ink,color+'88',1);
  pill(c,x-42,y-55,Math.max(4,84*e.hp/e.maxHp),6,2,color);
  for(const dx of [-21,0]) rect(c,x+dx-1,y-57,2,10,white);
  label(c,x,y-68,`核心 ${['Ⅰ','Ⅱ','Ⅲ'][phase-1]} · ${Math.ceil(100*e.hp/e.maxHp)}%`,white,13);
  const state=phase===1?(r.pair?'共盾 · 拆链':'护盾已破'):
    phase===2?(s.waveFrame<e.release?`解封 ${seconds(e.release-s.waveFrame)}`:r.blocks.length?`待清 ${r.blocks.length} 页`:'破绽 +50%'):
    e.resist?`${tagNames[e.tag]}抗 ${Math.round(100*e.resist)}%`:'换标签 +50%';
  label(c,x,y-84,state,color,12);
}
export function resistance(c,e,label) {
  if(e.resist) label(c,e.x,e.y-37,`${tagNames[e.tag]}抗 ${Math.round(100*e.resist)}%`,amber,12);
}

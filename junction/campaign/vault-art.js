import { fieldFactor } from './vault.js';
import { linGrad, radGrad, glow, pill, statusStrip, edgeVignette } from './art-helpers.js';

const ink='#141830',wood='#513545',brass='#ffc576',paper='#fff2cb',blue='#508bff',mint='#86f9d3';
const rails=[52,116,180,244,308];
function tile(w,h,paint) {
  const canvas=document.createElement('canvas');canvas.width=2*w;canvas.height=2*h;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';
  const box=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
  const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
  paint(c,box,disc);return canvas;
}
function stacks(c,box,disc) {
  box(0,0,360,500,ink);
  box(0,0,360,414,linGrad(c,0,0,0,414,[[0,'#221b38'],[.5,'#161933'],[1,'#0f1226']],ink));
  glow(c,180,100,190,'#ffc57622','#ffc57600');
  for(const x of rails) {
    box(x-30,0,60,412,linGrad(c,x-30,0,x+30,0,[[0,'#3b2436'],[.5,'#5e3d4f'],[1,'#3b2436']],wood));
    for(let y=13;y<402;y+=44) {
      box(x-27,y,54,41,'#2a1e33');
      box(x-26,y+1,52,38,linGrad(c,0,y+1,0,y+39,[[0,'#4e384f'],[1,'#35263d']],'#423044'));
      box(x-21,y+7,42,24,'#252138');
      box(x-12,y+10,24,7,'#946455');box(x-9,y+12,18,3,'#e0b072');
      box(x-18,y+22,36,6,ink);box(x-16,y+21,32,4,'#ab7754');
      for(const d of [-1,1]) disc(x+14*d,y+23,1.6,'#ffcf7a');
    }
    for(const d of [-1,1]) {box(x+23*d,0,2,408,'#ba8662');box(x+20*d,0,1,408,'#ffd39455');}
    box(x-23,406,48,5,ink);box(x-21,409,44,2,brass);
  }
  edgeVignette(c,360,414,'#0a0c1c');
  for(const x of [4,340]) for(let y=32;y<406;y+=31) {
    box(x,y,16,26,wood);box(x+2,y+3,12,3,'#c48862');
    glow(c,x+8,y+15,9,'#ffc57644','transparent');disc(x+8,y+15,3,brass);
  }
  box(0,412,360,88,linGrad(c,0,412,0,500,[[0,'#1e2140'],[1,'#0d1024']],ink));
  box(0,412,360,2.5,brass);
}
function stackBot(c,box,disc) {
  glow(c,28,24,25,'#508bff33','transparent');
  for(const x of [1,41]) {
    pill(c,x,16,14,32,4,ink);
    pill(c,x+2,19,10,22,2,linGrad(c,x+2,0,x+12,0,[[0,'#c98c4a'],[.5,'#ffe1a3'],[1,'#a86d38']],brass));
    box(x+3,24,8,10,wood);
    pill(c,x+1,38,12,6,2,blue);box(x<20?12:33,40,11,15,ink);
  }
  pill(c,10,3,36,42,6,ink);
  pill(c,13,6,30,36,4,linGrad(c,0,6,0,42,[[0,'#cf8265'],[.5,'#9e5b49'],[1,'#613537']],'#ae6852'));
  for(const y of [9,30]) {pill(c,15,y,26,8,2,wood);box(21,y+2,14,3,brass);}
  pill(c,9,18,38,11,4,ink,brass+'88',1);
  for(const x of [20,36]) {glow(c,x,23,7,'#508bff66','transparent');disc(x,23,4,blue);disc(x-1,22,2,paper);}
  pill(c,24,0,8,6,2,brass,ink,1);
}
function worm(c,box,disc) {
  glow(c,22,22,19,'#ffc57633','transparent');
  for(const [x,y,r] of [[6,29,5],[12,23,6],[20,24,7],[26,18,7],[31,13,9]]) {
    disc(x,y,r+2,ink);
    disc(x,y,r,radGrad(c,x-r*.3,y-r*.3,1,x,y,r,[[0,paper],[.5,brass],[1,'#a86b38']],brass));
    disc(x,y-2,r*.48,paper);
  }
  pill(c,25,10,13,7,2,ink);box(32,11,3,5,mint);
  pill(c,17,28,18,10,2,blue,ink,1.4);box(21,30,10,2,paper);
}
function curator(c,box,disc) {
  glow(c,48,48,46,'#508bff3b','#508bff00');
  for(const x of [1,65]) {
    pill(c,x,17,30,65,6,ink);
    pill(c,x+3,20,24,57,4,linGrad(c,x+3,0,x+27,0,[[0,'#b57e45'],[.5,'#ffe2a6'],[1,'#a16b35']],brass));
    for(let y=24;y<70;y+=12) {pill(c,x+5,y,20,10,2,wood);box(x+11,y+2,8,3,paper);}
  }
  for(let i=0;i<3;i++) {
    pill(c,18+i*6,13-5*i,60-i*12,10,3,ink);box(21+i*6,14-i*5,54-i*12,4,brass);
  }
  disc(48,48,35,ink);
  disc(48,48,31,radGrad(c,38,34,5,48,48,32,[[0,'#ffe7b3'],[.55,brass],[1,'#945e31']],brass));
  disc(48,48,26.5,wood);disc(48,48,22,ink);
  glow(c,48,48,20,'#508bff77','transparent');
  disc(48,44,13,blue);disc(48,44,8,paper);pill(c,43,48,10,17,3,blue);box(46,47,4,13,paper);
  pill(c,25,75,46,10,3,ink);box(28,77,40,5,brass);
  pill(c,16,84,64,9,3,ink);box(20,85,56,4,blue);
}
export const vaultArt=()=>({stacks:tile(360,500,stacks),giant:tile(56,56,stackBot),worm:tile(42,42,worm),curator:tile(96,96,curator)});
export function vaultCue(s,core) {
  const c=s.campaign;
  if(c.outage) return '红框停伤 · 仍可清页回能';
  if(core) return s.waveFrame<c.openUntil?'锁眼打开 · 集火典藏体 +50%':
    s.frost && s.enemies.some(e=>e.giant)?'巨像冻结 · 空轨侧击 +60%':'追蓝页清锁，或从空轨侧击';
  if(s.enemies.some(e=>e.feeding)) return '截住吞页虫，或先清掉它的目标';
  if(s.enemies.some(e=>e.crab)) return '绕背打金闸，或派车清页穿侧盾';
  if(s.enemies.some(e=>e.sac)) return '';
  if(s.enemies.some(e=>e.warp)) return '红框是幽影落点 · 提前换轨';
  return c.blocks.length?'蓝页上停 0.8 秒，或用星爆、列车清页':'空轨回能正常 · 优先拆巨像';
}
export function vaultBar(c,s,label) {
  const r=s.campaign,info=[`记忆块 ${r.blocks.length}/4`,`回能 ${Math.round(fieldFactor(s)*100)}%`];
  if(r.clear) info.push(`清障${r.clearLoan?'试用':''} ${(r.clearMaster?2:1)-r.clearWave} 次`);
  if(r.latency) info.push(`在途 ${r.debt.reduce((n,d)=>n+d.count,0)}`);
  const y=r.beat || r.sight || (r.wait && r.service)?82:35;
  statusStrip(c,y,'#141830db','#ffc57655');
  label(c,180,y,info.join('　'),paper,12);
}
export function vaultPaths(c,s,label) {
  c.save();
  for(const x of rails) {
    const b=s.campaign.blocks.find(t=>t.x===x);
    if(!b) {
      c.fillStyle=mint;c.fillRect(x-14,401,28,3);continue;
    }
    const r=b.radius;
    c.fillStyle='#3560dd5c';c.fillRect(x-r,88,2*r,320);
    pill(c,x-r,334,2*r,70,4,'#1a2f7377',blue,2);
    c.fillStyle=blue;c.fillRect(x-r,334,r,6);c.fillStyle=ink;c.fillRect(x-r+2,341,2*r-4,26);
    label(c,x,353,`页 ${b.page}`,paper,12);
    c.fillStyle=ink;c.fillRect(x-r+1,367,2*r-2,6);
    c.fillStyle=mint;c.fillRect(x-r+1,367,(2*r-2)*b.hold/48,6);
  }
  for(const e of s.enemies) if(e.feeding) {
    c.lineWidth=2;c.strokeStyle=brass;c.setLineDash([4,5]);c.beginPath();c.moveTo(e.x,e.y);c.lineTo(e.meal.x,334);c.stroke();
  }
  c.restore();
}
export function vaultBody(c,art,e,label) {
  const {x,y}=e;
  if(e.curator) {
    c.drawImage(art.curator,x-48,y-48,96,96);
    pill(c,x-45,y-56,90,10,4,ink,brass+'88',1);
    pill(c,x-43,y-54,Math.max(4,86*e.hp/e.maxHp),6,2,mint);
    label(c,x,y-66,`典藏体 ${e.phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(100*e.hp/e.maxHp)}%`,paper,13);
  } else if(e.fragment) {
    pill(c,x-6,y-7,12,14,2,paper,ink,1.4);c.fillStyle=blue;c.fillRect(x+1,y-7,5,5);
    label(c,x,y+17,'碎片',paper,10);
  } else {
    const w=e.giant || e.fed?56:42;
    c.drawImage(e.giant?art.giant:art.worm,x-w/2,y-w/2,w,w);
    label(c,x,y+w/2+9,e.giant?'巨像':e.fed?'吞页虫 · 饱食':e.feeding?`吞页虫 ${(e.feeding/60).toFixed(1)}s`:'吞页虫',brass,12);
  }
}

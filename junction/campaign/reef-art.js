import { linGrad, radGrad, glow, pill, statusStrip, edgeVignette } from './art-helpers.js';

const deep='#092937',port='#327483',water='#85f5df',amber='#ffba76',red='#ff6874',ink='#04141d',white='#fff8de';
const seconds=n=>`${(Math.ceil(n/6)/10).toFixed(1)}s`;
function tile(w,h,paint) {
  const canvas=document.createElement('canvas');canvas.width=2*w;canvas.height=2*h;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';
  function box(x,y,a,b,color) {c.fillStyle=color;c.fillRect(x,y,a,b);}
  function disc(x,y,r,color) {c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();}
  paint(c,box,disc);return canvas;
}
function tunnel(c,box,disc) {
  box(0,0,360,500,ink);
  box(0,0,360,414,linGrad(c,0,0,0,414,[[0,'#0e3e52'],[.5,'#092a3b'],[1,'#051924']],deep));
  glow(c,180,140,185,'#85f5df1c','#85f5df00');
  for(let y=40;y<416;y+=85) {
    c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(180,y+50,360,y);
    c.lineWidth=7;c.strokeStyle='#0d394a';c.stroke();
    c.lineWidth=1.5;c.strokeStyle='#52a2b366';c.stroke();
    for(const x of [2,358]) {
      glow(c,x,y,34,'#85f5df26','transparent');
      disc(x,y,24,ink);disc(x,y,21,port);
      disc(x,y,17,radGrad(c,x+(x<180?4:-4),y-6,2,x,y,17,[[0,'#7ce8f0'],[.5,'#1b627d'],[1,'#092838']],'#104561'));
      disc(x+5,y-7,3,'#b8fff5aa');disc(x-6,y+5,5,'#21648588');
    }
  }
  for(const x of [52,116,180,244,308]) {
    box(x-19,0,38,413,linGrad(c,x-19,0,x+19,0,[[0,'#061a29'],[.5,'#0f3449'],[1,'#061a29']],'#0b2132'));
    for(let y=22;y<403;y+=28) {box(x-20,y,40,4,'#19445b');box(x-9,y,18,1.8,'#6ec9cc66');}
    for(const d of [-1,1]) {box(x+d*16,0,2,413,'#4da4b8');box(x+d*14,0,1,413,'#85f5df55');}
    box(x-17,415,34,3,water);box(x-10,420,20,2,port);
  }
  edgeVignette(c,360,414,'#020c12');
  box(0,412,360,88,linGrad(c,0,412,0,500,[[0,'#0a2433'],[1,'#031018']],ink));
  for(let x=0;x<360;x+=16) box(x,409,8,3,x%64?port:amber);
}
function eel(c,box,disc) {
  glow(c,24,18,18,'#85f5df33','transparent');
  glow(c,6,31,11,'#ffba7655','transparent');
  for(const [x,y,r] of [[7,30,5],[13,27,6],[17,20,7],[23,15,8],[31,14,10]]) {
    disc(x,y,r+2,ink);
    disc(x,y,r,radGrad(c,x-r*.3,y-r*.3,1,x,y,r,[[0,'#a6fff0'],[.55,'#2699ab'],[1,'#104d5e']],'#289cac'));
    disc(x,y-2,r*.48,water);
  }
  pill(c,26,10,13,6,2,ink);box(33,11,3,4,white);
  disc(6,31,5.5,amber);disc(6,31,2.5,white);
}
function crab(c,box,disc) {
  glow(c,21,22,19,'#ffba762e','transparent');
  for(const x of [3,31]) {
    pill(c,x,19,8,20,3,ink);box(x+2,28,4,8,amber);
    disc(x+4,14,7,ink);disc(x+4,14,5,radGrad(c,x+3,12,1,x+4,14,5,[[0,white],[.4,amber],[1,'#b55d2c']],amber));
    box(x+3,7,3,6,ink);
  }
  disc(21,22,15,ink);
  disc(21,22,12.5,radGrad(c,17,16,2,21,22,13,[[0,'#ff9685'],[.5,'#cf554c'],[1,'#75222a']],'#c95c54'));
  pill(c,10,18,22,8,3,ink);
  for(const x of [14,24]) {box(x,20,4,4,water);box(x+1,20,1.5,2,white);pill(c,x-1,31,6,7,2,amber,ink,1);}
  pill(c,15,12,12,3,1,amber);
}
function lord(c,box,disc) {
  glow(c,48,46,46,'#85f5df33','#85f5df00');
  for(const x of [4,67]) {
    pill(c,x,27,25,46,6,ink);
    pill(c,x+4,31,17,36,4,linGrad(c,x+4,0,x+21,0,[[0,'#1f5363'],[.5,'#448f9e'],[1,'#184252']],port));
    for(let i=0;i<3;i++) pill(c,x+5,36+i*9,15,4,1.5,i===1?water:amber);
  }
  disc(48,46,39,ink);
  disc(48,46,34.5,radGrad(c,38,32,6,48,46,35,[[0,'#6bc4d1'],[.55,port],[1,'#103647']],port));
  disc(48,46,29,radGrad(c,40,36,4,48,46,29,[[0,'#267994'],[.6,'#14516c'],[1,'#092738']],'#14516c'));
  pill(c,43,1,10,17,3,ink);glow(c,48,6,11,'#ff687466','transparent');disc(48,6,5,red);disc(47,5,2,white);
  pill(c,19,33,58,27,8,ink,water+'66',1.5);
  for(const x of [25,55]) {
    pill(c,x,38,16,14,4,radGrad(c,x+6,42,1,x+8,45,10,[[0,white],[.45,water],[1,'#1b878c']],water));
    box(x+4,40,8,7,deep);box(x+3,39,4,4,white);
  }
  for(let x=32;x<=64;x+=8) {pill(c,x-3,61,6,23,2,ink);box(x-2,65,4,13,amber);}
  for(const x of [17,68]) {pill(c,x,74,11,14,3,ink);box(x+2,76,7,10,port);disc(x+5,88,5,water);}
}
export const reefArt=()=>({tunnel:tile(360,500,tunnel),eel:tile(42,42,eel),crab:tile(42,42,crab),lord:tile(96,96,lord)});
export function reefCue(s,core,ring) {
  const c=s.campaign;
  if(core) return core.feint?'第一次是残影 · 等实线落点':core.diving?'真落点 · 离开撞击圈，或用反击幕接撞':
    core.response==='counter'?'接撞成功 · 换边反打 +50%':core.response?'抓住真落点 · 伤害 +50%':'追礁主 · 等下一次潜水';
  if(ring) return '站在青色缺口 · 等解析环通过';
  if(c.outage) return '红框中小怪免伤 · 提前走到落点';
  if(c.pair) return '共享护盾 · 贯穿两端或霜轨断链';
  if(s.enemies.some(e=>e.sail)) return '回港鳗 · 先截尾灯或等它折返';
  if(s.enemies.some(e=>e.crab)) return '橙盾减伤 · 绕背或派车拆金闸';
  if(s.enemies.some(e=>e.pin)) return '错位匠 · 橙箭头倒数后换列';
  if(s.enemies.some(e=>e.warp)) return '幽影换轨 · 提前瞄准红框';
  if(c.controlLeft) return `解封 ${seconds(c.controlLeft)} · 冻结延长 20%`;
  return c.debt.length?'击破资源在途 · 等到站再发车':'横移拦截两翼，留意红框';
}
export function reefBar(c,s,label) {
  const r=s.campaign,parts=[];
  if(r.wait && r.service) parts.push(`候车${r.waitLoan?'试用':''} ${r.tracking?`追踪 ×${r.tracking}`:r.waitUsed?'已用':'就绪'}`);
  if(r.reef && r.latency) parts.push(`在途 ${r.debt.reduce((n,t)=>n+t.count,0)} 份${r.debt.length?' · '+seconds(r.debt[0].at-Math.round(s.rt.time*60)):''}`);
  if(parts.length) {
    const y=r.quota || r.beat || r.lab?79:35;
    statusStrip(c,y,'#051923d9','#85f5df55');
    label(c,180,y,parts.join('　'),water,12);
  }
}
export function reefPaths(c,s,label) {
  c.save();
  for(const e of s.enemies) {
    if(e.sail) {
      c.setLineDash([6,4]);c.strokeStyle=water;c.lineWidth=2;c.beginPath();c.moveTo(52,e.y);c.lineTo(308,e.y);c.stroke();c.setLineDash([]);
      label(c,e.bank,e.y-25,'回港',water,12);
    }
    if(e.crab) label(c,e.returnX,334,'金闸回冲',amber,12);
    if(!e.lord || !e.diving) continue;
    const x=e.feint?e.echoX:s.zones.find(z=>z.crash)?.x;
    if(x===undefined) continue;
    c.lineWidth=3;c.strokeStyle=e.feint?port:red;c.setLineDash(e.feint?[7,5]:[]);
    c.strokeRect(x-36,212,72,142);c.setLineDash([]);
    label(c,x,197,e.feint?'换位残影':'真落点',e.feint?water:white,13);
    if(!e.feint) for(let y=232;y<=340;y+=28) {
      c.beginPath();c.moveTo(x-15,y);c.lineTo(x,y+10);c.lineTo(x+15,y);c.stroke();
    }
  }
  c.restore();
}
export function reefBody(c,art,e,label) {
  const {x,y}=e;
  if(e.lord) {
    c.save();if(e.diving) c.globalAlpha=.36;
    if(!e.diving && e.response) glow(c,x,y,54,'#85f5df44','#85f5df00');
    c.drawImage(art.lord,x-48,y-48,96,96);c.restore();
    pill(c,x-44,y-55,88,10,4,ink,water+'88',1);
    pill(c,x-42,y-53,Math.max(4,84*e.hp/e.maxHp),6,2,water);
    label(c,x,y-107,`礁主 ${e.phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(100*e.hp/e.maxHp)}%`,white,13);
    if(!e.diving && e.response) label(c,x,y+64,e.response==='counter'?'换边反打':'落点破绽',water,13);
  } else if(e.eel) {
    c.drawImage(art.eel,x-21,y-21,42,42);
    label(c,x,y+30,e.sail?`回港鳗 ${e.sail>72?'去':'返'}`:'回港鳗',water,12);
  } else {
    c.drawImage(art.crab,x-21,y-21,42,42);
    pill(c,x+e.face*24-5,y-20,10,40,3,ink);
    pill(c,x+e.face*24-3,y-18,6,36,2,amber);
    label(c,x,y+31,`缓存蟹${e.flip?' '+seconds(e.flip):''}`,amber,12);
  }
}

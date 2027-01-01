import { tagNames } from './ring.js';
import { linGrad, radGrad, glow, pill, statusStrip, edgeVignette } from './art-helpers.js';

const ink='#0c1533',rail='#233864',ice='#8cefff',purple='#d1b5ff',amber='#ffaf65',white='#fff5e7';
function sprite(w,h,paint) {
  const canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';
  const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
  const circle=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();};
  const poly=(color,...points)=>{
    c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1)) c.lineTo(...p);
    c.closePath();c.strokeStyle=ink;c.lineWidth=2;c.stroke();c.fillStyle=color;c.fill();
  };
  paint(c,rect,circle,poly);return canvas;
}
function arena(c,rect,circle,poly) {
  rect(0,0,360,500,ink);
  rect(0,0,360,414,linGrad(c,0,0,0,414,[[0,'#172957'],[.5,'#111e42'],[1,'#0a122b']],ink));
  for(const x of [52,116,180,244,308]) {
    rect(x-30,0,60,411,linGrad(c,x-30,0,x+30,0,[[0,'#192b52'],[.5,'#2a4478'],[1,'#192b52']],rail));
    for(let y=0;y<411;y+=48) {
      poly('#2b497a',[x-28,y],[x+28,y],[x+28,y+18],[x-28,y+45]);
      rect(x-29,y+39,58,2,'#5d84bd');rect(x-6,y+36,12,6,ink);
    }
    for(const d of [-1,1]) rect(x+21*d,0,2,413,'#638cc7');
    rect(x-26,408,52,3,ice);
  }
  glow(c,180,216,125,'#8cefff26','#8cefff00');
  for(const [r,color] of [[96,'#5f88c2'],[93,'#233864ee'],[73,'#4b71a8'],[69,'#1f335cee'],[24,'#6096d6'],[20,ink]]) circle(180,216,r,color);
  circle(180,216,8,ice+'44');
  rect(21,215,318,2,'#8cb4db88');rect(179,33,2,367,'#8cb4db88');
  edgeVignette(c,360,414,'#060b1c');
  for(const x of [4,344]) for(let y=42;y<400;y+=24) {
    rect(x,y,12,17,rail);rect(x+2,y+2,8,3,y%48===42?purple:ice);
  }
  rect(0,412,360,88,linGrad(c,0,412,0,500,[[0,'#132248'],[1,'#091026']],ink));
  rect(0,412,360,2.5,ice);
}
function hunter(c,rect,circle,poly) {
  glow(c,21,21,20,'#8cefff38','transparent');
  poly(linGrad(c,0,3,0,40,[[0,'#dcfaff'],[.5,ice],[1,'#478ec2']],ice),[2,3],[15,10],[27,10],[40,3],[36,27],[21,40],[6,27]);
  poly(linGrad(c,0,15,0,36,[[0,'#365694'],[1,'#182a52']],rail),[3,15],[21,19],[39,15],[33,29],[21,36],[9,29]);
  circle(21,21,11,ink);
  circle(21,21,8,radGrad(c,19,18,1,21,21,8,[[0,white],[.45,amber],[1,'#b55b26']],amber));
  circle(21,21,4.8,ink);circle(23,19,2.5,white);
  for(const x of [9,28]) pill(c,x,32,5,7,1.5,white,ink,1);
}
function crow(c,rect,circle,poly) {
  glow(c,28,28,26,'#d1b5ff33','transparent');
  for(const d of [-1,1]) for(let i=0;i<3;i++) {
    const x=28+d*(26-4*i),y=6+i*9;
    poly(i===1?ice:linGrad(c,28,y,x,y+10,[[0,'#8a65cc'],[1,purple]],purple),[28,29],[x,y],[x,y+10],[28,43]);
  }
  poly(linGrad(c,16,24,36,53,[[0,'#3b5996'],[1,'#192b54']],rail),[16,48],[23,29],[36,24],[36,38],[27,45],[30,53]);
  circle(29,22,12,ink);poly(amber,[36,18],[50,25],[35,28]);circle(32,20,4,white);circle(33,20,2,ink);
  rect(22,32,12,3,ice);rect(24,37,8,3,ice);
}
function judge(c,rect,circle,poly) {
  glow(c,48,46,47,'#d1b5ff40','#d1b5ff00');
  circle(48,46,43,ink);
  circle(48,46,39,radGrad(c,38,32,6,48,46,39,[[0,'#f2e5ff'],[.55,purple],[1,'#6d4ea8']],purple));
  circle(48,46,35,radGrad(c,42,36,4,48,46,35,[[0,'#375794'],[1,'#17274d']],rail));
  poly(linGrad(c,0,5,0,71,[[0,white],[1,'#c7d4eb']],white),[15,20],[34,30],[48,5],[62,30],[81,20],[68,54],[48,71],[28,54]);
  poly(ink,[20,31],[48,39],[76,31],[63,54],[48,64],[33,54]);
  for(const x of [29,54]) pill(c,x,41,13,5,2,amber);
  rect(45,52,6,38,amber);pill(c,6,60,84,5,2,ice);
  for(const x of [16,80]) poly(linGrad(c,x,65,x,86,[[0,'#ffe0a3'],[1,amber]],amber),[x,65],[x+13,79],[x+6,86],[x-6,86],[x-13,79]);
  circle(48,63,10,ink);circle(48,63,7,radGrad(c,46,61,1,48,63,7,[[0,white],[.5,ice],[1,'#3a8ab3']],ice));
  pill(c,29,88,38,5,2,white,ink,1);
}
export const ringArt=()=>({arena:sprite(360,500,arena),hunter:sprite(42,42,hunter),crow:sprite(56,56,crow),judge:sprite(96,96,judge)});
export function ringCue(s,core) {
  const c=s.campaign;
  if(core) return core.openUntil>s.waveFrame?'镜像破碎 · 真身易伤 +60%':core.phase===2?'轮换追紫环，或先清镜像':'换标签重击裁判 · 伤害 +40%';
  if(c.preview || c.lowest) return '';
  if(s.zones.some(z=>z.copyShot)) return '虚线已锁定 · 让开复写回放';
  if(s.enemies.some(e=>e.resist)) return '抗性亮起 · 换伤害标签破抗';
  if(c.toolLoop) return '双技轮换 · 回响后小心余震';
  if(s.enemies.some(e=>e.ticket)) return '闪票不入账 · 先守两翼';
  return c.rot?'':'追双紫环 · 联动弹也算技能';
}
export function ringBar(c,s,label) {
  const r=s.campaign,parts=[`破抗 ${r.breaksMade}`];
  if(r.scoring) parts.push(`最高 ${tagNames[r.leadingTag]??'—'}`);
  if(r.shiftStamp) {
    const wait=r.nextShift/60-s.rt.time;
    parts.push(`换挡${r.shiftLoan?'试用':''} ${wait>0?wait.toFixed(1)+'s':'就绪'}`);
  }
  const y=35+(r.quota || r.beat?19:0)+(r.sight?18:0);
  statusStrip(c,y,'#0c1533db','#8cefff55');
  label(c,180,y,parts.join('　'),white,12);
}
export function ringPaths(c,s) {
  for(const z of s.zones) if(z.copyShot || z.verdict) {
    c.save();c.setLineDash(z.copyShot?[8,6]:[2,5]);c.strokeStyle=z.copyShot?purple:amber;c.lineWidth=3;
    c.beginPath();c.moveTo(z.fromX??z.source.x,z.fromY??z.source.y);c.lineTo(z.x,450);c.stroke();c.restore();
  }
}
export function ringBody(c,art,e,label,ring) {
  const {x,y}=e;
  if(e.crow) {
    c.drawImage(art.crow,x-28,y-28,56,56);label(c,x,y+35,e.record?'复写鸦 · 记录':'复写鸦',ice,12);return;
  }
  const badge=e.resist?`${tagNames[e.tag]}抗 ${Math.round(100*e.resist)}%`:e.tag?`${tagNames[e.tag]} ${e.streakHits}/4`:'猎手';
  if(e.judge || e.reflection) {
    const size=e.judge?96:88;
    if(e.judge && e.glow>0) glow(c,x,y,54,'#8cefff44','#8cefff00');
    c.drawImage(art.judge,x-size/2,y-size/2,size,size);
    if(e.judge) {
      for(const r of [46,50]) ring(c,x,y,r,e.glow>0?ice:purple,2);
      pill(c,x-44,y-60,88,10,4,ink,ice+'88',1);
      pill(c,x-42,y-58,Math.max(4,84*e.hp/e.maxHp),6,2,ice);
      label(c,x,y-70,`裁判 ${e.phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(100*e.hp/e.maxHp)}%`,white,13);
      label(c,x,y+59,e.glow>0?'揭示':e.tag?badge:'轮换重击',e.resist?amber:ice,13);
    } else label(c,x,y-54,e.unfold?`成形 ${(e.unfold/60).toFixed(1)}s`:'镜像',purple,13);
  } else {
    const w=e.fake?38:42;
    c.drawImage(art.hunter,x-w/2,y-w/2,w,w);
    label(c,x,y+33,e.fake?'猎手 · 1 血':badge,e.resist?amber:white,12);
  }
}

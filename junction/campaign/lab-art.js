import { linGrad, radGrad, glow, pill, statusStrip, edgeVignette } from './art-helpers.js';

const base='#112442',ink='#071224',ice='#91e7ff',violet='#c9afff',amber='#ffab69',mint='#83fff0',white='#fff8ea';
const time=n=>`${(Math.ceil(n/6)/10).toFixed(1)}s`;
function tile(w,h,paint) {
  const canvas=document.createElement('canvas');canvas.width=2*w;canvas.height=2*h;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const facet=(color,...points)=>{
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  };
  paint(c,rect,facet);return canvas;
}
function bench(c,rect,facet) {
  rect(0,0,360,414,linGrad(c,0,0,0,414,[[0,'#17325c'],[.5,'#102342'],[1,'#09162e']],base));
  glow(c,180,190,175,'#91e7ff1f','#91e7ff00');
  glow(c,90,90,110,'#c9afff1c','#c9afff00');
  glow(c,270,310,110,'#83fff018','#83fff000');
  for(let y=0;y<413;y+=48) {
    rect(0,y,360,1.5,'#071224bb');
    for(const x of [20,84,148,212,276,340]) {
      facet('#2c4d7d',x,y+7,x+6,y+16,x,y+25,x-6,y+16);rect(x-1,y+14,2,4,ice);
    }
    for(let i=0;i<6;i++) for(const edge of [0,360]) rect(edge,y+i*8,(edge?-1:1)*(i?6:13),2,i?'#4c719b':ice);
  }
  for(const x of [52,116,180,244,308]) {
    rect(x-23,0,46,413,linGrad(c,x-23,0,x+23,0,[[0,'#183654'],[.5,'#0c213d'],[1,'#183654']],'#193753'));
    rect(x-17,0,34,413,'#091a33cc');
    for(let y=0;y<412;y+=32) {
      facet('#2b5878',x-17,y+6,x+17,y,x+17,y+6,x-17,y+12);
      rect(x-12,y+21,24,2,'#345c82');
    }
    for(const d of [-1,1]) {rect(x+d*20,0,2,412,'#548ab3');rect(x+d*16,0,1,412,'#82b7d988');}
  }
  edgeVignette(c,360,414,'#040b18');
  rect(0,412,360,88,linGrad(c,0,412,0,500,[[0,'#0e203b'],[1,'#061020']],ink));
  rect(0,412,360,3,ice);
  for(let x=4;x<360;x+=16) rect(x,417,9,2,x%64===4?mint:'#395776');
}
function prism(c,rect,facet) {
  glow(c,21,22,20,'#c9afff44','transparent');
  facet(ink,21,0,42,34,21,42,0,34);
  facet(linGrad(c,5,5,37,32,[[0,'#efe3ff'],[.45,violet],[1,'#7d53bd']],violet),21,5,37,32,5,32);
  facet('#6f49b0',21,5,37,32,21,27);
  facet(linGrad(c,5,27,21,37,[[0,mint],[1,ice]],ice),5,32,21,27,21,37);
  facet(white,21,5,17,24,10,27);
  pill(c,15,20,12,6,2,ink,ice+'88',1);rect(18.5,22,5,2.5,mint);
}
function smith(c,rect,facet) {
  glow(c,21,21,18,'#ffab6933','transparent');
  pill(c,7,2,28,34,6,ink);
  pill(c,10,5,22,11,3,linGrad(c,0,5,0,16,[[0,'#ffe1a6'],[1,amber]],amber));
  pill(c,4,12,34,5,2,amber,ink,1);
  for(const x of [13,25]) { rect(x,19,4,6,ice); rect(x+1,20,2,2,white); }
  for(const x of [2,27]) {pill(c,x,28,13,12,3,ink);pill(c,x+2,30,9,8,2,amber);}
  facet(mint,16,28,25,28,25,25,32,30,25,35,25,32,16,32);
}
function keeper(c,rect,facet) {
  c.translate(48,48);
  glow(c,0,0,46,'#91e7ff3a','#91e7ff00');
  for(let i=0;i<8;i++) {
    facet(ink,-20,-26,-17,-44,17,-44,20,-26);
    facet(linGrad(c,0,-44,0,-26,i%2?[[0,'#e8dcff'],[1,'#876bc4']]:[[0,'#d4f7ff'],[1,'#4c9dc4']],i%2?violet:ice),-15,-28,-12,-41,12,-41,15,-28);
    rect(-5,-42,10,12,base);rect(-2,-41,4,5,amber);c.rotate(Math.PI/4);
  }
  facet(ink,-29,-10,0,-31,29,-10,29,14,0,31,-29,14);
  facet(radGrad(c,-6,-8,4,0,0,30,[[0,'#9a87e0'],[.6,'#56498c'],[1,'#2a2252']],'#5b5094'),-23,-8,0,-25,23,-8,23,12,0,26,-23,12);
  facet(ink,-23,-7,0,1,23,-7,23,6,0,14,-23,6);
  for(const x of [-17,8]) { rect(x,-1,9,5,mint); rect(x+1,0,4,2,white); }
  pill(c,-7,12,14,22,4,ink);pill(c,-4,15,8,16,2,linGrad(c,0,15,0,31,[[0,'#ffe1a6'],[1,amber]],amber));
}
export const labArt=()=>({bench:tile(360,500,bench),prism:tile(42,42,prism),smith:tile(42,42,smith),keeper:tile(96,96,keeper)});

export function labCue(s,core,ring) {
  const c=s.campaign;
  if(ring?.destinations) return '缺口将平移一轨 · 跟随青色箭头';
  if(ring) return ring.evade?'已闪过解析环':ring.second?'第二环 · 换到另一组缺口':'留在青色缺口，等环穿过';
  if(core) return core.state==='open'?`亮核暴露 · 伤害 +50%　${time(core.openUntil-s.waveFrame)}`:'先控护卫 · 追击守门人';
  if(c.preview || c.lowest) return c.preview?'黄线预告 · 即将改追低血目标':'低血优先 · 离开空心影子';
  if(c.outage || c.redAlert) return '红框内小怪停伤 · 移向下一轨';
  if(s.enemies.some(e=>e.smith && e.pin)) return c.heap?'先拆错位匠 · 金闸回冲':'橙箭头亮起 · 留意换列终点';
  if(s.enemies.some(e=>e.prism)) return '追紫色折线 · 先拆折光棱';
  return c.heap?'清真敌续三连击 · 碎片不计数':'看青色缺口 · 靠近两翼自动瞄准';
}
export function labBar(c,s,label) {
  const r=s.campaign,parts=[];
  if(r.slip) parts.push(`穿隙${r.slipLoan?'试用':''} ${r.slipUntil>s.waveFrame?time(r.slipUntil-s.waveFrame):r.slipUsed?'已用':'就绪'}`);
  if(r.heap) parts.push(`连击 ${r.streak}/3`);
  if(r.lab) parts.push(`穿环 ${r.passed}　挡环 ${r.ringBlocks}`);
  if(parts.length) {
    const y=r.beat || r.sight?52:35;
    statusStrip(c,y,'#081428d9','#91e7ff55');
    label(c,180,y,parts.join('　'),mint,12);
  }
}
export function labPaths(c,s,label) {
  c.save();
  for(const z of s.zones) {
    if(z.refract) {
      c.beginPath();c.moveTo(z.source.x,z.source.y);c.lineTo(z.bend,266);c.lineTo(z.x,451);
      c.lineWidth=5;c.strokeStyle=ink;c.stroke();c.setLineDash([9,5]);c.lineWidth=3;c.strokeStyle=violet;c.stroke();c.setLineDash([]);
      glow(c,z.bend,266,12,'#91e7ff88','transparent');
      c.fillStyle=white;c.fillRect(z.bend-3,263,6,6);
    }
    if(z.destinations) z.gaps.forEach((x,i)=>arrow(c,x,z.destinations[i],359,mint));
    if(z.source?.keeper) label(c,180,359,z.second?'第二环':z.source.phase===2?'第一环':'单环',mint,13);
  }
  for(const e of s.enemies) if(e.smith && e.pin) {
    arrow(c,e.x,e.returnX,288,amber);arrow(c,e.returnX,e.x,310,amber);
    if(s.campaign.heap) label(c,e.returnX,335,'金闸回冲','#ffdc59',13);
  }
  c.restore();
}
function arrow(c,x,to,y,color) {
  const d=Math.sign(to-x);
  c.beginPath();c.moveTo(x,y);c.lineTo(to,y);c.moveTo(to-d*10,y-7);c.lineTo(to,y);c.lineTo(to-d*10,y+7);
  c.lineWidth=7;c.strokeStyle=ink;c.stroke();c.lineWidth=3;c.strokeStyle=color;c.stroke();
}
export function labBody(c,art,e,label,ring) {
  const {x,y}=e;
  if(e.keeper) {
    if(e.state==='open') glow(c,x,y,54,'#83fff044','#83fff000');
    c.drawImage(art.keeper,x-48,y-48,96,96);
    pill(c,x-44,y-57,88,10,4,ink,ice+'88',1);
    pill(c,x-42,y-55,Math.max(4,84*e.hp/e.maxHp),6,2,e.state==='open'?mint:amber);
    label(c,x,y-68,`守门人 ${e.phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(100*e.hp/e.maxHp)}%`,ice,12);
    if(e.state==='open') ring(c,x,y,40,mint,4);
  } else if(e.fragment || e.shadow) {
    if(e.fragment) {pill(c,x-7,y-6,14,12,2,violet,ink,1.5);c.fillStyle=ink;c.fillRect(x-3,y-3,6,6);}
    else {ring(c,x,y,15,ink,6);ring(c,x,y,15,violet,2);}
    label(c,x,y+25,e.fragment?'碎片':'影子',violet,12);
  } else {
    c.drawImage(e.prism?art.prism:e.smith?art.smith:art[e.type],x-21,y-21,42,42);
    label(c,x,y+32,e.prism?'折光棱':e.smith?`错位匠${e.pin?' '+time(e.pin):''}`:'护卫',e.smith?amber:ice,12);
  }
}

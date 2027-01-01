import { seesThrough } from './garden.js';
import { linGrad, radGrad, glow, pill, edgeVignette } from './art-helpers.js';

const glass='#113c39',shade='#081c26',copper='#c98c58',pollen='#ffa1c5',lilac='#ead1ff',gold='#ffda67',leaf='#75edbb',cream='#fff8e3';
const seconds=n=>`${(Math.ceil(n/6)/10).toFixed(1)}s`;
function sheet(w,h,paint) {
  const image=document.createElement('canvas');image.width=w*2;image.height=h*2;
  const c=image.getContext('2d');c.scale(2,2);c.lineJoin='round';
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
  paint(c,rect,disc);return image;
}
function roof(c,rect,disc) {
  rect(0,0,360,414,linGrad(c,0,0,0,414,[[0,'#17524c'],[.5,'#0f3838'],[1,'#09232c']],glass));
  glow(c,180,84,180,'#ffda6724','#ffda6700');
  glow(c,72,260,115,'#ffa1c51c','#ffa1c500');
  glow(c,288,260,115,'#ead1ff1c','#ead1ff00');
  for(let y=-50;y<440;y+=110) {
    c.beginPath();c.moveTo(0,y+95);c.quadraticCurveTo(100,y,180,y);c.quadraticCurveTo(260,y,360,y+95);
    c.lineWidth=12;c.strokeStyle=shade;c.stroke();
    c.lineWidth=3.5;c.strokeStyle='#9a7452';c.stroke();
    c.lineWidth=1.2;c.strokeStyle='#ffda8c55';c.stroke();
    for(let x=20;x<360;x+=64) {
      rect(x-2,y,4,110,'#27534d');
      disc(x,y+46,5.5,shade);disc(x,y+46,4,copper);disc(x,y+46,1.5,gold);
      for(let i=0;i<3;i++) rect(x+4+i*3,y+8+i*4,3,12,'#3c7a6b66');
    }
  }
  for(const x of [52,116,180,244,308]) {
    rect(x-24,0,48,415,linGrad(c,x-24,0,x+24,0,[[0,'#092228de'],[.5,'#164442b0'],[1,'#092228de']],'#0f3032dc'));
    for(let y=6;y<410;y+=21) {
      rect(x-21,y,42,5,'#1f4740');rect(x-9,y,18,1.8,'#72a08566');
    }
    for(const d of [-1,1]) {rect(x+d*14-2,0,4,413,'#3e685c');rect(x+d*14,0,1.2,413,'#a9ba88');}
  }
  edgeVignette(c,360,414,'#041219');
  for(const x of [7,353]) for(let y=18;y<409;y+=47) {
    rect(x-3,y,6,48,shade);
    for(const d of [-1,1]) {disc(x+d*6,y+12+d*5,7.5,'#20614c');disc(x+d*6,y+9+d*5,4.2,'#5da872');}
    glow(c,x,y+32,12,'#ffda6740','transparent');
    disc(x,y+32,6,shade);disc(x,y+32,4,copper);disc(x,y+32,1.8,gold);
  }
  rect(0,412,360,88,linGrad(c,0,412,0,500,[[0,'#0f2c33'],[1,'#06161f']],shade));
  rect(0,412,360,4,copper);
  for(let x=4;x<360;x+=16) rect(x,419,8,3,leaf);
}
function flower(boss) {
  const w=boss?96:42;
  return sheet(w,w,(c,rect,disc)=>{
    c.translate(w/2,w/2);if(boss) c.scale(2.15,2.15);
    glow(c,0,0,21,boss?'#ffda6740':'#ffa1c536','transparent');
    for(let i=0;i<8;i++) {
      c.rotate(Math.PI/4);
      disc(0,13,8,shade);
      disc(0,13,6.2,radGrad(c,-1,11,1,0,13,7,i%2?[[0,cream],[.45,pollen],[1,'#b84874']]:[[0,cream],[.45,lilac],[1,'#9666bf']],i%2?pollen:lilac));
      rect(-1.5,11.5,3,4.5,i%2?'#c74d7b':'#a16ec9');
    }
    disc(0,0,12,shade);
    disc(0,0,10,radGrad(c,-2,-2,1,0,0,10,boss?[[0,cream],[.5,gold],[1,'#b8732a']]:[[0,'#f2bc7e'],[.6,copper],[1,'#7d482b']],boss?gold:copper));
    disc(0,0,7.5,glass);
    if(boss) {
      for(const x of [-6,0,6]) {rect(x-2,-17,4,8,shade);disc(x,-17,2.4,gold);}
      rect(-7,-13,14,3,gold);rect(-5,3.5,10,2,pollen);
    }
    for(const x of [-4.2,2.2]) { rect(x,-4,2.4,5.5,leaf); rect(x+.4,-3.5,1.2,2,cream); }
  });
}
function mouse(c,rect,disc) {
  glow(c,21,22,19,'#ead1ff30','transparent');
  for(const x of [10,32]) {disc(x,10,10,shade);disc(x,10,7,pollen);disc(x,10,3.8,copper);}
  disc(21,22,17,shade);
  disc(21,22,14.2,radGrad(c,17,16,2,21,22,15,[[0,'#e5d0ff'],[.55,'#9f7ac9'],[1,'#533875']],'#b392d6'));
  pill(c,7,15,28,10,4,shade);
  for(const x of [13,25]) { rect(x,17.5,4,5.5,gold); rect(x+1,18,1.5,2,cream); }
  rect(17,27,8,5,shade);
  pill(c,13,31,16,9,2,gold,shade,1.5);rect(17,34.5,8,2,shade);
}
function chest(c,rect,disc) {
  glow(c,28,28,26,'#ffda6730','transparent');
  pill(c,4,6,48,40,6,shade);
  pill(c,7,9,42,33,4,linGrad(c,0,9,0,42,[[0,'#e8ac70'],[.5,copper],[1,'#7d4728']],copper));
  pill(c,10,12,36,10,2,glass,gold+'66',1);
  rect(5,23,46,9,shade);
  pill(c,22,20,12,16,3,gold,shade,1.6);disc(28,27,3,shade);
  for(const x of [12,36]) pill(c,x,25,7,4,1.5,pollen);
}
export function gardenArt() {
  return {greenhouse:sheet(360,500,roof),mouse:sheet(42,42,mouse),chest:sheet(56,56,chest),
    blossom:flower(false),gardener:flower(true)};
}
export function gardenCue(s) {
  const run=s.campaign,core=s.enemies.find(e=>e.gardener);
  if(core) return core.root?'双紫环是真核 · 连击切根或星爆清花':'花根已断 · 集火双紫环';
  if(run.preview) return '黄线将投下假票 · 先离开落点';
  if(run.lowest) return seesThrough(s)?'低血优先 · 已跳过假票':'低血优先 · 让闪票留在瞄准线外';
  if(s.zones.some(z=>z.arcShot)) return '青弧锁定 · 别回到落点';
  if(s.zones.some(z=>z.toolEcho)) return '连续施技触发回响 · 离开红圈';
  if(s.enemies.some(e=>e.flight)) return '先截盗票鼠 · 虚线指向换轨终点';
  if(s.enemies.some(e=>e.ticket)) return '闪票不入账 · 守外轨，等箱子露脚';
  if(run.ambush) return '刻度亮起离开中线 · 看箱底找花脚';
  if(run.noise) return '杂讯挡弹 · 绕开它追双紫环';
  return '双紫环才是真花 · 横移躲开落粉';
}
export function gardenBar(c,s,y) {
  const run=s.campaign,now=s.waveFrame,parts=[];
  if(run.sight) parts.push(`真视${run.sightLoan?'试用':''} ${run.seeUntil>now?seconds(run.seeUntil-now):run.sightUsed?'已用':'就绪'}`);
  if(run.slowUntil>now) parts.push(`减速 ${seconds(run.slowUntil-now)}`);
  if(run.correctUntil>now) parts.push(`纠偏 ${seconds(run.correctUntil-now)} · ${run.corrected} 轮`);
  if(!parts.length) return;
  c.save();c.fillStyle='#081c26e8';c.fillRect(0,y,360,18);
  c.fillStyle='#ead1ff44';c.fillRect(0,y+17,360,1);
  c.fillStyle=lilac;c.font='bold 12px "Microsoft YaHei",sans-serif';
  c.fillText(parts.join('   /   '),180,y+9,348);c.restore();
}
export function gardenPaths(c,s) {
  c.save();
  for(const e of s.enemies) {
    if(e.flight) {
      const end=e.destination,d=end>e.x?1:-1;
      c.beginPath();c.moveTo(e.x,e.y);c.quadraticCurveTo(180,e.y-60,end,e.y);
      c.lineWidth=3;c.strokeStyle=gold;c.setLineDash([8,5]);c.stroke();c.setLineDash([]);
      c.beginPath();c.moveTo(end-12*d,e.y+2);c.lineTo(end,e.y);c.lineTo(end-4*d,e.y-12);c.stroke();
    }
    if(e.gardener && e.root) for(const t of s.enemies) if(t.flower && t.hp>0) {
      c.beginPath();c.moveTo(e.x,e.y);c.quadraticCurveTo((t.x+e.x)/2,e.y+52,t.x,t.y);
      c.lineWidth=7;c.strokeStyle=shade;c.stroke();c.lineWidth=3;c.strokeStyle=leaf;c.stroke();
    }
  }
  c.restore();
}
export function gardenBody(c,art,s,e,reduced,label,ring) {
  const {x,y}=e;
  if(e.gardener) {
    if(!e.root) glow(c,x,y,54,'#75edbb44','#75edbb00');
    c.drawImage(art.gardener,x-48,y-48,96,96);
    for(const r of [46,50]) ring(c,x,y,r,lilac,2);
    pill(c,x-44,y-59,88,10,4,shade,lilac+'88',1);
    pill(c,x-42,y-57,Math.max(4,84*e.hp/e.maxHp),6,2,e.root?pollen:leaf);
    label(c,x,y-69,`园丁 ${e.phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(e.hp)}`,lilac,14);
    label(c,x,y+60,e.root?`花根 ${e.root}/3`:`破绽 ${seconds(e.openUntil-s.waveFrame)}`,e.root?gold:leaf,13);
  } else if(e.ticket) {
    const w=e.unfold?8+14*(36-e.unfold)/36:22;
    pill(c,x-w-2,y-15,w*2+4,30,4,shade);pill(c,x-w,y-12,w*2,24,2,gold);
    c.fillStyle=shade;for(let i=-12;i<=12;i+=6) c.fillRect(x+w/2,y+i,2,3);
    if(!reduced && s.waveFrame%36<18) {c.fillStyle='#fffbe5';c.fillRect(x-w+3,y-11,4,22);}
    label(c,x,y,e.unfold?'…':'票',gold,13);
    label(c,x,y+25,e.unfold?`展开 ${seconds(e.unfold)}`:`闪票 ${seconds(e.ttl)}`,gold,12);
  } else if(e.thief) {
    c.drawImage(art.mouse,x-21,y-21,42,42);
    label(c,x,y+30,e.flight?`盗票鼠 ${seconds(e.flight)}`:'已换轨',gold,12);
  } else if(e.chest) {
    if(!e.feet) for(const d of [-1,1]) {
      c.fillStyle=leaf;c.fillRect(x+d*12-2,y+14,5,10);c.fillRect(x+d*16-6,y+23,12,4);
    }
    c.drawImage(art.chest,x-28,y-28,56,56);
    if(!e.feet) label(c,x,y+36,'拟像',leaf,12);
  } else if(e.type==='confabulator') {
    const r=e.fake?18:21;
    c.drawImage(art.blossom,x-r,y-r,2*r,2*r);
    if(e.flower) label(c,x,y+32,'护甲花',pollen,12);
  } else return false;
  return true;
}

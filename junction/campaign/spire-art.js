import { beats, beatWait } from './spire.js';
import { linGrad, radGrad, glow, pill, edgeVignette } from './art-helpers.js';

const wall='#1e1942',ink='#0e0d24',wheel='#b69bff',lamp='#ffc978',arc='#77fff2',red='#ff657f',white='#fff6ea';
const seconds=frames=>`${(Math.ceil(frames/6)/10).toFixed(1)}s`;

function sheet(w,h,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';
  const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
  const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();};
  paint(c,rect,disc);
  return canvas;
}
function shaft(c,rect,disc) {
  // Deep violet elevator shaft with vertical depth lighting
  rect(0,0,360,414,linGrad(c,0,0,0,414,[[0,'#2b235a'],[.48,'#1b163c'],[1,'#100d28']],wall));
  glow(c,180,68,185,'#ad91ff2e','#ad91ff00');
  glow(c,180,350,150,'#77fff21a','#77fff200');
  for(let y=46;y<414;y+=68) {
    rect(0,y,360,8,linGrad(c,0,y,0,y+8,[[0,'#4c4178'],[1,'#241d46']],'#373260'));
    rect(0,y,360,1.5,'#7f6db588');
    for(let x=20;x<360;x+=64) {
      rect(x-3,y+12,6,44,ink);
      for(let i=0;i<4;i++) rect(x-2,y+14+10*i,4,7,i===y%3?'#d69464':'#57426d');
    }
  }
  for(const x of [52,116,180,244,308]) {
    rect(x-23,0,46,414,linGrad(c,x-23,0,x+23,0,[[0,'#110d24e0'],[.5,'#231d47b8'],[1,'#110d24e0']],'#191633cc'));
    for(let y=8;y<410;y+=22) {
      rect(x-20,y,40,4,'#392f5d');
      rect(x-16,y,32,1,'#7864aa55');
    }
    for(const d of [-1,1]) {
      rect(x+d*14-2,0,4,414,'#4a3e70');
      rect(x+d*14-1,0,1.5,414,'#937ec9');
    }
  }
  edgeVignette(c,360,414,'#080617');
  for(const x of [8,352]) {
    rect(x-6,0,12,414,ink);
    for(const y of [72,316]) {
      glow(c,x,y,28,'#ad91ff40','#ad91ff00');
      disc(x,y,18,ink);disc(x,y,14,wheel);disc(x,y,10,wall);disc(x,y,4.5,lamp);
      rect(x-7,y+50,14,72,linGrad(c,x-7,0,x+7,0,[[0,'#3b2e61'],[.5,'#6b579c'],[1,'#3b2e61']],'#54437e'));
      for(let i=0;i<5;i++) rect(x-5,y+54+i*14,10,5,i===0?lamp:wall);
    }
  }
  rect(0,412,360,88,linGrad(c,0,412,0,500,[[0,'#181333'],[1,'#0b091c']],ink));
  rect(0,412,360,3,wheel);
  for(let x=0;x<360;x+=16) rect(x,418,8,3,lamp);
}
function specter(service) {
  const edge=service?red:arc, deep=service?'#5e1b35':'#164e5c';
  return sheet(42,42,(c,rect,disc)=>{
    glow(c,21,20,20,service?'#ff657f40':'#77fff240','transparent');
    for(const x of [7,18,29]) {
      rect(x-1,22,9,service?16:13,ink);
      rect(x+1,24,5,service?13:10,linGrad(c,0,24,0,38,[[0,edge],[1,deep]],edge));
    }
    disc(21,19,19,ink);
    disc(21,19,16,radGrad(c,16,13,2,21,19,16,[[0,white],[.38,edge],[1,deep]],edge));
    disc(21,19,12.5,linGrad(c,0,8,0,31,[[0,'#2e265a'],[1,ink]],wall));
    // Specular crown highlight
    c.beginPath();c.arc(21,19,14,-2.4,-0.8);c.strokeStyle=white+'88';c.lineWidth=1.5;c.stroke();
    pill(c,8,13,26,10,4,ink,edge+'88',1);
    if(service) {
      rect(5,10,13,3,'#ffeef5');rect(28,23,12,3,red);
      for(const x of [14,24]) { rect(x,15,4,6,red); rect(x+1,16,2,3,white); }
    } else {
      for(let i=0;i<3;i++) rect(13+i*6,19-i*2,4,3+i*2,arc);
      rect(18,3,6,6,ink);rect(19.5,4,3,4,lamp);
    }
  });
}
function machine(c,rect,disc) {
  glow(c,48,46,46,'#ad91ff38','#ad91ff00');
  pill(c,7,18,82,56,8,ink,wheel+'aa',1.5);
  pill(c,11,22,74,48,5,linGrad(c,0,22,0,70,[[0,'#c6adff'],[.5,'#755bb5'],[1,'#362863']],wheel));
  for(const x of [12,72]) {
    pill(c,x-3,9,18,68,5,ink);
    pill(c,x,12,12,62,3,linGrad(c,x,0,x+12,0,[[0,'#463470'],[.5,'#866ec2'],[1,'#3a2b5e']],'#675295'));
    for(let i=0;i<6;i++) rect(x+2,16+i*9,8,5,i<3?lamp:'#231b42');
  }
  pill(c,35,55,26,37,6,ink);
  pill(c,39,56,18,33,4,linGrad(c,39,0,57,0,[[0,'#a62945'],[.5,red],[1,'#a62945']],red));
  rect(44,61,8,25,ink);rect(46,63,4,21,lamp);
  disc(48,44,32,ink);
  disc(48,44,28,radGrad(c,40,34,4,48,44,28,[[0,'#ded0ff'],[.55,wheel],[1,'#49367a']],wheel));
  disc(48,44,23,wall);
  disc(48,44,18,radGrad(c,44,40,2,48,44,18,[[0,'#fff3c7'],[.6,lamp],[1,'#c7753a']],lamp));
  disc(48,44,13,ink);
  disc(48,44,9,radGrad(c,46,42,1,48,44,9,[[0,white],[.45,red],[1,'#871b37']],red));
  for(const x of [29,44,59]) pill(c,x,9,8,8,2,lamp,ink,1.5);
}
export function spireArt() {
  return {shaft:sheet(360,500,shaft),mainframe:sheet(96,96,machine),
    'quota-wraith':specter(false),'service-ghost':specter(true)};
}

export function liftCue(s,price) {
  const run=s.campaign,core=s.enemies.find(e=>e.mainframe);
  if(run.outage) return `停伤 ${seconds(run.outage)} · 移到下个落点`;
  if(run.redAlert) return `503 预告 ${seconds(run.redAlert)} · 小怪即将停伤`;
  if(s.enemies.some(e=>e.warp)) return '幽影将换轨 · 去红框拦截';
  if(core?.openUntil>s.waveFrame) return `破绽 ${seconds(core.openUntil-s.waveFrame)} · 集火伤害 +50%`;
  if(s.zones.some(z=>z.cannon)) return price>0?'计数炮 · 避开落点或靠护幕反制':'平价靠近触发星爆，或躲开计数炮';
  if(core) return `主机在${core.x<180?'左':'右'}侧 · 半血换边`;
  if(s.zones.some(z=>z.arcShot)) return '青弧已锁定 · 别回到落点';
  if(run.controlLeft) return `解封 ${seconds(run.controlLeft)} · 冻结时长 +20%`;
  if(run.streak) return `连击 ${run.streak}/3 · ${seconds(run.streakUntil-Math.round(s.rt.time*60))} 内续击`;
  if(run.debt.length) return `资源在途 · ${seconds(run.debt[0].at-Math.round(s.rt.time*60))} 后到账`;
  if(!run.ambush) return '青弧锁脚下 · 横移一轨躲开';
  return '';
}
export function tempoBar(c,s,price) {
  const run=s.campaign,n=beats(s),left=run.rateUntil-Math.round(s.rt.time*60);
  const text=run.quota?[`429 ${n}/3`,price>0?'耗能 +15%':'平价']:[];
  if(run.beat) text.push(`节拍${run.beatLoan?'试用':''} ${beatWait(s)?seconds(beatWait(s)):`+${run.beatMaster?9:5}`}`);
  if(left>0) text.push('已加冷却 35%');else if(n===2) text.push('下次冷却 +35%');
  c.save();c.fillStyle='#100e28eb';c.fillRect(0,25,360,19);
  c.fillStyle=left>0 || n===2?'#ffc97866':'#77fff244';c.fillRect(0,43,360,1);
  c.textAlign='left';c.fillStyle=left>0 || n===2?lamp:arc;c.font='900 12px "Microsoft YaHei",sans-serif';
  c.fillText(text.join('   ·   '),8,35,344);c.restore();
}
export function liftWarnings(c,s,label) {
  const {redAlert,outage}=s.campaign;
  if(redAlert || outage) {
    c.strokeStyle=red;c.lineWidth=3;c.setLineDash(outage?[]:[7,6]);c.strokeRect(2,45,356,366);c.setLineDash([]);
    if(outage) {c.fillStyle='#ff657f22';c.fillRect(2,45,356,366);}
    pill(c,122,52,116,20,6,'#180d28dd',red,1.5);
    label(c,180,62,`${outage?'停伤':'503 预告'} ${seconds(outage || redAlert)}`,'#ffe4ec',13);
  }
  for(const e of s.enemies) if(e.warp && e.hp>0) {
    const x=e.destination,y=e.y+48;
    c.strokeStyle=red;c.lineWidth=2;c.setLineDash([5,5]);
    c.beginPath();c.moveTo(e.x,e.y);c.lineTo(x,y);c.stroke();c.setLineDash([]);
    pill(c,x-24,y-24,48,48,6,'#ff657f3d',red,2);
    label(c,x,y+35,`换轨 ${seconds(e.warp)}`,'#ffdbe0',12);
  }
}
export function liftShot(c,z) {
  const {x,source,frames,duration}=z,progress=1-frames/duration;
  const fromX=source.x,fromY=source.y+(z.cannon?40:0);
  const y=fromY+(451-fromY)*progress;
  c.beginPath();c.moveTo(fromX,fromY);c.quadraticCurveTo(x,fromY,x,451);
  c.lineWidth=z.cannon?5:2.5;c.strokeStyle=z.cannon?red:arc;c.setLineDash([5,6]);c.stroke();c.setLineDash([]);
  glow(c,x,y,z.cannon?16:12,(z.cannon?lamp:arc)+'88','transparent');
  c.fillStyle=white;c.fillRect(x-3,y-3,6,6);
}
export function mainframe(c,art,e,s,label) {
  const {x,y,phase,hp,maxHp,openUntil}=e,open=openUntil>s.waveFrame;
  const z=s.zones.find(z=>z.cannon);
  if(open) glow(c,x,y,54,'#77fff244','#77fff200');
  c.drawImage(art.mainframe,x-48,y-48,96,96);
  pill(c,x-44,y-53,88,10,4,ink,wheel+'88',1);
  pill(c,x-42,y-51,Math.max(4,84*hp/maxHp),6,2,open?arc:lamp);
  label(c,x,y-64,`主机 ${phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(hp)}`,lamp,14);
  if(z) {
    for(let i=0;i<3;i++) {c.fillStyle=z.frames/z.duration<=i/3?ink:red;c.fillRect(x-18+i*15,y-37,7,7);}
    label(c,x,y+57,`计数炮 ${seconds(z.frames)}`,'#ffcad4',13);
  } else if(open) label(c,x,y+57,`破绽 ${seconds(openUntil-s.waveFrame)}`,arc,13);
}

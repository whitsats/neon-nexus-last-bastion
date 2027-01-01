import { CREW, PLAYER_Y as Y } from './mission.js';
import { lockWidth, aimTarget } from './battle.js';
import { LINES, SHOTS, SKILLS } from './kit.js';
import { canPerfect, inZone } from './mobility.js';
import { quotaTime, regenFactor } from './campaign/effects.js';
import { starName } from './campaign/progression.js';
import { floodTime, rotTime, rotDefense, untouched } from './campaign/marsh.js';
import { hasMud } from './campaign/encounters.js';
import { harborArt } from './campaign/harbor-art.js';
import { spireArt, liftCue, tempoBar, liftWarnings, liftShot, mainframe } from './campaign/spire-art.js';
import { gardenArt, gardenCue, gardenBar, gardenPaths, gardenBody } from './campaign/garden-art.js';
import { labArt, labBar, labBody, labCue, labPaths } from './campaign/lab-art.js';
import { reefArt, reefBar, reefBody, reefCue, reefPaths } from './campaign/reef-art.js';
import { vaultArt, vaultBar, vaultBody, vaultCue, vaultPaths } from './campaign/vault-art.js';
import { ringArt, ringBar, ringBody, ringCue, ringPaths } from './campaign/ring-art.js';
import { coreArt, coreBar, coreBody, coreCue, corePaths, resistance } from './campaign/core-art.js';
import { seesThrough } from './campaign/garden.js';
import { DIVE_FRAME, TURN_FRAMES, orbitAngle } from './campaign/harbor.js';
import { aimTrain, onTrack, shieldSource } from './tactics.js';
import { linGrad, radGrad, glow, pill, edgeVignette } from './campaign/art-helpers.js';

// Dedicated high-craft junction art manifest.
function junctionSources() {
  const map = {
    field: './art/field.svg',
    confabulator: './art/confabulator.svg',
    'injection-leech': './art/injection-leech.svg',
    'parse-mite': './art/parse-mite.svg'
  };
  for (const crew of CREW) {
    const id = crew.core.id;
    map[id] = `./art/battle-128/${id}.png`;
    map[`${id}-portrait`] = `./art/portraits/${id}.png`;
    map[`${id}-figure`] = `./art/illustrations/${id}.png`;
  }
  return map;
}
export const sources = import.meta.stationArt ?? junctionSources();
export const portrait = crew => sources[`${crew.core.id}-portrait`];
export const figure = crew => sources[`${crew.core.id}-figure`];
export async function preload() {
  const images = {};
  await Promise.all(Object.entries(sources).map(async ([key, url]) => {
    const img = new Image(); img.src = url;
    await img.decode(); images[key] = img;
  }));
  images['middle-lurker'] = lurkerSprite();
  images.parser = parserSprite();
  images.gate = gateSprite();
  images.tank = marshSprite(false); images.spider = marshSprite(true);
  images.sac = sacSprite();
  images.marsh = viaduct(images.field);
  Object.assign(images, harborArt(), spireArt(), gardenArt(), labArt(), reefArt(), vaultArt(), ringArt(), coreArt());
  return images;
}

const ink = '#2c1327', gold = '#ffdc59', aqua = '#83fff0', cream = '#fff8de', violet = '#c8a4ff';
const PIXEL_SPRITES = new Set(['loop-drone', 'dependency-brute', 'anchor', 'bee', 'noise', 'winch']);

// Presentation-only WeakMaps: hit flashes, sparks, and hurt pulses without
// mutating deterministic simulation state or touching any RNG stream.
const hitFlash = new WeakMap();
const stateFx = new WeakMap();
function presentation(s) {
  let meta = stateFx.get(s);
  if (!meta) {
    meta = { hp: s.rt.hp, hurt: 0, sparks: [], lastX: s.x, lean: 0 };
    stateFx.set(s, meta);
  }
  return meta;
}

// Same palette and geometry as the field: the dotted leg is the skill effect.
export function shotDiagram(id) {
  const [path, extra, dots] = {
    rail: ['M12 54V4', 'M12 38L53 16', [[12,38],[12,23],[12,8],[53,16]]],
    bounce: ['M12 54L42 40 12 24 52 8', 'M42 40L30 33 33 25 6 7', [[42,40],[12,24],[52,8],[6,7]]],
    fan: ['M32 54L5 9M32 54V9M32 54L59 9', 'M18 31L32 9 46 31', [[32,9],[5,9],[59,9]]]
  }[id];
  return `<svg class="diagram" viewBox="0 0 64 60" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${path}" stroke="${SHOTS[id].color}" stroke-width="3.2"/>
    <path d="${extra}" stroke="${violet}" stroke-width="3.5" stroke-dasharray="4 5"/>
    ${dots.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.5" fill="${ink}" stroke="${cream}" stroke-width="2"/>`).join('')}
  </svg>`;
}
function box(c,x,y,w,h,r,fill,outline=null) {
  c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
  if(outline) { c.strokeStyle=outline; c.lineWidth=2; c.stroke(); }
}
function label(c,x,y,text,color=cream,size=14) {
  c.font=`900 ${size}px "Microsoft YaHei",sans-serif`;
  const half=c.measureText(text).width/2+9;
  x=Math.max(half,Math.min(360-half,x));
  c.lineWidth=3.5; c.strokeStyle=ink; c.strokeText(text,x,y);
  c.fillStyle=color; c.fillText(text,x,y);
}
function ring(c,x,y,r,color,width=2) {
  c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.lineWidth=width; c.strokeStyle=color; c.stroke();
}
function goldPin(c,x,y) {
  glow(c,x,y,26,'#ffdc5940','transparent');
  ring(c,x,y,23,ink,6); ring(c,x,y,23,gold,3);
  box(c,x-4,y-24,8,15,3,gold,ink); box(c,x-10,y-28,20,7,2,gold,ink);
}
export function enemyPortrait(canvas,art,{id,sprite}) {
  const c=canvas.getContext('2d');
  c.setTransform(2,0,0,2,64,64);
  c.clearRect(-32,-32,64,64);
  // Subtle circular depth medallion for the 24-enemy field guide
  c.fillStyle=radGrad(c,0,-6,4,0,0,32,[[0,'#522749'],[.7,'#2c1428'],[1,'#1a0b19']],'#2c1428');
  c.beginPath(); c.arc(0,0,31,0,Math.PI*2); c.fill();
  ring(c,0,0,30,'#e0a46266',1.5);
  c.imageSmoothingEnabled = !PIXEL_SPRITES.has(sprite);
  if(id==='confabulator' || id==='benchmark-stalker') {
    ring(c,0,0,25,'#fbd2ff');
    if(id==='benchmark-stalker') ring(c,0,0,28.5,violet);
  }
  c.drawImage(art[sprite],-22,-22,44,44);
  if(id==='pin') goldPin(c,0,0);
}

// Paint the viaduct once. The station platform below it is still the same
// pilot rail; reeds and sleepers never obscure the reticle or the gold cue.
function viaduct(field) {
  const canvas=document.createElement('canvas'); canvas.width=720; canvas.height=1000;
  const c=canvas.getContext('2d'); c.scale(2,2); c.drawImage(field,0,0,360,500);
  const water=linGrad(c,0,25,0,415,[[0,'#3f786c'],[.45,'#195059'],[1,'#11273d']],'#184951');
  c.fillStyle=water; c.fillRect(0,0,360,416);
  glow(c,180,95,180,'#89ffe424','#89ffe400');
  for(let i=0;i<95;i++) {
    const x=i*137%360, y=28+i*73%374;
    c.fillStyle=i%3?'#89ffe428':'#cce88c38'; c.fillRect(x,y,6+i%19,1.5);
    if(i%7===0) {
      c.beginPath(); c.ellipse(x,y,12,6,0,.3,Math.PI*2-.4); c.lineTo(x,y);
      c.fillStyle='#5c8f6199'; c.fill();
    }
  }
  for(const x of [52,180,308]) {
    c.fillStyle=linGrad(c,x-26,0,x+26,0,[[0,'#112733e0'],[.5,'#21424fd4'],[1,'#112733e0']],'#18323ed9');
    c.fillRect(x-26,25,52,390);
    for(let y=32;y<412;y+=24) {
      box(c,x-24,y,48,6,2,'#49696b');
      c.fillStyle='#8db5a733'; c.fillRect(x-22,y,44,1.5);
      for(const d of [-1,1]) { c.fillStyle='#d4d89499'; c.fillRect(x+d*21-1,y+2,2,2); }
    }
    for(const d of [-1,1]) {
      c.fillStyle='#83ada699'; c.fillRect(x+d*14-1,25,3,390);
      c.fillStyle='#d4fff544'; c.fillRect(x+d*14-1,25,1,390);
    }
  }
  for(const y of [115,305]) {
    c.fillStyle='#142a38cc'; c.fillRect(0,y,360,13);
    for(let x=0;x<360;x+=24) {
      c.beginPath(); c.moveTo(x,y); c.lineTo(x+12,y+11); c.lineTo(x+24,y);
      c.strokeStyle='#5a8a86'; c.lineWidth=2; c.stroke();
    }
    for(const x of [11,349]) {
      glow(c,x,y-4,18,'#ffbf6244','transparent');
      box(c,x-9,y-13,18,40,3,'#36505a',ink); box(c,x-5,y-8,10,8,1.5,'#ffcf75');
    }
  }
  for(const side of [0,360]) for(const y of [90,206,282,399]) for(let k=0;k<5;k++) {
    const d=side?-1:1, x=side+(4+k*4)*d, tip=y-18-(k*17%31);
    c.beginPath(); c.moveTo(side+7*d,y); c.lineTo(x,tip); c.lineTo(side+12*d,y);
    c.fillStyle=k%2?'#769c56':'#457855'; c.fill();
    if(k%2) box(c,x-1.5,tip-6,3,9,1.5,'#d9ae5b');
  }
  edgeVignette(c,360,414,'#0a1a24');
  return canvas;
}

// Broad plated beetle with a toothed roller vs. a narrow cable reel on
// eight long legs. Neither enemy reuses the chapter boss or buried clamp.
function marshSprite(spider) {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=168;
  const c=canvas.getContext('2d'); c.scale(3,3); c.translate(28,28); c.lineJoin='round'; c.lineCap='round';
  glow(c,0,0,26,spider?'#bd514c33':'#579b8333','transparent');
  for(const d of [-1,1]) {
    c.save(); c.scale(d,1);
    if(spider) {
      for(const k of [-2,-1,1,2]) {
        c.beginPath(); c.moveTo(6,k*3); c.lineTo(13,k*9); c.lineTo(27-Math.abs(k)*4,k*10+5);
        c.strokeStyle=ink; c.lineWidth=6; c.stroke(); c.strokeStyle='#ffc077'; c.lineWidth=2.5; c.stroke();
      }
    } else {
      box(c,13,-16,13,34,6,linGrad(c,13,0,26,0,[[0,'#3b424a'],[.5,'#646d78'],[1,'#363c45']],'#4c525a'),ink);
      for(let y=-12;y<=12;y+=8) box(c,18,y,8,4,1,'#a4d1b8',ink);
      box(c,4,8,10,17,3,'#ed904a',ink);
    }
    c.restore();
  }
  if(spider) {
    box(c,-11,-17,22,33,10,linGrad(c,-11,-17,11,16,[[0,'#e87466'],[.55,'#bd4c48'],[1,'#732531']],'#bd514c'),ink);
    ring(c,0,-6,8,ink,5); ring(c,0,-6,7,aqua,3);
    box(c,-9,4,18,10,4,ink);
  } else {
    box(c,-18,-24,36,42,12,linGrad(c,-18,-24,18,18,[[0,'#7ac4a8'],[.55,'#4c8f78'],[1,'#295950']],'#579b83'),ink);
    for(let y=-20;y<=-6;y+=7) box(c,-14,y,28,7,3,linGrad(c,0,y,0,y+7,[[0,'#c6eb9d'],[1,'#83b574']],'#a3ce8b'),ink);
    box(c,-16,4,32,11,5,ink); box(c,-6,15,12,7,2,'#8f9970',ink);
  }
  for(const d of [-1,1]) { box(c,d*(spider?4:8)-2.5,6,5,6,2,gold); box(c,d*(spider?4:8)-1.5,6.5,2,2.5,1,cream); }
  return canvas;
}

// A knotted bladder suspended between brass skids. The amber fill matches
// the spill at the pilot's feet; the arrow is drawn separately in world space.
function sacSprite() {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=168;
  const c=canvas.getContext('2d'); c.scale(3,3); c.translate(28,28); c.lineJoin='round';
  glow(c,0,4,25,'#ffca7533','transparent');
  for(const d of [-1,1]) {
    c.save(); c.scale(d,1); c.rotate(.32);
    box(c,14,-4,10,21,4,'#f09665',ink); box(c,16,0,6,5,2,gold,ink); c.restore();
  }
  c.beginPath(); c.moveTo(-6,-15); c.lineTo(-13,-24); c.lineTo(-3,-22); c.lineTo(2,-27);
  c.lineTo(11,-23); c.lineTo(6,-15); c.closePath(); c.fillStyle='#a8eb9d'; c.fill(); c.strokeStyle=ink; c.lineWidth=2; c.stroke();
  c.beginPath(); c.moveTo(-5,-15); c.bezierCurveTo(-27,-2,-24,22,0,23);
  c.bezierCurveTo(24,22,27,-2,5,-15); c.closePath();
  c.fillStyle=radGrad(c,-6,-4,2,0,4,26,[[0,'#b5f5dd'],[.55,'#6fc2a8'],[1,'#367d70']],'#79c8ae'); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-17,3); c.bezierCurveTo(-8,-5,6,10,17,1);
  c.bezierCurveTo(20,24,-18,28,-17,3);
  c.fillStyle=linGrad(c,0,0,0,24,[[0,'#e88b4d'],[1,'#a64f2a']],'#cb6e3f'); c.fill(); c.stroke();
  box(c,-9,-18,18,6,2,gold,ink); box(c,-12,-7,24,11,5,ink);
  for(const d of [-1,1]) box(c,5*d-2,-5,4,6,2,cream);
  ring(c,-7,9,2.5,'#ffe094'); ring(c,5,13,3.5,'#ffe094');
  return canvas;
}

// A sprung, one-eyed track clamp. Cache once like the original station art;
// the buried silhouette below deliberately lacks the open jaws and eye.
function lurkerSprite() {
  const sprite=document.createElement('canvas'); sprite.width=sprite.height=126;
  const c=sprite.getContext('2d'); c.scale(3,3); c.translate(21,21); c.lineJoin='round';
  glow(c,0,0,20,'#5894b436','transparent');
  for(const d of [-1,1]) {
    c.save(); c.scale(d,1);
    c.beginPath(); c.moveTo(4,-9); c.lineTo(18,-18); c.lineTo(16,-4); c.lineTo(20,3);
    c.lineTo(10,18); c.lineTo(6,10); c.closePath();
    c.lineWidth=2; c.strokeStyle=ink;
    c.fillStyle=linGrad(c,4,-18,20,18,[[0,'#80c2e0'],[.55,'#518bad'],[1,'#2d5473']],'#5894b4'); c.fill(); c.stroke();
    c.fillStyle=aqua; c.beginPath(); c.moveTo(18,3); c.lineTo(11,14); c.lineTo(12,5); c.fill(); c.restore();
  }
  box(c,-13,-13,26,26,9,linGrad(c,-13,-13,13,13,[[0,'#61689e'],[.55,'#3d426a'],[1,'#242747']],'#3d426a'),ink);
  box(c,-11,-7,22,14,7,ink,'#85a4e6');
  glow(c,0,0,9,'#fb695e66','transparent');
  ring(c,0,0,5,'#ff7063',3); box(c,-2,-4,4,8,2,cream);
  for(const x of [-6,0,6]) box(c,x-1,-16,2,5,1,gold);
  return sprite;
}

// A split rail clamp with insulated copper windings. Only the status lights,
// core and rotating index marks change between frames.
function parserSprite() {
  const sprite=document.createElement('canvas'); sprite.width=sprite.height=288;
  const c=sprite.getContext('2d'); c.scale(3,3); c.translate(48,48); c.lineJoin='round';
  glow(c,0,0,46,'#c8a4ff30','transparent');
  box(c,-19,-39,38,68,8,linGrad(c,0,-39,0,29,[[0,'#5d4675'],[1,'#322342']],'#433154'),ink);
  for(const d of [-1,1]) {
    c.save(); c.scale(d,1);
    c.beginPath(); c.moveTo(8,-26); c.lineTo(27,-40); c.lineTo(43,-31); c.lineTo(46,-1);
    c.lineTo(38,23); c.lineTo(21,38); c.lineTo(17,21); c.lineTo(21,-12); c.closePath();
    c.fillStyle=linGrad(c,12,-40,44,38,[[0,'#c7735d'],[.55,'#944c40'],[1,'#5c2b33']],'#995344');
    c.fill(); c.strokeStyle=ink; c.lineWidth=3; c.stroke();
    box(c,26,-28,16,38,5,'#363051',ink);
    for(let i=0;i<4;i++) box(c,28,-24+i*8,12,4,2,'#ffb863');
    box(c,29,-36,6,5,1,cream); box(c,23,20,5,9,2,gold);
    c.restore();
  }
  ring(c,0,0,29,ink,9); ring(c,0,0,29,'#7e85b5',4);
  box(c,-26,-26,52,52,26,ink); ring(c,0,0,21,'#bd685e',2);
  return sprite;
}
function parser(c,art,e,reduced) {
  const {x,y,phase,state,frames}=e;
  const light=state==='pulse'?gold:state==='open'?aqua:violet;
  if(state==='open' || state==='pulse') glow(c,x,y,54,light+'40','transparent');
  c.drawImage(art.parser,x-48,y-48,96,96);
  c.save(); c.translate(x,y);
  if(!reduced) c.rotate(frames*.012*(phase===1?1:-1));
  for(let i=0;i<8;i++) {
    c.rotate(Math.PI/4); box(c,-5,-31,10,5,2,phase===1?cream:'#ff7667');
  }
  c.restore();
  ring(c,x,y,17,light,4);
  c.save(); c.translate(x,y); c.rotate(Math.PI/4);
  box(c,-9,-9,18,18,2,light); box(c,-4,-4,8,8,1,cream); c.restore();
  if(state==='pulse') {
    for(const d of [-1,1]) box(c,x+d*10-8,y+33,16,8,2,d<0 && e.stagger?gold:ink,cream);
  }
  if(e.glow>0) ring(c,x,y,36,aqua,2);
  pill(c,x-44,y-53,88,10,4,ink,light+'88',1);
  pill(c,x-42,y-51,Math.max(4,84*e.hp/e.maxHp),6,2,phase===1?gold:'#ff7667');
  box(c,x-1,y-53,2,10,0,cream);
  label(c,x,y-63,`解析器 ${phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(e.hp/e.maxHp*100)}%`,cream,12);
}

// A riveted sluice carriage. The two pressure lights follow the actual
// towers; the central shutter lifts after the half-health changeover.
function gateSprite() {
  const sprite=document.createElement('canvas'); sprite.width=sprite.height=288;
  const c=sprite.getContext('2d'); c.scale(3,3); c.translate(48,48); c.lineJoin='round';
  glow(c,0,0,46,'#83fff02a','transparent');
  box(c,-38,-24,76,57,8,linGrad(c,0,-24,0,33,[[0,'#6ab5a4'],[.55,'#458275'],[1,'#27524f']],'#4e8e7f'),ink);
  box(c,-23,-13,46,45,5,'#142a42',ink);
  for(const d of [-1,1]) {
    c.save(); c.scale(d,1);
    box(c,22,-34,19,72,5,linGrad(c,22,0,41,0,[[0,'#1f4459'],[.5,'#386e87'],[1,'#1c3e52']],'#275368'),ink);
    box(c,19,-38,25,11,3,'#ffba63',ink);
    box(c,26,-43,11,7,2,cream,ink);
    for(let i=0;i<3;i++) box(c,25,-8+10*i,13,7,1,'#94bd9f',ink);
    box(c,20,23,25,12,3,'#ed8a4e',ink);
    for(const x of [25,39]) ring(c,x,29,1.5,cream);
    c.restore();
  }
  box(c,-24,-27,48,13,3,'#9ee0b2',ink);
  for(let x=-17;x<20;x+=9) box(c,x,-24,5,7,1,ink);
  box(c,-20,-13,40,18,7,'#301e3c',ink);
  return sprite;
}
function gate(c,art,e,s) {
  const {x,y,phase}=e, closed=phase===1, color=closed?gold:'#ff7667';
  c.drawImage(art.gate,x-48,y-48,96,96);
  for(const d of [-1,1]) {
    const live=s.enemies.some(t=>t.wall && Math.sign(t.x-180)===d);
    box(c,x+d*32-6,y-23,12,11,3,live?violet:ink,live?cream:'#729592');
    box(c,x+d*9-6,y-8,12,8,2,color);
    box(c,x+d*9-2,y-7,4,5,1,cream);
  }
  if(closed) {
    for(let i=0;i<3;i++) box(c,x-18,y+6+i*8,36,8,1,'#b5c393',ink);
  } else {
    for(let i=-2;i<=2;i++) box(c,x+i*7-3,y+7,6,30-(i*i*2),3,i%2?'#3cb3b8':aqua);
    box(c,x-18,y+5,36,6,1,'#ffae52',ink);
  }
  if(e.glow>0) box(c,x-45,y-39,90,80,10,'transparent',aqua);
  pill(c,x-44,y-53,88,10,4,ink,color+'88',1);
  pill(c,x-42,y-51,Math.max(4,84*e.hp/e.maxHp),6,2,color);
  box(c,x-1,y-53,2,10,0,cream);
  label(c,x,y-63,`守门者 ${closed?'Ⅰ':'Ⅱ'} · ${Math.ceil(e.hp/e.maxHp*100)}%`,cream,12);
  if(e.rot) label(c,x,y+44,`亮壳 −${Math.round(100*rotDefense(e))}%`,'#c5ff60',12);
}
function wallLinks(c,s) {
  const core=s.enemies.find(e=>e.gate);
  if(!core || core.phase!==1) return;
  for(const e of s.enemies) {
    if(!e.wall && !e.splice) continue;
    const from=e.wall?core:s.enemies.find(t=>t.id===e.splice);
    if(!from) continue;
    c.beginPath(); c.moveTo(from.x,from.y); c.lineTo(e.x,e.y);
    c.lineWidth=6; c.strokeStyle=ink; c.stroke();
    if(e.splice) c.setLineDash([4,5]);
    c.lineWidth=3; c.strokeStyle=violet; c.stroke(); c.setLineDash([]);
    if(e.splice) { ring(c,e.x,e.y,22,violet,3); continue; }
    box(c,e.x-31,e.y-30,62,61,8,'#a974ff44',violet);
    for(const d of [-1,1]) box(c,e.x+30*d-3,e.y-21,6,44,2,violet,ink);
    box(c,e.x-27,e.y+23,54,18,4,ink,violet); label(c,e.x,e.y+32,'盾墙',cream,12);
  }
}
function winchArm(c,s) {
  const core=s.enemies.find(e=>e.hub);
  if(!core || !s.enemies.some(e=>e.anchor)) return;
  const x=core.x, y=220, metal=s.frost?aqua:'#ff984b';
  for(const dx of [-6,6]) box(c,x+dx-2,core.y,4,y-core.y,1,'#93748e',ink);
  ring(c,x,y,42,'#fff8de66',1.5);
  for(const e of s.enemies) if(e.anchor) {
    c.save(); c.translate(x,y); c.rotate(Math.atan2(e.y-y,e.x-x));
    box(c,0,-8,Math.hypot(e.x-x,e.y-y),16,2,'#544260',ink);
    for(const dy of [-6,5]) box(c,0,dy,36,2,0,metal);
    c.restore();
  }
  box(c,x-10,y-10,20,20,8,ink,metal); ring(c,x,y,5,metal,3);
}
function hub(c,art,e,s) {
  const {x,y,phase,hp,maxHp}=e, pair=s.campaign.pair;
  const shield=pair && (pair.front.anchor || pair.front.hub) && s.waveFrame>=pair.cutUntil;
  const color=shield?violet:phase===1?gold:aqua;
  if(!shield) glow(c,x,y,52,color+'38','transparent');
  c.imageSmoothingEnabled=false;
  c.drawImage(art.winch,x-48,y-48,96,96);
  c.imageSmoothingEnabled=true;
  if(shield || e.glow>0) ring(c,x,y,46,e.glow>0?aqua:violet,3);
  ring(c,x,y,16,color,3);
  box(c,x-12,y-5,24,10,2,color); box(c,x-4,y-9,8,18,2,color);
  box(c,x-3,y-4,6,8,1,cream);
  pill(c,x-44,y-53,88,10,4,ink,color+'88',1);
  pill(c,x-42,y-51,Math.max(4,84*hp/maxHp),6,2,color);
  box(c,x-1,y-53,2,10,0,cream);
  label(c,x,y-61,`枢纽 ${phase===1?'Ⅰ':'Ⅱ'} · ${Math.ceil(100*hp/maxHp)}%`,cream,13);
}
function indexLine(c,s) {
  const {preview,lowest}=s.campaign;
  if(!preview && !lowest) return;
  const target=preview?.bait??preview??aimTarget(s);
  if(!target || target.hp<=0) return;
  const {x,y=s.campaign.garden || s.campaign.ring?130:95}=target;
  c.beginPath(); c.moveTo(s.x,Y-25); c.lineTo(x,y);
  c.lineWidth=5; c.strokeStyle=ink; c.stroke();
  if(preview) c.setLineDash([8,6]);
  c.lineWidth=2.5; c.strokeStyle=gold; c.stroke(); c.setLineDash([]);
  ring(c,x,y,25,ink,6); ring(c,x,y,25,gold,2.5);
  if(preview && !preview.bait) {
    const frames=preview.at-Math.round(s.rt.time*60);
    label(c,x,y,`黄线 ${(Math.ceil(frames/6)/10).toFixed(1)}`,gold,13);
  }
}
function segment(c,s,b,alpha) {
  const special=b.fork || b.turned || b.drone;
  const color=special?violet:SHOTS[s.shot].color;
  const width=special?5:s.shot==='rail'?5+2*(s.ranks.wide||0):3.2;
  c.beginPath(); c.moveTo(b.fromX,b.fromY); c.lineTo(b.x,b.y);
  c.globalAlpha=alpha*.32; c.strokeStyle=color; c.lineWidth=width+7; c.stroke();
  c.globalAlpha=alpha*.68; c.strokeStyle=ink; c.lineWidth=width+2; c.stroke();
  c.globalAlpha=alpha; c.strokeStyle=color; c.lineWidth=width; c.stroke();
  if(b.linked || special || s.shot==='rail') { c.strokeStyle=cream; c.lineWidth=1.5; c.stroke(); }
  if(b.corner) {
    glow(c,b.x,b.y,11,(b.linked?violet:color)+'88','transparent');
    ring(c,b.x,b.y,5,b.linked?violet:color,3);
  }
  c.globalAlpha=1;
}
function projectile(c,s,b) {
  const color=b.fork || b.turned || b.drone?violet:SHOTS[s.shot].color;
  glow(c,b.x,b.y,14,color+'66','transparent');
  c.save(); c.translate(b.x,b.y); c.rotate(Math.atan2(b.vy,b.vx));
  if(b.drone) {
    box(c,-12,-4,19,8,4,ink,violet); ring(c,2,0,3,cream,3);
  } else if(s.shot==='bounce') {
    ring(c,0,0,6.5,ink,5); ring(c,0,0,6.5,color,3); box(c,-3,-3,6,6,3,cream);
  } else if(s.shot==='rail') {
    const w=5+Math.min(6,s.ranks.wide||0);
    c.beginPath(); c.moveTo(11,0); c.lineTo(-5,-w); c.lineTo(-20,0); c.lineTo(-5,w); c.closePath();
    c.fillStyle=color; c.fill(); c.lineWidth=1.5; c.strokeStyle=cream; c.stroke();
    c.fillStyle=cream; c.fillRect(-6,-1.5,11,3);
  } else {
    box(c,-10,-3.5,16,7,3.5,color,cream);
    box(c,-4,-1.2,8,2.4,1,cream);
  }
  c.restore();
}
function flag(c,x,y) {
  c.beginPath(); c.moveTo(x-10,y-4); c.lineTo(x,y+3); c.lineTo(x+10,y-4);
  c.lineWidth=9; c.strokeStyle=ink; c.stroke();
  c.lineWidth=6; c.strokeStyle='#f44935'; c.stroke();
  c.lineWidth=2; c.strokeStyle=cream; c.stroke();
}
function harborCue(s,cut) {
  const run=s.campaign;
  if(s.zones.some(z=>z.shock)) return '余震 · 等小圈消失再回原轨';
  if(run.toolLoop && s.zones.some(z=>z.toolEcho)) return run.retry?'回响落地还有余震 · 先别回原轨':'工具回响 · 等红圈消失再回原位';
  if(run.preview?.bait) return run.preview.bait.hp>0?'清掉黄线假端 · 阻止无人机接盾':'假端已清 · 本次不会换接';
  const worker=s.enemies.find(e=>e.beam);
  if(worker?.relay) {
    if(s.frost) return s.skills.includes('burst')?'重连暂停 · 靠近蜂让星爆收尾':'重连暂停 · 趁冻结击破蜂';
    return `移向${worker.x<180?'左':'右'}轨截蜂 · 阻止枢纽重连`;
  }
  if(worker) return `${worker.x<180?'左':'右'}侧截蜂 · 对轨回冲${worker.repairTarget?.hp>0?'扫除杂讯':'，修复束已断'}`;
  if(run.hub && s.enemies.some(e=>e.hub)) {
    if(run.pair?.front.anchor) return cut?`${cut} · 双锚排成一列时贯穿`:'双锚共盾 · 对准绞盘贯穿两锚';
    if(run.pair?.front.hub) return cut?`${cut} · 先击破重连蜂`:'已重连 · 先击破蜂，或用霜轨断链';
    return '枢纽无盾 · 集火绞盘，躲开锚击';
  }
  if(run.bridge && s.enemies.some(e=>e.jump)) return '沿桥索找落点 · 截蛛或提前换轨';
  if(cut) return `${cut} · 趁断线集火，贯穿可彻底拆链`;
  if(run.dispatcher && run.lowest) return '低血优先 · 看黄线追击，交替施技断链';
  if(run.pair) return '共享护盾 · 贯穿两端，或用霜轨拉开';
  if(run.links && s.enemies.some(e=>e.type==='dependency-brute' && !e.solo)) return '已断链 · 集火前方的重构体';
  if(run.sacs && s.enemies.some(e=>e.sac)) return run.drainUntil>s.waveFrame?'排泥就绪 · 现在破囊只留泥 2 秒':'蓄泥囊 · 先清其他敌人再破囊';
  if(run.sacs && run.spills.length) return '蓄泥囊留泥 · 冲刺穿过';
  if(run.mud) return run.bootUntil>s.waveFrame?'泥靴 · 正在免疫减速':'渡桥蛛留泥 · 冲刺穿过';
  if(s.enemies.some(e=>e.type==='loop-drone' && e.orbit>=DIVE_FRAME)) return '无人机直冲 · 拦住箭头所在轨道';
  return run.toolLoop?'无人机绕行三圈后直冲 · 同技连发会回响':'无人机绕行三圈后直冲 · 横移守住两翼';
}
function signals(c,s) {
  const raiders=s.enemies.filter(e=>e.raider).length;
  const protectedEnemy=s.enemies.some(e=>shieldSource(s,e));
  const danger=s.zones.find(z=>!z.evade && inZone(s,z));
  const timing=s.zones.some(z=>canPerfect(s,z));
  const warning=!danger?'':timing?'闪！现在冲刺':danger.isolation?'隔离射线 · 击破电池或换线':s.guard?`反击幕 · ${danger.name}来袭`:
    danger.gaps?(danger.destinations?'缺口将平移 · 跟随青色箭头':'解析环 · 移到任一青色缺口'):
    danger.surge?'洪潮来袭 · 移到任一外轨':
    danger.ambush?(danger.x===180?'中线伏击 · 往两侧走，离开刻度带':'外轨伏击 · 移出刻度带'):
    s.dashCooldown?`${danger.name} · 横移离开红圈`:`${danger.name} · 走出红圈，或等「闪」再冲刺`;
  const effects=[['guard','反击'],['frost','冻结'],['rush','超频'],['mirror','镜像'],['scan','洞察']]
    .filter(([key])=>s[key]).map(([key,name])=>`${name} ${s[key].toFixed(1)}`);
  if(s.campaign) {
    const run=s.campaign, left=Math.max(0,Math.ceil(run.level.victory.timeLimit-s.rt.time));
    const pin=s.enemies.find(e=>e.pin);
    const core=s.enemies.find(e=>e.boss), opening=s.zones.find(z=>z.gaps);
    const surge=s.zones.find(z=>z.surge), walls=s.enemies.filter(e=>e.wall).length;
    const bossCue=run.consensus?coreCue(s,core):run.ring?ringCue(s,core):run.vault?vaultCue(s,core):run.reef?reefCue(s,core,opening):run.lab?labCue(s,core,opening):surge?'洪潮 · 留在外轨，等潮锋过去':
      core?.counter?'霜轨断盾 · 贴任一外轨触发回冲':
      walls?`盾墙 ${walls}/2 · 清掉两翼或贯穿纵队`:
      core?.gate?`追${core.x<180?'左':'右'}侧守门者 · ${core.phase===1?'双盾已破':'退潮时集火'}`:
      opening?(opening.evade?'已闪过解析环':'已进入缺口 · 保持到环穿过'):
      core?.state==='pulse'?`追${core.x<180?'左':'右'}侧亮核 ${core.stagger}/2 或派车打断 · ${(core.frames/60).toFixed(1)}s`:
      core?.state==='open'?`亮核暴露 · 伤害 +50%　${(core.frames/60).toFixed(1)}s`:'';
    const wetland=run.preview?'黄线将投下分身 · 横移避开落点':
      run.lowest?(s.scan?'低血优先 · 洞察已排除分身':'低血优先 · 让分身离开瞄准区'):
      run.tide && s.enemies.some(e=>e.jump)?'截断桥索，或移到对侧拦截渡桥蛛':
      run.bootUntil>s.waveFrame?`泥靴 · 免减速 ${((run.bootUntil-s.waveFrame)/60).toFixed(1)}s`:
      run.sacs && s.enemies.some(e=>e.sac)?(run.drainUntil>s.waveFrame?'排泥就绪 · 击破蓄泥囊只留泥 2 秒':'蓄泥囊 · 击破留泥，等它漂向边路'):
      run.rot?`腐化倒计时 ${Math.ceil(rotTime(s))}s · ◇ 未受击 ${s.enemies.filter(untouched).length} 只`:
      run.mud?'泥带减速 · 冲刺穿过':run.tide?'沿边轨守住两翼，避开中线伏击':'';
    const cutter=run.cutLoan?'剪线试用':'剪线';
    const cut=run.pair?.cutUntil>s.waveFrame?`${cutter} ${(Math.ceil((run.pair.cutUntil-s.waveFrame)/6)/10).toFixed(1)}s`:'';
    const harbor=run.level.zoneNumber===3 && harborCue(s,cut);
    const lift=run.level.zoneNumber===4 && !pin && !s.zones.some(z=>z.ambush) && liftCue(s,quotaTime(s));
    const garden=run.garden && gardenCue(s);
    const message=warning || bossCue || harbor || lift || garden || (pin?`先拆${pin.x<180?'左':'右'}侧金钉 · ${pin.x<180?'右':'左'}轨免费回冲`:
      wetland?wetland:
      s.zones.some(z=>z.ambush)?'中线伏击 · 留在刻度外侧':
      s.enemies.some(e=>e.fake)?'紫环是真身 · 分身漏掉不扣血':
      protectedEnemy?'先打盾源，或用列车穿盾！':
      run.penalty?`${SKILLS[run.penalty.id].name} 冷却 +20% · ${run.penalty.left.toFixed(1)}s`:effects.join('  ') ||
      (run.practice?`对比练习 · ${run.practice==='base'?'原始配置':'当前成长'}`:
        run.audit?'标记击破后离开原位，躲开余震':run.parser?'环亮后，进入任一青色缺口':
        run.pins?'金线连着对侧列车 · 抢先拆钉':run.ambush?'刻度亮起时离开中线，或派车破伏':
        run.electric?'击破标记怪后，横移躲电':'优先瞄准带标记的蚀虫'));
    box(c,0,0,360,25,0,warning?'#942940':'#281228ee');
    c.fillStyle=warning?'#ffbe6b88':'#f1af6855'; c.fillRect(0,24,360,1);
    // Crisp timer capsule on the right, balanced cue in the main span
    pill(c,307,3,48,19,6,'#180a1bcc','#ffdc5966',1);
    label(c,156,13,message,timing?gold:warning?cream:aqua,13);
    label(c,331,13,`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`,gold,12);
    const bootState=run.bootReady?(run.bootAgain && run.inMud?'离泥再入':run.bootMaster && !run.bootAgain?'就绪 ×2':'就绪'):
      run.bootAgain>s.waveFrame?`${Math.ceil((run.bootAgain-s.waveFrame)/60)}s 后就绪`:'已用';
    const relay=run.relayFrom!==null?'余辉 · 横移一轨':run.litUntil?`余辉接力 ${(Math.ceil((run.litUntil-s.waveFrame)/6)/10).toFixed(1)}s`:'';
    const stamp=[relay || (run.loan?'余辉精修试用':run.refined?'余辉精修':run.afterglow?'余辉':''),
      run.boots && hasMud(run.id)?`泥靴${run.bootLoan?'试用':''}${bootState}`:'',
      run.cutter && run.links?(cut || (run.cutUsed?cutter+'已用':run.pair?cutter+'就绪':run.cutLoan?cutter:'无共盾')):''].filter(Boolean).join(' · ');
    const rounds=12-(run.volleys-1)%12;
    const charge=run.ready?'就绪':relay || cut || run.links?`再 ${rounds} 轮`:`${rounds} 次命中后就绪`;
    const star=run.growth.stars?`${starName(run.growth.stars)}  ${charge}${stamp?'   ·   '+stamp:''}`:
      run.practice?'原始配置  ·  永久成长关闭':'首通获得引星  ·  每波首击追踪另一名敌人';
    const q=quotaTime(s);
    if(run.quota || run.beat) tempoBar(c,s,q);
    if(run.garden || run.sight) gardenBar(c,s,run.quota || run.beat?44:25);
    if(run.lab || (run.slip && run.parser)) labBar(c,s,label);
    if(run.reef || run.wait) reefBar(c,s,label);
    if(run.consensus) coreBar(c,s,label);
    else if(run.vault) vaultBar(c,s,label);
    if(run.ring) ringBar(c,s,label);
    const resource=run.cold && regenFactor(s)<1?`冷启动 · 回能 70%　${Math.ceil(18-s.rt.time)}s`:
      q>0?`配额窗口 · 双技耗能 +15%　${Math.ceil(q)}s`:q<0 && q>=-3?`${Math.ceil(-q)} 秒后双技耗能 +15%`:'';
    // Clean dark footer pill so star/stamp cues never bleed into red danger zones
    c.fillStyle='#190b1cd9'; c.fillRect(0,478,360,22);
    c.fillStyle='#ffdc5944'; c.fillRect(0,478,360,1);
    label(c,180,489,resource || star,gold,12);
  } else if(s.raid) {
    for(const x of s.raid.lanes) flag(c,x,36);
    // Keep exact #842539 ([132,37,57,255]) at (8,8) for browser-check assertion
    box(c,0,0,360,25,0,'#842539');
    c.fillStyle='#ffbe6b77'; c.fillRect(0,24,360,1);
    label(c,180,13,`红旗突袭 ${s.raid.follow?1:2}/2  ·  ${s.raid.lanes.length} 只  ·  ${s.raid.left.toFixed(1)}s  ·  每只 −${LINES[s.line].raid.damage}`,cream,14);
  } else if(warning) {
    box(c,0,0,360,25,0,'#942940');
    c.fillStyle='#ffbe6b88'; c.fillRect(0,24,360,1);
    label(c,180,13,warning,timing?gold:cream,14);
  } else if(protectedEnemy) {
    box(c,0,0,360,25,0,'#281228ee');
    c.fillStyle='#c8a4ff66'; c.fillRect(0,24,360,1);
    label(c,180,13,'紫线护盾 · 击破盾源，或派车穿盾',cream,14);
  } else if(effects.length || raiders) {
    if(raiders) effects.unshift(`突袭 ×${raiders}`);
    box(c,0,0,360,25,0,'#281228ee');
    c.fillStyle='#83fff055'; c.fillRect(0,24,360,1);
    label(c,180,13,effects.join('   '),raiders?'#ffb69c':aqua,13);
  } else if(s.rt.wave===1 && s.elapsed<3) label(c,180,14,'击破充能 · 横移瞄准青轨后发车',cream,13);
  if(s.perfectFlash) {
    pill(c,48,348,264,28,9,'#261028ee',gold,2);
    label(c,180,362,`完美闪避 · 超频 · ${s.perfectCharged?'列车 +1':'蓄力已满'}`,gold,14);
  } else if(s.notice) {
    c.font='900 13px "Microsoft YaHei",sans-serif';
    const w=Math.min(316,Math.max(150,c.measureText(s.notice.text).width+28));
    pill(c,180-w/2,349,w,24,8,'#240f26e6','#83fff088',1.4);
    label(c,180,361,s.notice.text,aqua,13);
  }
}
function trackBed(c,s) {
  // The night inspection pit in 03 and the brass reversing points in 04.
  const points=s.campaign.pins;
  c.fillStyle=points?'#4f27209c':'#12294fa6'; c.fillRect(18,25,324,387);
  c.fillStyle=points?'#260c2066':'#08173688'; c.fillRect(120,25,120,387);
  for(const x of points?[52,308]:[116,244]) {
    for(let y=32;y<405;y+=23) {
      c.fillStyle=points?'#dfa05b4d':'#b5eeff36'; c.fillRect(x-19,y,38,4);
      c.fillStyle=points?'#ffbe59aa':'#89e5f477';
      for(const d of [-1,1]) c.fillRect(x+d*12-1,y,2,23);
    }
  }
}
function trackWarnings(c,s) {
  const z=s.zones.find(z=>z.ambush);
  if(z) {
    const x=z.x-z.radius, w=z.radius*2, hot=canPerfect(s,z);
    const color=z.evade?aqua:hot?gold:'#ff7667';
    c.fillStyle=hot?'#ffb40044':'#ed273e48'; c.fillRect(x,25,w,452);
    c.fillStyle=color;
    for(const d of [-1,1]) {
      const edge=z.x+d*z.radius;
      c.fillRect(edge-1,25,2,452);
      for(let i=0;i<28;i++) c.fillRect(edge,32+i*16,-d*(i%4?6:14),2);
    }
    c.fillRect(x,25+382*(1-z.frames/z.duration),w,4);
  }
  for(const e of s.enemies) if(e.pin && !e.smith) {
    c.beginPath(); c.moveTo(e.x,e.y); c.lineTo(e.x,50); c.lineTo(e.returnX,50); c.lineTo(e.returnX,389);
    c.lineWidth=5; c.strokeStyle=ink; c.stroke(); c.setLineDash([6,5]); c.lineWidth=2.5; c.strokeStyle=gold; c.stroke(); c.setLineDash([]);
    box(c,e.returnX-22,362,44,26,6,ink,gold); label(c,e.returnX,375,'回冲',gold,13);
  }
}
function bridgeWarnings(c,s) {
  for(const e of s.enemies) if(e.jump) {
    const x=e.bridgeX, y=e.y+64+e.speed*e.jump/60;
    c.beginPath(); c.moveTo(e.x,e.y); c.quadraticCurveTo(180,e.y+12,x,y);
    c.lineWidth=5; c.strokeStyle=ink; c.stroke();
    c.setLineDash([8,5]); c.strokeStyle=aqua; c.lineWidth=2.5; c.stroke(); c.setLineDash([]);
    ring(c,x,y,17,ink,6); ring(c,x,y,17,aqua,3);
    c.beginPath(); c.moveTo(x-8,y-4); c.lineTo(x,y+5); c.lineTo(x+8,y-4);
    c.lineWidth=4; c.strokeStyle=cream; c.stroke();
    label(c,x,y+31,`落点 ${(Math.ceil(e.jump/6)/10).toFixed(1)}s`,aqua,13);
  }
}
function sharedShield(c,s) {
  const {front,rear,extra,cutUntil}=s.campaign.pair;
  const cut=cutUntil>s.waveFrame;
  function cable(a,b,spur) {
    const x=(a.x+b.x)/2, y=(a.y+b.y)/2;
    c.save(); c.translate(x,y); c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    const half=Math.hypot(b.x-a.x,b.y-a.y)/2;
    c.beginPath(); c.moveTo(-half,0);
    if(cut) { c.lineTo(-9,0); c.moveTo(9,0); }
    c.lineTo(half,0); c.lineWidth=spur?5:9; c.strokeStyle=ink; c.stroke();
    if(spur) c.setLineDash([4,4]);
    c.lineWidth=spur?2.5:6; c.strokeStyle=cut?aqua:violet; c.stroke();
    if(!spur) { c.lineWidth=2; c.strokeStyle='#742d9e'; c.stroke(); }
    if(cut) {
      c.setLineDash([]); c.beginPath(); c.moveTo(-5,-5); c.lineTo(5,5); c.moveTo(-5,5); c.lineTo(5,-5);
      c.strokeStyle=ink; c.lineWidth=6; c.stroke(); c.strokeStyle=gold; c.lineWidth=3; c.stroke();
    }
    c.restore();
  }
  cable(rear,front,false);
  if(extra) { cable(rear,extra,true); if(!cut) ring(c,extra.x,extra.y,22,violet,3); }
  for(const end of [front,rear]) {
    if(end.hub || end.nexus) continue;
    const {x,y}=end;
    if(!cut) box(c,x-29,y-29,58,58,9,'#9633dc55',violet);
    for(const d of [-1,1]) {
      box(c,x+28*d-3,y-14,6,28,2,cut?ink:violet,ink);
      box(c,x+28*d-2,y-5,4,10,1,cut?aqua:cream);
    }
  }
}
function workerBeam(c,e,to) {
  if(!to || to.hp<=0) return;
  const x=(e.x+to.x)/2, y=(e.y+to.y)/2;
  c.save(); c.translate(x,y); c.rotate(Math.atan2(to.y-e.y,to.x-e.x));
  const half=Math.hypot(to.x-e.x,to.y-e.y)/2;
  box(c,-half,-3,2*half,6,1,ink); box(c,-half,-1,2*half,2,1,aqua);
  for(const offset of [-72,-38,38,72]) {
    c.beginPath(); c.moveTo(offset-6,-6); c.lineTo(offset,0); c.lineTo(offset-6,6);
    c.lineWidth=6; c.strokeStyle=ink; c.stroke(); c.lineWidth=3; c.strokeStyle=aqua; c.stroke();
  }
  c.restore();
  box(c,x-19,y-10,38,20,5,ink,aqua); label(c,x,y,e.relay?'重连':'修复',aqua,13);
}
function drone(c,image,e) {
  const {x,y,orbit,railX}=e, charging=orbit>=DIVE_FRAME;
  if(charging) {
    flag(c,x,y-33);
  } else {
    const cy=y+14*Math.cos(orbitAngle(orbit));
    c.beginPath(); c.ellipse(railX,cy,18,14,0,0,2*Math.PI);
    c.strokeStyle=ink; c.lineWidth=5; c.stroke(); c.strokeStyle='#ffbc62'; c.lineWidth=2; c.stroke();
  }
  c.imageSmoothingEnabled=false;
  c.drawImage(image,x-21,y-21,42,42);
  c.imageSmoothingEnabled=true;
  label(c,x,y+27,charging?'直冲':`绕行 ${1+Math.floor(orbit/TURN_FRAMES)}/3`,charging?'#ffb69c':cream,12);
}
function mudBank(c,s,{x,radius:r,until},index=0) {
  const immune=s.campaign.bootUntil>s.waveFrame, edge=immune?aqua:'#ffae52';
  box(c,x-r,426,r*2,51,10,'#814529dc',edge);
  for(let i=x-r+11;i<x+r-6;i+=12) {
    c.beginPath(); c.moveTo(i-4,463); c.lineTo(i+5,440); c.lineWidth=4; c.strokeStyle='#ffba7066'; c.stroke();
  }
  if(s.campaign.flood) {
    box(c,x-18,451,36,22,4,'#4c525a',ink);
    for(let dx=-12;dx<=12;dx+=6) box(c,x+dx-1.5,455,3,14,1,edge);
    const left=floodTime(s), ambush=s.zones.some(z=>z.ambush);
    label(c,ambush?68:x,390,left===null?'泄泥口 · 扩张 2/2':`泄泥口 · ${Math.ceil(left)}s 后扩张`,edge,12);
  } else {
    const left=Math.ceil((until-s.waveFrame)/6)/10;
    const offset=s.zones.some(z=>Math.abs(x-z.x)<90)?23:0;
    label(c,x,390-offset-index*17,`泥带 ${left.toFixed(1)}s`,immune?aqua:'#ffd58a',13);
  }
}
function sacWarning(c,s,e) {
  const {x,y,bank}=e, d=Math.sign(bank-x);
  if(Math.abs(x-bank)>34) {
    c.beginPath(); c.moveTo(x+d*26,y); c.lineTo(bank,y);
    c.setLineDash([4,5]); c.strokeStyle='#ffca75'; c.lineWidth=2; c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(bank-d*8,y-7); c.lineTo(bank,y); c.lineTo(bank-d*8,y+7);
    c.strokeStyle=ink; c.lineWidth=6; c.stroke(); c.strokeStyle=gold; c.lineWidth=3; c.stroke();
  }
  const ready=s.campaign.drainUntil>s.waveFrame;
  label(c,x,y+34,ready?'蓄泥囊 · 可排泥':'蓄泥囊',ready?aqua:'#ffd58a',12);
}
function shellMarks(c,e) {
  const {x,y}=e;
  if(e.rot) {
    ring(c,x,y,30,ink,6); ring(c,x,y,30,'#c5ff60',3);
    label(c,x,y+40,`亮壳 −${Math.round(100*rotDefense(e))}%`,'#c5ff60',12);
  }
  if(untouched(e)) {
    c.save(); c.translate(x+(x<180?35:-35),y); c.rotate(Math.PI/4);
    box(c,-6,-6,12,12,1,ink,gold); c.restore();
  }
}
function ringWarning(c,s,z) {
  const hot=canPerfect(s,z), color=hot?gold:'#ff7667';
  const y=Y-(Y-105)*z.frames/z.duration;
  let start=0;
  for(const x of [...z.gaps,360+z.radius]) {
    const width=x-z.radius-start;
    box(c,start,425,width,51,2,'#9a193e99',color);
    box(c,start,y-4,width,8,2,color,ink);
    for(let i=start+6;i<start+width-6;i+=15) {
      c.beginPath(); c.moveTo(i-3,y+3); c.lineTo(i+3,y-3); c.lineWidth=2; c.strokeStyle=ink; c.stroke();
    }
    start=x+z.radius;
  }
  for(const x of z.gaps) {
    const here=Math.abs(x-s.x)<=z.radius;
    box(c,x-z.radius,425,z.radius*2,51,4,here?'#36ffc749':'#258f9244',aqua);
    for(const d of [-1,1]) {
      const edge=x+d*z.radius;
      box(c,edge-2,y-12,4,25,2,aqua,ink);
      c.beginPath(); c.moveTo(edge-d*4,436); c.lineTo(edge-d*12,444); c.lineTo(edge-d*4,452);
      c.strokeStyle=ink; c.lineWidth=6; c.stroke(); c.strokeStyle=aqua; c.lineWidth=3; c.stroke();
    }
    label(c,x,390,here?'安全':'缺口',aqua,14);
  }
  label(c,180,390,hot?'闪！':`${(Math.ceil(z.frames/6)/10).toFixed(1)}s`,hot?gold:cream,hot?19:14);
}
function warnings(c,s) {
  if(s.campaign?.service || s.campaign?.lab) liftWarnings(c,s,label);
  for(const z of s.zones) {
    if(z.gaps) { ringWarning(c,s,z); continue; }
    if(z.arcShot || z.cannon) liftShot(c,z);
    const r=z.radius, hot=canPerfect(s,z), x=z.x;
    const color=z.evade?aqua:hot?gold:'#ff7667';
    if(z.surge) {
      const y=Y-(Y-120)*z.frames/z.duration;
      c.fillStyle='#c9484430'; c.fillRect(x-r,y,2*r,Y-y);
      for(const d of [-1,1]) {
        box(c,x+d*r-1,25,2,450,0,color);
        const rail=180+d*128;
        box(c,rail-21,352,42,6,3,aqua,ink);
      }
      c.beginPath(); c.moveTo(x-r,y);
      for(let i=0;i<8;i++) c.quadraticCurveTo(x-r+23*i+11.5,y+15,x-r+23*(i+1),y);
      c.lineWidth=9; c.strokeStyle=ink; c.stroke(); c.strokeStyle=color; c.lineWidth=6; c.stroke();
      c.strokeStyle=cream; c.lineWidth=1.5; c.stroke();
      box(c,x-r,424,2*r,53,6,'#ed273e47',color);
      const msg=z.evade?'已闪过洪潮':hot?'闪！':`洪潮 ${(Math.ceil(z.frames/6)/10).toFixed(1)}s`;
      label(c,x,324,msg,hot?gold:cream,15);
      continue;
    }
    if(hot) glow(c,x,Y,r+14,'#ffdc5944','transparent');
    box(c,x-r,424,2*r,53,12,hot?'#ffdc5955':'#fd354648',color);
    if(!z.ambush) {
      ring(c,x,Y,r,ink,6); ring(c,x,Y,r,color,3);
      ring(c,x,Y,Math.max(1,r*z.frames/z.duration),cream,2);
    }
    if(hot || (z.ambush && !z.evade)) {
      for(const dir of [-1,1]) for(const offset of [0,8]) {
        const edge=x+dir*(r+offset+8);
        c.beginPath(); c.moveTo(edge-dir*6,Y-9); c.lineTo(edge,Y); c.lineTo(edge-dir*6,Y+9);
        c.lineWidth=7; c.strokeStyle=ink; c.stroke(); c.lineWidth=3; c.strokeStyle=color; c.stroke();
      }
    }
    const note=z.evade?'闪过':hot?'闪！':`${z.name} ${(Math.ceil(z.frames/6)/10).toFixed(1)}`;
    const overlap=(z.anchor || z.arcShot || z.pollen) && s.zones.some(other=>(other.toolEcho || other.ambush) && Math.abs(x-other.x)<94);
    label(c,x,overlap?365:389,note,hot?gold:z.evade?aqua:cream,hot?20:13);
  }
}
function slipstream(c,s,art) {
  const d=s.dash, distance=s.x-d.from;
  c.save();
  for(const k of [.35,.68]) {
    c.globalAlpha=(1-k)*.58;
    c.drawImage(art[s.crew.core.id],s.x-k*distance-31,Y-32,62,62);
  }
  c.globalAlpha=.92;
  for(const [dy,k] of [[-14,.62],[1,1],[14,.8]]) {
    c.beginPath(); c.moveTo(s.x-k*distance,Y+dy); c.lineTo(s.x,Y+dy);
    c.lineWidth=5; c.strokeStyle=ink; c.stroke(); c.lineWidth=2.4; c.strokeStyle=gold; c.stroke();
  }
  c.restore();
}
function campaignFX(c,s,reduced) {
  const run=s.campaign;
  for(const a of run.arcs) {
    const {x,y,from,life}=a;
    const mx=(from.x+x)/2+(a.second?42:0), my=a.second?Math.min(from.y,y)-54:Math.max(from.y,y)+62;
    c.save(); c.globalAlpha=Math.min(1,life*4);
    c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,x,y);
    for(const [width,color] of [[12,'#ffdc5944'],[9,ink],[6,gold],[2,'#fffef2']]) {
      c.strokeStyle=color; c.lineWidth=width; c.stroke();
    }
    const t=reduced?1:Math.min(1,(.78-life)/.36), k=1-t;
    const sx=k*k*from.x+2*k*t*mx+t*t*x, sy=k*k*from.y+2*k*t*my+t*t*y;
    glow(c,sx,sy,24,'#ffdc5977','transparent');
    c.translate(sx,sy);
    c.beginPath();
    for(let i=0;i<8;i++) {
      const radius=i%2===0?17:6;
      c.lineTo(Math.cos(i*Math.PI/4)*radius,Math.sin(i*Math.PI/4)*radius);
    }
    c.closePath(); c.strokeStyle=ink; c.lineWidth=5; c.stroke(); c.fillStyle=gold; c.fill();
    c.strokeStyle=cream; c.lineWidth=2; c.stroke(); c.restore();
    if(run.afterglow) ring(c,x,y,26,aqua,3);
  }
}

// Armored Dawn Express locomotive with volumetric headlights and plasma bow wake.
function train(c,x,y,rescue) {
  c.save(); c.translate(x,y); c.rotate(Math.PI);
  const paint=rescue?linGrad(c,-21,0,21,0,[[0,'#cf6a29'],[.45,'#ffc259'],[1,'#bd5b24']],'#ffac41'):
    linGrad(c,-21,0,21,0,[[0,'#1f8f96'],[.45,'#7dfff0'],[1,'#1c828a']],'#3fcfc6');
  const wake=rescue?'#ffcf6eaa':'#8affefbb';
  // High-speed plasma wake & trailing rails
  for(const [dx,len] of [[-21,68],[-13,86],[13,86],[21,68]]) {
    box(c,dx,-len-22,3,len,1.5,wake);
  }
  glow(c,0,18,46,rescue?'#ffbe5555':'#72fff055','transparent');
  // Outer armored cowling
  box(c,-25,-34,50,65,10,ink);
  box(c,-21,-32,42,58,8,paint,ink);
  // Roof cooling vent & brass trim stripe
  box(c,-17,-27,34,7,3,ink);
  box(c,-13,-25,26,3,1.5,rescue?'#ffe599':'#b8fff6');
  // Cab panoramic visor with specular glass sheen
  box(c,-17,-16,34,19,5,'#3b1c36',ink);
  box(c,-14,-13,12,12,2.5,linGrad(c,-14,-13,-2,-1,[[0,'#e8ffff'],[1,'#7ab5bf']],'#afdede'));
  box(c,2,-13,12,12,2.5,linGrad(c,2,-13,14,-1,[[0,'#e8ffff'],[1,'#7ab5bf']],'#afdede'));
  // Nose headlight bar & bumper cowcatcher
  box(c,-19,6,38,9,3,ink);
  for(const dx of [-12,12]) {
    glow(c,dx,10,10,'#fff8c499','transparent');
    box(c,dx-3.5,7,7,7,3.5,cream);
  }
  box(c,-19,19,38,7,2.5,gold,ink);
  box(c,-14,21,28,2,1,cream);
  // Volumetric twin headlight cones
  c.fillStyle=linGrad(c,0,13,0,72,[[0,'#fff7be99'],[1,'#fff7be00']],'#fff3ae5c');
  for(const dx of [-12,12]) {
    c.beginPath(); c.moveTo(dx-3,13); c.lineTo(dx-15,72); c.lineTo(dx+15,72); c.lineTo(dx+3,13); c.closePath(); c.fill();
  }
  c.restore();
}

function sight(c,s) {
  const {x,full}=aimTrain(s);
  if(!full) return;
  c.fillStyle=linGrad(c,x-84,0,x+84,0,[[0,'#3efde40c'],[.5,'#3efde430'],[1,'#3efde40c']],'#3efde424');
  c.fillRect(x-84,25,168,385);
  c.fillStyle='#7cfff2b3';
  for(const side of [-1,1]) c.fillRect(x+side*83-1,25,2,385);
  for(let y=42;y<412;y+=20) {
    c.fillStyle='#a5fff666'; c.fillRect(x-15,y,30,3);
    for(const dx of [-12,10]) c.fillRect(x+dx,y,2,20);
  }
  for(const y of [369,379,389]) {
    c.beginPath(); c.moveTo(x-8,y); c.lineTo(x,y-5); c.lineTo(x+8,y);
    c.strokeStyle=ink; c.lineWidth=6; c.stroke(); c.strokeStyle=aqua; c.lineWidth=3; c.stroke();
  }
  for(const e of s.enemies) if(!e.fake && onTrack(x,e)) {
    for(const sign of [-1,1]) {
      c.beginPath(); c.moveTo(e.x+sign*20,e.y-11); c.lineTo(e.x+sign*25,e.y);
      c.lineTo(e.x+sign*20,e.y+11); c.strokeStyle=ink; c.lineWidth=6; c.stroke();
      c.strokeStyle=aqua; c.lineWidth=3; c.stroke();
    }
  }
}
function shields(c,s) {
  for(const e of s.enemies) {
    const from=shieldSource(s,e);
    if(!from) continue;
    c.beginPath(); c.moveTo(from.x,from.y); c.lineTo(e.x,e.y);
    c.lineWidth=6; c.strokeStyle=ink; c.stroke();
    c.lineWidth=3; c.strokeStyle=violet; c.stroke();
    c.beginPath();
    for(let k=0;k<=6;k++) c.lineTo(e.x+26*Math.sin(k*Math.PI/3),e.y+26*Math.cos(k*Math.PI/3));
    c.fillStyle='#b064ff68'; c.fill(); c.lineWidth=4; c.strokeStyle=cream; c.stroke();
    c.lineWidth=2; c.strokeStyle='#8428e6'; c.stroke();
    label(c,e.x,e.y+33,'护盾',violet,12);
  }
}

export function draw(c,art,s,reduced) {
  c.setTransform(2,0,0,2,0,0); c.lineCap='round'; c.lineJoin='round'; c.textAlign='center'; c.textBaseline='middle';
  const meta=presentation(s);
  if(s.rt.hp<meta.hp && !reduced) meta.hurt=12;
  meta.hp=s.rt.hp;
  if(meta.hurt>0) meta.hurt--;

  const zone=s.campaign?.level.zoneNumber, marsh=zone===2;
  c.drawImage(zone===10?art.bus:zone===9?art.arena:zone===8?art.stacks:zone===7?art.tunnel:zone===6?art.bench:zone===5?art.greenhouse:zone===4?art.shaft:zone===3?art.harbor:marsh?art.marsh:art.field,0,0,360,500);

  // Sleek tapered tactical aim lane (flat fill to avoid per-frame gradient allocs)
  const w=lockWidth(s), x=s.x;
  c.fillStyle=s.scan?'#84fff024':'#ffdd7c1c';
  c.fillRect(x-w,0,2*w,413);
  c.setLineDash([5,6]); c.strokeStyle=s.scan?'#91fff399':'#fff3ba88'; c.lineWidth=1.4; c.strokeRect(x-w,-2,2*w,414);
  c.setLineDash([]);
  // Crisp tactical corner ticks at bottom of aim lane
  c.strokeStyle=s.scan?aqua:gold; c.lineWidth=2;
  for(const d of [-1,1]) {
    c.beginPath(); c.moveTo(x+d*w,398); c.lineTo(x+d*w,410); c.lineTo(x+d*(w-10),410); c.stroke();
  }

  if(s.frost) {
    c.fillStyle=linGrad(c,0,0,0,413,[[0,'#8cfcff40'],[.5,'#42d4ff24'],[1,'#8cfcff4a']],'#62e6ff52');
    c.fillRect(0,0,360,413);
    c.strokeStyle='#b8ffff88'; c.lineWidth=3; c.strokeRect(2,26,356,385);
  }
  if(s.campaign?.ambush || s.campaign?.pins || s.campaign?.lab) {
    if(zone===1) trackBed(c,s);
    trackWarnings(c,s);
  }
  sight(c,s);
  if(s.campaign?.vault) vaultPaths(c,s,label);
  if(s.campaign?.bridge) bridgeWarnings(c,s);
  if(s.campaign?.mud) mudBank(c,s,s.campaign.mud);
  if(s.campaign?.sacs) {
    s.campaign.spills.forEach((m,i)=>mudBank(c,s,m,i));
    const remaining=s.campaign.drainUntil-s.waveFrame;
    if(remaining>0) label(c,310,351,`排泥 ${Math.ceil(remaining/60)}s`,aqua,12);
  }
  shields(c,s);
  if(s.campaign?.gate) wallLinks(c,s);
  if(s.campaign?.hub) winchArm(c,s);
  if(s.campaign?.pair) sharedShield(c,s);
  for(const e of s.enemies) if(e.beam) workerBeam(c,e,e.relay?s.enemies.find(t=>t.hub):e.repairTarget);
  if(s.campaign?.index) indexLine(c,s);
  if(s.campaign?.garden || s.campaign?.ring) gardenPaths(c,s);
  if(s.campaign?.ring || s.campaign?.arbiter) ringPaths(c,s);
  if(s.campaign?.consensus) corePaths(c,s,label);
  if(s.campaign?.lab || s.campaign?.reef) labPaths(c,s,label);
  if(s.campaign?.reef || s.campaign?.vault || s.campaign?.id==='n10-r1') reefPaths(c,s,label);
  for(const m of s.mines) {
    glow(c,m.x,m.y,16,'#ff996255','transparent');
    ring(c,m.x,m.y,10,ink,5); ring(c,m.x,m.y,10,'#ff9962',3);
    box(c,m.x-5,m.y-5,10,10,3,gold,ink);
    box(c,m.x-10,m.y+13,m.frames/9,3,1,cream);
  }
  for(const t of s.traces) segment(c,s,t,reduced ? .4 : .78*t.life/.3);
  for(const b of s.bullets) segment(c,s,b,b.linked || b.fork ? .95 : .72);

  let noiseLabel=false;
  for(const e of s.enemies) {
    if(e.hp<=0) continue;
    // Detect cosmetic hit flash via WeakMap without touching simulation state
    let hf=hitFlash.get(e);
    if(!hf) { hf={hp:e.hp,flash:0}; hitFlash.set(e,hf); }
    else if(e.hp<hf.hp) {
      hf.hp=e.hp;
      if(!reduced) {
        hf.flash=4;
        if(meta.sparks.length<24) meta.sparks.push({x:e.x,y:e.y,life:8,color:SHOTS[s.shot].color});
      }
    } else if(hf.flash>0) hf.flash--;

    const {x,y,type}=e;
    if(e.gate) { gate(c,art,e,s); continue; }
    if(e.hub) { hub(c,art,e,s); continue; }
    if(e.mainframe) { mainframe(c,art,e,s,label); continue; }
    if(e.gardener) { gardenBody(c,art,s,e,reduced,label,ring); continue; }
    if(e.keeper) { labBody(c,art,e,label,ring); continue; }
    if(e.lord) { reefBody(c,art,e,label); continue; }
    if(e.curator) { vaultBody(c,art,e,label); continue; }
    if(e.judge || e.reflection) { ringBody(c,art,e,label,ring); continue; }
    if(e.nexus) { coreBody(c,art,e,s,label,ring); continue; }
    if(e.boss) { parser(c,art,e,reduced); continue; }
    if(e.noise) {
      c.globalAlpha=s.scan ? .25 : .85;
      c.imageSmoothingEnabled=false;
      c.drawImage(art.noise,x-11,y-11,22,22);
      c.imageSmoothingEnabled=true;
      c.globalAlpha=1;
      if(!noiseLabel) label(c,x+(x<180?31:-31),y,'杂讯','#dccce2',12);
      noiseLabel=true;
      continue;
    }
    if(e.buried) {
      box(c,x-22,y-6,44,13,6,ink,'#81c8dc');
      if(e.glow>0 || !e.tell) {
        const color=e.glow>0?aqua:'#ff7667';
        c.drawImage(art[type],x-17,y-18,34,34);
        ring(c,x,y,21,color,3);
        label(c,x,y+32,e.tell?`伏击将至 ${(e.tell/60).toFixed(1)}s`:'潜伏',color,12);
      } else box(c,x-9,y-1,18,2,1,'#88ccdb');
      continue;
    }
    if((e.mimic || type==='confabulator') && !e.fake) {
      const r=(e.marked?30:25)+(reduced?0:2*Math.sin(s.elapsed*6));
      glow(c,x,y,r+6,'#c8a4ff36','transparent');
      ring(c,x,y,r,'#542379',5); ring(c,x,y,r,'#fbd2ff');
      if(e.mimic) ring(c,x,y,r+4,violet,2);
    }
    // Subtle grounded contact shadow for depth
    c.fillStyle='#14081955'; c.beginPath(); c.ellipse(x,y+19,16,4.5,0,0,Math.PI*2); c.fill();
    c.globalAlpha=e.fake && seesThrough(s) ? .32 : 1;
    if(e.tower) coreBody(c,art,e,s,label,ring);
    else if(e.eel || e.crab) reefBody(c,art,e,label);
    else if(e.giant || e.worm || (e.fragment && s.campaign.vault)) vaultBody(c,art,e,label);
    else if(e.prism || e.smith || e.shadow || e.fragment || e.escort) labBody(c,art,e,label,ring);
    else if(type==='benchmark-stalker' || e.fakeHunter || e.crow) ringBody(c,art,e,label,ring);
    else if((s.campaign?.garden || s.campaign?.ring) && (e.thief || e.chest || type==='confabulator')) gardenBody(c,art,s,e,reduced,label,ring);
    else if(e.sac) { sacWarning(c,s,e); c.drawImage(art.sac,x-28,y-28,56,56); }
    else if(e.bee || e.relay) {
      c.imageSmoothingEnabled=false;
      c.drawImage(art.bee,x-21,y-21,42,42);
      c.imageSmoothingEnabled=true;
      const name=e.relay?'重连蜂':'补链蜂';
      label(c,x,e.relay?y-36:y+29,e.beam?`${name} ${(Math.ceil(e.beam/6)/10).toFixed(1)}s`:name,e.beam?gold:cream,13);
    } else if(type==='loop-drone' && !e.pin && e.orbit!==undefined) drone(c,art[type],e);
    else if(type==='dependency-brute') {
      c.imageSmoothingEnabled=false;
      c.drawImage(e.anchor?art.anchor:art[type],x-28,y-28,56,56);
      c.imageSmoothingEnabled=true;
    } else if(e.tank || e.spider) c.drawImage(e.tank?art.tank:art.spider,x-28,y-28,56,56);
    else c.drawImage(art[type],x-21,y-21,42,42);
    c.globalAlpha=1;
    if(hf.flash>0) {
      glow(c,x,y,24,'#fff8e688','transparent');
      ring(c,x,y,20+2*(4-hf.flash),'#fff8deaa',2);
    }
    if(s.campaign?.arbiter && type!=='benchmark-stalker') resistance(c,e,label);
    if(s.campaign?.rot) shellMarks(c,e);
    if(e.pin && !e.smith) {
      goldPin(c,x,y);
      label(c,x,y+34,`金钉 ${(Math.ceil(e.pin/6)/10).toFixed(1)}`,gold,14);
    }
    if(e.beacon) {
      box(c,x-20,y+15,40,17,6,ink,violet);
      label(c,x,y+24,'盾源',cream,12);
    }
    if(e.marked) {
      ring(c,x,y,22,ink,5); ring(c,x,y,22,'#ff716b',3);
      const lit=e.glow>0;
      if(lit) ring(c,x,y,26,aqua,3);
      const mark=e.signal>0 || e.fake?`${SKILLS[s.skills[e.slot]].name}${lit?' · '+e.signal.toFixed(1)+'s':''}`:'已干扰';
      label(c,x,y+(e.mimic?42:33),mark,lit?aqua:'#ffe3ad',12);
    } else if(e.glow>0) ring(c,x,y,25,aqua,3);
    if(e.fake && seesThrough(s)) label(c,x,y,'假',cream,12);
    if(e.fakeEnd) {
      const frames=s.campaign.preview.at-Math.round(s.rt.time*60);
      label(c,x,y+35,`假端 ${(Math.ceil(frames/6)/10).toFixed(1)}s`,gold,13);
    }
    if(e.indexed) label(c,x,y+32,'1 血',gold,12);
    if(e.hp<e.maxHp) {
      pill(c,x-17,y-26,34,6,2.5,ink);
      pill(c,x-16,y-25,Math.max(2,32*e.hp/e.maxHp),4,1.5,gold);
    }
    if(e.plates) {
      ring(c,x,y,23,'#d5f6ff',3);
      for(let i=0;i<e.plates;i++) box(c,x-16+i*8,y+17,7,8,1,aqua,ink);
    }
    if(s.frost) {
      box(c,x-20,y-20,40,40,9,'#8cfcff38','#bcffff');
      label(c,x+18,y+15,'冻',aqua,12);
    }
    if(e.raider) flag(c,x,y-30);
  }
  for(const b of s.bullets) projectile(c,s,b);
  for(const t of s.trains) train(c,t.x,t.y,t.rescue);
  if(s.dash && !reduced) slipstream(c,s,art);

  // Subtle muzzle glow when fresh rounds leave the pilot
  if(!reduced && s.bullets.some(b=>b.life>1.55)) glow(c,x,Y-24,18,SHOTS[s.shot].color+'88','transparent');

  // Grounded shadow + razor-sharp 128px heroine sprite (preserving exact w=62,h=62,y>400 for watchPilot)
  const bob=reduced?0:Math.sin(s.elapsed*6)*1.4;
  c.fillStyle='#1f0b24a8'; c.beginPath(); c.ellipse(x,Y+23,23,6,0,0,Math.PI*2); c.fill();
  c.fillStyle='#ffdc5944'; c.fillRect(x-16,Y+26,32,2);
  c.drawImage(art[s.crew.core.id],x-31,Y-32+bob,62,62);

  if(s.campaign) campaignFX(c,s,reduced);
  warnings(c,s);

  if(s.guard) {
    box(c,0,401,360,11,3,'#83fff085',aqua);
    for(let i=0;i<360;i+=20) box(c,i,404,12,5,2,cream);
    glow(c,x,Y,40,'#83fff044','transparent');
    ring(c,x,Y,34,aqua,4);
  }
  if(s.rush) {
    glow(c,x,Y,36,'#ffdc5938','transparent');
    for(const dx of [-28,28]) for(const dy of [0,10]) {
      c.beginPath(); c.moveTo(x+dx-5,Y+dy); c.lineTo(x+dx,Y+dy-7); c.lineTo(x+dx+5,Y+dy);
      c.lineWidth=4; c.strokeStyle=gold; c.stroke();
    }
  }

  // Cosmetic hit sparks
  if(!reduced && meta.sparks.length) {
    meta.sparks=meta.sparks.filter(p=>--p.life>0);
    for(const p of meta.sparks) {
      const k=1-p.life/8, r=6+k*16;
      c.globalAlpha=(1-k)*.85;
      c.strokeStyle=p.color; c.lineWidth=2;
      for(let i=0;i<4;i++) {
        const a=i*Math.PI/2+k*.5;
        c.beginPath(); c.moveTo(p.x+Math.cos(a)*r*.4,p.y+Math.sin(a)*r*.4);
        c.lineTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r); c.stroke();
      }
    }
    c.globalAlpha=1;
  }

  for(const f of s.fx) {
    const t=1-f.life/.55; c.globalAlpha=1-t*t;
    if(f.kind==='beam') {
      const w=reduced?8:3+23*(1-t)**2;
      box(c,f.x-w,22,w*2,392,4,'#ffbf4166');
      box(c,f.x-w*.5,22,w,392,3,gold);
      box(c,f.x-2,22,4,392,2,cream);
    } else if(f.kind==='row') {
      box(c,0,f.y-46,360,92,0,'#76ffef44'); box(c,0,f.y-3,360,6,2,aqua); box(c,0,f.y-1,360,2,1,cream);
    } else if(f.kind==='stake') {
      box(c,f.x-4,f.y-24,8,62,3,gold,ink); ring(c,f.x,f.y,16,cream,3);
    } else if(f.kind==='spray') {
      c.beginPath(); c.moveTo(f.x,f.y); c.lineTo(f.endX,f.endY); c.lineWidth=3; c.strokeStyle='#ffb974'; c.stroke();
    } else if(f.kind==='wave') {
      ring(c,f.x,f.y,f.radius*(reduced?1:Math.sqrt(t)),aqua,4);
    } else if(f.kind==='arc') {
      c.beginPath(); c.moveTo(f.x,f.y);
      c.lineTo((f.x+f.endX)/2+7,(f.y+f.endY)/2-12); c.lineTo(f.endX,f.endY);
      c.strokeStyle='#a471fa'; c.lineWidth=5; c.stroke();
      c.strokeStyle=cream; c.lineWidth=1.6; c.stroke();
    } else if(f.kind==='burst') {
      const br=f.radius*(reduced?1:Math.sqrt(t));
      glow(c,f.x,f.y,br,'#ffdc5922','#ffdc5900');
      ring(c,f.x,f.y,br,gold,5);
      ring(c,f.x,f.y,br*.78,cream,1.5);
    } else label(c,f.x+f.drift,f.y-(reduced?0:t*25),f.text,{ok:aqua,hurt:'#ff9c8b',hit:cream,shield:violet}[f.kind],f.kind==='hit'?13:16);
  }
  c.globalAlpha=1;

  // Subtle edge pulse on damage (strictly below y=26 so (8,8) banner pixel stays pure)
  if(meta.hurt>0 && !reduced) {
    c.strokeStyle=`rgba(255,92,102,${(meta.hurt/12)*.6})`;
    c.lineWidth=8; c.strokeRect(4,29,352,445);
  }
  signals(c,s);
}

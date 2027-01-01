import assert from 'node:assert/strict';
import { start, tick, nextWave } from './battle.js';
import { defaults } from './kit.js';
import { STAGES } from './campaign/progression.js';
import { draw } from './render.js';
import { coreArt } from './campaign/core-art.js';
import { simulate } from './simulate.mjs';

// Exercise the real drawing branches without a browser or image decoder.
// Only record text anchors here; Playwright checks the actual assets/layout.
const labels=[];
const ctx={
  measureText:text=>({width:String(text).length*10}),
  fillText(text,x,y) {
    assert.ok(Number.isFinite(x) && Number.isFinite(y),`invalid label position: ${text}`);
    labels.push({text,x,y});
  }
};
for(const name of ['setTransform','fillRect','strokeRect','drawImage','setLineDash','save','restore',
  'beginPath','closePath','moveTo','lineTo','quadraticCurveTo','arc','ellipse','roundRect','rect',
  'translate','rotate','scale','stroke','fill','strokeText']) ctx[name]=(...args)=>{
    for(const n of args) if(typeof n==='number') assert.ok(Number.isFinite(n),`invalid ${name}: ${n}`);
  };
function paint(s) {
  labels.length=0;
  draw(ctx,{},s,true);
}
const p=defaults();
p.campaign.cleared=STAGES.map(l=>l.id);
for(const levelId of ['n02-r3','n02-e']) {
  const s=start(p,42,{levelId});
  const outlet=()=>{
    paint(s);
    return labels.find(l=>String(l.text).startsWith('泄泥口 ·'));
  };
  const normal=outlet();
  assert.equal(normal.x,s.campaign.mud.x);
  s.zones.push({name:'中线伏击',ambush:true,x:180,radius:42,frames:40,duration:66});
  assert.ok(outlet().x<normal.x,'move the outlet label away from the ambush countdown');
  s.zones=[];assert.equal(outlet().x,normal.x);
}

// The same mud marker must also avoid an echo on a bridge landing in 15.
const port=start(p,42,{levelId:'n03-r3'});
port.campaign.mud={x:52,radius:36,until:180};
const mudY=()=>{paint(port);return labels.find(l=>/^泥带 \d/.test(l.text)).y;};
const resting=mudY();
port.zones.push({name:'工具回响',toolEcho:true,x:52,radius:48,frames:84,duration:84});
assert.ok(mudY()<resting);
port.zones[0].x=308;assert.equal(mudY(),resting);

// A lethal shock returns before the normal dead-enemy sweep. The terminal
// frame still paints behind the receipt after the yellow clock has expired.
const fatal=start(p,42,{levelId:'n03-e'});
fatal.rt.time=629/60;fatal.autoDelay=360;fatal.reload=10;
tick(fatal);paint(fatal);
assert.ok(labels.some(l=>l.text==='假端 1.5s'));
fatal.rt.hp=1;
fatal.zones.push({name:'余震',shock:true,x:fatal.x,radius:42,damage:6,frames:90,duration:90});
for(let i=0;i<90;i++) tick(fatal);
assert.equal(fatal.result,'defeat');assert.equal(fatal.campaign.preview,null);
paint(fatal);assert.ok(!labels.some(l=>/^假端 /.test(l.text)));

const cues=new Set();
for(const levelId of ['n03-e','n03-b']) {
  simulate(0,'aim',42,'rail',48,{levelId},null,s=>{
    if(s.campaign.preview?.bait?.hp>0 || s.enemies.some(e=>e.hub)) {
      paint(s);
      for(const {text} of labels) {
        assert.doesNotMatch(String(text),/NaN|undefined|解析器|守门者|修复|对轨回冲/);
        for(const cue of ['假端 ','枢纽 Ⅰ','枢纽 Ⅱ','锚击 ','重连蜂 ']) if(String(text).startsWith(cue)) cues.add(cue);
      }
    }
  });
}
assert.equal(cues.size,5,[...cues].join(','));

const liftCues=new Set();
for(const levelId of ['n04-r4','n04-e','n04-b']) {
  simulate(0,'aim',42,'rail',48,{levelId},null,s=>{
    if(s.waveFrame%6) return;
    paint(s);
    for(const {text} of labels) {
      assert.doesNotMatch(String(text),/NaN|undefined|解析器|守门者|枢纽/);
      for(const cue of ['金钉 ','青弧 ','换轨 ','停伤 ','主机 Ⅰ','主机 Ⅱ','计数炮 ','429 ']) {
        if(String(text).startsWith(cue)) liftCues.add(cue);
      }
    }
  });
}
assert.equal(liftCues.size,8,[...liftCues].join(','));

const gardenCues=new Set();
for(const {id:levelId} of STAGES.filter(l=>l.zoneNumber===5)) {
  simulate(0,'alternate',42,'bounce',48,{levelId,practice:'grown',sightRank:2},null,s=>{
    if(s.waveFrame%6) return;
    paint(s);
    for(const {text} of labels) {
      assert.doesNotMatch(String(text),/NaN|undefined|补链蜂|解析器|主机|守门者|503|换接/);
      for(const cue of ['盗票鼠 ','展开 ','闪票 ','拟像','减速 ','真视 4.','纠偏 ','黄线 ','落粉 ','园丁 Ⅰ','园丁 Ⅱ','花根 ','破绽 ']) {
        if(String(text).includes(cue)) gardenCues.add(cue);
      }
    }
  });
}
assert.equal(gardenCues.size,13,[...gardenCues].join(','));

const labCues=new Set(['折光棱','折射 ','穿隙 ','缺口将平移','错位匠','金闸回冲','影子','碎片','停伤 ','守门人 Ⅰ','守门人 Ⅱ','第二环','护卫']);
for(const {id:levelId} of STAGES.filter(l=>l.zoneNumber===6)) {
  simulate(0,'ward',42,'bounce',24,{levelId,practice:'grown',slipRank:2},null,s=>{
    if(s.waveFrame%6) return;
    paint(s);
    for(const {text} of labels) {
      assert.doesNotMatch(String(text),/NaN|undefined|解析器|429 |金钉|园丁/);
      for(const cue of labCues) if(String(text).includes(cue)) labCues.delete(cue);
    }
  });
}
assert.deepEqual([...labCues],[]);
const reefCues=new Set(['回港鳗','在途 ','停伤 ','候车 ','余浪 ','补链蜂','缓存蟹','金闸回冲','错位匠','礁主 Ⅰ','礁主 Ⅱ','换位残影','真落点','撞击 ','换边反打']);
for(const {id:levelId} of STAGES.filter(l=>l.zoneNumber===7)) {
  simulate(0,'brace',42,'bounce',24,{levelId,practice:'grown',waitRank:2},null,s=>{
    if(s.waveFrame%6) return;
    paint(s);
    for(const {text} of labels) {
      assert.doesNotMatch(String(text),/NaN|undefined|解析器|守门人|园丁|主机/);
      for(const cue of reefCues) if(String(text).includes(cue)) reefCues.delete(cue);
    }
  });
}
assert.deepEqual([...reefCues],[]);
const vaultCues=new Set(['巨像','记忆块 ','回能 ','清障 ','页 ','压印 ','吞页虫','碎片','蓄泥囊','缓存蟹','金闸回冲','停伤 ','在途 ','典藏体 Ⅰ','典藏体 Ⅱ','锁眼打开']);
for(const {id:levelId} of STAGES.filter(l=>l.zoneNumber===8)) {
  simulate(0,'purge',42,'rail',24,{levelId,practice:'grown',clearRank:2},null,s=>{
    if(s.waveFrame%6) return;
    paint(s);
    for(const {text} of labels) {
      assert.doesNotMatch(String(text),/NaN|undefined|解析器|冷启动|泄泥口|礁主/);
      for(const cue of vaultCues) if(String(text).includes(cue)) vaultCues.delete(cue);
    }
  });
}
assert.deepEqual([...vaultCues],[]);

const arenaCues=new Set(['猎手','猎线 ','复写鸦','复写回放 ','闪票 ','盗票鼠','换挡 ','破抗 ','最高 ','抗 20%','青弧 ','猎手 · 1 血','裁判 Ⅰ','裁判 Ⅱ','镜像','裁决 ']);
for(const {id:levelId} of STAGES.filter(l=>l.zoneNumber===9)) {
  simulate(0,'unmask',42,'bounce',24,{levelId,practice:'grown',shiftRank:2},null,s=>{
    if(s.waveFrame%6) return;
    paint(s);
    for(const {text} of labels) {
      assert.doesNotMatch(String(text),/NaN|undefined|记忆块|落粉|解析器/);
      for(const cue of arenaCues) if(String(text).includes(cue)) arenaCues.delete(cue);
    }
  });
}
assert.deepEqual([...arenaCues],[]);

// Capture the exact sprite and dimensions consumed by the browser pilot.
// In the arbitration wave, resistance is temporary, not a body replacement.
const images=[];
const paintImage=ctx.drawImage;
ctx.drawImage=(...args)=>{paintImage(...args);images.push(args);};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const terminal=coreArt();
delete globalThis.document;
function terminalFrame(s) {
  images.length=labels.length=0;
  draw(ctx,terminal,s,true);
  assert.ok(terminal.bus && images[0][0]===terminal.bus && images[0][4]===500);
  for(const {text} of labels) assert.doesNotMatch(String(text),/NaN|undefined|解析器|典藏体|裁判/);
  return labels.map(({text})=>text).join('\n');
}
const still=levelId=>{
  const s=start(p,42,{levelId});s.autoDelay=6000;s.reload=s.nextPack=100;return s;
};
const lamp=still('n10-r2');tick(lamp);
assert.match(terminalFrame(lamp),/隔离射线 [0-9]/);
assert.ok(terminal.tower && images.some(([image,,,w])=>image===terminal.tower && w===56));
while(lamp.zones.length) tick(lamp);
assert.match(terminalFrame(lamp),/封线 1.6s/);
const arbiter=start(p,42,{levelId:'n10-e'});arbiter.autoDelay=6000;arbiter.reload=100;
for(const order of ['共盾','护甲','抗性']) {
  assert.match(terminalFrame(arbiter),new RegExp(`仲裁 · ${order} .*4.0s`));
  if(order==='抗性') {
    assert.ok(arbiter.enemies.some(e=>e.tower && e.hunter));
    assert.match(terminalFrame(arbiter),/普攻抗 25%/);
    assert.ok(images.some(([image])=>image===terminal.tower));
  }
  for(let i=0;i<240;i++) tick(arbiter);
}
const finish=defaults();finish.campaign.cleared=p.campaign.cleared.slice(0,59);finish.campaign.equipped=['relay'];
const last=start(finish,42,{levelId:'n10-b'});
assert.match(terminalFrame(last),/接力试用/);
for(let i=0;i<3;i++) {last.rt.mode='WAVE_BREAK';nextWave(last);}
const boss=last.enemies.find(e=>e.nexus),layers=new Set();
for(const [i,phase] of ['Ⅰ','Ⅱ','Ⅲ'].entries()) {
  boss.phase=i+1;boss.release=last.waveFrame+72;
  assert.match(terminalFrame(last),new RegExp(`核心 ${phase} · `));
  const sprite=images.find(([,,,w])=>w===96)?.[0];assert.ok(sprite);layers.add(sprite);
}
assert.equal(layers.size,3);
const coreCues=new Set(['回港鳗','回港','停伤 ','灯塔电池','隔离射线 ','记忆块 ','页 ','429 ','双技','吞页虫','仲裁 · ','复写鸦','核心 Ⅰ','核心 Ⅱ','核心 Ⅲ','共识脉冲 ','换标签','拆链']);
for(const {id:levelId} of STAGES.filter(l=>l.zoneNumber===10)) {
  simulate(0,'aim',42,'rail',24,{levelId},null,s=>{
    if(s.waveFrame%6) return;
    const text=terminalFrame(s);
    for(const cue of coreCues) if(text.includes(cue)) coreCues.delete(cue);
  });
}
assert.deepEqual([...coreCues],[]);
ctx.drawImage=paintImage;

for(const {id,victory} of STAGES) {
  const waves=new Set();
  simulate(0,'dispatch',42,'rail',48,{levelId:id},null,s=>{
    if(s.waveFrame%30===0) {paint(s);waves.add(s.rt.wave);}
  });
  assert.equal(waves.size,victory.waves,id);
}
console.log(`PASS: draw ${STAGES.length} stations, outlet vs ambush, bridge mud vs tool echo`);

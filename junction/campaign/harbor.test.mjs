import assert from 'node:assert/strict';
import { defaults, SHOTS } from '../kit.js';
import { action, cast, start, tick, choose, offers, pause, nextWave } from '../battle.js';
import { STAGES } from './progression.js';
import { dash } from '../mobility.js';
import { LIMIT } from '../mission.js';

const port='n03-r1', chain='n03-r2';
const frames=(s,n,input)=>{for(let i=0;i<n;i++) tick(s,input);};
function sail(levelId,practice=null,equipped=[],config={},seed=42) {
  const p={...defaults(),...config};
  p.campaign.cleared=STAGES.slice(0,practice?14:levelId===port?12:13).map(l=>l.id);
  p.campaign.equipped=equipped;
  return start(p,seed,{levelId,practice});
}
function isolate(s) { s.autoDelay=3600;s.reload=s.nextPack=60;return s; }
function suspended(s) {
  pause(s);const snapshot=JSON.stringify(s);frames(s,90);
  assert.equal(JSON.stringify(s),snapshot);pause(s);
}
const hit=(s,e,amount=10)=>s.bullets.push({x:e.x,y:e.y,vx:0,vy:0,amount,life:1,volley:{},hit:[]});

const opening=sail(port);
assert.equal(opening.enemies[0].type,'loop-drone');
assert.equal(opening.campaign.total,26);
assert.equal(opening.campaign.growth.stars,2);
assert.equal(action(opening,'protocol').cd,13.5);
assert.ok(opening.campaign.toolLoop && !opening.campaign.links && !opening.campaign.audit);
assert.equal(action(opening,'burst').cd,5.5);
const drone=isolate(opening).enemies[0],{x,y}=drone;
assert.equal(drone.hp,44);
frames(opening,12);assert.ok(Math.abs(drone.x-x)>12 && drone.y>y);
opening.frost=1;const fixed=[drone.x,drone.y,drone.orbit];frames(opening,59);
assert.deepEqual([drone.x,drone.y,drone.orbit],fixed);suspended(opening);
frames(opening,131);assert.equal(drone.orbit,143);assert.equal(opening.campaign.rushes,0);
tick(opening);assert.equal(opening.campaign.rushes,1);assert.equal(drone.x,x);
assert.ok(Math.abs(drone.y-y)<1e-6);frames(opening,30);
assert.ok(drone.y>y+60 && drone.x===x);assert.equal(opening.campaign.rushes,1);

// The repeated skill starts one delayed hazard, not another cast. The same
// zone must be escapable with the normal controls even with no protocol.
function repeat() {
  const s=isolate(sail(port,'base',[],{skills:['rush','guard']}));
  assert.ok(cast(s,'rush'));assert.ok(!cast(s,'rush'));assert.equal(s.zones.length,0);
  s.cooldowns.rush=0;assert.ok(cast(s,'rush'));assert.equal(s.zones.length,1);
  assert.equal(s.zones[0].frames,84);assert.ok(s.zones[0].toolEcho && !s.zones[0].shock);
  assert.equal(s.campaign.echoes,1);return s;
}
const late=repeat();frames(late,83);assert.equal(late.rt.hp,120);suspended(late);tick(late);
assert.equal(late.rt.hp,114);assert.equal(late.campaign.echoLoss,6);assert.equal(late.lockLoss+late.campaign.shockLoss,0);
frames(late,90);assert.equal(late.casts,2);assert.equal(late.zones.length,0);
const away=repeat();frames(away,84,{axis:1});assert.equal(away.rt.hp,120);
for(const offset of [48,49]) {
  const s=repeat();s.x+=offset;frames(s,84);assert.equal(s.campaign.echoLoss,offset===48?6:0);
}
const cover=repeat();assert.equal(action(cover,'guard').cue,'挡下回响');
assert.ok(cast(cover,'guard'));frames(cover,84);assert.equal(cover.campaign.echoLoss,0);
const perfect=repeat();frames(perfect,69);assert.ok(dash(perfect,-1));frames(perfect,15);
assert.equal(perfect.perfects,1);assert.equal(perfect.rt.hp,120);
const stop=repeat();assert.ok(cast(stop,'protocol'));assert.equal(stop.cooldowns.protocol,13.5);
assert.equal(stop.campaign.cancelled,1);assert.equal(stop.zones.length,0);frames(stop,84);assert.equal(stop.rt.hp,120);
const alternate=isolate(sail(port,null,[],{skills:['rush','guard']}));
for(const id of ['rush','guard','rush']) {alternate.cooldowns[id]=0;assert.ok(cast(alternate,id));}
assert.equal(alternate.campaign.echoes,0);alternate.rt.mode='WAVE_BREAK';nextWave(alternate);
alternate.rt.energy=100;alternate.cooldowns.rush=0;assert.ok(cast(alternate,'rush'));assert.equal(alternate.campaign.echoes,0);

const column=(mode='base',equipment=[],kit={})=>isolate(sail(chain,mode,equipment,kit));
const line=column(),c=line.campaign,{front,rear,extra}=c.pair;
assert.ok(c.links && !c.toolLoop && !c.gate && !c.rot);assert.equal(c.total,22);
assert.equal(action(line,'protocol').cd,12);assert.equal(front.hp,142);assert.equal(rear.hp,142);
assert.equal(front.x,rear.x);assert.equal(front.y-rear.y,72);assert.equal(Math.abs(extra.x-rear.x),64);
hit(line,front,50);hit(line,extra);tick(line);
assert.equal(front.hp,101);assert.equal(extra.hp,5);assert.equal(c.pierces,0);
frames(line,118);assert.equal(c.pair.extra,extra);tick(line);assert.equal(c.pair.extra,null);
assert.ok(extra.speed>rear.speed);assert.equal(c.pair.rear,rear);
const through=column();through.x=through.campaign.pair.front.x;through.reload=0;
frames(through,30);assert.equal(through.campaign.pierces,1);assert.equal(through.campaign.pair,null);
assert.equal(through.enemies[1].hp,115,'the through hit lands after the line breaks');
const bounce=column('base',[],{shot:'bounce'});bounce.x=bounce.campaign.pair.front.x;bounce.reload=0;
frames(bounce,30);assert.ok(bounce.campaign.pair && bounce.campaign.pierces===0);
const fork=column(),second=fork.campaign.pair.rear;
hit(fork,second);Object.assign(fork.bullets[0],{fork:true,hit:[fork.campaign.pair.front.id]});
tick(fork);assert.ok(fork.campaign.pair && !fork.campaign.pierces,'fork cannot complete a rail shot');
const ice=column('base',[],{skills:['frost','burst']});
assert.ok(cast(ice,'frost'));assert.ok(ice.enemies[0].y-ice.enemies[1].y>100);
assert.equal(ice.campaign.splits,1);assert.equal(ice.campaign.pair,null);
for(const leak of [true,false]) {
  const s=column(),{front,rear,extra}=s.campaign.pair;
  if(leak) { front.y=411;rear.y=339; } else hit(s,front,300);
  hit(s,rear,50);tick(s);assert.equal(s.campaign.pair,null);
  assert.equal(rear.hp,92);assert.ok(extra.speed>rear.speed);
  assert.equal(s.kills,Number(!leak));assert.equal(s.leaks,Number(leak));assert.equal(s.campaign.splits,0);
}
// A non-rail shot keeps both enemies alive for the full automatic cut.
const cut=column('grown',['boots','cutter'],{shot:'fan'}),p=cut.campaign.pair;
hit(cut,p.front);tick(cut);assert.equal(p.front.hp,132);
assert.equal(p.rear.hp,120,'引星 III hits the nearby partner for the full 22');
assert.equal(cut.campaign.cuts,1);assert.ok(cut.campaign.cutUsed);assert.equal(p.cutUntil,61);
suspended(cut);frames(cut,58);hit(cut,p.front);tick(cut);assert.equal(p.front.hp,122);
hit(cut,p.front,50);tick(cut);assert.equal(p.front.hp,81);assert.equal(cut.campaign.cuts,1);
cut.rt.mode='WAVE_BREAK';nextWave(cut);assert.equal(cut.campaign.pair,null);assert.ok(!cut.campaign.cutUsed);
cut.rt.mode='WAVE_BREAK';nextWave(cut);isolate(cut);hit(cut,cut.campaign.pair.rear);tick(cut);
assert.equal(cut.campaign.cuts,2);assert.equal(cut.campaign.echoes,0);
const manual=column('grown',['cutter']);manual.x=manual.campaign.pair.front.x;manual.reload=0;frames(manual,30);
assert.equal(manual.campaign.cuts,1);assert.equal(manual.campaign.pierces,1);assert.equal(manual.campaign.pair,null);
const train=column('grown',['cutter']);train.charge=6;train.x=train.campaign.pair.front.x;
assert.ok(cast(train,'support'));frames(train,35);assert.equal(train.enemies[0].hp,42);assert.equal(train.campaign.cuts,0);
const base=column('base',['cutter']);hit(base,base.enemies[0],50);tick(base);
assert.ok(!base.campaign.cutter);assert.equal(base.campaign.cuts,0);assert.equal(base.enemies[0].hp,101);
const unlinked=column('grown',['afterglow']);hit(unlinked,unlinked.enemies[0]);tick(unlinked);
assert.equal(unlinked.campaign.cuts,0);
const autoIce=sail(chain,null,[],{skills:['frost','guard']});tick(autoIce);
assert.equal(autoIce.campaign.splits,1,'the actual auto trigger recognises the pair');
const attached=column('grown',['cutter']);hit(attached,attached.campaign.pair.extra);tick(attached);
assert.equal(attached.campaign.cuts,1,'the adjacent connection can trigger the cut too');

for(const id of [port,chain]) for(const shot of Object.keys(SHOTS)) {
  for(const secondary of [null,...Object.keys(SHOTS).filter(x=>x!==shot)]) for(let seed=0;seed<8;seed++) {
    const s=sail(id,'base',[],{shot,secondary},seed);
    for(let i=0;i<7210 && !s.result;i++) {
      if(s.rt.mode==='LEVEL_UP') {assert.ok(s.refit);choose(s,offers(s)[s.rt.offerId===2?0:1]);}
      else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
      else {
        s.protocols=0;
        const lead=[...s.enemies].sort((a,b)=>b.y-a.y)[0];
        tick(s,{pointerX:lead?.x??180});
        assert.ok(s.enemies.length<=LIMIT && s.zones.length<=1);
      }
    }
    assert.equal(s.result,'victory',`${id} ${shot}/${secondary} seed ${seed}`);
    assert.equal(s.kills+s.leaks+s.blocked,s.campaign.total);
    assert.ok(s.evolved && !s.launches && !s.dashes && !s.protocolCasts && !s.campaign.hits);
  }
}
console.log('PASS: three orbits, tool echo, shared defenses, piercing, separation, 60-frame cuts and 144 unassisted clears');

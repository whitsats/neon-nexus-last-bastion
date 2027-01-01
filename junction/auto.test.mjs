import assert from 'node:assert/strict';
import { defaults } from './kit.js';
import { start, tick, cast, pause } from './battle.js';
import { dash, canPerfect } from './mobility.js';
import { protect } from './tactics.js';

const unit=(id,x=180,y=300,extra={})=>({id,x,y,speed:60,hp:120,maxHp:120,type:'parse-mite',...extra});
function field(skills=['burst','guard'],crew=1) {
  const s=start({...defaults(),skills,crew},42);
  s.reload=s.nextPack=20; s.enemies=[];
  return s;
}
function run(s,n) { for(let i=0;i<n;i++) tick(s); }

const danger=field(); danger.enemies=[unit(2,180,410),unit(3,180,330)];
tick(danger);
assert.equal(danger.blocked,1,'a leak takes priority over burst');
assert.equal(danger.rt.energy,76); assert.equal(danger.casts,1);
run(danger,24); assert.equal(danger.casts,1,'do not dump both skills back to back');
run(danger,12); assert.equal(danger.casts,2); assert.equal(danger.enemies[0].hp,58);
assert.equal(danger.lastAuto.id,'burst');

const idle=field(); idle.charge=idle.capacity; idle.ranks={wide:1,nova:1};
idle.enemies=[unit(1,180,340,{fake:true})]; run(idle,50);
assert.equal(idle.casts+idle.protocolCasts,0,'no priming or decoy-only casts');
assert.equal(idle.charge,idle.capacity); assert.equal(idle.launches,0);
idle.enemies=[unit(2,180,340)]; idle.rt.energy=1; tick(idle); assert.equal(idle.casts,0);
idle.rt.energy=100;
for(const mode of ['PAUSED','WAVE_BREAK','LEVEL_UP','RUN_OVER']) {
  idle.rt.mode=mode; const snapshot=JSON.stringify(idle); run(idle,60); assert.equal(JSON.stringify(idle),snapshot);
}
idle.rt.mode='RUNNING'; tick(idle); assert.equal(idle.casts,1);
assert.equal(idle.launches,0); assert.ok(cast(idle,'support')); assert.equal(idle.charge,0);

const dodge=field(); run(dodge,119);
assert.ok(canPerfect(dodge,dodge.zones[0])); assert.ok(dash(dodge,1)); tick(dodge);
assert.equal(dodge.perfects,1); assert.equal(dodge.casts,0);
const cover=field(); run(cover,115); cover.rt.hp=4; cover.dashCooldown=18; run(cover,5);
assert.equal(cover.rt.hp,4); assert.ok(cover.guard>0,'critical cover when dash is unavailable');

// A marked enemy killed at the start of the tick gets no posthumous tax.
// Its warning must be just as long as a static circle from a bullet kill.
const p=defaults(); p.campaign.cleared=['n01-r1'];
const electric=start(p,42,{levelId:'n01-r2'});
electric.enemies=[unit(1,180,340,{marked:true,signal:.001,slot:0,hp:20})];
electric.reload=electric.nextPack=5;
tick(electric); assert.equal(electric.kills,1); assert.equal(electric.zones[0].frames,54);
assert.equal(electric.campaign.taxes,0);
run(electric,39); assert.ok(canPerfect(electric,electric.zones[0]));
assert.ok(dash(electric,1)); run(electric,15); assert.equal(electric.perfects,1);

const ice=field(['rush','frost'],3); ice.enemies=[unit(1),unit(2,52)]; protect(...ice.enemies);
tick(ice); assert.ok(ice.frost); assert.equal(ice.rush,0); run(ice,36); assert.ok(ice.rush);
const armour=field(['frost','guard']); armour.enemies=[unit(2,308,80,{plates:4})];
tick(armour); assert.equal(armour.enemies[0].plates,0);
armour.nextPack=0;tick(armour);
assert.ok(armour.frost && armour.sent===2,'frozen trial reinforcements have no campaign link');
const far=field(['rush','guard'],3); far.x=26; far.enemies=[unit(1,308),unit(2,308)];
tick(far); assert.equal(far.casts,0,'no overclock without a firing solution');

const scan=field(); scan.enemies=[unit(1,180,90),unit(2,52,100,{fake:true})];
tick(scan); assert.equal(scan.scan,0,'an off-track decoy does not drain the protocol');
scan.x=52;
tick(scan); assert.equal(scan.scan,6); assert.equal(scan.protocols,1);
const wings=field(); wings.enemies=[unit(1,180,90),unit(2,52,150)];
tick(wings); assert.equal(wings.scan,0,'keep the first star demonstration visible');
wings.enemies[0].x=wings.x=308; tick(wings); assert.equal(wings.scan,6,'lock one wing to scan the other');
const orange=field(['burst','guard'],2); orange.charge=orange.capacity;
orange.enemies=[unit(1,116,180),unit(2,244,160)]; tick(orange);
assert.equal(orange.trains.length,1); assert.equal(orange.trains[0].paid,false);
assert.equal(orange.charge,orange.capacity); assert.equal(orange.protocolCasts,1);
assert.ok(cast(orange,'support')); assert.equal(orange.trains[1].paid,true);
const book=field(['burst','guard'],3); book.enemies=[unit(2,180,120)];
book.cooldowns.burst=3; tick(book); assert.equal(book.protocolCasts,0);
book.cooldowns.guard=7; book.rt.energy=40; tick(book);
assert.equal(book.rt.energy|0,55); assert.equal(book.cooldowns.burst+book.cooldowns.guard,0);

const mirror=field(['burst','guard'],0); mirror.enemies=[unit(2,180,330,{speed:0})];
tick(mirror); run(mirror,36); assert.equal(mirror.mirror,1.2);
pause(mirror); run(mirror,60); assert.equal(mirror.mirror,1.2); pause(mirror);
mirror.enemies=[]; run(mirror,72);
assert.ok(mirror.link<.25,'empty echoes do not renew links');
mirror.enemies=[unit(3,180,340)]; tick(mirror);
assert.equal(mirror.enemies[0].hp,58); assert.equal(mirror.casts,1,'echo is free');
assert.equal(mirror.protocolCasts,1);
console.log('PASS: automatic skills, four protocols, charge isolation, danger priorities and frozen inputs');

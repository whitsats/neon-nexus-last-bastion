import assert from 'node:assert/strict';
import { defaults, load, save, SHOTS, equipWeapon } from './kit.js';
import { start, tick, nextWave, pause, choose, offers } from './battle.js';
import { pairing, crossfire, mineStep } from './crossfire.js';
import { protect } from './tactics.js';
import { STAGES, stamps } from './campaign/progression.js';
import { simulate } from './simulate.mjs';

const p=defaults(), store={setItem(k,v){this.data=v;},getItem(){return this.data;}};
assert.equal(p.secondary,null);
assert.ok(equipWeapon(p,'secondary','bounce'));
assert.ok(equipWeapon(p,'shot','bounce'));assert.equal(p.secondary,'rail');
assert.ok(equipWeapon(p,'secondary','bounce'));assert.equal(p.shot,'rail');
assert.ok(!equipWeapon(p,'shot',null));assert.ok(!equipWeapon(p,'secondary','unknown'));
assert.ok(save(store,p));assert.deepEqual(load(store),p);
for(const secondary of ['rail','constructor',1]) {
  store.data=JSON.stringify({...p,secondary});let warning='';
  const safe=load(store,t=>warning=t);assert.ok(warning);assert.ok(!save(store,safe));
}
assert.ok(equipWeapon(p,'secondary',null));assert.equal(pairing(p),null);

const enemy=(id,x,y,hp=500)=>({id,x,y,hp,maxHp:hp,speed:0,type:'parse-mite'});
function field(shot,secondary) {
  const s=start({...defaults(),shot,secondary},42);
  s.enemies=[enemy(1,180,310),enemy(2,52,190),enemy(3,244,310),enemy(4,180,220),enemy(5,308,290),
    {...enemy(6,25,310),fake:true},{...enemy(7,26,310),buried:true}];
  s.enemies[0].plates=3;s.autoDelay=600;s.nextPack=10;
  return s;
}
const cases={
  'rail-bounce':[2], 'rail-fan':[3], 'bounce-rail':[1,3,5],
  'bounce-fan':[1,3,4], 'fan-rail':[1], 'fan-bounce':[2,3]
};
const run=(s,n)=>{for(let i=0;i<n;i++) tick(s);};
const names=new Set();
for(const shot of Object.keys(SHOTS)) for(const secondary of Object.keys(SHOTS)) {
  if(shot===secondary) continue;
  const s=field(shot,secondary); names.add(pairing(s).name);
  const hit=[], apply=(_,e)=>hit.push(e.id), fx=()=>s.fx.push({});
  for(let i=0;i<3;i++) {
    const volley={};
    for(let n=0;n<5;n++) crossfire(s,volley,s.enemies[0],apply,fx);
    if(i<2) assert.deepEqual(hit,[]);
  }
  if(shot==='rail' && secondary==='fan') {
    assert.deepEqual(hit,[]);assert.deepEqual(s.mines.map(m=>m.x),[116,180,244]);
    mineStep(s,apply,fx); assert.equal(s.mines.length,2);
    for(let i=0;i<179;i++) mineStep(s,apply,fx);
    assert.equal(s.mines.length,0);
  }
  assert.deepEqual(hit.sort(),cases[`${shot}-${secondary}`],pairing(s).name);
  assert.equal(s.enemies[0].plates,shot==='fan' && secondary==='rail'?0:3);
  assert.equal(s.enemies[0].y,shot==='bounce' && secondary==='fan'?270:310);
  assert.equal(s.salvos,1);assert.equal(s.primer,0);
  const live=field(shot,secondary); live.enemies[0].plates=0;
  const control=field(shot,null);control.enemies[0].plates=0;
  run(live,22);assert.equal(live.primer,1,'only one charge per volley');
  pause(live);const snap=JSON.stringify(live);run(live,60);assert.equal(JSON.stringify(live),snap);pause(live);
  run(live,54);run(control,76);
  assert.equal(live.salvos,1);assert.equal(control.salvos,0);
  assert.equal(live.rt.energy,control.rt.energy);assert.equal(live.casts,0);
  assert.deepEqual(live.rng.combat.snapshot(),control.rng.combat.snapshot());
  assert.deepEqual(live.rng.reward.snapshot(),control.rng.reward.snapshot());
  assert.ok(live.enemies.some((e,i)=>e.hp<control.enemies[i].hp));
}
assert.equal(names.size,6);
const reserve=field('rail','bounce'); reserve.enemies.length=1;run(reserve,75);
assert.equal(reserve.primer,3);assert.equal(reserve.salvos,0);
reserve.rt.mode='WAVE_BREAK';nextWave(reserve);assert.equal(reserve.primer,3);
const blocked=field('rail','bounce');blocked.enemies.length=2;
protect(blocked.enemies[1],blocked.enemies[0]);run(blocked,76);assert.equal(blocked.primer,0);
blocked.enemies[0].fake=true;blocked.enemies[1].hp=0;run(blocked,30);assert.equal(blocked.primer,0);
const grown=defaults();grown.campaign.cleared=['n01-r1'];
const star=start({...grown,shot:'fan',secondary:'rail'},42,{levelId:'n01-r2'});
star.primer=2;run(star,38);assert.equal(star.campaign.volleys,1);assert.equal(star.salvos,1);
assert.equal(star.campaign.hits,1);assert.equal(star.primer,0);
// An effect that only works on a synthetic formation isn't a playable build.
// Exercise every ordering without a shop upgrade or a manually cast skill.
const trials=[];
for(const key of Object.keys(cases)) {
  const [shot,secondary]=key.split('-');
  const row={combo:pairing({shot,secondary}).name};
  for(const {id} of [...STAGES,{id:'trial'}]) {
    const games=Array.from({length:8},(_,seed)=>simulate(0,'aim',seed,shot,48,id==='trial'?null:{levelId:id},secondary));
    assert.ok(games.every(s=>s.result==='victory' && s.evolved && s.pulses>0),`${key} / ${id}`);
    row[id]=games.reduce((n,s)=>n+s.salvos,0);
    assert.ok(row[id]>0,`${key} / ${id} needs a usable trigger window`);
    if(id!=='trial') for(let seed=0;seed<8;seed++) {
      const idle=simulate(0,'idle',seed,shot,48,{levelId:id},secondary);
      assert.equal(idle.result,'defeat',`${key} / ${id} / ${seed}: stationary centre`);
    }
  }
  trials.push(row);
}
console.table(trials);
// The ticket's three HP used to turn five leaks and five ambushes into
// a two-HP victory when the second pick was a long guard. Include singles.
for(const shot of Object.keys(SHOTS)) for(const secondary of [null,...Object.keys(SHOTS)]) {
  if(shot===secondary) continue;
  // Keep the two-ticket control after opening the port: star II and III can
  // change which enemies reach a guard window, not just the damage total.
  for(const count of [12,14,16,18,24,30,36,42,48,54,60]) {
    const pilot={...defaults(),shot,secondary},book=pilot.campaign;
    book.cleared=STAGES.slice(0,count).map(l=>l.id);
    book.mastered=stamps.slice(0,Math.floor((count+2)/6));
    for(const [i,id] of book.cleared.entries()) for(let seed=0;seed<8;seed++) {
      book.equipped=['afterglow',i<13?'boots':stamps[STAGES[i].zoneNumber-1]];
      const s=start(pilot,seed,{levelId:id,practice:'grown'});
      assert.equal(s.rt.maxHp,120+3*Math.floor(count/6));
      for(let i=0;i<10810 && !s.result;i++) {
        if(s.rt.mode==='LEVEL_UP') choose(s,offers(s)[s.rt.offerId===2?0:1]);
        else if(s.rt.mode==='WAVE_BREAK') nextWave(s);
        else tick(s);
      }
      assert.equal(s.result,'defeat',`${count} stops: ${id} ${shot}/${secondary} seed ${seed}`);
    }
  }
}
console.log('PASS: six ordered weapon pairs, swaps, actual impacts, shared volleys, shield, star and RNG isolation');

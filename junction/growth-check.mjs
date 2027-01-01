import assert from 'node:assert/strict';
import { SHOTS, buyTalent, talentTree } from './kit.js';
import { STEP, start, tick, nextWave, offers, choose } from './battle.js';
import { STAGES, equipStamp, refine, stationNumber } from './campaign/progression.js';
import { practiceReport } from './campaign/comparison.js';
import { checkpoint } from './playtest.js';
import { traceWave } from './growth-trace.mjs';

const detail=process.argv.includes('--detail');

// Spend exactly the 36 first-clear parts: two stamps and the default crew's
// three nodes. No workshop, repeat income, secondary weapon or manual train.
const full=checkpoint(12);
assert.ok(equipStamp(full.campaign,'afterglow'));
for(const id of full.campaign.equipped) assert.ok(refine(full,id));
for(const node of talentTree(full.crew)) assert.ok(buyTalent(full,full.crew,node.id));
assert.equal(full.parts,0);

function run(profile,levelId,seed,shot,route,tape,record=false) {
  const practice=route==='base'?'base':'grown';
  const s=start({...profile,shot},seed,{levelId,practice});
  const plans=[],cards=[],waves=[];
  const trace=detail && route!=='idle' && (s.campaign.pins || s.campaign.sacs);
  let wait=0,pointerX,observer;
  while(!s.result) {
    if(s.rt.mode==='LEVEL_UP') {
      const offer=offers(s)[s.rt.offerId===2?0:1];
      cards.push(offer.id);assert.ok(choose(s,offer));continue;
    }
    if(s.rt.mode==='WAVE_BREAK') { nextWave(s);continue; }
    assert.equal(s.rt.mode,'RUNNING');
    const wave=s.rt.wave-1;
    if(!s.waveFrame) {
      plans.push(s.plan);
      if(trace) observer=traceWave(s);
    }
    if(route!=='idle' && s.waveFrame%48===0) {
      // Re-evaluating after a different kill would change the pilot's input.
      // Each of the two reference pilots records a separate wave-local tape.
      if(record) {
        const front=s.enemies.filter(e=>e.hp>0 && !e.fake).sort((a,b)=>b.y-a.y)[0];
        (tape[wave]??=[]).push(front?.x??180);
      }
      const track=tape[wave];
      pointerX=track[s.waveFrame/48]??track.at(-1);
    }
    if(s.skills.some(id=>s.cooldowns[id]>0)) wait++;
    tick(s,{pointerX});
    if(observer) {
      observer.sample();
      if(s.result || s.refit || s.rt.mode==='WAVE_BREAK') waves.push(observer.summary());
    }
  }
  if(trace) {
    const total=key=>waves.reduce((n,w)=>n+w[key],0);
    assert.equal(total('frames'),s.campaign.enemyFrames);
    assert.equal(total('enemies'),s.campaign.total);
    assert.equal(total('leaks'),s.leaks);
    assert.equal(total('timed'),s.campaign.returns);
    assert.equal(total('kills'),s.campaign.returnKills);
  }
  return {...practiceReport(s),wait:wait*STEP,plans,cards,shot,waves};
}

function median(values) {
  const sorted=[...values].sort((a,b)=>a-b),i=sorted.length>>1;
  return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;
}
function showWaves(groups,reference,level) {
  const table=[];
  for(const shot of Object.keys(SHOTS)) for(let i=0;i<level.victory.waves;i++) {
    for(const route of ['base','first','full']) {
      const waves=groups[route].filter(g=>g.shot===shot).map(g=>g.waves[i]);
      const sum=key=>waves.reduce((n,w)=>n+w[key],0);
      const mean=(key,count=waves.length)=>count?+(sum(key)/count).toFixed(1):'—';
      const row={shot,wave:i+1,route,life:+median(waves.map(w=>w.frames/60/w.enemies)).toFixed(3),
        blind:mean('blind'),scan:mean('scan'),leaks:sum('leaks')};
      table.push(level.id==='n01-r4'?
        {...row,pinFrames:mean('pinFrames',sum('returns')),returns:sum('returns'),connected:sum('connected'),kills:sum('kills')}:
        {...row,entries:sum('entries'),before:mean('before',sum('entries')),after:mean('after',sum('entries')),slow:mean('slow')});
    }
  }
  console.log(`${level.id}, ${reference} tape: wave lifetime median (s), mean frames, event totals`);
  console.table(table);
}
const rows=[],targets={base:0,full:0};
for(const reference of ['base','full']) for(const index of [0,3,9]) {
  const level=STAGES[index],normal=checkpoint(index+1);
  const groups={base:[],first:[],full:[]};
  if(reference==='base') groups.idle=[];
  for(const shot of Object.keys(SHOTS)) for(let seed=0;seed<40;seed++) {
    const tape=[];
    const pilot=run(full,level.id,seed,shot,reference,tape,true);
    for(const [route,group] of Object.entries(groups)) {
      const game=route===reference?pilot:run(route==='first'?normal:full,level.id,seed,shot,route,tape);
      group.push(game);
      if(route==='idle') continue;
      assert.ok(game.won,`${level.id} ${route} ${shot} seed ${seed} did not clear`);
      assert.deepEqual(game.plans,pilot.plans);
      assert.deepEqual(game.cards,pilot.cards);
      assert.equal(game.cards.length,2);
    }
  }
  if(detail && groups.base[0].waves.length) showWaves(groups,reference,level);
  const baseline=median(groups.base.map(g=>g.average));
  for(const [route,games] of Object.entries(groups)) {
    const wins=games.filter(g=>g.won);
    const sum=key=>games.reduce((total,g)=>total+g[key],0);
    const mid=key=>+median(games.map(g=>g[key])).toFixed(2);
    const average=wins.length?median(wins.map(g=>g.average)):null;
    const reduction=average===null?null:(1-average/baseline)*100;
    if(route==='full' && reduction>=15) targets[reference]++;
    rows.push({tape:route==='idle'?'—':reference,station:stationNumber(level),route,wins:wins.length,stars:sum('effective'),starKills:sum('starKills'),
      leaks:sum('leaks'),hp:mid('hp'),wait:mid('wait'),seconds:mid('seconds'),
      lifetime:average?.toFixed(3)??'—',reduction:reduction===null?'—':`${reduction.toFixed(2)}%`});
  }
}
console.table(rows);
for(const [reference,count] of Object.entries(targets)) {
  console.log(`Growth target (>=15% at two stops), ${reference} tape: ${count}/3; ${count>=2?'met':'not met'}`);
}
assert.ok(rows.filter(r=>r.route==='idle').every(r=>!r.wins),'centre idle should fail with the 36-part build');
assert.ok(rows.filter(r=>r.route==='full').every(r=>!r.leaks),'faster clears must not rely on leaking enemies');
assert.ok(Object.values(targets).every(count=>count>=2),'both tapes must meet the growth target');
console.log('PASS: 2,160 matched runs, 360 stationary controls; same input, packs and card picks');

import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { defaults, LINES, SHOTS } from './kit.js';
import { start, tick, cast, offers, choose, nextWave } from './battle.js';
import { aimTrain, shieldSource } from './tactics.js';
import { dash, canPerfect } from './mobility.js';
import { STAGES } from './campaign/progression.js';
import { rotTime, untouched } from './campaign/marsh.js';
import { quotaTime } from './campaign/effects.js';

export const routes = {
  sweep: {},
  idle: {},
  aim: {},
  dispatch: {},
  evade: {},
  defend: {},
  switchRail: {skills:['frost','rush'],crew:1},
  parryBounce: {shot:'bounce',skills:['guard','burst'],crew:3},
  closeFan: {shot:'fan',skills:['burst','rush'],crew:2}
};
export function simulate(line,route,seed,shot=routes[route]?.shot??'rail',reactionFrames=18,mission=null,secondary=null,observe=null) {
  const counter=route==='core' || route==='gap';
  const corrosion=route==='tag' || route==='focus';
  const gate=route==='column' || route==='bank';
  const hub=route==='align' || route==='freeze';
  const spire=route==='vent' || route==='parry';
  const garden=route==='reveal' || route==='prune';
  const lab=route==='thread' || route==='ward';
  const reef=route==='dock' || route==='brace';
  const vault=route==='purge' || route==='aisle';
  const ring=route==='rotate' || route==='unmask';
  const finale=route==='cadence' || route==='terminus';
  const alternate=route==='alternate';
  // Same crew without full-field scan for both routes. Reading the opening
  // must work from the two lane markings, not from a passive aim assist.
  const deliberate=hub || spire || garden || lab || reef || vault || ring || finale;
  const directed=counter || corrosion || gate || alternate || deliberate;
  const profile={...defaults(),line,...(directed?{crew:3}:routes[route]),shot,secondary};
  if(route==='bank' || route==='align') profile.skills=['frost','guard'];
  if(route==='freeze') profile.skills=['frost','burst'];
  if(alternate || route==='vent') profile.skills=['burst','rush'];
  if(route==='parry') profile.skills=['guard','frost'];
  if(route==='reveal') profile.skills=['guard','rush'];
  if(route==='prune') profile.skills=['burst','frost'];
  if(route==='thread') profile.skills=['burst','rush'];
  if(route==='ward') profile.skills=['frost','guard'];
  if(route==='dock') profile.skills=['burst','rush'];
  if(route==='brace') profile.skills=['guard','frost'];
  if(route==='purge') profile.skills=['burst','rush'];
  if(route==='aisle') profile.skills=['frost','guard'];
  if(route==='rotate') profile.skills=['burst','rush'];
  if(route==='unmask') profile.skills=['guard','rush'];
  if(route==='cadence') profile.skills=['burst','rush'];
  if(route==='terminus') profile.skills=['frost','guard'];
  if(mission) {
    const history=mission.bootRank!==undefined?12:mission.beatRank!==undefined || mission.sightRank!==undefined?30:mission.slipRank!==undefined?36:mission.waitRank!==undefined?42:mission.clearRank!==undefined?48:mission.shiftRank!==undefined?54:STAGES.length;
    const count=mission.practice?history:STAGES.findIndex(l=>l.id===mission.levelId);
    profile.campaign.cleared=STAGES.slice(0,count).map(l=>l.id);
    if(mission.bootRank) profile.campaign.equipped=['boots'];
    if(mission.bootRank===2) profile.campaign.mastered=['boots'];
    if(mission.beatRank) profile.campaign.equipped=['beat'];
    if(mission.beatRank===2) profile.campaign.mastered=['beat'];
    if(mission.sightRank) profile.campaign.equipped=['sight'];
    if(mission.sightRank===2) profile.campaign.mastered=['sight'];
    if(mission.slipRank) profile.campaign.equipped=['slip'];
    if(mission.slipRank===2) profile.campaign.mastered=['slip'];
    if(mission.waitRank) profile.campaign.equipped=['wait'];
    if(mission.waitRank===2) profile.campaign.mastered=['wait'];
    if(mission.clearRank) profile.campaign.equipped=['clear'];
    if(mission.clearRank===2) profile.campaign.mastered=['clear'];
    if(mission.shiftRank) profile.campaign.equipped=['shift'];
    if(mission.shiftRank===2) profile.campaign.mastered=['shift'];
    if(mission.relayRank) profile.campaign.equipped=['relay'];
    if(mission.relayRank===2) profile.campaign.mastered=['relay'];
  }
  const s=start(profile,seed,mission);
  let axis=1, pointerX=180, crossing;
  for(let i=0;i<10810 && !s.result;i++) {
    if(observe && s.rt.mode==='RUNNING') observe(s);
    if(s.rt.mode==='LEVEL_UP') {
      const pool=offers(s);
      const priority=['repair','power','speed','spark','wide','pellets','chain','thorns','hold','winter','shatter'];
      const pick=priority.map(id=>pool.find(m=>m.id===id)).find(Boolean)??pool[0];
      choose(s,s.rt.offerId===2?pool[0]:s.rt.offerId===3?pool[1]:pick);
      continue;
    }
    if(s.rt.mode==='WAVE_BREAK') { nextWave(s); continue; }
    if(s.x>=330) axis=-1;
    if(s.x<=30) axis=1;
    if(route==='sweep') { tick(s,{axis}); continue; }
    if(route==='idle') { tick(s); continue; }
    const frame=Math.round(s.rt.time*60);
    if(frame%reactionFrames===0 || (deliberate && !s.waveFrame)) {
      const threats=s.enemies.filter(e=>!e.fake).sort((a,b)=>b.y-a.y);
      pointerX=threats[0]?.x??180;
      const aim=aimTrain(s);
      const blocked=threats.filter(e=>shieldSource(s,e));
      const dispatch=!directed && route!=='aim' && aim.full && (aim.targets>=2 || blocked.length || threats[0]?.y>305);
      if(dispatch) cast(s,'support');
      if(corrosion && rotTime(s)<=4) {
        const priority=route==='tag'?threats.find(untouched):threats.find(e=>e.tank);
        pointerX=priority?.x??pointerX;
      }
      // All routes run the same auto logic; only defend aims at the beacon.
      if(route==='defend' && !s.trains.length) pointerX=shieldSource(s,threats[0]??{})?.x??pointerX;
      if(garden) {
        const core=threats.find(e=>e.gardener),pollen=s.zones.find(z=>z.pollen);
        if(route==='prune' && !core) {
          // Hold the outside rail from the start of the flash, not just
          // after the ticket opens: crossing mid-rail will auto-fire at it.
          if(!threats.length || s.enemies.some(e=>e.ticket)) pointerX=s.x<180?52:308;
        } else if(pollen && pollen.frames<=36 && Math.abs(pointerX-pollen.x)<=pollen.radius) pointerX=pollen.x<180?308:52;
        if(core && route==='prune' && core.root && (s.cooldowns.burst>.7 || s.rt.energy<34 || s.autoDelay>36)) pointerX=360-core.x;
      }
      if(spire) {
        const core=threats.find(e=>e.mainframe),shot=s.zones.find(z=>z.cannon);
        if(core && shot) {
          // Neither route casts a skill. Stand in the circle to provoke a
          // parry, or approach the muzzle only outside a surcharge window.
          const safe=shot.x<180?308:52;
          if(route==='parry') pointerX=s.cooldowns.guard*60<shot.frames?shot.x:safe;
          else if(quotaTime(s)>0 || (shot.frames<=48 && Math.abs(core.x-shot.x)<=54)) pointerX=safe;
          else pointerX=core.x;
        }
      }
      if(hub) {
        const core=threats.find(e=>e.hub),strike=s.zones.find(z=>z.anchor);
        if(core) {
          if(route==='align' && s.campaign.pair?.front.anchor) pointerX=core.x;
          // Wait across the board while the charged bee is frozen. Approach
          // its rail as the automatic casting lock ends, not a manual cast.
          const reserve=route==='freeze' && core.phase===1 && threats.length===1 && (s.rt.energy<58 || s.cooldowns.frost>1);
          if(reserve) pointerX=core.x<180?308:52;
          if(route==='freeze' && threats.some(e=>e.relay && e.beam) && (!s.frost || s.autoDelay>12)) pointerX=360-core.x;
          if(strike && strike.frames<=36 && Math.abs(pointerX-strike.x)<=48) {
            if(reserve) pointerX=360-core.x;
            else pointerX=core.hp<400?(core.x<180?52:308):(strike.x<180?244:116);
          }
        }
      }
      if(gate) {
        const core=threats.find(e=>e.gate);
        // Follow the shield in front of the core, or cover the opposite
        // bank while frost powers the automatic return on the core's rail.
        if(core?.phase===1 && route==='column' && threats.some(e=>e.wall && e.x===core.x)) pointerX=core.x;
        else if(core?.phase===1 && route==='bank' && !s.campaign.returns) pointerX=360-core.x;
        else if(s.zones.some(z=>z.surge)) pointerX=core?.x??(s.x<180?52:308);
      }
      if(lab) {
        const ring=s.zones.find(z=>z.gaps),core=threats.find(e=>e.keeper);
        if(ring) {
          if(route==='ward' && core && (s.guard*60>ring.frames || (s.cooldowns.guard*60<ring.frames-18 && s.rt.energy>=24))) pointerX=180;
          else {
            const to=core?.x??s.x;
            pointerX=(ring.destinations??ring.gaps).reduce((a,b)=>Math.abs(a-to)<Math.abs(b-to)?a:b);
          }
        }
      }
      if(reef) {
        const crash=s.zones.find(z=>z.crash),ring=s.zones.find(z=>z.gaps);
        if(crash) {
          const ready=s.guard*60>crash.frames || (s.cooldowns.guard*60<crash.frames-18 && s.rt.energy>=24);
          pointerX=route==='brace' && ready?crash.x:crash.x<180?116:244;
        } else if(ring) pointerX=ring.gaps.reduce((a,b)=>Math.abs(pointerX-a)<Math.abs(pointerX-b)?a:b);
      }
      if(vault) {
        // Aim one rail off the core for a frost flank. On the other route
        // approach the page to trigger the same auto burst a player gets.
        const core=threats.find(e=>e.curator),press=s.zones.find(z=>z.press);
        if(core && threats[0].y<330) pointerX=core.x;
        const safe=[52,116,180,244,308].filter(x=>!press || Math.abs(x-press.x)>press.radius);
        const open=safe.filter(x=>!s.campaign.blocks.some(b=>b.x===x));
        const lanes=core && route==='aisle' && open.length?open:safe;
        pointerX=lanes.reduce((a,b)=>Math.abs(a-pointerX)<=Math.abs(b-pointerX)?a:b);
      }
      if(ring && threats[0]?.judge) {
        const core=threats[0],image=s.enemies.find(e=>e.reflection),line=s.zones.find(z=>z.verdict);
        // One pilot stays on the purple pulse; the other deliberately
        // shoots the imitation before crossing over to the exposed judge.
        if(route==='unmask' && image) pointerX=image.x;
        else if(line && line.frames<=48 && Math.abs(core.x-line.x)<=line.radius) pointerX=core.x<180?136:224;
        else pointerX=core.x;
      }
      if(finale) {
        const core=threats.find(e=>e.nexus),pulse=s.zones.find(z=>z.pulse);
        if(core) {
          const inside=(core.x+180)/2;
          pointerX=core.x;
          if(core.phase===2 && s.campaign.blocks.length) {
            // One train from the inner rail can sweep both pages. The other
            // pilot walks through the middle page first, saving the burst.
            if(route==='terminus') {
              pointerX=inside;
              if(aim.full && aim.x===inside) cast(s,'support');
            } else if(s.campaign.blocks.some(b=>b.x===180)) pointerX=180;
          }
          if(route==='terminus' && core.phase===3 && aim.full && aim.targets) cast(s,'support');
          if(pulse && pulse.frames<=48 && Math.abs(pointerX-pulse.x)<=pulse.radius) {
            // A pulse locked during the crossing can cover both rail centres.
            // Aim beyond the marked edge, not just one rail from the boss.
            pointerX=pulse.x+(pulse.x>180?-64:64);
          }
        }
      }
      if(counter) {
        const core=threats.find(e=>e.boss), ring=s.zones.find(z=>z.gaps);
        if(ring) {
          // Commit to one opening. Retargeting whenever the leading minion
          // dies can leave the pilot between both openings on impact.
          if(crossing?.ring!==ring) {
            const aimX=core?.x??s.x;
            const x=ring.gaps.reduce((a,b)=>Math.abs(a-aimX)<Math.abs(b-aimX)?a:b);
            crossing={ring,x};
          }
          pointerX=crossing.x;
        } else if(core?.state==='pulse') {
          if(route==='core') {
            pointerX=core.x;
            if(aim.full && aim.x===core.x) cast(s,'support');
          } else pointerX=threats.find(e=>!e.boss && e.x!==core.x)?.x??360-core.x;
        }
      }
    }
    // Same targeting and launch cadence as dispatch. Independently sample
    // the visible gold cue every 200 ms and dash towards the wider side.
    if(route==='evade' && frame%12===0 && s.zones.some(z=>canPerfect(s,z))) dash(s,s.x>180?-1:1);
    tick(s,{pointerX});
  }
  assert.ok(s.result,`stuck: ${line} ${route} ${seed}`);
  return s;
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const rows=[];
  for(const [line,data] of LINES.entries()) for(const route of Object.keys(routes)) {
    const paired=['aim','dispatch','evade','defend'].includes(route);
    const shots=paired?Object.keys(SHOTS):[routes[route].shot??'rail'];
    const cadences=route==='evade'?[48]:paired?[18,48]:[18];
    for(const shot of shots) for(const frames of cadences) {
      const games=Array.from({length:40},(_,seed)=>simulate(line,route,seed,shot,frames));
      const avg=fn=>+(games.reduce((n,s)=>n+fn(s),0)/games.length).toFixed(1);
      rows.push({line:data.name, route, shot, seconds:frames/60, won:games.filter(s=>s.result==='victory').length, hp:avg(s=>s.rt.hp),
        casts:avg(s=>s.casts), crew:avg(s=>s.protocolCasts), picks:avg(s=>s.rt.level-1), launches:avg(s=>s.launches), trainKills:avg(s=>s.supportKills),
        totalLeaks:games.reduce((n,s)=>n+s.leaks,0), time:avg(s=>s.rt.time),
        perfect:avg(s=>s.perfects), lockLoss:avg(s=>s.lockLoss)});
    }
  }
  console.table(rows.filter(r=>r.seconds===.8 || !['aim','dispatch','defend'].includes(r.route)));
  const campaign=[];
  for(const {id} of STAGES) for(const route of ['aim','dispatch','defend','evade']) {
    const games=Object.keys(SHOTS).flatMap(shot=>Array.from({length:40},(_,seed)=>simulate(0,route,seed,shot,48,{levelId:id})));
    const sum=key=>games.reduce((n,s)=>n+s[key],0);
    campaign.push({id,route,won:games.filter(s=>s.result==='victory').length,leaks:sum('leaks'),casts:sum('casts'),crew:sum('protocolCasts'),launches:sum('launches'),trainKills:sum('supportKills'),pulses:sum('pulses'),
      perfect:sum('perfects'),returnKills:games.reduce((n,s)=>n+s.campaign.returnKills,0),
      zoneLoss:games.reduce((n,s)=>n+s.lockLoss+s.campaign.staticLoss+s.campaign.ambushLoss+s.campaign.shockLoss+s.campaign.ringLoss+s.campaign.surgeLoss+s.campaign.echoLoss+s.campaign.anchorLoss+s.campaign.arcLoss+s.campaign.cannonLoss+s.campaign.pollenLoss+s.campaign.prismLoss+s.campaign.wakeLoss+s.campaign.crashLoss+s.campaign.pressLoss+s.campaign.copyLoss+s.campaign.verdictLoss+s.campaign.isolationLoss+s.campaign.pulseLoss,0)});
    if(games[0].campaign.level.zoneNumber===3) {
      const totals=key=>games.reduce((n,s)=>n+s.campaign[key],0);
      const c=games[0].campaign;
      const keys=['rushes','echoes','pierces','alternations','shocks','jumps','returns','swept','repairs'];
      if(c.dispatcher) keys.push('disarmed','reroutes','bursts');
      if(c.hub) keys.push('hubPierces','interrupted','reconnects','anchorLoss');
      console.log({id,route,...Object.fromEntries(keys.map(k=>[k,totals(k)]))});
      assert.ok(totals('rushes') && (!c.toolLoop || totals('echoes')) && (!c.links || totals('pierces')),`${id}/${route}: port rules never seen`);
      if(c.retry) assert.ok(totals('shocks'),'uncancelled echoes must leave aftershocks');
      if(c.bridge) assert.ok(totals('jumps') && totals('alternations'),'bridge crossings and alternating breaks must occur');
      if(c.dispatcher) assert.ok(totals('bursts') && totals('disarmed') && totals('reroutes') && !totals('jumps'),'need a real incoming link and a cleared decoy');
      if(c.noise) assert.ok(totals('returns') && totals('swept') && totals('repairs'),'both repair and interception must be possible');
    }
    if(id==='n07-e') assert.ok(games.some(s=>s.campaign.splices),`${route}: a landing should form a real link`);
  }
  console.table(campaign);
  for(const {id} of STAGES) {
    const [aim,dispatch,defend,evade]=campaign.filter(row=>row.id===id);
    assert.equal(aim.launches,0);
    assert.ok(aim.pulses>0 && dispatch.trainKills>0);
    assert.ok(aim.casts && aim.crew && dispatch.crew,'skills and crew should trigger without a key');
    assert.ok(dispatch.leaks<=aim.leaks && defend.leaks<120,'active play should average less than one leak');
    assert.equal(defend.won,120);
    assert.equal(evade.won,120);
    if(id==='n02-r1' || id==='n03-r2') assert.equal(evade.perfect+evade.zoneLoss,0,'corrosion and shared shields are not dodgeable attacks');
    else assert.ok(evade.perfect>0 && evade.zoneLoss<dispatch.zoneLoss,`${id}: gold cue should help with hazards`);
    if(id==='n01-r4' || id==='n02-r3') assert.ok(aim.returnKills>0,'the free cross-track rescue should hit without manual dispatch');
  }
  // Breaking a pair is not proof that a live echo can be interrupted. Steer
  // normally and let the automatic burst/rush pair find its own timing.
  const switches=Array.from({length:40},(_,seed)=>simulate(0,'alternate',seed,'bounce',48,{levelId:'n03-r3'}));
  for(const {result,launches,dashes,campaign:c} of switches) {
    assert.equal(result,'victory');assert.equal(launches+dashes,0);
    assert.equal(c.echoes,c.cancelled+c.swapsStopped+c.shocks);
  }
  const count=key=>switches.reduce((total,s)=>total+s.campaign[key],0);
  console.log('15 alternate:',Object.fromEntries(['alternations','echoes','cancelled','swapsStopped','shocks'].map(key=>[key,count(key)])));
  assert.ok(count('alternations') && count('swapsStopped') && count('shocks'),'need both automatic interrupts and uncancelled echoes');
  // Identical ticket, shot, seed and input policy: only the stamp changes.
  for(const levelId of ['n02-r3','n02-r4','n02-e','n02-b']) {
    const results=[0,1,2].map(bootRank=>{
      const mission={levelId,practice:'grown',bootRank};
      const games=Object.keys(SHOTS).flatMap(shot=>Array.from({length:40},(_,seed)=>simulate(0,'aim',seed,shot,48,mission)));
      assert.ok(games.every(s=>s.result==='victory' && s.campaign.bootUses<=s.campaign.level.victory.waves*bootRank));
      const sum=key=>games.reduce((n,s)=>n+s.campaign[key],0);
      if(levelId==='n02-r3' || levelId==='n02-e') assert.equal(sum('expansions'),games.length*2);
      if(levelId==='n02-r4') assert.ok(sum('bursts') && sum('drained'));
      if(levelId==='n02-b') assert.ok(games.every(s=>s.campaign.surges>=6));
      return {levelId,bootRank,won:games.length,uses:sum('bootUses'),slowFrames:sum('slowFrames')};
    });
    console.table(results);
    for(let i=1;i<results.length;i++) {
      assert.ok(results[i].uses>results[i-1].uses && results[i].slowFrames<results[i-1].slowFrames,
        `${levelId} should have a real second crossing, not just a higher charge limit`);
    }
  }
  const corrosion=['focus','tag'].map(route=>{
    const games=Object.keys(SHOTS).flatMap(shot=>Array.from({length:40},(_,seed)=>simulate(0,route,seed,shot,24,{levelId:'n02-r1'})));
    assert.ok(games.every(s=>s.result==='victory' && !s.launches && s.campaign.rotChecks));
    const unhit=games.reduce((n,s)=>n+s.campaign.unhit,0);
    console.log({route,won:games.length,unhit});return unhit;
  });
  assert.ok(corrosion[1]<corrosion[0],'tagging both wings should reduce bright shells');
  for(const route of ['core','gap']) for(const shot of Object.keys(SHOTS)) {
    const games=Array.from({length:40},(_,seed)=>simulate(0,route,seed,shot,24,{levelId:'n01-b'}));
    const won=games.filter(s=>s.result==='victory').length;
    const breaks=games.filter(s=>s.campaign.breaks).length;
    const gaps=games.filter(s=>s.campaign.passed>=4).length;
    console.log({route,shot,won,breaks,gaps});
    assert.equal(won,40);assert.ok(games.every(s=>s.campaign.ringLoss===0));
    if(route==='core') assert.equal(breaks,40);
    else { assert.equal(gaps,40);assert.ok(games.every(s=>!s.launches)); }
  }
  for(const [route,shot] of [['column','rail'],['bank','bounce']]) {
    const games=Array.from({length:40},(_,seed)=>simulate(0,route,seed,shot,24,{levelId:'n02-b'}));
    const count=key=>games.filter(s=>s.campaign[key]>0).length;
    const won=games.filter(s=>s.result==='victory').length;
    console.log({route,shot,won,through:count('through'),returns:count('returns'),flooded:count('surgeLoss')});
    assert.equal(won,40);assert.equal(count('surgeLoss'),0);assert.ok(games.every(s=>!s.launches));
    assert.equal(count('through'),route==='column'?40:0);
    assert.equal(count('returns'),route==='bank'?40:0);
  }
  for(const [route,shot,key] of [['align','rail','hubPierces'],['freeze','bounce','frozenBursts']]) {
    const games=Array.from({length:40},(_,seed)=>simulate(0,route,seed,shot,24,{levelId:'n03-b'}));
    const count=key=>games.filter(s=>s.campaign[key]>0).length;
    console.log({route,shot,won:games.filter(s=>s.result==='victory').length,through:count('hubPierces'),frozen:count('frozenBursts'),interrupted:count('interrupted')});
    assert.ok(games.every(s=>s.result==='victory' && !s.launches && s.campaign.interrupted===1));
    assert.equal(count(key),40,route);
  }
  for(const [route,shot,key] of [['vent','rail','vents'],['parry','fan','parries']]) {
    const games=Array.from({length:40},(_,seed)=>simulate(0,route,seed,shot,24,{levelId:'n04-b'}));
    for(const s of games) {
      assert.equal(s.result,'victory');assert.equal(s.launches+s.dashes,0);
      assert.ok(s.campaign[key]>0,`${route} ${s.rt.seed}`);
      assert.equal(s.campaign[route==='vent'?'parries':'vents'],0);
      assert.equal(s.campaign.cannonLoss,0);
    }
    console.log(`24 ${route}: 40/40 counters and wins; no cannon damage`);
  }
  const tempo=[0,1,2].map(beatRank=>{
    const games=Array.from({length:40},(_,seed)=>simulate(0,'alternate',seed,'bounce',24,{levelId:'n04-b',practice:'grown',beatRank}));
    for(const s of games) {
      assert.ok(s.result==='victory' && s.protocolCasts && s.campaign.overloads && !s.campaign.beatLoan,`tempo ${s.rt.seed}`);
      assert.equal(s.campaign.refunded,s.campaign.beatUses*[0,5,9][beatRank]);
    }
    return games.reduce((n,s)=>n+s.campaign.refunded,0);
  });
  assert.ok(!tempo[0] && tempo[1]>0 && tempo[2]>tempo[1]);console.log('24 beat refund totals:',tempo);
  const sight=[0,1,2].map(sightRank=>{
    const games=Array.from({length:40},(_,seed)=>simulate(0,'alternate',seed,'bounce',48,{levelId:'n05-r3',practice:'grown',sightRank}));
    for(const {result,campaign:c} of games) {
      assert.equal(result,'victory');assert.ok(c.echoes && c.corrected && !c.sightLoan);
      assert.equal(c.sightUses,sightRank?c.level.victory.waves:0);
    }
    const total=key=>games.reduce((n,s)=>n+s.campaign[key],0);
    console.log(`27 sight ${sightRank}: ${total('echoes')} echoes, ${total('misfires')} mistakes, ${total('corrected')} corrected volleys`);
    return total('misfires');
  });
  assert.ok(sight[0]>sight[1] && sight[1]>sight[2],'longer sight should prevent more false hits');
  for(const [route,shot] of [['reveal','bounce'],['prune','rail']]) {
    for(let seed=0;seed<40;seed++) {
      const s=simulate(0,route,seed,shot,24,{levelId:'n05-b'}),c=s.campaign;
      assert.equal(s.result,'victory');assert.equal(s.launches+s.dashes,0);
      assert.equal(c.exposed,c.blooms+c.roots);
      if(route==='prune') assert.ok(c.blooms && !c.roots && c.ignored && !c.fooled,`prune ${seed}`);
      else assert.ok(c.roots && !c.blooms,`reveal ${seed}`);
    }
    console.log(`30 ${route}: 40/40 counters and wins`);
  }
  for(const [route,shot] of [['thread','rail'],['ward','bounce']]) {
    for(let seed=0;seed<40;seed++) {
      const s=simulate(0,route,seed,shot,24,{levelId:'n06-b'}),c=s.campaign;
      assert.equal(s.result,'victory');assert.equal(s.launches+s.dashes+c.ringLoss,0);
      assert.ok(c.doubles && c.outages && (route==='ward'?c.coldBlocks:c.focusGaps && !c.coldBlocks),`${route} ${seed}`);
    }
    console.log(`36 ${route}: 40/40 counters and wins; zero ring damage`);
  }
  const slip=[0,1,2].map(slipRank=>{
    const games=Array.from({length:40},(_,seed)=>simulate(0,'ward',seed,'bounce',24,{levelId:'n06-r3',practice:'grown',slipRank}));
    for(const {result,campaign:c} of games) {
      assert.equal(result,'victory');assert.equal(c.slipUses,slipRank?3:0);assert.ok(c.outages && !c.slipLoan);
    }
    const sum=k=>games.reduce((n,s)=>n+s.campaign[k],0);
    console.log(`33 slip ${slipRank}: ${sum('shots')} volleys, ${sum('slipShots')} in slip`);
    return sum('shots');
  });
  assert.ok(slip[2]>slip[1] && slip[1]>slip[0],'slip must produce extra real volleys');
  for(const [route,shot] of [['dock','rail'],['brace','bounce']]) {
    for(let seed=0;seed<40;seed++) {
      const s=simulate(0,route,seed,shot,24,{levelId:'n07-b'}),c=s.campaign;
      assert.equal(s.result,'victory');assert.equal(c.crashLoss,0,`${route} ${seed}`);
      assert.ok(c.feints && c.outages && (route==='brace'?c.ripostes:c.landings && !c.braces),`${route} ${seed}`);
    }
    console.log(`42 ${route}: 40/40 counters and wins; zero crash damage`);
  }
  const locks=[0,1,2].map(waitRank=>{
    const games=Array.from({length:40},(_,seed)=>simulate(0,'brace',seed,'bounce',48,{levelId:'n07-r3',practice:'grown',waitRank}));
    for(const {result,campaign:c} of games) {
      assert.equal(result,'victory');assert.ok(c.firstHits.length && c.waitHits<=c.waitShots && !c.waitLoan);
      assert.ok(c.waitUses<=3 && c.waitShots<=c.waitUses*(waitRank===2?3:1));
    }
    const contacts=games.reduce((n,s)=>n+s.campaign.waitHits,0);
    console.log(`39 wait ${waitRank}: ${contacts} tracking hits, first hit total ${games.reduce((n,s)=>n+s.campaign.firstHits[0],0)} frames`);
    return contacts;
  });
  assert.ok(locks[2]>locks[1] && locks[1]>locks[0]);
  const repairs=[0,1,2].map(clearRank=>{
    const games=Array.from({length:40},(_,seed)=>simulate(0,'aim',seed,'bounce',48,{levelId:'n08-r3',practice:'grown',clearRank}));
    for(const {result,campaign:c} of games) {
      assert.equal(result,'victory');assert.ok(c.clears && c.bursts && !c.clearLoan);
      assert.ok(c.clearUses<=3*clearRank && c.repaired<=4*c.clearUses);
    }
    const total=games.reduce((n,s)=>n+s.campaign.repaired,0);
    console.log(`45 clear ${clearRank}: ${total} HP actually restored`);
    return total;
  });
  assert.ok(!repairs[0] && repairs[2]>repairs[1] && repairs[1]>0);
  for(const [route,shot] of [['purge','rail'],['aisle','bounce']]) {
    for(let seed=0;seed<40;seed++) {
      const s=simulate(0,route,seed,shot,24,{levelId:'n08-b'}),c=s.campaign;
      assert.equal(s.result,'victory');assert.equal(s.dashes+s.launches+c.pressLoss,0,`${route} ${seed}`);
      assert.ok(route==='purge'?c.breaches && c.focusHits && !c.coldHits:c.coldHits && !c.breaches,`${route} ${seed}`);
    }
    console.log(`48 ${route}: 40/40 counters and wins; zero press damage`);
  }
  const extra=[0,1,2].map(shiftRank=>{
    const games=Array.from({length:40},(_,seed)=>simulate(0,'alternate',seed,'bounce',48,{levelId:'n09-r3',practice:'grown',shiftRank}));
    for(const {result,campaign:c} of games) {
      assert.equal(result,'victory');assert.ok(!c.shiftLoan && c.shiftDamage<=14*c.shiftUses);
    }
    const total=games.reduce((n,s)=>n+s.campaign.shiftDamage,0);
    console.log(`51 shift ${shiftRank}: ${Math.round(total)} actual bonus damage`);
    return total;
  });
  assert.ok(!extra[0] && extra[2]>extra[1] && extra[1]>0);
  for(const [route,shot] of [['rotate','rail'],['unmask','bounce']]) {
    for(let seed=0;seed<40;seed++) {
      const s=simulate(0,route,seed,shot,24,{levelId:'n09-b'}),c=s.campaign;
      assert.equal(s.result,'victory');assert.equal(s.dashes+s.launches+c.verdictLoss,0,`${route} ${seed}`);
      assert.ok(route==='rotate'?c.rotations && !c.unmasked:c.unmasked && c.exploits,`${route} ${seed}`);
    }
    console.log(`54 ${route}: 40/40 counters and wins; zero verdict damage`);
  }
  const relay=[0,1,2].map(relayRank=>{
    const games=Array.from({length:40},(_,seed)=>simulate(0,'alternate',seed,'bounce',48,{levelId:'n10-r3',practice:'grown',relayRank}));
    for(const {result,campaign:c} of games) {
      assert.equal(result,'victory');assert.ok(!c.relayLoan);
      const [forward,back]=c.relayUses;
      assert.ok(forward<=(relayRank?3:0) && back<=(relayRank===2?3:0));
      assert.ok(c.relaySaved<=forward+back);
    }
    const total=games.reduce((n,s)=>n+s.campaign.relaySaved,0);
    console.log(`57 relay ${relayRank}: ${total.toFixed(2)} actual cooldown seconds saved`);
    return total;
  });
  assert.ok(!relay[0] && relay[2]>relay[1] && relay[1]>0);
  for(const [route,shot] of [['cadence','rail'],['terminus','bounce']]) {
    for(let seed=0;seed<40;seed++) {
      const s=simulate(0,route,seed,shot,24,{levelId:'n10-b'}),c=s.campaign;
      assert.equal(s.result,'victory');assert.equal(s.dashes+c.pulseLoss,0,`${route} ${seed}`);
      assert.ok(c.chainBreaks && c.openHits && c.switchedHits,`${route} ${seed}: all three openings`);
      if(route==='cadence') assert.ok(c.pierces && !s.launches && !c.lastTrains);
      else assert.ok(!c.pierces && s.launches===2 && c.sweeps===2 && c.lastTrains===1);
    }
    console.log(`60 ${route}: 40/40 counters and wins; zero pulse damage`);
  }
  for(const row of rows.filter(r=>r.route==='evade')) {
    const control=rows.find(r=>r.line===row.line && r.shot===row.shot && r.seconds===row.seconds && r.route==='dispatch');
    assert.ok(row.casts+row.crew>0);
    assert.ok(row.perfect>0 && row.lockLoss<control.lockLoss,`${row.line} / ${row.shot}: evasive play should reduce lock damage`);
  }
  const final=rows.filter(r=>r.line===LINES.at(-1).name);
  assert.ok(rows.find(r=>r.line===LINES[1].name && r.route==='idle').won<10,'the bridge requires steering');
  for(const row of final.filter(r=>['sweep','idle'].includes(r.route))) {
    assert.ok(row.won<10,`${row.route} / ${row.shot} trivializes the final gate`);
  }
  assert.ok(final.filter(r=>['switchRail','parryBounce','closeFan'].includes(r.route) && r.won>=20).length>=2,
    'need two viable zero-upgrade paths');
  for(const row of rows.filter(r=>r.route==='aim')) {
    const paired=rows.find(r=>r.line===row.line && r.shot===row.shot && r.seconds===row.seconds && r.route==='defend');
    const dispatch=rows.find(r=>r.line===row.line && r.shot===row.shot && r.seconds===row.seconds && r.route==='dispatch');
    assert.ok(row.casts+row.crew>0);
    assert.equal(row.launches,0);
    assert.ok(dispatch.casts+dispatch.crew>0);
    assert.ok(dispatch.trainKills>0);
    // Automatic defense may save a run. Track the manual train's benefit
    // through both prevented leaks and surviving health, not a death quota.
    const last=row.line===LINES.at(-1).name;
    assert.ok(paired.won>=(last?28:35),`${row.line} / ${row.shot}: too little reaction time at ${row.seconds}s`);
    if(row.line===LINES[1].name) assert.ok(paired.totalLeaks<row.totalLeaks,'reading the shield should reduce bridge leaks');
    if(last) assert.ok(dispatch.hp>row.hp && dispatch.totalLeaks<row.totalLeaks,`${row.shot}: trains should help`);
  }
  console.log(`PASS: 3,120 trial runs, ${campaign.length*120} campaign runs, 40 alternate, 1,440 mud, 240 corrosion, 120 tempo, 120 sight, 120 slip, 120 wait, 120 clear, 120 shift, 120 relay and 960 boss counter runs`);
}

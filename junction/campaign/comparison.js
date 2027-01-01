// A detached snapshot, only for consecutive practice runs. No profile fields
// or references to the battlefield survive the trip back to the station.
export function practiceReport(s) {
  const c=s.campaign;
  if(!c?.practice || !s.result) return null;
  const won=s.result==='victory';
  const report={
    levelId:c.id,seed:s.rt.seed,mode:c.practice,won,
    average:won?c.enemyFrames/60/c.total:null,
    effective:c.hits-c.absorbed,starKills:c.starKills,
    leaks:s.leaks,hp:s.rt.hp,seconds:s.rt.time
  };
  if(c.consensus || c.relayStamp) {
    report.core={saved:+c.relaySaved.toFixed(2)};
    if(c.consensus) Object.assign(report.core,{batteries:c.batteries,locks:c.locks,loss:c.isolationLoss+c.pulseLoss});
    if(c.finale) Object.assign(report.core,{open:c.openHits,switches:c.switchedHits,trains:c.lastTrains});
  }
  if(c.ring) {
    report.ring={resists:c.resists,breaks:c.breaksMade,misfires:c.misfires,shiftDamage:Math.round(c.shiftDamage),loss:c.copyLoss+c.verdictLoss};
    if(c.judge) Object.assign(report.ring,{rotations:c.rotations,unmasked:c.unmasked});
  }
  if(c.vault) {
    report.vault={peak:c.peakBlocks,clears:c.clears,energy:Math.round(c.clearEnergy),repaired:c.repaired,loss:c.pressLoss};
    if(c.curator) Object.assign(report.vault,{breaches:c.breaches,focus:c.focusHits,cold:c.coldHits});
  }
  if(c.reef) {
    report.reef={outages:c.outages,tracked:c.waitShots,contacts:c.waitHits,first:c.firstHits[0]??null};
    if(c.latency) Object.assign(report.reef,{peak:c.peakDebt,delivered:c.delivered});
    if(c.lord) Object.assign(report.reef,{landings:c.landings,ripostes:c.ripostes,loss:c.crashLoss});
  }
  if(c.lab) {
    report.lab={passed:c.passed,blocked:c.ringBlocks,uses:c.slipUses,shots:c.shots,boosted:c.slipShots,loss:c.ringLoss};
    if(c.keeper) Object.assign(report.lab,{gaps:c.focusGaps,cold:c.coldBlocks});
  }
  if(c.garden) {
    report.garden={misfires:c.misfires,corrected:c.corrected,sight:c.sightUses};
    if(c.mirage) Object.assign(report.garden,{fooled:c.fooled,ignored:c.ignored});
    if(c.id==='n05-r2' || c.id==='n05-r4') report.garden.caught=c.caught;
    if(c.gardener) Object.assign(report.garden,{roots:c.roots,blooms:c.blooms});
    if(!c.ambush && !c.index) report.garden.pollenLoss=c.pollenLoss;
  }
  if(c.quota || c.id==='n10-r3') {
    report.tempo={extraCost:c.extraCost,refunded:c.refunded,overloads:c.overloads,arcLoss:c.arcLoss};
    if(c.service) report.tempo.emptyBursts=c.emptyBursts;
    if(c.spire) Object.assign(report.tempo,{vents:c.vents,parries:c.parries,cannonLoss:c.cannonLoss});
  }
  if(c.links) {
    const shield={rank:c.cutMaster?2:c.cutter?1:0,cuts:c.cuts,seconds:c.cutFrames/60};
    if(c.retry) {
      shield.alternations=c.alternations;
      shield.swapsStopped=c.swapsStopped;
    } else shield.sideCuts=c.sideCuts;
    if(c.noise) {
      shield.returns=c.returns;
      shield.repairs=c.repairs;
    }
    if(c.dispatcher) Object.assign(shield,{longestBare:c.longestBare/60,disarmed:c.disarmed,reroutes:c.reroutes});
    if(c.hub) Object.assign(shield,{hubPierces:c.hubPierces,frozenBursts:c.frozenBursts,interrupted:c.interrupted,reconnects:c.reconnects});
    report.shield=shield;
  }
  return report;
}

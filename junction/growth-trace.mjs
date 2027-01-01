import { aimTarget } from './battle.js';

// Node-only observer for the pin and sac stops. Read the counters before
// refitting, since choosing a card may immediately advance the wave.
export function traceWave(s) {
  const c=s.campaign, start={frames:c.enemyFrames,returns:c.returns,kills:c.returnKills,slow:c.slowFrames,leaks:s.leaks};
  const pins=new Map(), trains=new Set(), blind=[], entries=[];
  let wet=false,scan=0;
  function watchPins() {
    for(const e of s.enemies) if(e.pin && !pins.has(e)) pins.set(e,s.waveFrame);
  }
  watchPins();
  let pinFrames=0,returns=0;
  return {
    sample() {
      if(s.scan) scan++;
      if(c.pins) {
        watchPins();
        for(const t of s.trains) if(t.rescue) trains.add(t);
        for(const [pin,frame] of pins) if(!pin.pin || pin.hp<=0) {
          if(pin.pin) { pinFrames+=s.waveFrame-frame;returns++; }
          pins.delete(pin);
        }
      }
      if(c.inMud && !wet) entries.push(blind.length);
      wet=c.inMud;
      // Post-step reticle availability, not an estimate of shots fired.
      blind.push(Number(s.enemies.some(e=>e.hp>0 && !e.fake && !e.buried) && !aimTarget(s)));
    },
    summary() {
      // Each entry gets its own pair of 48-frame windows, clipped to this
      // wave. A rapid re-entry can share samples with the previous window.
      const count=(from,to)=>blind.slice(Math.max(0,from),to).reduce((a,b)=>a+b,0);
      return {
        frames:c.enemyFrames-start.frames,enemies:s.plan.length,leaks:s.leaks-start.leaks,scan,
        returns:c.returns-start.returns,pinFrames,timed:returns,connected:[...trains].filter(t=>t.connected).length,
        kills:c.returnKills-start.kills,blind:count(0,blind.length),slow:c.slowFrames-start.slow,entries:entries.length,
        before:entries.reduce((n,i)=>n+count(i-48,i),0),after:entries.reduce((n,i)=>n+count(i,i+48),0)
      };
    }
  };
}

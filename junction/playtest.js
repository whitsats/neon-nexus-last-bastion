import { defaults } from './kit.js';
import { STAGES, reward, equipStamp } from './campaign/progression.js';

// Build a new, independent ticket, not an overlay on the player's progress.
// Only the two gate presets start with boots in place of the first stamp.
export function checkpoint(count) {
  if(!Number.isInteger(count) || count<0 || count>12) throw new RangeError('Unknown playtest checkpoint');
  const p=defaults(), c=p.campaign;
  for(const {id} of STAGES.slice(0,count)) {
    c.cleared.push(id);
    c.seeds[id]=42;
    p.parts+=reward(id);
  }
  c.selected=STAGES[Math.min(count,11)].id;
  if(count>=2) equipStamp(c,count>=11?'boots':'afterglow');
  return p;
}

// A run is time-limited. Keep the raw samples until the pause/result sheet,
// not a moving average that would hide an early stall. No per-frame sorting.
export function frameMeter() {
  const intervals=[], costs=[];
  const p95=values=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
  let slow=0;
  return {
    add(previous,now,work) {
      if(previous===undefined || now<=previous) return;
      const interval=now-previous;
      intervals.push(interval);costs.push(work);
      if(interval>50) slow++;
    },
    summary() {
      const count=intervals.length;
      return count?{count,interval:p95(intervals),work:p95(costs),slow}:null;
    }
  };
}

// A rotation or a resizing address bar can change the viewport between RAFs.
// Keep the first frame as a baseline only, even when returning to a known size.
export function viewportMeter() {
  const views=new Map();
  let current;
  return {
    add(previous,now,work,width,height) {
      if(current?.width!==width || current.height!==height) {
        const key=`${width}x${height}`;
        if(!views.has(key)) views.set(key,{width,height,meter:frameMeter()});
        current=views.get(key);
        return;
      }
      current.meter.add(previous,now,work);
    },
    summary() {
      const rows=[];
      for(const {width,height,meter} of views.values()) {
        const sample=meter.summary();
        if(sample) rows.push({width,height,...sample});
      }
      return rows;
    }
  };
}

import assert from 'node:assert/strict';
import { checkpoint, frameMeter, viewportMeter } from './playtest.js';
import { defaults } from './kit.js';
import { start } from './battle.js';
import { validCampaign, canPlay } from './campaign/progression.js';

assert.deepEqual(checkpoint(0),defaults());
for(const [count,parts,selected,stamp] of [[10,28,'n02-e','afterglow'],[11,31,'n02-b','boots'],[12,36,'n02-b','boots']]) {
  const p=checkpoint(count), c=p.campaign;
  assert.ok(validCampaign(c));
  assert.equal(p.parts,parts);
  assert.equal(c.cleared.length,count);
  assert.equal(c.selected,selected);
  assert.deepEqual(c.equipped,[stamp]);
  assert.deepEqual(c.mastered,[]);
  assert.equal(Object.keys(c.seeds).length,count);
  assert.equal(canPlay(c.cleared,'n03-r1'),count===12);
  assert.equal(canPlay(c.cleared,'n03-r2'),false);
  const run=start(p,42,{levelId:selected});
  assert.equal(run.campaign.bootLoan,count===11);
  assert.equal(run.rt.maxHp,count===12?126:123);
  p.parts=0;c.equipped.length=0;
  assert.equal(checkpoint(count).parts,parts);
  assert.deepEqual(checkpoint(count).campaign.equipped,[stamp]);
}
assert.throws(()=>checkpoint(-1),RangeError);
assert.throws(()=>checkpoint(13),RangeError);

const meter=frameMeter();
assert.equal(meter.summary(),null);
// First frame of a new segment (e.g. pause/resume) has no elapsed pair.
meter.add(undefined,10000,101);
for(let i=1;i<=18;i++) meter.add(0,16,i/2);
meter.add(0,50,10);meter.add(0,350,62);
assert.deepEqual(meter.summary(),{count:20,interval:50,work:10,slow:1});
assert.deepEqual(meter.summary(),{count:20,interval:50,work:10,slow:1});
assert.equal(frameMeter().summary(),null,'each departure owns its samples');

const views=viewportMeter();
const portrait=[390,844],landscape=[844,390];
views.add(undefined,0,100,...portrait);
assert.deepEqual(views.summary(),[],'no continuous frames yet');
views.add(0,16,2,...portrait);
const snapshot=views.summary();
assert.deepEqual(snapshot,[{width:390,height:844,count:1,interval:16,work:2,slow:0}]);
views.add(16,116,100,...landscape); // orientation changed before its DOM event
views.add(116,177,6,...landscape);
views.add(undefined,10000,100,...landscape); // pause/resume at the same size
views.add(10000,10050,4,...landscape);
views.add(10050,10350,100,844,360); // browser chrome changed height only
views.add(10350,10370,1,844,360);
views.add(undefined,11000,100,...portrait);
views.add(11000,11018,3,...portrait);
views.add(11018,11118,100,320,480); // one isolated frame isn't a sample
assert.deepEqual(views.summary(),[
  {width:390,height:844,count:2,interval:18,work:3,slow:0},
  {width:844,height:390,count:2,interval:61,work:6,slow:1},
  {width:844,height:360,count:1,interval:20,work:1,slow:0}
]);
assert.equal(snapshot[0].count,1,'previous pause snapshot is not a live counter');
assert.deepEqual(viewportMeter().summary(),[],'new departures never reuse views');
console.log('PASS: isolated playtest tickets, boot loan, legal two-chapter progress, per-viewport P95 and segment boundaries');

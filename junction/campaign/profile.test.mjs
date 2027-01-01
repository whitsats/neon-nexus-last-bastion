import assert from 'node:assert/strict';
import { defaults, load, save, buyTalent, settle } from '../kit.js';
import { refine, canRefine, canPlay, equipStamp, ownsStamp, project } from './progression.js';

const legacy='dawn.junction.v1', key='dawn.junction.v3';
const mem=new Map();
const store={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
for(const version of [1,2]) {
  mem.clear();
  const old={version,unlocked:2,line:1,crew:0,shot:'fan',skills:['frost','guard'],parts:8,owned:['fuse'],cleared:[0,1]};
  if(version===2) old.talents={0:['echo-delay']};
  mem.set(legacy,JSON.stringify(old));
  const p=load(store);
  assert.deepEqual(p,{...defaults(),...old,version:3,talents:old.talents??{}});
  assert.ok(save(store,p));
  assert.deepEqual(load(store),p);
  assert.equal(mem.get(legacy),JSON.stringify(old));
}
const run=(id,result='victory',practice=null,wave=3)=>({rt:{mode:'RUN_OVER',wave,seed:42},campaign:{id,practice},result});
const p=defaults();
assert.equal(settle(p,run('n01-r2')),null);
const first=run('n01-r1');
assert.equal(settle(p,first).earned,4);
assert.equal(settle(p,first),null);
assert.equal(p.parts,4);
assert.ok(buyTalent(p,1,'deep-scan'));
assert.equal(settle(p,run('n01-r2')).earned,2);
assert.deepEqual(p.campaign.equipped,['afterglow']);
assert.deepEqual(p.campaign.cleared,['n01-r1','n01-r2']);
assert.deepEqual(p.cleared,[]);
assert.equal(p.unlocked,0);
assert.equal(p.campaign.selected,'n01-r3');
assert.equal(settle(p,run('n01-r4')),null);
const old=structuredClone(p);
old.campaign.selected='n01-r2'; delete old.secondary;
mem.set(key,JSON.stringify(old));
const later=load(store);
assert.ok(canPlay(later.campaign.cleared,'n01-r3'));
assert.equal(later.campaign.selected,'n01-r2');
later.parts=10;
assert.ok(!refine(later));
for(const id of ['n01-r3','n01-r4']) {
  const stage=run(id);
  assert.deepEqual(settle(later,stage),{earned:2,first:true});
  assert.equal(settle(later,stage),null);
  const practice=run(id,'victory','grown'); practice.rt.seed=99;
  const snap=structuredClone(later);
  assert.equal(settle(later,practice).earned,0); assert.deepEqual(later,snap);
}
assert.equal(later.parts,14); assert.equal(later.campaign.selected,'n01-e');
later.campaign.selected='n01-r4'; // pre-finale v3 save
assert.ok(save(store,later)); assert.ok(canPlay(load(store).campaign.cleared,'n01-e'));
assert.equal(settle(later,run('n01-b')),null);
assert.ok(!refine({...later,parts:9}));
assert.ok(refine(later)); assert.equal(later.parts,4);
assert.ok(!refine({...later,parts:20}));
assert.ok(save(store,later)); assert.deepEqual(load(store),later);
const chapter=defaults();
for(const id of ['n01-r1','n01-r2','n01-r3','n01-r4','n01-e','n01-b']) {
  const receipt=run(id,'victory',null,id.endsWith('-b')||id.endsWith('-e')?4:3);
  assert.equal(chapter.campaign.selected,id);
  assert.ok(settle(chapter,receipt).first);assert.equal(settle(chapter,receipt),null);
}
assert.equal(chapter.parts,18); assert.deepEqual(chapter.campaign.mastered,[]);
assert.equal(chapter.campaign.selected,'n02-r1');
chapter.campaign.selected='n01-b'; // v3 before 07 was playable
assert.ok(save(store,chapter));
assert.deepEqual(load(store),chapter);
const marsh=load(store),c=marsh.campaign;
assert.ok(canPlay(c.cleared,'n02-r1'));
assert.equal(settle(marsh,run('n02-r2')),null);
assert.equal(settle(marsh,run('n02-r1')).earned,4);
assert.deepEqual(project(c.cleared),{next:'n02-r2',stars:2,hp:123,slots:1});
assert.equal(c.selected,'n02-r2');assert.ok(!equipStamp(c,'boots'));
const empty=structuredClone(marsh);assert.ok(equipStamp(empty.campaign,null));
const eighth=run('n02-r2');assert.equal(settle(marsh,eighth).earned,2);
assert.equal(settle(marsh,eighth),null);assert.equal(settle(marsh,run('n02-r4')),null);
assert.equal(marsh.parts,24);assert.equal(c.selected,'n02-r3');
assert.ok(!refine(marsh,'boots'));assert.equal(marsh.parts,24);
assert.ok(!refine(marsh,'constructor'));assert.equal(marsh.parts,24);
// An eight-stop save keeps its original selection, but can play 09 immediately.
c.selected='n02-r2';assert.ok(save(store,marsh));
const wet=load(store);assert.deepEqual(wet,marsh);
assert.ok(canPlay(wet.campaign.cleared,'n02-r3'));
for(const id of ['n02-r3','n02-r4']) {
  assert.ok(!refine(wet,'boots'));
  const receipt=run(id);assert.deepEqual(settle(wet,receipt),{earned:2,first:true});
  assert.equal(settle(wet,receipt),null);assert.equal(wet.campaign.selected,id==='n02-r3'?'n02-r4':'n02-e');
  const snap=structuredClone(wet),practice=run(id,'victory','grown');practice.rt.seed=123;
  assert.equal(settle(wet,practice).earned,0);assert.deepEqual(wet,snap);
}
assert.equal(wet.parts,28);assert.equal(settle(wet,run('n02-b')),null);
assert.deepEqual(project(wet.campaign.cleared),{next:'n02-e',stars:2,hp:123,slots:1});
wet.campaign.selected='n02-r4';assert.ok(save(store,wet));
const full=load(store),book=full.campaign;
assert.deepEqual(full,wet);assert.ok(canPlay(book.cleared,'n02-e'));
assert.ok(equipStamp(book,'boots'));assert.deepEqual(book.equipped,['boots']);
assert.equal(settle(full,run('n02-e')).earned,3);assert.equal(book.selected,'n02-b');
assert.equal(project(book.cleared).slots,1);
const final=run('n02-b','victory',null,4);
assert.deepEqual(settle(full,final),{earned:5,first:true});assert.equal(settle(full,final),null);
assert.equal(full.parts,36);assert.equal(book.selected,'n03-r1');assert.deepEqual(book.equipped,['boots']);
assert.deepEqual(project(book.cleared),{next:'n03-r1',stars:2,hp:126,slots:2});
book.selected='n02-b'; // Old two-chapter v3 save: don't move the selected stop on load.
assert.ok(save(store,full));
const harbor=load(store),dock=harbor.campaign;
assert.deepEqual(harbor,full);assert.ok(canPlay(dock.cleared,'n03-r1'));
assert.equal(settle(harbor,run('n03-r2')),null);
const thirteen=run('n03-r1');
assert.deepEqual(settle(harbor,thirteen),{earned:4,first:true});assert.equal(settle(harbor,thirteen),null);
assert.equal(harbor.parts,40);assert.equal(dock.selected,'n03-r2');
assert.deepEqual(project(dock.cleared),{next:'n03-r2',stars:3,hp:126,slots:2});
assert.ok(!ownsStamp(dock,'cutter'));assert.ok(!equipStamp(dock,'cutter',0));
const spare=structuredClone(harbor);
assert.ok(settle(spare,run('n03-r2')).first);
assert.deepEqual(spare.campaign.equipped,['boots','cutter']);
assert.ok(equipStamp(dock,'afterglow'));
const fourteen=run('n03-r2');
assert.deepEqual(settle(harbor,fourteen),{earned:2,first:true});assert.equal(settle(harbor,fourteen),null);
assert.equal(harbor.parts,42);assert.equal(dock.selected,'n03-r3');
assert.deepEqual(project(dock.cleared),{next:'n03-r3',stars:3,hp:126,slots:2});
assert.equal(settle(harbor,run('n03-r4')),null);
// Preserve an existing fourteen-stop ticket. A newly opened stop is not a reason to move it.
dock.selected='n03-r2';assert.ok(save(store,harbor));
const port=load(store),log=port.campaign;assert.deepEqual(port,harbor);
assert.ok(canPlay(log.cleared,'n03-r3'));assert.ok(equipStamp(log,'cutter',1));
for(const id of ['n03-r3','n03-r4']) {
  assert.ok(!refine(port,'cutter'));
  const stage=run(id);assert.deepEqual(settle(port,stage),{earned:2,first:true});
  assert.equal(settle(port,stage),null);assert.equal(log.selected,id==='n03-r3'?'n03-r4':'n03-e');
  assert.equal(port.parts,id==='n03-r3'?44:46);
  const copy=structuredClone(port);assert.equal(settle(port,run(id,'victory','grown')).earned,0);assert.deepEqual(port,copy);
}
assert.deepEqual(project(log.cleared),{next:'n03-e',stars:3,hp:126,slots:2});
log.selected='n03-r4';assert.ok(save(store,port));
const finale=load(store),route=finale.campaign;
assert.deepEqual(finale,port);assert.ok(canPlay(route.cleared,'n03-e'));
assert.equal(settle(finale,run('n03-b')),null);
for(const [id,earned,balance] of [['n03-e',3,49],['n03-b',5,54]]) {
  const stage=run(id,'victory',null,4);
  assert.deepEqual(settle(finale,stage),{earned,first:true});assert.equal(settle(finale,stage),null);
  assert.equal(finale.parts,balance);assert.equal(route.selected,id==='n03-e'?'n03-b':'n04-r1');
  assert.deepEqual(route.equipped,['boots','cutter']);assert.deepEqual(route.mastered,[]);
  assert.ok(save(store,finale));assert.deepEqual(load(store),finale);
}
assert.deepEqual(project(route.cleared),{next:'n04-r1',stars:3,hp:129,slots:2});
assert.equal(settle(finale,run('n04-r2')),null);
route.selected='n03-b';assert.ok(save(store,finale));
const spire=load(store),lift=spire.campaign;
assert.deepEqual(spire,finale);assert.ok(canPlay(lift.cleared,'n04-r1'));
for(const [stage,parts] of [['r1',58],['r2',60],['r3',62],['r4',64],['e',67],['b',72]]) {
  const receipt=run('n04-'+stage);
  assert.ok(settle(spire,receipt).first);assert.equal(settle(spire,receipt),null);
  assert.equal(spire.parts,parts);assert.deepEqual(lift.equipped,['boots','cutter']);
  assert.equal(ownsStamp(lift,'beat'),parts>=60);assert.equal(canRefine(lift,'beat'),parts>=64);
  assert.ok(save(store,spire));assert.deepEqual(load(store),spire);
}
assert.deepEqual(project(lift.cleared),{next:'n05-r1',stars:4,hp:132,slots:2});
const garden=structuredClone(spire),glass=garden.campaign;
glass.selected='n04-b';assert.ok(save(store,garden));assert.deepEqual(load(store),garden);
for(const [stage,parts] of [['r1',76],['r2',78],['r3',80],['r4',82],['e',85],['b',90]]) {
  const round=run('n05-'+stage);
  assert.ok(settle(garden,round).first);assert.equal(settle(garden,round),null);
  assert.equal(garden.parts,parts);assert.deepEqual(glass.equipped,['boots','cutter']);
  assert.equal(ownsStamp(glass,'sight'),parts>=78);assert.equal(canRefine(glass,'sight'),parts>=82);
  assert.ok(save(store,garden));assert.deepEqual(load(store),garden);
}
assert.deepEqual(project(glass.cleared),{next:'n06-r1',stars:5,hp:135,slots:2});
const lab=structuredClone(garden),bench=lab.campaign;
bench.selected='n05-b';assert.ok(save(store,lab));assert.deepEqual(load(store),lab);
for(const [stage,parts] of [['r1',94],['r2',96],['r3',98],['r4',100],['e',103],['b',108]]) {
  const round=run('n06-'+stage);
  assert.ok(settle(lab,round).first);assert.equal(settle(lab,round),null);
  assert.equal(lab.parts,parts);assert.deepEqual(bench.equipped,['boots','cutter']);
  assert.equal(ownsStamp(bench,'slip'),parts>=96);assert.equal(canRefine(bench,'slip'),parts>=100);
  assert.ok(save(store,lab));assert.deepEqual(load(store),lab);
}
assert.deepEqual(project(bench.cleared),{next:'n07-r1',stars:6,hp:138,slots:2});
const reef=structuredClone(lab),pier=reef.campaign;
pier.selected='n06-b';assert.ok(save(store,reef));assert.deepEqual(load(store),reef);
for(const [stage,parts] of [['r1',112],['r2',114],['r3',116],['r4',118],['e',121],['b',126]]) {
  const round=run('n07-'+stage);
  assert.ok(settle(reef,round).first);assert.equal(settle(reef,round),null);
  assert.equal(reef.parts,parts);assert.deepEqual(pier.equipped,['boots','cutter']);
  assert.equal(ownsStamp(pier,'wait'),parts>=114);assert.equal(canRefine(pier,'wait'),parts>=118);
  assert.ok(save(store,reef));assert.deepEqual(load(store),reef);
}
assert.deepEqual(project(pier.cleared),{next:'n08-r1',stars:7,hp:141,slots:2});
assert.ok(equipStamp(pier,'wait',1));assert.ok(refine(reef,'wait'));assert.ok(!refine(reef,'wait'));
assert.equal(reef.parts,116);assert.ok(save(store,reef));assert.deepEqual(load(store),reef);
assert.ok(equipStamp(bench,'slip',0));assert.ok(refine(lab,'slip'));assert.ok(!refine(lab,'slip'));
assert.equal(lab.parts,98);assert.ok(save(store,lab));assert.deepEqual(load(store),lab);
assert.ok(equipStamp(glass,'sight',1));assert.ok(refine(garden,'sight'));assert.ok(!refine(garden,'sight'));
assert.equal(garden.parts,80);assert.ok(save(store,garden));assert.deepEqual(load(store),garden);
assert.ok(equipStamp(lift,'beat',0));assert.ok(refine(spire,'beat'));assert.ok(!refine(spire,'beat'));
assert.equal(spire.parts,62);assert.ok(save(store,spire));assert.deepEqual(load(store),spire);
assert.ok(canRefine(log,'cutter'));assert.ok(!refine({...port,parts:9},'cutter'));
assert.ok(refine(port,'cutter'));assert.ok(!refine(port,'cutter'));assert.equal(port.parts,36);
assert.ok(equipStamp(log,'afterglow',1));assert.ok(save(store,port));assert.deepEqual(load(store),port);
assert.deepEqual(log.mastered,['cutter']);
assert.ok(ownsStamp(dock,'cutter'));assert.ok(!canRefine(dock,'cutter'));assert.ok(!refine(harbor,'cutter'));
assert.ok(!equipStamp(dock,'cutter'));assert.ok(!equipStamp(dock,'cutter',2));
assert.deepEqual(dock.equipped,['boots','afterglow']);assert.equal(harbor.parts,42);
assert.ok(refine(harbor,'boots'));assert.ok(refine(harbor,'afterglow'));
for(const slot of [0,1]) {
  const swapped=structuredClone(harbor),c=swapped.campaign;
  assert.ok(equipStamp(c,'cutter',slot));assert.ok(!equipStamp(c,'cutter',1-slot));
  assert.deepEqual(c.equipped,slot===0?['cutter','afterglow']:['boots','cutter']);
  assert.deepEqual(c.mastered,['boots','afterglow']);assert.equal(swapped.parts,22);
  assert.ok(save(store,swapped));assert.deepEqual(load(store),swapped);
  const practice=run('n03-r2','victory','grown');practice.rt.seed=99;
  assert.equal(settle(swapped,practice).earned,0);assert.deepEqual(swapped,load(store));
  assert.ok(equipStamp(c,null,slot));const remaining=[...c.equipped];
  assert.deepEqual(settle(swapped,run('n03-r2')),{earned:1,first:false});
  assert.deepEqual(c.equipped,remaining,'replays must not re-equip the stamp');
}
assert.ok(equipStamp(book,'afterglow'));assert.deepEqual(book.equipped,['boots','afterglow']);
assert.ok(!equipStamp(book,'boots'));assert.ok(save(store,full));assert.deepEqual(load(store),full);
assert.ok(equipStamp(book,null,0));assert.deepEqual(book.equipped,['afterglow']);
assert.ok(!equipStamp(book,'afterglow'));assert.ok(!equipStamp(book,'boots',2));
assert.ok(equipStamp(book,'boots'));assert.deepEqual(book.equipped,['afterglow','boots']);
for(const id of ['n02-e','n02-b']) {
  const snap=structuredClone(full),practice=run(id,'victory','grown',4);practice.rt.seed=88;
  assert.equal(settle(full,practice).earned,0);assert.deepEqual(full,snap);
}
assert.ok(!refine({...wet,parts:9},'boots'));
assert.ok(refine(wet,'boots'));assert.equal(wet.parts,18);assert.ok(!refine(wet,'boots'));
assert.deepEqual(wet.campaign.equipped,['afterglow']);assert.deepEqual(wet.campaign.mastered,['boots']);
assert.ok(refine(wet,'afterglow'));assert.equal(wet.parts,8);
assert.ok(equipStamp(wet.campaign,'boots'));assert.ok(save(store,wet));assert.deepEqual(load(store),wet);
assert.deepEqual(c.equipped,['afterglow'],'a full slot is never replaced');
assert.ok(settle(empty,run('n02-r2')).first);assert.deepEqual(empty.campaign.equipped,['boots']);
assert.ok(refine(marsh));assert.ok(equipStamp(c,'boots'));assert.ok(!equipStamp(c,'unknown'));
assert.ok(save(store,marsh));assert.deepEqual(load(store),marsh);
assert.deepEqual(c.equipped,['boots']);assert.deepEqual(c.mastered,['afterglow']);
assert.ok(equipStamp(c,'afterglow'));assert.equal(marsh.parts,14);
assert.equal(settle(marsh,run('n02-r2')).earned,1);assert.deepEqual(c.equipped,['afterglow']);
for(const invalid of [{...chapter.campaign,equipped:['boots']},{...c,equipped:['afterglow','boots']},
  {...c,equipped:['boots','boots']},{...c,mastered:['boots']},{...c,selected:'n02-r4'},
  {...wet.campaign,mastered:['boots','boots']},{...wet.campaign,mastered:['unknown']},
  {...wet.campaign,selected:'n02-b'},{...book,equipped:['boots','boots']},
  {...book,equipped:['afterglow','afterglow']},{...book,selected:'n03-r2'},
  {...book,equipped:['cutter']},{...dock,equipped:['cutter','cutter']},{...dock,mastered:['cutter']},
  {...dock,selected:'n03-r4'},{...dock,cleared:[...dock.cleared,'n03-r4']},
  {...log,selected:'n03-b'},{...log,cleared:[...log.cleared,'n03-b']},{...log,mastered:['cutter','cutter']},
  {...route,selected:'n04-r2'},{...route,cleared:[...route.cleared,'n04-r2']},
  {...route,equipped:['beat']},{...route,mastered:['beat']},{...lift,selected:'n05-r2'}]) {
  const raw=JSON.stringify({...marsh,campaign:invalid});mem.set(key,raw);
  assert.equal(save(store,load(store)),false);assert.equal(mem.get(key),raw);
}
assert.equal(settle(chapter,run('n01-b','victory','base',4)).earned,0);
assert.equal(settle(chapter,run('n01-b','victory',null,4)).earned,1);
const before=structuredClone(p);
for(const practice of ['base','grown']) assert.equal(settle(p,run('n01-r1','victory',practice)).earned,0);
assert.deepEqual(p,before);
assert.equal(settle(p,run('n01-r1')).earned,1);
assert.equal(settle(p,run('n01-r2','defeat',null,1)).earned,0);
assert.equal(settle(p,run('n01-r2','defeat',null,2)).earned,1);
assert.ok(save(store,p));
assert.deepEqual(load(store),p);
for(const broken of ['{',JSON.stringify({...p,parts:-1}),JSON.stringify({...p,campaign:{...p.campaign,cleared:['n01-r2']}}),JSON.stringify({...p,campaign:{...p.campaign,mastered:['afterglow']}})]) {
  mem.set(key,broken);
  let issue;
  const safe=load(store,msg=>issue=msg);
  assert.ok(issue);
  assert.equal(save(store,safe),false);
  assert.equal(mem.get(key),broken);
}
console.log('PASS: migration, locked stages, receipts, trial isolation, practice and damaged save protection');

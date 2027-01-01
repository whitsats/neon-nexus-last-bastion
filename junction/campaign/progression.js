import { LEVELS } from '../data/content.js';

const route = [...LEVELS].sort((a,b)=>a.zoneNumber-b.zoneNumber || a.stageNumber-b.stageNumber);
export const STAGES = Object.freeze(route);
export const stationNumber=level=>String(STAGES.indexOf(level)+1).padStart(2,'0');
export const starPower=stars=>[0,14,18,22,26,30,32,36,40,44,48][stars];
export const starName=stars=>`引星 ${['I','II','III','IV','V','VI','VII','VIII','IX','X'][(stars||1)-1]}`;
export const stamps=['afterglow','boots','cutter','beat','sight','slip','wait','clear','shift','relay'];
export const stampAt=level=>stamps[level.zoneNumber-1];
const awards=Object.fromEntries(STAGES.filter(l=>l.stage==='r2').map(l=>[l.id,stampAt(l)]));
export const ownsStamp=(c,id)=>typeof id==='string' && c.cleared.some(stage=>awards[stage]===id);
// Only one slot is open before the second boss. Replacement requires an
// explicit action at the station, never a load, replay or first-clear side effect.
export function equipStamp(c,id,slot) {
  const {slots}=project(c.cleared), worn=c.equipped;
  if(slot===undefined) slot=id===null || slots===1?0:worn.length;
  if(!Number.isInteger(slot) || slot<0 || slot>=slots || slot>worn.length) return false;
  if(id===null) {
    if(slot===worn.length) return false;
    worn.splice(slot,1);
  } else {
    if(!ownsStamp(c,id) || worn.includes(id)) return false;
    worn[slot]=id;
  }
  return true;
}
export const REFINE_COST=10;
const workshops=Object.fromEntries(STAGES.filter(l=>l.stage==='r4').map(l=>[stampAt(l),l.id]));
const unlocked=(c,id)=>ownsStamp(c,id) && c.cleared.includes(workshops[id]);
export const canRefine=(c,id='afterglow')=>unlocked(c,id) && !c.mastered.includes(id);
export function refine(p,id='afterglow') {
  if(!canRefine(p.campaign,id) || p.parts<REFINE_COST) return false;
  p.parts-=REFINE_COST;
  p.campaign.mastered.push(id);
  return true;
}
const payout = [4,2,2,2,3,5];
export const reward = id => payout[route.find(l=>l.id===id)?.stageNumber-1] ?? 0;

export function project(cleared) {
  let n=0, stars=0, hp=120;
  for(const id of cleared) {
    const stage=route[n];
    if(!stage || id!==stage.id) break;
    if(stage.stage==='r1') stars++;
    if(stage.type==='boss') hp+=3;
    n++;
  }
  return {next:route[n]?.id??null,stars,hp,slots:Number(n>=2)+Number(n>=12)};
}
export function canPlay(cleared,id) {
  const i=STAGES.findIndex(l=>l.id===id);
  return i>=0 && STAGES.slice(0,i).every((l,j)=>cleared[j]===l.id);
}
export const newCampaign=()=>({selected:STAGES[0].id,cleared:[],equipped:[],mastered:[],seeds:{}});
export function validCampaign(c) {
  if(!c || !Array.isArray(c.cleared) || !c.cleared.every((id,i)=>id===STAGES[i]?.id) || !canPlay(c.cleared,c.selected)) return false;
  if(!Array.isArray(c.mastered) || new Set(c.mastered).size!==c.mastered.length ||
    !c.mastered.every(id=>unlocked(c,id)) ||
    !Array.isArray(c.equipped) || c.equipped.length>project(c.cleared).slots ||
    new Set(c.equipped).size!==c.equipped.length || !c.equipped.every(id=>ownsStamp(c,id))) return false;
  return !!c.seeds && typeof c.seeds==='object' && !Array.isArray(c.seeds) &&
    Object.entries(c.seeds).every(([id,seed])=>c.cleared.includes(id) && Number.isInteger(seed) && seed>=0 && seed<=0xffffffff);
}

export function settleStage(p,s) {
  const {id,practice}=s.campaign, c=p.campaign;
  if(!canPlay(c.cleared,id) || !['victory','defeat'].includes(s.result)) return null;
  s.paid=true;
  if(practice) return {earned:0,first:false};
  const win=s.result==='victory', first=win && !c.cleared.includes(id);
  if(first) {
    c.cleared.push(id);
    // Only try the next empty slot. A full first slot must not invoke
    // equipStamp's single-slot replacement shortcut on an automatic award.
    if(awards[id]) equipStamp(c,awards[id],c.equipped.length);
    c.selected=STAGES[c.cleared.length]?.id??id;
  }
  if(win) c.seeds[id]=s.rt.seed;
  const amount=win ? (first?reward(id):1) : Number(s.rt.wave>1);
  const earned=Math.min(99999-p.parts,amount);
  p.parts+=earned;
  return {earned,first};
}

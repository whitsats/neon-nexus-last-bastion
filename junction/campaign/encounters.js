import { RULE_DEFS, MODIFIER_DEFS } from '../data/content.js';
import { STAGES, canPlay, project } from './progression.js';
import { tempoState } from './spire.js';
import { gardenState } from './garden.js';
import { labState } from './lab.js';
import { reefState } from './reef.js';
import { vaultState } from './vault.js';
import { ringState } from './ring.js';
import { coreState } from './core.js';

export const tax=RULE_DEFS.promptInjection.effect;
export const discharge=MODIFIER_DEFS.injectionStatic.effect;
export const guides={
  'n01-r1':'追珊瑚色标记，阻止技能干扰。末波先守侧轨。',
  'n01-r2':'标记怪倒下后，走出红圈，或等「闪」字亮起再冲刺。',
  'n01-r3':'中线刻度亮起就往两侧走。等金窗冲刺，或用霜轨破伏。',
  'n01-r4':'先打金钉！倒计时内击破轨钉工，对面会发车清敌。',
  'n01-e':'追紫环真身，别追分身。击破标记怪后躲开脚下余震。',
  'n01-b':'走进任一青色缺口。末波追亮核，命中两轮或派车打断。',
  'n02-r1':'腐化前先扫两翼的空心菱形。列车能剥掉亮壳。',
  'n02-r2':'沿桥索预判渡桥蛛落点。横移躲伏击，冲刺穿泥带。',
  'n02-r3':'左侧泥区会扩大。冲过去拆金钉，让对侧列车回冲。',
  'n02-r4':'蓄泥囊破裂会留泥。等它漂到边路再打，或先清小怪排泥。',
  'n02-e':'黄线预告低血分身。横移让它离开瞄准区，追紫环真身。',
  'n02-b':'沿纵队贯穿双盾墙，或霜轨断盾后贴边回冲。涨潮时走外轨。',
  'n03-r1':'无人机绕三圈后直冲。自动协战连续触发同一技能时，走出回响圈。',
  'n03-r2':'贯穿两端或用霜轨拉开重构体，断开共享护盾。也能集火一端。',
  'n03-r3':'共盾夹击，交替施技可断链。走出回响圈，等原地余震结束再回来。',
  'n03-r4':'沿修复束找补链蜂。倒计时内击破它，回冲车会扫清对侧杂讯。',
  'n03-e':'黄线倒数时先清假端，阻止无人机接盾。绕开泥带，提防原地余震。',
  'n03-b':'双锚转成一列时贯穿集火。半血换边，截蜂阻止重连，或用霜轨配星爆。',
  'n04-r1':'青弧锁定脚下，横移一轨。八秒内第三次自动施技冷却更长。',
  'n04-r2':'涨价时沿直线清螨群，等窗口结束再靠近幽灵触发星爆。',
  'n04-r3':'在外轨引出青弧，再横移躲伏击。看桥索拦住换边的蛛。',
  'n04-r4':'先拆金钉，借回冲连杀回能。六秒内没击破，连击清零。',
  'n04-e':'先看幽影红框落点。全场停伤时移向下一轨，解封再靠近。',
  'n04-b':'平价时靠近炮口触发星爆，或用反击幕挡计数炮。半血换边先截幽影。',
  'n05-r1':'双紫环才是真花。避开夸奖花粉，假花不掉经验，误击会减速。',
  'n05-r2':'看票尾找盗票鼠，换轨前击破能回能。不追假票也不损失零件。',
  'n05-r3':'先扫杂讯再追紫环。双技重复会有回响，换轨躲开红圈。',
  'n05-r4':'看箱子下方的花脚。中线闪光只是假票，先去外轨拦盗票鼠。',
  'n05-e':'黄线亮起前离开假箱，等索敌恢复再回来。青弧锁定后横移。',
  'n05-b':'沿紫环追真核，连续命中切根；也可贴近触发星爆清花。半血换边。',
  'n06-r1':'看紫色折线的落点，先拆折光棱。环落下前走进任一青色缺口。',
  'n06-r2':'缺口偏移一轨再落地。黄线将瞄准低血敌人，先过环再追击。',
  'n06-r3':'红框期间非首领停伤。先穿过缺口，等红框消失再追幽影。',
  'n06-r4':'橙箭头倒数后两列互换。先拆金闸借车回冲，碎片不掉经验。',
  'n06-e':'别追缺口上的空心影子。等缺口移稳，瞄准双紫环的真身。',
  'n06-b':'走缺口追亮核，或用霜轨控护卫、反击幕挡环。半血换边后连过两环。',
  'n07-r1':'看红框拦截幽影。全场红框期间小怪停伤，击破资源延迟 1 秒到账。',
  'n07-r2':'找发光尾灯。回港鳗会沿虚线折返，拦截它后留意幽影的余浪。',
  'n07-r3':'先截补链蜂。幽影落点有余浪，解封后用霜轨拉开重构体。',
  'n07-r4':'瞄准橙壳背面，或派车穿过侧盾。拆掉缓存蟹的金闸借车回冲。',
  'n07-e':'幽影落点会接上共盾。先截换轨，再看错位匠的橙箭头。',
  'n07-b':'让开撞击再追真落点，或反击幕接撞后换边。半血后别追第一次残影。',
  'n08-r1':'蓝块上停留 0.8 秒回能，或走空轨。巨像压印锁定后横移。',
  'n08-r2':'先截沿虚线爬行的吞页虫，或抢先清掉蓝块。小碎片没有经验。',
  'n08-r3':'留意中线伏击，先扫边路排泥。压印落下前离开金框。',
  'n08-r4':'红框停伤不停清障。派车扫蓝块穿侧盾，也能绕背拆金闸。',
  'n08-e':'管理员向旧页投碎片。红框时先清块，解封后截住幽影。',
  'n08-b':'靠近星爆清块再追核，或霜轨控巨像、沿空轨打侧面。半血后转中线。',
  'n09-r1':'猎手连吃四次同类伤害就亮抗性牌。用联动弹换招，紫环是真身。',
  'n09-r2':'复写鸦照射击方向回放，虚线锁定后横移。别追闪票，换边前截鼠。',
  'n09-r3':'两种技能轮换，联动弹能破抗。躲开回响后别急着返回，原地还有余震。',
  'n09-r4':'结波看计分板，下一波首只猎手有对应抗性。黄线转向低血，横移躲青弧。',
  'n09-e':'认准双紫环，假猎手不掉经验。腐化前扫两侧，看到鸦翼就让开虚线。',
  'n09-b':'换标签追紫环可重击。裁判半血换边，先清镜像也能揭示真身。',
  'n10-r1':'红框中横移，解封再追。连续施放同一种技能才会出现工具回响。',
  'n10-r2':'灯塔先锁定射线。打掉电池解除隔离，或横移一轨从侧面开火。',
  'n10-r3':'第一波交替施技，第二波清页，第三波读限流。接力可缩短另一技能冷却。',
  'n10-r4':'先拆紫链，再清闸边记忆块。红框内仍能派车清页，留意吞页虫。',
  'n10-e':'仲裁每四秒切换共盾、护甲、抗性。看当前指令，别追已经失效的标记。',
  'n10-b':'先拆链，半血清页等解封，剩 25% 换标签发末车。'
};
const hasBridge=id=>id==='n02-r2' || id==='n03-r3' || id==='n04-r3';
const hasSacs=id=>id==='n02-r4' || id==='n03-e' || id==='n08-r3';
export const hasMud=id=>hasBridge(id) || hasSacs(id) || ['n02-r3','n02-e','n02-b'].includes(id);
export const hasLinks=level=>level.rules.includes(RULE_DEFS.dependencyHell.id);
export function campaignRun(profile,{levelId:id,practice=null}) {
  const {cleared,equipped}=profile.campaign;
  if(!canPlay(cleared,id) || (practice!==null && (!cleared.includes(id) || !['base','grown'].includes(practice)))) {
    throw new RangeError('Stage or practice not available');
  }
  const level=STAGES.find(l=>l.id===id);
  const growth=project(practice==='base'?[]:cleared);
  const afterglow=practice!=='base' && equipped.includes('afterglow');
  const boots=practice!=='base' && equipped.includes('boots');
  const cutter=practice!=='base' && equipped.includes('cutter');
  const audit=id==='n01-e';
  const parser=id==='n01-b';
  const mastered=profile.campaign.mastered.includes('afterglow');
  const loan=parser && afterglow && !mastered && !practice && !cleared.includes(id);
  const gate=id==='n02-b',paidBoots=profile.campaign.mastered.includes('boots');
  const bootLoan=gate && boots && !paidBoots && !practice && !cleared.includes(id);
  const hub=id==='n03-b',paidCutter=profile.campaign.mastered.includes('cutter');
  const cutLoan=hub && cutter && !paidCutter && !practice && !cleared.includes(id);
  return {
    ...tempoState(level,profile,practice),
    ...gardenState(level,profile,practice),
    ...labState(level,profile,practice),
    ...reefState(level,profile,practice),
    ...vaultState(level,profile,practice),
    ...ringState(level,profile,practice),
    ...coreState(level,profile,practice),
    id,level,practice,growth,afterglow,loan,refined:afterglow && (mastered || loan),
    rot:level.rules.includes(RULE_DEFS.contextRot.id),rotChecks:0,unhit:0,
    tide:id==='n02-r2',bridge:hasBridge(id),boots,bootLoan,bootMaster:boots && (paidBoots || bootLoan),
    flood:level.zoneNumber===2 && level.modifiers.includes(MODIFIER_DEFS.memoryLeak.id),expansions:0,sacs:hasSacs(id),bursts:0,drained:0,
    index:level.modifiers.includes(MODIFIER_DEFS.schemaDrift.id),swaps:0,lowest:false,preview:null,
    gate,severed:0,through:0,surges:0,surgeLoss:0,
    toolLoop:level.rules.includes(RULE_DEFS.toolLoop.id),protocolDelay:level.modifiers.includes(MODIFIER_DEFS.toolTimeout.id),
    links:hasLinks(level),cutter,cutLoan,cutMaster:cutter && (paidCutter || cutLoan),sideCuts:0,
    dispatcher:id==='n03-e',reroutes:0,disarmed:0,longestBare:0,
    hub,hubPierces:0,frozenBursts:0,reconnects:0,interrupted:0,anchorLoss:0,
    retry:level.rules.includes(RULE_DEFS.toolLoop.id) && level.modifiers.includes(MODIFIER_DEFS.retryAftershock.id),
    noise:level.modifiers.includes(MODIFIER_DEFS.slopEcho.id),repairs:0,swept:0,shocks:0,alternations:0,swapsStopped:0,
    rushes:0,echoes:0,cancelled:0,echoLoss:0,pierces:0,splits:0,cuts:0,cutFrames:0,
    stopped:0,jumps:0,bootUses:0,bootWaves:Array(level.victory.waves).fill(0),slowFrames:0,
    electric:level.modifiers.includes(MODIFIER_DEFS.injectionStatic.id),
    ambush:audit || level.rules.includes(RULE_DEFS.lostMiddle.id),pins:['n01-r4','n02-r3','n04-r4'].includes(id),
    audit,parser,misfires:0,shockLoss:0,breaks:0,passed:0,ringLoss:0,
    ambushLoss:0,avoided:0,intercepts:0,returns:0,returnKills:0,
    total:level.enemyPacks.reduce((sum,p)=>sum+p.count,Number(!!level.bossEnemy)),
    hits:0,absorbed:0,starKills:0,reveals:0,relays:0,staticLoss:0,dodged:0,taxes:0,enemyFrames:0
  };
}

// Absolute entry time in seconds, role, rail relative to centre. Each group
// mirrors as a unit; never draw combat RNG in response to a kill or a dodge.
// The pin crew is a specialist leech, not an extra monster or XP drop.
// Elevator score: upper/lower case are opposite outer rails. Spaces separate
// arrivals. A chord enters together; each wave is mirrored by crossing().
const roles={q:'wraith',g:'ghost',l:'leech',m:'mite',d:'drone',p:'liftPin',h:'hide',s:'spider',b:'boss',r:'reserve',
  c:'mirror',t:'thief',v:'burrowThief',x:'chest',a:'prism',y:'smith',u:'escort',f:'flank',
  e:'eel',o:'reefEel',k:'crab',n:'front',j:'rear',i:'reefBee',w:'solo',z:'reefSmith'};
const score=(step,...waves)=>notation(roles,step,waves);
const archive=(step,...waves)=>notation({...roles,a:'colossus',w:'worm',s:'sac'},step,waves);
const arena=(step,...waves)=>notation({...roles,a:'hunter',j:'crow',v:'reviewCrow'},step,waves);
const terminal=(step,...waves)=>notation({...roles,a:'colossus',w:'worm',l:'tower',c:'coreCrow',h:'hunter',s:'solo',t:'tether'},step,waves);
function notation(notes,step,waves) {
  return waves.map(wave=>wave.split(' ').flatMap((chord,i)=>Array.from(chord,(note,j)=>{
    const role=notes[note.toLowerCase()];
    const lane=role==='hide'?0:note===note.toUpperCase()?2:-2;
    const y=chord.toLowerCase()==='lm'?(j?244:292):role==='wraith'?(i===0?138:j?90:206):role==='ghost'?104:role==='reserve'?156:
      role==='mite' && j?116:undefined;
    return [i*step,role,lane,y];
  })));
}
const crossings={
  'n04-r1':score(1.55,'Q l M l M q M l','qM L m M q l M L','Ql M l Q m L q M l'),
  'n04-r2':score(1.48,'qM d M Q m d q M','Dq M m q D M d Q m','Qd m M d q m M d Q'),
  'n04-r3':score(1.55,'Q l H L q L H Q l','qL H l Q S l Q H L','Lq H l Q L s q H L Q'),
  'n04-r4':score(1.36,'P m Q m D q M d Q m q M','p M q D m Q d M m Q M q','Qp M d M q D m Q m D M q m'),
  'n04-e':score(1.65,'G m Q m q M q M','qM Q m Q m q','g M q M Q m Q m','G q M Q m q M q'),
  'n04-b':score(1.48,'Qd D q G Q d Q d q D','dq Q D q d g Q d Q D','Qd q D Q g q D q Q d','B r'),
  // After three kills the train covers the outer flower and its inner
  // escort together. A rail already in flight cannot pierce both lanes.
  'n05-r1':[
    [[0,'mirror',2],[1.56,'mite',-2],[3.12,'leech',2],[4.68,'mirror',2],[4.68,'mite',1,176],
      [6.24,'mite',2],[7.8,'leech',-2,292],[7.8,'mite',-2,244]],
    ...score(1.56,'c M l m C l M LM','C l M L m c M LM')
  ],
  'n05-r2':score(1.47,'T m C l M m L c m M','t C m L c M l m C M m','T l M c L m C m L c M'),
  'n05-r3':score(1.49,'C m D M c d M m D c M','c M d m C D m M d C m','C d M m D c M d M m C D m'),
  // A full flight between entries keeps the centre from bridging both
  // wings with a single bounce before the mouse changes sides.
  'n05-r4':[
    ...score(2.6,'X c H V C h c'),
    ...score(2.4,'v C H x c H C'),
    // Advance one flower by 1.5 s so it enters before the mouse crosses.
    // Waiting for the next beat lets a stationary pilot cover both wings.
    score(3.15,'X c H v C x H c H C')[0].map(([at,...pack],i)=>[i===4?11.1:at,...pack])
  ],
  'n05-e':[
    ...score(2.24,'C q c XQ','x Q c q C','C q X c Q x C'),
    [[0,'mirror',-2],[2.24,'wraith',2,206],[4.48,'mirror',-2],[6.72,'wraith',-2,138],
      [8.96,'chest',2],[8.96,'mirror',1]]
  ],
  'n05-b':score(1.48,'C m X m C m M c M x C m','c M x M c M m C m X c M','C x M c M m X c m M C m','B'),
  // The prism stands alone before the first ring. Lower-case letters stay
  // opposite upper-case ones even when a complete wave is mirrored.
  'n06-r1':score(1.55,'A m L MM l M a m L m','aM l M A m L a M l m','AM l M a m L A M l m L'),
  'n06-r2':score(1.75,'M f m M gm H M m','m F M m H M gm F M','M h m M F m M f m'),
  'n06-r3':score(1.52,'A m Q M m G m Q M m M','Mq m G M A m M q m M','aM m Q G M q m Q M m'),
  // The first lurker is on the safe outer rail. Leave the notch once the
  // ring lands; the next ambush checks that same rail a full second later.
  'n06-r4':score(1.48,'Y m F M c m H M C m F M m','y M f m C M h m c M f m M','Y m F M c m H M C m F M fM'),
  'n06-e':score(1.86,'Y c M g m C m M','y M g m C m M g','Y M c m G M c m M','y m G M c m M m'),
  'n06-b':score(1.45,'A m Q M g m M a m Q M m Q M m','qm M G m A M q m M g q m M m','A m Q M g m M a m Q M m Q M','BU r'),
  'n07-r1':score(1.93,'G m Q m M q M g m','q M g m Q M q m M','m G M q m Q g M q'),
  'n07-r2':score(1.95,'E d L G d l g D l','g L d e D G l D L','D e g L d D l G d L'),
  'n07-r3':score(2.25,'NJi m G M m g m','g M G m M g m M','njI M g m G m M g m'),
  'n07-r4':score(1.85,'K g Q f q G F q g Q f','O q k G F Q f g Q f q','k G q F g Q K q G f Q'),
  'n07-e':score(2.45,'WgD d g D','wG z d g D G','wGD g d D','nj Z d G g D G'),
  // Return specialists occupy a ghost or wraith berth, never an extra body.
  'n07-b':score(1.42,'O m Q M g m Q m G M q M g m Q','K M q m G m Q M g M q m G Q m Q','G m Q m g M q M g m Q M G m Q M','B'),
  // Archive specialists replace existing berths: a worm is a mite, a crab
  // is a wraith and a drifting sac is a lurker. Pages never enter the score.
  'n08-r1':archive(1.62,'A m F m M f M m','f M m F m M f M','a M f M m F m M f m'),
  'n08-r2':archive(1.48,'Aw l M l M L m L m M m','a M w L m L m l M l M m','A m L m w L m l M l M'),
  'n08-r3':archive(1.8,'A d H F d S D f','a D h f D s d F','A d H F d s D f D'),
  'n08-r4':archive(1.47,'A m K m Q m M q M m Q m M','a M k M q M m Q m M q M m','A m K m Q m M a q M m Q m M'),
  'n08-e':archive(1.86,'A w G m M g m M','a M g M w m M','A w G m M g m M','a M g M w m A M'),
  'n08-b':archive(1.46,'A m F m M h M a f M m F m M m','a M f M m H m A F m M f M m M','A m F m M h M f M m H m F m f M m','Ba'),
  // A crow replaces a leech in the ticket test and a mimic in the review.
  // Every score-bearing wave opens on a hunter, including the judge itself.
  'n09-r1':arena(1.76,'A m C m M c M m','a M c M m C m C m','A m C m M c M a M c M'),
  'n09-r2':arena(1.98,'J l X a T l X a L','j X a L t L a X l','J l X a T l'),
  'n09-r3':arena(1.88,'A d C d A c D c D','a D c D a C d C d','A d C d A c D d'),
  'n09-r4':arena(1.98,'A q X q A q X q Q','a Q x Q a X q A q','A q X q A q X q A q'),
  'n09-e':arena(2.18,'A v X c A x C','a V x A c X','A v X a C x','a V x A c X a C'),
  // Leave a full crossing between the decoy and the next mimic. Without
  // evolution, a bounce pilot otherwise enters the verdict down three leaks.
  'n09-b':arena(2.35,'A c X a C x A c X c','a C x A c X a C x C','A c X a C a C x A c','B'),
  // The battery, worm, crow and tether each occupy a mite berth. Eels
  // replace service ghosts. The last brute is the live end of the core link.
  // Follow the second dive down its own rail before crossing back. A train
  // on the diving drone should also catch its runner, not lose the flank.
  // 99 ticks between groups leaves a second burst window before the wave
  // ends: a repeat can actually produce an echo with time to dodge it.
  'n10-r1':terminal(1.65,'O m D m M d G M d m M','d M g D M m d m G M m','D m M d O m D m M d M'),
  'n10-r2':terminal(1.9,'L m G m A m M g m M','l M g M a M m G M m','L m G A m M g m M'),
  'n10-r3':terminal(1.93,'D d D d D d D d','A d Q a D q A d D','Q q A q Q q Q q Q q Q'),
  'n10-r4':terminal(1.64,'NJT m A W g M l M G m M g','njt M a w G m L m g M m G','S m A M g W m L a M m G M'),
  // Keep the third crow behind the shield pair. The ghost and runner take
  // the opposite rail together as arbitration switches to armour.
  'n10-e':terminal(1.94,'NJ l M g C h m G m','nj L H m G c m g H','NJ C g m h m G L m','H m G c h g L M G'),
  'n10-b':terminal(1.54,'NJ m G M h m A m G M a m H g M m M','nj M g m H M a M g m A M h G m M m','NJ m G M h m A m G M g H M m G M','BS'),
  'n01-r3':[
    [[0,'mark',0],[0,'hide',0],[1.35,'mite',2],[3.6,'mite',-2],[5.1,'mark',2],[6.7,'mite',-2]],
    [[0,'hide',0],[0,'mark',2],[1.2,'mite',-2],[3.4,'leech',-2],[4.8,'hide',0],[5.3,'mark',-2],[6.9,'mite',2]],
    // Separate the lone runner from the pincer so a 2.3s guard cannot
    // absorb all three leaks even with the first chapter ticket (+3 HP).
    [[0,'mark',-2],[0,'hide',0],[1,'mite',2],[2.7,'leech',2],[4.2,'mite',-2],[6.15,'mark',2],[6.15,'mite',-2],[7.65,'hide',0]]
  ],
  'n01-r4':[
    [[0,'pin',2],[.75,'mite',-2],[1.3,'leech',-2],[2.5,'hide',0],[3.4,'mark',2],
      [5.6,'pin',-2],[6.25,'mite',2],[6.85,'mite',2],[7.9,'hide',0]],
    // Let the ambush finish before the next pin so a centre bounce
    // cannot reach both wings unattended with the sixth ticket.
    [[0,'hide',0],[.45,'pin',-2],[1.2,'mite',2],[1.8,'mark',2],[3.9,'mite',-2],
      [5.1,'hide',0],[8.05,'pin',2],[8.85,'mark',-2],[9.35,'mite',-2]],
    // Don't give a stationary bounce build a bridge to both flanks, even
    // after the first ticket raises starting health to 123.
    [[0,'pin',2],[.65,'mark',-2],[1.2,'hide',0],[1.35,'mite',-2],[3.1,'mite',2],
      [4.4,'pin',-2],[4.4,'hide',0],[5.15,'mite',1],[5.4,'mark',2],[7.3,'mite',-2]]
  ],
  'n01-e':[
    [[0,'mirror',2],[1.7,'leech',-2],[3.1,'hide',0],[5.2,'mark',2],[7.4,'leech',-2]],
    [[0,'mirror',-2],[.55,'mark',2],[2.6,'hide',0],[3.8,'leech',-2],[5.6,'leech',2],[7.1,'hide',0]],
    [[0,'hide',0],[.4,'leech',2],[2.4,'mark',-2],[4.1,'leech',2],[5.3,'hide',0],[7.6,'mark',-2]],
    [[0,'mark',2],[1.8,'hide',0],[3.1,'leech',-2],[4.6,'leech',2],[5.7,'hide',0],[7.9,'mark',-2]]
  ],
  'n01-b':[
    [[0,'mite',2],[.5,'leech',-2],[1.2,'mite',2],[2.6,'mirror',-2],
      [4.7,'leech',2],[5.65,'mite',-2],[6.35,'mark',2],[7.8,'leech',-2]],
    [[0,'mirror',2],[.65,'mark',-2],[1.5,'mite',2],[2.4,'mite',-2],[3.4,'leech',2],
      [4.9,'mite',-2],[5.6,'leech',-2],[6.7,'mite',2],[7.9,'mark',-2]],
    [[0,'leech',-2],[.35,'mite',2],[1.4,'mark',-2],[2.5,'mirror',2],[3.9,'mite',-2],
      [4.7,'leech',2],[5.75,'mite',-2],[6.1,'leech',2],[7.1,'mite',-2],[8.2,'mark',2]],
    [[0,'boss',2],[.7,'mite',-2],[1.3,'leech',-2],[2.7,'mite',2],
      [4.1,'leech',-2],[5.5,'mite',2],[6.8,'leech',-2]]
  ],
  'n02-r1':[
    [[0,'tank',-2],[2.1,'leech',2],[3.85,'mite',-2],[5.55,'leech',2],[6.8,'mite',-2],[8.55,'leech',2]],
    // The last three arrivals straddle the first corrosion check. Hitting
    // the heavy once and crossing back can save the other wing from rot.
    [[0,'leech',2],[.65,'mite',-2],[3.1,'leech',-2],[5.2,'mite',2],[7.45,'mite',2],
      [8.25,'leech',2],[9.25,'tank',-2]],
    [[0,'leech',-2],[.7,'leech',2],[2.25,'mite',-2],[3.8,'tank',2],[5.4,'leech',-2],
      [6.25,'mite',2],[7.8,'leech',2],[8.7,'mite',-2]]
  ],
  'n02-r2':[
    [[0,'spider',2],[1.85,'mite',2],[3.4,'hide',0],[4.3,'mite',-2],[5.9,'tank',2],[7.9,'mite',-2]],
    [[0,'tank',-2],[.65,'mite',2],[1.6,'hide',0],[3.6,'spider',-2],[5.55,'mite',-2],[6.6,'hide',0],[8.4,'mite',2]],
    [[0,'mite',2],[.65,'hide',0],[1.45,'tank',-2],[3.2,'mite',2],[4.4,'spider',2],
      [5.15,'hide',0],[6.7,'mite',2],[8.25,'mite',-2]]
  ],
  'n02-r3':[
    [[0,'pin',-2],[.75,'leech',2],[2.1,'hide',0],[3.9,'tank',-2],[5.7,'pin',2],[6.5,'leech',-2],[8.2,'hide',0]],
    [[0,'hide',0],[1,'tank',2],[2.8,'pin',-2],[3.6,'leech',2],[4.5,'hide',0],[7.2,'leech',-2],[8.3,'hide',0]],
    [[0,'tank',-2],[.6,'hide',0],[2.4,'leech',2],[3.5,'pin',2],[4.3,'tank',-2],[5.1,'hide',0],
      [7.6,'leech',2],[9,'hide',0]]
  ],
  'n02-r4':[
    [[0,'sac',2],[2.1,'mite',-2],[3.4,'tank',2],[4.5,'mite',-2],[5.4,'hide',0],[6.5,'mite',2],
      [7.6,'sac',-2],[9,'mite',-2],[10.2,'mite',2]],
    [[0,'mite',2],[.8,'sac',-2],[2.4,'mite',2],[3.5,'hide',0],[4.7,'mite',-2],[5.8,'tank',2],
      [7.35,'sac',2],[8.8,'mite',2],[10,'mite',-2]],
    [[0,'tank',2],[.5,'mite',-2],[1.8,'sac',2],[3.5,'hide',0],[4.6,'mite',-2],[5.7,'tank',-2],
      [6.9,'mite',2],[7.8,'sac',-2],[9.2,'mite',-2],[10.3,'hide',0]]
  ],
  'n02-e':[
    [[0,'mirror',2],[2.1,'hide',0],[4.3,'tank',-2],[7.2,'hide',0]],
    [[0,'tank',2],[.8,'hide',0],[3.2,'mirror',-2],[4.5,'hide',0],[7.5,'hide',0]],
    // The last ambush follows the outer tank's crossing. Staying in the
    // middle must not turn that ambush into a low-HP auto-guard for the tank.
    [[0,'hide',0],[1.5,'mirror',-2],[3.2,'tank',2],[4.7,'hide',0],[9.5,'hide',0]],
    [[0,'tank',2],[1,'hide',0],[3.3,'mirror',-2],[6,'hide',0],[7.6,'tank',-2]]
  ],
  'n02-b':[
    [[0,'tank',2],[.9,'mite',-2],[2.9,'hide',0],[3.9,'mite',2],[5.3,'hide',0],[6,'mite',-2],
      [7.1,'mite',2],[8.1,'hide',0]],
    [[0,'mite',2],[.6,'tank',-2],[2.8,'hide',0],[3.9,'mite',2],[5.1,'hide',0],[5.7,'mite',-2],
      [6.9,'mite',2],[7.6,'hide',0],[8.9,'mite',-2]],
    [[0,'tank',-2],[.9,'mite',2],[2.7,'hide',0],[3.4,'mite',-2],[4.9,'hide',0],[5.7,'tank',2],
      [6.9,'mite',-2],[7.5,'hide',0],[8.8,'mite',2]],
    [[0,'boss',2],[0,'wall',2],[0,'wall',-2],[0,'splice',-1],[1.3,'hide',0],[2.8,'mite',2],
      [4.1,'hide',0],[5.6,'mite',-2],[7.2,'hide',0]]
  ],
  'n03-r1':[
    [[0,'drone',2],[2,'mite',-2],[2.8,'leech',2],[4.1,'mite',-2],[5.5,'drone',-2],
      [6.5,'leech',2],[8.3,'mite',-2],[9.4,'leech',2]],
    // The lower crane drops a drone within burst range twice in one wave.
    // It still circles for 2.4s before rushing; the pilot can cross on foot.
    [[0,'drop',2],[.6,'mite',-2],[1.6,'drone',-2],[3.4,'leech',2],[4.5,'mite',-2],
      [5.9,'mite',2],[7.5,'drop',-2],[8.2,'leech',-2],[9.7,'mite',2]],
    [[0,'drop',-2],[.8,'leech',2],[2.1,'mite',2],[3.4,'drone',2],[4.5,'leech',-2],
      [5.6,'mite',2],[7.4,'drop',-2],[8.5,'mite',2],[9.6,'leech',-2]]
  ],
  'n03-r2':[
    [[0,'front',2],[0,'rear',2],[0,'tether',1],[2.1,'drone',-2],[4.9,'mite',-2],
      [6.2,'drone',2],[8.3,'mite',-2]],
    [[0,'drone',2],[.6,'mite',-2],[2.5,'mite',2],[3.5,'drone',-2],[5.1,'mite',2],
      [6.6,'drone',2],[8.5,'mite',-2]],
    [[0,'front',-2],[0,'rear',-2],[0,'tether',-1],[1.5,'drone',2],[3.8,'drone',-2],
      [5.3,'mite',2],[6.9,'drone',2],[9,'mite',-2]]
  ],
  'n03-r3':[
    // At the near berth both ends enter burst range as the 36-frame auto
    // lock expires. At the far berth the switch protocol pushes them away first.
    [[0,'front',2,312],[0,'rear',2,240],[.8,'drone',-2],[2.6,'leech',-2],[4.2,'drone',2],
      [5.8,'leech',-2],[7.3,'drone',-2],[9.1,'leech',2]],
    [[0,'drop',-2],[.7,'leech',2],[2,'drone',2],[3.3,'dockSpider',-2],
      [4.8,'leech',-2],[6.1,'drone',2],[7.5,'drop',-2],[9.2,'leech',2]],
    [[0,'front',-2],[0,'rear',-2],[.6,'drop',2],[2.6,'leech',2],[4,'dockSpider',-2],
      [5.7,'drone',-2],[8.1,'drop',2],[9.5,'leech',-2]]
  ],
  'n03-r4':[
    // The lone fifth brute teaches the repair beam before the shared pair.
    // A trailing mite tempts the pilot to stay in the second burst's echo.
    [[0,'solo',2],[0,'bee',-2],[1.6,'mite',2],[2.9,'drop',-2],[4.1,'mite',2],[5.3,'mite',-2],
      [6.3,'drone',-2],[7.4,'mite',2],[8.8,'mite',-2],[10.2,'drop',2],[11.6,'mite',2]],
    [[0,'front',-2],[0,'rear',-2],[0,'tether',-1],[0,'bee',2],[2.2,'drop',2],[3.6,'mite',-2],
      [5,'mite',2],[6.2,'drone',-2],[7.4,'mite',2],[8.6,'mite',-2],[9.8,'drop',2],[11,'mite',-2]],
    [[0,'front',2],[0,'rear',2],[0,'tether',1],[0,'bee',-2],[2,'drop',-2],[3.5,'mite',2],
      [4.7,'drone',-2],[6.1,'mite',2],[7.4,'mite',-2],[8.8,'mite',2],[9.5,'drop',-2],[11.1,'mite',2]]
  ],
  'n03-e':[
    // A single crane delivers both live ends during the first yellow warning.
    [[0,'drop',-2],[1.7,'mirror',2],[3.8,'drone',-2],[7,'drop',2],[10.5,'solo',-2],[10.5,'drone',-2,132]],
    [[0,'front',2],[0,'rear',2],[1.7,'drone',-2],[3.9,'mirror',2],[6,'dockSac',-2],[8.8,'drop',2]],
    [[0,'drop',2],[2.1,'mirror',-2],[4.5,'dockSac',2],[7.5,'solo',-2],[7.5,'drone',-2]],
    [[0,'front',-2],[0,'rear',-2],[2.5,'drop',2],[5,'mirror',-2],[8.6,'drop',-2]]
  ],
  'n03-b':[
    // Let the earlier drone finish its dive before the opposite crane drops
    // into burst range. An early dispatch must not cost a second crossing.
    [[0,'drop',2],[.8,'mite',-2],[1.8,'drone',2],[3,'mite',-2],[4.4,'solo',2],[5.6,'mite',-2],
      [6.9,'drop',-2],[7.9,'mite',2],[9,'drone',-2],[10.2,'mite',2],[11.4,'mite',-2],[13.4,'drop',2],[13.8,'mite',2]],
    [[0,'front',-2],[0,'rear',-2],[0,'tether',-1],[1.8,'drone',2],[3.5,'mite',-2],[4.7,'drop',2],
      [5.9,'mite',-2],[7.1,'mite',2],[8.4,'drone',-2],[9.6,'mite',2],[10.8,'drop',-2],[12.2,'mite',-2]],
    [[0,'front',2],[0,'rear',2],[0,'tether',1],[1.8,'drop',-2],[3.6,'mite',2],[4.8,'drone',-2],
      [6,'mite',2],[7.2,'mite',-2],[8.4,'drone',2],[9.6,'mite',-2],[10.8,'drop',2],[12.2,'mite',2]],
    // The final drone stays in the manifest until the hub changes sides.
    [[0,'boss',1],[0,'front',1,262],[0,'rear',1,178],[0,'tether',2,180],[0,'relay',-1,334]]
  ]
};
function crossing(s,wave) {
  const c=s.campaign, entries=[...crossings[c.id][wave-1]];
  // Adapt the catalogue shuffle to the closing pair of each wave, keeping
  // both time slots and all pack counts even in waves with just one tank.
  const shuffle=c.level.modifiers.includes(MODIFIER_DEFS.contextShuffle.id);
  if(shuffle) {
    const [a,b]=entries.slice(-2);
    entries.splice(-2,2,[a[0],...b.slice(1)],[b[0],...a.slice(1)]);
  }
  const side=s.rng.combat.pick([-1,1]);
  const types={leech:'injection-leech',mark:'injection-leech',pin:'injection-leech',
    hide:'middle-lurker',spider:'middle-lurker',sac:'middle-lurker',tank:'context-eater',wall:'context-eater',
    mite:'parse-mite',splice:'parse-mite',mirror:'confabulator',boss:c.level.bossEnemy,
    drone:'loop-drone',drop:'loop-drone',front:'dependency-brute',rear:'dependency-brute',tether:'parse-mite',
    dockSpider:'injection-leech',solo:'dependency-brute',bee:'loop-drone',dockSac:'loop-drone',relay:'loop-drone',
    wraith:'quota-wraith',ghost:'service-ghost',reserve:'service-ghost',liftPin:'loop-drone',
    thief:'injection-leech',burrowThief:'middle-lurker',chest:'reward-mimic',
    prism:'quota-wraith',smith:'parse-mite',escort:'service-ghost',flank:'middle-lurker',
    eel:'injection-leech',reefEel:'service-ghost',crab:c.lord || c.vault?'quota-wraith':'middle-lurker',reefBee:'parse-mite',reefSmith:'loop-drone',
    colossus:'memory-colossus',worm:'parse-mite',hunter:'benchmark-stalker',crow:'injection-leech',reviewCrow:'confabulator',
    tower:'parse-mite',coreCrow:'parse-mite'};
  const berth={front:152,rear:80,tether:80,drone:80,drop:314,solo:152,bee:190};
  const current=MODIFIER_DEFS.middleCurrent;
  return entries.map(([time,role,lane,entryY],i)=>{
    const pin=role==='pin' || role==='liftPin', buried=role==='hide' || (!c.reef && !c.vault && role==='flank');
    const type=types[role];
    const boost=!lane && c.level.modifiers.includes(current.id)?1+current.effect.amount:1;
    const wall=role==='wall',splice=role==='splice';
    // The far tower trails the lead by 1.5s: a pilot drawn across by the
    // attached mite can finish one tower and still reach the other on foot.
    const y=entryY??berth[role]??(wall?(lane>0?185:113):buried?78:pin?136:lane===0?155:role==='mirror'?88:48);
    return {type,x:180+side*64*lane,y,role,
      gap:i+1<entries.length?entries[i+1][0]-time:0,pace:(76+wave*6)*boost,
      bonusHp:pin?14:0,mark:role==='mark',slot:(wave+i)%2,pin,buried,boss:role==='boss',
       tank:wall || role==='tank',wall,splice,spider:role==='spider' || role==='dockSpider',sac:role==='sac' || role==='dockSac',swapped:shuffle && i===entries.length-2};
  });
}

// Distribute leftovers towards later waves. All placement rolls happen before
// the first shot, including in the two comparison runs.
export function encounter(s) {
  const c=s.campaign, wave=s.rt.wave, waves=c.level.victory.waves;
  if(crossings[c.id]) return crossing(s,wave);
  const count=p=>Math.floor(p.count*wave/waves)-Math.floor(p.count*(wave-1)/waves);
  const [leeches,mites]=c.level.enemyPacks;
  const types=[];
  for(let i=0;i<Math.max(count(leeches),count(mites));i++) {
    if(i<count(leeches)) types.push(leeches.enemy);
    if(i<count(mites)) types.push(mites.enemy);
  }
  // A sturdier second target in wave two survives the star, making the
  // afterglow outline and the remaining signal time readable on replays.
  if(wave===2) [types[1],types[2]]=[types[2],types[1]];
  const rng=s.rng.combat, side=rng.pick([-1,1]);
  // Mirror complete formations rather than randomising individual enemies
  // onto the centre lane. The second wing needs a player decision even after
  // the free star; later pairs can also be intercepted with area skills.
  const tail=rng.pick([-2,2]);
  // 01 graduates from a centred opener to two opposed wings. The pilot
  // has to pick a side even with a star and automatic emergency cover.
  const lanes=c.electric ? [0,2,-2,2,-2,tail,-tail] : [wave===3?-2:0,2,-2,2,tail];
  // Keep the two opening targets for the star demonstration. On later waves
  // one flanking sprinter and the opposite beacon arrive in the same tick.
  return types.map((type,i)=>({
    type,x:180+side*64*lanes[i],
    escort:wave>1 && i===2,
    y:wave>1 && i===2?92:c.electric && i===1?30:48,
    // At 150 HP the centre can survive eight leaks with two HP. Separate
    // the final 01 leech from the sprinter by more than a long auto-guard.
    gap:i===0 ? (c.electric?0:.35) : i===3 && wave===3 ? (c.electric?.55:1.85) : (c.electric?1.65:1.95)-.13*(wave-1),
    // The wave-two escort survives a 27-point rail hit, but not rail + star.
    bonusHp:wave===2 && i===1 ? 14:wave>1 && i===3?14:0,
    mark:type===leeches.enemy && (i===0 || i===1 || i>=4),
    slot:(wave-1+Math.floor(i/4))%2,
    pace:54+wave*4+(c.electric?8:0)+(wave>1 && i===2?34:0)
  }));
}

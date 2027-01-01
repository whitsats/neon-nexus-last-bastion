const { chromium } = require('playwright');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { mkdirSync } = require('node:fs');
const assert = require('node:assert/strict');
const source = process.env.JUNCTION_SOURCE === '1';
const focus=['core','ring','vault','reef','lab','garden','spire'].find(name=>process.argv.includes(`--${name}`));
const progressBadge=async(p,count)=>{
  const {STAGES}=await import('./campaign/progression.js');
  assert.equal(await p.innerText('#badge'),`已通过 ${count}/${STAGES.length}`);
};
const local = 'http://127.0.0.1';
const url = source ? `${local}/junction/index.html` : pathToFileURL(join(__dirname,'dist','曙光防线-道岔试炼.html')).href;
const out = join(__dirname,'../test-results/junction',source?'source':'offline');
mkdirSync(out,{recursive:true});
const errors=[];
const screen=(page,id)=>page.screenshot({path:join(out,`${id}.png`),scale:'css',animations:'disabled'});
const sizes=[[320,480],[320,568],[360,640],[375,667],[390,844],[500,357],[640,360],[812,375],[844,390],[768,1024],[1024,600],[1366,768],[1920,1080]];
async function open(browser,mobile,trial=true) {
  const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:360,height:640}:{width:1366,height:768},reducedMotion:mobile?'reduce':'no-preference'});
  p.setDefaultTimeout(4000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await p.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(!source && u.protocol==='file:' && r.request().isNavigationRequest()) return r.continue();
    if(source && u.origin===local && /^\/junction\/[a-z0-9_\-/.]+\.(js|css|html|png|svg)$/i.test(u.pathname)) {
      return r.fulfill({path:join(__dirname,'..',u.pathname.slice(1))});
    }
    errors.push(u.pathname); return r.abort();
  });
  await p.clock.install({time:new Date('2026-12-28T00:00:00Z')});
  await p.clock.pauseAt(new Date('2026-12-28T00:00:01Z'));
  await p.goto(`${url}?seed=42`);
  await p.waitForSelector('#start:enabled');
  assert.match(await p.textContent('#depart'),/输入门槛/);
  assert.ok(await p.isHidden('#pick-pass'));
  if(trial) {
    await p.click('#trial-tab');
    assert.match(await p.textContent('#depart'),/试车坪/);
  }
  return p;
}
async function pauseLayout(p) {
  const layout=await p.evaluate(()=>{
    const panel=document.querySelector('#panel'),resume=panel.querySelector('#options .gold');
    const box=resume.getBoundingClientRect(),frame=panel.getBoundingClientRect();
    return {fits:panel.scrollWidth<=panel.clientWidth,visible:box.top>=frame.top && box.bottom<=frame.bottom && box.height>=44,
      reachable:document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===resume};
  });
  assert.deepEqual(layout,{fits:true,visible:true,reachable:true},'resume without scrolling through battle notes');
}
async function playtest(browser) {
  const p=await open(browser,true,false);
  const preview=source?`${url}?playtest=1`:pathToFileURL(join(__dirname,'dist','曙光防线-两章试玩.html')).href;
  // Even a caught read (including the first-departure tip) would fail here.
  await p.addInitScript(()=>{
    window.storageReads=0;
    Object.defineProperty(window,'localStorage',{get(){window.storageReads++;throw Error('no storage on a guest ticket');}});
    // Exercise a user gesture without touching the real clipboard.
    window.copies=[];
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>window.copies.push(value)}});
  });
  await p.goto(preview);await p.waitForSelector('#start:enabled');
  assert.equal(await p.textContent('#panel-title'),'选择试玩起点');
  assert.equal(await p.locator('#options .checkpoint').count(),4);
  assert.doesNotMatch(await p.innerText('#panel'),/引星|余辉|泥靴|黄线|盾墙/);
  await screen(p,'playtest-tickets');
  const pick=i=>p.locator('#options .checkpoint').nth(i).click();
  await pick(1);
  assert.match(await p.innerText('#brief'),/11 沼泽索引官/);
  assert.equal(await p.innerText('#parts'),'28');
  assert.ok(await p.isDisabled('[data-stage="n02-b"]'));
  await p.click('#pick-pass');await pick(2);
  assert.equal(await p.innerText('#parts'),'31');
  assert.match(await p.innerText('#route-rule'),/泥靴精修免费试用/);
  assert.deepEqual(await measure(p,false),[],'playtest ticket must fit as well as the regular ticket');
  await p.setViewportSize({width:390,height:844});
  await p.click('#start');await p.click('#options .gold');
  assert.equal(await p.innerText('#life'),'123/123');
  await p.clock.runFor(810);await p.keyboard.press('p');
  const samples=async()=>Number((await p.innerText('#frame-report')).match(/(\d+) 帧/)[1]);
  const before=await samples();assert.ok(before>35 && before<60);
  assert.match(await p.innerText('#frame-report'),/帧间隔.*脚本/);
  await pauseLayout(p);
  assert.match(await p.innerText('#frame-report'),/竖屏 390 × 844/);
  await screen(p,'playtest-pause');
  await p.clock.runFor(5200);await p.keyboard.press('Escape');await p.clock.runFor(210);
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await p.textContent('#panel-title'),'战斗暂停');
  const resumed=await samples();assert.ok(resumed>before && resumed<=before+15);
  assert.match(await p.innerText('#frame-report'),/超过 50 ms：0/,'no pause-sized frame');
  await p.setViewportSize({width:844,height:390});
  await pauseLayout(p);
  await p.locator('#options .gold').tap();await p.clock.runFor(500);await p.keyboard.press('p');
  await pauseLayout(p);
  const rows=p.locator('#frame-report .frame-view');
  assert.equal(await rows.count(),2);
  const copyBox=await p.locator('#copy-frames').boundingBox(),resumeBox=await p.locator('#options .gold').boundingBox();
  assert.ok(copyBox.height>=44 && copyBox.y+copyBox.height+8<=resumeBox.y,'copy does not overlap the resume control');
  assert.match(await rows.first().innerText(),new RegExp(`竖屏 390 × 844.*${resumed} 帧`));
  const second=await rows.last().innerText();
  assert.match(second,/横屏 844 × 390/);
  const horizontal=Number(second.match(/(\d+) 帧/)[1]);
  assert.ok(horizontal>25 && horizontal<34,'only the landscape segment');
  assert.deepEqual(await p.evaluate(()=>window.copies),[]);
  await screen(p,'playtest-rotation');
  await p.locator('#copy-frames').tap();
  const copied=await p.evaluate(()=>window.copies);
  assert.equal(copied.length,1);
  assert.deepEqual(copied[0].split('\n').map(row=>row.split('|').slice(1,-1).map(cell=>cell.trim())),[
    ['', '竖屏 390 × 844','主线 12 · 种子 42 · 第 1 波暂停',String(resumed),'16.0 / 0.0','0',''],
    ['', '横屏 844 × 390','主线 12 · 种子 42 · 第 1 波暂停',String(horizontal),'16.0 / 0.0','0','']
  ]);
  assert.match(await p.innerText('#copy-status'),/已复制/);
  await p.setViewportSize({width:320,height:480});
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
  await p.click('#copy-frames');
  assert.ok(await p.isVisible('#frame-rows'));
  assert.equal(await p.inputValue('#frame-rows'),copied[0]);
  await pauseLayout(p);
  await screen(p,'playtest-manual');
  await p.keyboard.press('Escape');await p.clock.runFor(300);await p.keyboard.press('p');
  assert.equal(await rows.count(),3);
  assert.match(await rows.last().innerText(),/竖屏 320 × 480/);
  await pauseLayout(p);
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('unavailable');}}}));
  await p.click('#copy-frames');
  assert.ok(await p.isVisible('#frame-rows'),'a rejected write also keeps the text available');
  await p.setViewportSize({width:390,height:844});
  await p.click('#options .back');await p.click('#start');await p.click('#pause');
  assert.match(await p.innerText('#frame-report'),/暂无/,'abandoned run discarded');
  assert.equal(await p.locator('#copy-frames').count(),0);
  await p.click('#options .back');await p.click('#pick-pass');await pick(3);
  await p.click('#logbook');assert.match(await p.innerText('#detail'),/章印 1\/2/);
  await p.getByRole('button',{name:'装备余辉'}).click();
  assert.match(await p.innerText('#detail'),/章印 2\/2/);
  await p.locator('.refine').first().click();await p.click('#options .back');
  assert.equal(await p.innerText('#parts'),'26');
  await p.click('#chapter');
  assert.equal(await p.textContent('#panel-title'),'选择章节');
  await p.getByRole('button',{name:/第三章.*工具港/}).click();
  assert.match(await p.innerText('#brief'),/13 第一次重试/);
  assert.ok(await p.isDisabled('[data-stage="n03-r2"]'));
  await p.click('#chapter');await p.getByRole('button',{name:/第一章/}).click();
  await p.click('[data-stage="n01-r1"]');
  await p.click('#pick-pass');await p.click('#options .back');
  assert.equal(await p.innerText('#parts'),'26','cancel keeps this ticket');
  await p.click('#pick-pass');await pick(0);
  assert.equal(await p.innerText('#parts'),'0');assert.ok(await p.isHidden('#chapter'));
  await p.click('#start');assert.equal(await p.textContent('#panel-title'),'操作提示');
  await p.click('#options .gold');
  for(let n=0;n<12;n++) {
    await p.clock.runFor(3500);
    if(!await p.isVisible('#panel')) continue;
    if(await p.textContent('#panel-title')==='防线失守') break;
    await p.click('#options button:first-child');
  }
  assert.equal(await p.textContent('#panel-title'),'防线失守');
  assert.ok(await samples()>500);assert.ok(await p.isHidden('#problem'));
  assert.equal(await rows.count(),1);
  assert.match(await p.inputValue('#frame-rows'),/主线 01 · 种子 42 · 失守/);
  assert.equal(await p.evaluate(()=>window.copies.length),1,'copy only by explicit action');
  assert.equal(await p.evaluate(()=>window.storageReads),0);
  await p.reload();await p.waitForSelector('#start:enabled');
  assert.equal(await p.textContent('#panel-title'),'选择试玩起点');
  assert.equal(await p.innerText('#parts'),'0');
  assert.equal(await p.evaluate(()=>window.storageReads),0);
  await p.close();console.log('Playtest: isolated tickets, no storage access, resume, viewport samples, copy and fallback, restart and reload PASS');
}
async function campaign(browser) {
  const p=await open(browser,true,false);
  const saved=()=>p.evaluate(()=>localStorage.getItem('dawn.junction.v3'));
  const chapter=async name=>{await p.click('#chapter');await p.getByRole('button',{name}).click();};
  const swap=name=>p.getByRole('button',{name,exact:true}).click();
  let touched=!!focus;
  if(touched) {
    // Focused regression: continue a previous release's v3 ticket.
    const {defaults}=await import('./kit.js'),{STAGES}=await import('./campaign/progression.js');
    const [count,previous,check]={
      spire:[18,/18 工具环枢纽/,spire],garden:[24,/24 限流尖塔主机/,garden],lab:[30,/30 幻觉园丁/,lab],
      reef:[36,/36 格式守门人/,reef],vault:[42,/42 503 礁主/,vault],ring:[48,/48 OOM 典藏体/,ring],
      core:[54,/54 基准裁判/,core]
    }[focus];
    const book=defaults(),cleared=STAGES.slice(0,count).map(l=>l.id);
    Object.assign(book,{parts:count/6*8-4,secondary:'fan',talents:{1:['deep-scan']}});
    // Match the offensive pairing selected at 51 in the full route.
    if(focus==='core') Object.assign(book,{crew:3,skills:['burst','rush']});
    const mastered=['afterglow','boots','cutter','beat','sight','slip','wait','clear','shift'].slice(0,count/6);
    Object.assign(book.campaign,{cleared,selected:cleared.at(-1),equipped:['boots',mastered.at(-1)],mastered,seeds:Object.fromEntries(cleared.map(id=>[id,42]))});
    await p.evaluate(book=>{localStorage.setItem('dawn.junction.v3',JSON.stringify(book));localStorage.setItem('dawn.campaign.controls.v4','1');},book);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#brief'),previous);
    await check();
    await p.close();return;
  }
  assert.ok(await p.isDisabled('[data-stage="n01-r2"]'));
  assert.ok(await p.isDisabled('[data-stage="n01-r3"]'));
  assert.ok(await p.isDisabled('[data-stage="n01-r4"]'));
  assert.ok(await p.isDisabled('[data-stage="n01-e"]'));
  assert.ok(await p.isDisabled('[data-stage="n01-b"]'));
  assert.ok(await p.isHidden('#chapter'));
  assert.equal(await p.locator('[data-stage]').count(),6);
  assert.deepEqual(await measure(p,false),[]);
  await p.setViewportSize({width:390,height:844});
  await screen(p,'campaign-station');
  await p.click('#trial-tab'); await p.click('#campaign-tab');
  await p.click('#start');
  assert.match(await p.innerText('#detail'),/标记/);
  await p.click('#options .gold');
  assert.doesNotMatch(await p.getAttribute('#arena','aria-label'),/道岔/);
  await p.clock.runFor(1830);
  assert.ok(await p.locator('#dash-right.perfect').count());
  await screen(p,'dash-window');
  await p.locator('#dash-right').tap();
  await p.clock.runFor(290);
  assert.ok(await p.isDisabled('#dash-left'));
  assert.equal(await p.textContent('#life'),'120/120');
  await screen(p,'perfect-dodge');
  assert.deepEqual(await measure(p,true),[],'cooldown captions fit on small screens');
  await p.setViewportSize({width:390,height:844});
  // Drive by the frontmost enemy drawn on the canvas, never by internal state.
  function watchEnemies() { return p.locator('#arena').evaluate(canvas=>{
    const ctx=canvas.getContext('2d'),draw=ctx.drawImage,fill=ctx.fillText;
    let front=0;
    ctx.fillText=function(text) {
      if(text==='缺口') canvas.dataset.gap='1';
      if(String(text).startsWith('解析器 Ⅱ')) canvas.dataset.second='1';
      if(String(text).includes('腐化倒计时')) canvas.dataset.rot='1';
      if(String(text).startsWith('落点')) canvas.dataset.bridge='1';
      if(String(text).startsWith('泥带')) canvas.dataset.mud='1';
      if(String(text).includes('泥靴 · 免减速')) canvas.dataset.boots='1';
      if(String(text).startsWith('泄泥口')) canvas.dataset.outlet='1';
      if(String(text).includes('扩张 2/2')) canvas.dataset.flood='1';
      if(String(text).includes('蓄泥囊')) canvas.dataset.sac='1';
      if(String(text).includes('横移一轨')) canvas.dataset.shift='1';
      if(/余辉接力 [0-9.]+s/.test(text)) canvas.dataset.relay='1';
      if(String(text).includes('破囊 · 留泥')) canvas.dataset.spill='1';
      if(String(text).startsWith('黄线 ')) canvas.dataset.preview='1';
      if(String(text).startsWith('低血优先')) canvas.dataset.lowest='1';
      if(String(text).startsWith('守门者 Ⅰ')) canvas.dataset.walls='1';
      if(String(text).startsWith('守门者 Ⅱ')) canvas.dataset.tide='1';
      if(String(text).startsWith('洪潮 ')) canvas.dataset.surge='1';
      if(/绕行 [123]\/3/.test(text)) canvas.dataset.orbit='1';
      if(text==='直冲') canvas.dataset.dive='1';
      if(/^共享护盾 ·/.test(text)) canvas.dataset.shared='1';
      if(/^已断链 ·/.test(text)) canvas.dataset.unlinked='1';
      if(/剪线 [0-9.]+s/.test(text)) canvas.dataset.cutter='1';
      if(/剪线 2\.0s/.test(text)) canvas.dataset.master='1';
      if(/^补链蜂 [0-9.]+s/.test(text)) canvas.dataset.bee='1';
      if(text==='修复') canvas.dataset.repair='1';
      if(text==='杂讯') canvas.dataset.noise='1';
      if(/^假端 /.test(text)) canvas.dataset.bait='1';
      if(/^枢纽 Ⅰ/.test(text)) canvas.dataset.anchors='1';
      if(/^枢纽 Ⅱ/.test(text)) canvas.dataset.hub='1';
      if(/^重连蜂 /.test(text)) canvas.dataset.reconnect='1';
      if(/剪线试用/.test(text)) canvas.dataset.loan='1';
      if(/^429 /.test(text)) canvas.dataset.tempo='1';
      if(/^青弧 [0-9]/.test(text)) canvas.dataset.arc='1';
      if(/^换轨 [0-9]/.test(text)) canvas.dataset.warp='1';
      if(/^停伤 [0-9]/.test(text)) canvas.dataset.outage='1';
      if(/^计数炮 [0-9]/.test(text)) canvas.dataset.cannon='1';
      if(/^主机 Ⅱ/.test(text)) canvas.dataset.mainframe='1';
      if(/节拍试用/.test(text)) canvas.dataset.beat='1';
      if(/^落粉 [0-9]/.test(text)) canvas.dataset.pollen='1';
      if(/^盗票鼠 [0-9]/.test(text)) canvas.dataset.mouse='1';
      if(/^展开 [0-9]/.test(text)) canvas.dataset.unfold='1';
      if(/^闪票 [0-9]/.test(text)) canvas.dataset.ticket='1';
      if(text==='拟像') canvas.dataset.chest='1';
      if(/^黄线 [0-9]/.test(text)) canvas.dataset.yellow='1';
      if(/真视试用/.test(text)) canvas.dataset.sight='1';
      if(/纠偏 [0-9]/.test(text)) canvas.dataset.correct='1';
      if(/^园丁 Ⅰ/.test(text)) canvas.dataset.root='1';
      if(/^园丁 Ⅱ/.test(text)) canvas.dataset.gardener='1';
      if(/^破绽 [0-9]/.test(text)) canvas.dataset.exposed='1';
      if(text==='折光棱') canvas.dataset.prism='1';
      if(/^折射 /.test(text)) canvas.dataset.refract='1';
      if(/^错位匠/.test(text)) canvas.dataset.smith='1';
      if(/金闸回冲/.test(text)) canvas.dataset.rollback='1';
      if(text==='影子') canvas.dataset.shadow='1';
      if(/穿隙试用/.test(text)) canvas.dataset.slip='1';
      if(/^守门人 Ⅱ/.test(text)) canvas.dataset.keeper='1';
      if(/第二环/.test(text)) canvas.dataset.double='1';
      if(/在途 [1-9]/.test(text)) canvas.dataset.debt='1';
      if(/^回港鳗/.test(text)) canvas.dataset.eel='1';
      if(/^缓存蟹/.test(text)) canvas.dataset.crab='1';
      if(/候车试用/.test(text)) canvas.dataset.wait='1';
      if(/^礁主 Ⅱ/.test(text)) canvas.dataset.lord='1';
      if(text==='换位残影') canvas.dataset.feint='1';
      if(text==='真落点') canvas.dataset.landing='1';
      if(/^记忆块 [1-4]/.test(text)) canvas.dataset.page='1';
      if(/^吞页虫/.test(text)) canvas.dataset.worm='1';
      if(/^压印 [0-9]/.test(text)) canvas.dataset.press='1';
      if(/清障试用/.test(text)) canvas.dataset.clear='1';
      if(/^典藏体 Ⅰ/.test(text)) canvas.dataset.lock='1';
      if(/^典藏体 Ⅱ/.test(text)) canvas.dataset.curator='1';
      if(text==='猎手') canvas.dataset.hunter='1';
      if(/^复写鸦/.test(text)) canvas.dataset.crow='1';
      if(/^复写回放 [0-9]/.test(text)) canvas.dataset.copy='1';
      if(/抗 20%/.test(text)) canvas.dataset.resist='1';
      if(text==='猎手 · 1 血') canvas.dataset.imitator='1';
      if(/换挡试用/.test(text)) canvas.dataset.shift='1';
      if(/^裁判 Ⅰ/.test(text)) canvas.dataset.judge='1';
      if(/^裁判 Ⅱ/.test(text)) canvas.dataset.verdict='1';
      if(text==='镜像') canvas.dataset.reflection='1';
      if(text==='灯塔电池') canvas.dataset.battery='1';
      if(/^仲裁 · 共盾/.test(text)) canvas.dataset.shielding='1';
      if(/^仲裁 · 护甲/.test(text)) canvas.dataset.armour='1';
      if(/^仲裁 · 抗性/.test(text)) canvas.dataset.resisting='1';
      if(/接力试用/.test(text)) canvas.dataset.handoff='1';
      if(/^核心 Ⅰ/.test(text)) canvas.dataset.chain='1';
      if(/^核心 Ⅱ/.test(text)) canvas.dataset.release='1';
      if(/^核心 Ⅲ/.test(text)) canvas.dataset.final='1';
      assertText(text);
      function assertText(t) { if(/undefined|NaN/.test(t)) throw new Error(`invalid canvas text: ${t}`); }
      return fill.apply(this,arguments);
    };
    ctx.drawImage=function(image,x,y,w,h) {
      if(h===500) { front=0;canvas.dataset.aim='180';canvas.dataset.gap=''; }
      if((w===42 || w===56) && y+w/2>front) { front=y+w/2; canvas.dataset.aim=String(x+w/2); }
      if(w===96 && y+48>front) { front=y+48;canvas.dataset.aim=String(x+48); }
      return draw.apply(this,arguments);
    };
  }); }
  await watchEnemies();
  async function finish(waves=3,parser=false,cues=[],scoring=false) {
    let upgrades=0,breaks=0,merged=0;
    let gap=false,second=false;
    const arena=p.locator('#arena'), rect=await arena.boundingBox();
    const captured=new Set();
    // Allow all 180 simulation seconds and the upgrade / refit dialogs.
    for(let i=0;i<Math.ceil(180000/390)+waves+3;i++) {
      if(await p.isVisible('dialog')) {
        const title=await p.textContent('#panel-title');
        if(title==='选择强化') {
          upgrades++;
          if((await p.textContent('#context')).includes('波间整备')) {
            merged++;
            if(scoring) assert.match(await p.innerText('#detail'),/下波首只猎手 · (普攻|技能|列车|引星)抗性 20%/);
            assert.match(await p.innerText('#detail'),/生命已满|修复 \+/);
            assert.match(await p.innerText('#detail'),/选好即进入第/);
            if(merged===1) await screen(p,'combined-refit');
          }
          if(upgrades===2) {
            assert.match(await p.textContent('.offer.evolve'),/进化为轨道歼灭炮/);
            await p.click('.offer.evolve');
            assert.equal(await p.textContent('#ammo'),'轨道歼灭炮');
          } else await p.click('.offer:first-child');
          assert.ok(await p.isHidden('dialog'),'no second panel on the same tick');
        }
        else if(title==='波间整备') {
          breaks++;await p.click('#options .gold');
          if(parser) { await p.clock.runFor(220);await screen(p,'parser-core'); }
        }
        else break;
      } else {
        const x=Number(await arena.getAttribute('data-aim'))||180;
        await p.mouse.move(rect.x+rect.width*x/360,rect.y+rect.height*.65);
        await p.mouse.down(); await p.clock.runFor(390); await p.mouse.up();
        if(parser && !gap && await arena.getAttribute('data-gap')) {
          gap=true;await screen(p,'parser-gap');
        }
        if(parser && !second && await arena.getAttribute('data-second')) {
          second=true;await screen(p,'parser-swap');
        }
        for(const key of cues) {
          if(!captured.has(key) && await arena.getAttribute(`data-${key}`)) {
            captured.add(key);await screen(p,`gate-${key}`);
          }
        }
        if(!touched && !await p.isVisible('dialog') && await p.isEnabled('[data-key=support]')) {
          const cdp=await p.context().newCDPSession(p);
          const stick=await p.locator('#stick').boundingBox(), key=await p.locator('[data-key=support]').boundingBox();
          const move={id:1,x:stick.x+stick.width*.8,y:stick.y+stick.height/2};
          const tap={id:2,x:key.x+key.width/2,y:key.y+key.height/2};
          const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
          await screen(p,'phone-aim');
          await touch('touchStart',move); await touch('touchStart',move,tap);
          assert.equal(await p.getAttribute('#stick','aria-valuenow'),'1');
          assert.equal(await p.textContent('[data-key=support] small'),'0/6');
          await touch('touchEnd'); await cdp.detach(); touched=true;
          await p.clock.runFor(175); await screen(p,'phone-train');
        }
      }
    }
    assert.equal(upgrades,2);assert.equal(breaks+merged,waves-1);assert.ok(merged>=1);
    if(parser) assert.ok(gap && second,'visible gap warning and second phase');
    assert.ok(await p.isVisible('dialog'));
  };
  await finish();
  assert.ok(touched,'dispatch using second thumb while moving');
  assert.match(await p.innerText('#detail'),/冲刺 1 次 · 完美闪避 1 次/);
  assert.match(await p.innerText('#detail'),/引星 I/);
  assert.match(await p.innerText('#options'),/深潜延长/);
  await screen(p,'campaign-unlock');
  await p.click('#options .purchase');
  assert.match(await p.innerText('#detail'),/6 → 8 秒/);
  await p.click('#options .gold');
  await p.clock.runFor(735);
  assert.match(await p.textContent('#score'),/引星 1/);
  await screen(p,'campaign-star');
  await finish();
  assert.match(await p.innerText('#detail'),/余辉/);
  await screen(p,'campaign-end');
  await p.reload(); await p.waitForSelector('#start:enabled');
  // Reload creates a fresh canvas. Without this the comparison pilot never moves.
  await watchEnemies();
  assert.equal(await p.innerText('#parts'),'2');
  assert.match(await p.innerText('#talent'),/核心等级 2/);
  assert.match(await p.innerText('#route-rule'),/余辉/);
  assert.match(await p.innerText('#depart'),/不要站在中间/);
  assert.ok(await p.isDisabled('[data-stage="n01-r4"]'));
  await p.click('#kit .secondary');
  assert.match(await p.innerText('#options'),/折轨雷/);
  await p.locator('.offer').filter({hasText:'燕尾雷'}).click();
  assert.match(await p.innerText('#kit'),/燕尾雷/);
  await p.click('#kit .secondary');
  await p.locator('.offer').filter({hasText:'互换主副'}).click();
  assert.match(await p.innerText('#kit'),/破城钉/);
  await p.click('#kit button:first-child');
  await p.locator('.offer').filter({hasText:'互换主副'}).click();
  assert.deepEqual(await measure(p,false),[],'six stage ticket with both weapons');
  await p.setViewportSize({width:390,height:844});await screen(p,'campaign-pair');
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.match(await p.innerText('#kit'),/燕尾雷/);
  await p.click('#start');await p.clock.runFor(750);
  assert.match(await p.textContent('#score'),/引星 1/);
  assert.match(await p.textContent('#linked'),/燕尾雷/);
  await screen(p,'campaign-reveal');
  await p.clock.runFor(650);await screen(p,'campaign-scan');
  assert.deepEqual(await measure(p,true),[],'long stage name and paired weapon fit');
  await p.setViewportSize({width:390,height:844});
  // Changing orientation releases input and resets the RAF accumulator.
  // Follow the first rendered gold cue, not a single wall-clock sample.
  for(let i=0;i<20 && !await p.locator('#dash-left.perfect').count();i++) await p.clock.runFor(40);
  assert.ok(await p.locator('#dash-left.perfect').count(),'03 first ambush should display its gold cue');
  await p.locator('#dash-left').tap(); await p.clock.runFor(250);
  assert.equal(await p.innerText('#life'),'120/120');
  await finish();
  assert.match(await p.innerText('#detail'),/避开伏击/);
  assert.match(await p.innerText('#detail'),/燕尾雷 ×[1-9]/);
  assert.match(await p.innerText('#options'),/04 · 冷读连线/);
  await p.click('#options .gold');await p.clock.runFor(310);
  await screen(p,'campaign-pin');
  assert.equal(await p.getAttribute('#arena','data-shift'),'1');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/余辉接力.*横移一轨.*4 秒/);
  await p.click('#options .gold');await finish(3,false,['relay']);
  assert.equal(await p.getAttribute('#arena','data-relay'),'1');
  assert.match(await p.innerText('#detail'),/余辉接力 [1-9]/);
  assert.match(await p.innerText('#detail'),/拆钉回冲 [1-9]/);
  assert.match(await p.innerText('#detail'),/回冲击破 [1-9]/);
  assert.match(await p.innerText('#detail'),/余辉精修/);
  await screen(p,'campaign-four');
  assert.match(await p.innerText('#options .gold'),/05 · 注入审计/);
  await p.click('#options .back');await p.click('#logbook');
  await progressBadge(p,4);
  assert.match(await p.innerText('.refine'),/还差 4 件/);assert.ok(await p.isDisabled('.refine'));
  await p.click('#options .back');
  assert.match(await p.innerText('#brief'),/注入审计 · 4 波/);
  assert.ok(await p.isDisabled('[data-stage="n01-b"]'));
  await p.click('#start');await p.clock.runFor(220);await screen(p,'audit-mirrors');
  await finish(4);assert.match(await p.innerText('#detail'),/误击分身/);
  assert.match(await p.innerText('#options .gold'),/06 · 首个解析器/);
  await p.click('#options .gold');await p.click('#pause');
  assert.match(await p.innerText('#detail'),/余辉精修试用/);
  await p.click('#options .gold');await finish(4,true);
  assert.match(await p.innerText('#detail'),/打断脉冲/);
  assert.match(await p.innerText('#detail'),/纪念票/);assert.match(await p.innerText('#detail'),/120 → 123/);
  assert.match(await p.innerText('#detail'),/零件 \+5.*库存 14/);await screen(p,'campaign-ticket');
  assert.match(await p.innerText('#options .gold'),/07 · 腐化计时/);
  await p.click('#options .back');assert.match(await p.innerText('#brief'),/07 腐化计时/);
  assert.ok(await p.isDisabled('[data-stage="n02-r2"]'));
  assert.equal(await p.locator('[data-stage]').count(),6);
  assert.ok(await p.isDisabled('[data-stage="n02-e"]'));assert.ok(await p.isDisabled('[data-stage="n02-b"]'));
  assert.ok(await p.isDisabled('[data-stage="n02-r3"]'));
  assert.ok(await p.isDisabled('[data-stage="n02-r4"]'));
  await p.click('#chapter');assert.match(await p.innerText('#brief'),/06 首个解析器/);
  assert.match(await p.innerText('#chapter'),/07–12/);
  await p.click('#logbook');await progressBadge(p,6);
  assert.ok(await p.isEnabled('.refine'));await p.click('#options .back');
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.match(await p.innerText('#brief'),/首个解析器 · 4 波/);
  assert.doesNotMatch(await p.innerText('#route-rule'),/试用|已精修/);
  await p.click('#logbook');assert.match(await p.innerText('#detail'),/纪念票/);
  await p.click('.refine');assert.match(await p.innerText('#detail'),/已精修/);
  await p.click('#options .back');assert.equal(await p.innerText('#parts'),'4');
  assert.deepEqual(await measure(p,false),[],'six finished stops and refined stamp');
  await p.setViewportSize({width:390,height:844});
  await p.click('#start');assert.equal(await p.innerText('#life'),'123/123');
  await p.click('#pause');await p.click('#options .back');
  // A six-clear v3 file used to select 06. It must not require a rematch.
  await p.click('#chapter');assert.match(await p.innerText('#depart'),/腐化计时/);
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.match(await p.innerText('#brief'),/07 腐化计时/);
  assert.deepEqual(await measure(p,false),[],'wetland chapter selector');
  await p.setViewportSize({width:390,height:844});await screen(p,'marsh-station');
  await p.click('#start');await p.clock.runFor(240);await screen(p,'marsh-shell');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/每 20 秒/);
  await p.click('#options .gold');await finish();
  assert.equal(await p.getAttribute('#arena','data-rot'),'1');
  assert.match(await p.innerText('#detail'),/引星 II/);assert.match(await p.innerText('#detail'),/14 → 18/);
  assert.match(await p.innerText('#detail'),/未受击/);assert.match(await p.innerText('#options .gold'),/08 · 中段潮汐/);
  await p.click('#options .gold');await p.clock.runFor(320);await screen(p,'marsh-bridge');
  assert.equal(await p.getAttribute('#arena','data-bridge'),'1');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/引星 II/);
  await p.click('#options .gold');await p.clock.runFor(1100);await finish();
  assert.equal(await p.getAttribute('#arena','data-mud'),'1');
  assert.match(await p.innerText('#detail'),/泥靴/);assert.match(await p.innerText('#detail'),/保留余辉/);
  assert.match(await p.innerText('#detail'),/截断桥索/);assert.match(await p.innerText('#options .gold'),/09 · 沼泽换位/);
  await p.click('#options .back');assert.match(await p.innerText('#brief'),/09 沼泽换位/);
  await p.click('[data-stage="n02-r2"]');await p.click('#logbook');await progressBadge(p,8);
  assert.equal(await p.locator('.refine').count(),0,'boots cannot be bought at 08');
  assert.match(await p.innerText('#detail'),/已装备 · 余辉/);
  await p.getByRole('button',{name:/换上泥靴/}).click();assert.match(await p.innerText('#detail'),/已装备 · 泥靴/);
  await screen(p,'marsh-stamps');await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.equal(await p.innerText('#parts'),'10');assert.match(await p.innerText('#route-rule'),/引星 II.*泥靴/);
  await p.click('#logbook');await p.click('#options .gold');
  assert.equal(await p.innerText('#life'),'123/123');await p.clock.runFor(1350);
  const field=await p.locator('#arena').boundingBox();
  const landing=Number(await p.getAttribute('#arena','data-aim'));
  await p.mouse.move(field.x+field.width*landing/360,field.y+field.height*.65);
  await p.mouse.down();await p.clock.runFor(570);await p.mouse.up();
  assert.equal(await p.getAttribute('#arena','data-boots'),'1');await screen(p,'marsh-boots');
  await p.click('#pause');await p.click('#options .back');
  // Restore the old end-of-route selection without replaying 08 for a reward.
  assert.match(await p.innerText('#brief'),/08 中段潮汐/);
  assert.ok(await p.isDisabled('[data-stage="n02-r4"]'));
  await p.click('[data-stage="n02-r3"]');assert.match(await p.innerText('#route-rule'),/泥靴已装/);
  assert.deepEqual(await measure(p,false),[],'six wetland stops, including two-digit 10');
  await p.setViewportSize({width:390,height:844});await screen(p,'flood-station');
  await p.click('#start');await p.clock.runFor(180);await screen(p,'flood-pin');
  assert.equal(await p.getAttribute('#arena','data-outlet'),'1');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/泄泥口.*10 秒/);
  assert.match(await p.innerText('#detail'),/金钉回冲/);await p.click('#options .gold');await finish();
  assert.equal(await p.getAttribute('#arena','data-flood'),'1');
  assert.match(await p.innerText('#detail'),/泥区扩张 2 次/);
  assert.match(await p.innerText('#detail'),/泥靴触发 [1-3] 次/);
  assert.match(await p.innerText('#detail'),/拆钉回冲 [1-9]/);
  assert.match(await p.innerText('#options .gold'),/10 · 丢失的重心/);
  await p.click('#options .gold');await p.clock.runFor(210);await screen(p,'flood-sac');
  assert.equal(await p.getAttribute('#arena','data-sac'),'1');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/蓄泥囊.*排泥/);
  assert.doesNotMatch(await p.innerText('#detail'),/余辉接力/,'boots alone do not light the track');
  await p.click('#options .gold');await p.clock.runFor(800);await screen(p,'flood-spill');
  await finish();assert.equal(await p.getAttribute('#arena','data-spill'),'1');
  assert.match(await p.innerText('#detail'),/破囊 [1-6] 次.*排泥 [1-6] 次/);
  assert.match(await p.innerText('#detail'),/泥靴精修/);assert.match(await p.innerText('#detail'),/库存 14/);
  assert.match(await p.innerText('#options .gold'),/前往 11/);await screen(p,'flood-end');
  await p.click('#options .back');assert.match(await p.innerText('#brief'),/11 沼泽索引官/);
  await p.click('[data-stage="n02-r4"]');await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.match(await p.innerText('#brief'),/10 丢失的重心/);
  assert.ok(await p.isDisabled('[data-stage="n02-b"]'));
  await p.click('#logbook');await progressBadge(p,10);
  assert.match(await p.innerText('.refine'),/精修泥靴.*10 零件/);await p.click('#options .back');
  await p.click('[data-stage="n02-e"]');await p.click('#start');await p.click('#pause');
  assert.match(await p.innerText('#detail'),/黄线.*12 秒/);await p.click('#options .gold');
  await finish(4,false,['preview','lowest']);
  for(const key of ['preview','lowest']) assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
  assert.match(await p.innerText('#detail'),/索敌切换 [1-9].*误击分身/);
  assert.match(await p.innerText('#detail'),/零件 \+3.*库存 17/);
  assert.match(await p.innerText('#options .gold'),/前往 12/);await p.click('#options .back');
  assert.match(await p.innerText('#route-rule'),/泥靴精修免费试用/);
  assert.deepEqual(await measure(p,false),[],'last stop and boot trial');
  await p.setViewportSize({width:390,height:844});await screen(p,'gate-station');
  await p.click('#start');assert.equal(await p.innerText('#life'),'123/123');await p.click('#pause');
  assert.match(await p.innerText('#detail'),/泥靴精修试用/);assert.match(await p.innerText('#detail'),/双盾墙/);
  assert.equal(await p.locator('#frame-report,#copy-frames').count(),0,'no diagnostics on a regular ticket');
  await pauseLayout(p);
  await p.click('#options .gold');assert.deepEqual(await measure(p,true),[],'long boss title');
  await p.setViewportSize({width:390,height:844});await finish(4,false,['walls','tide','surge']);
  for(const key of ['walls','tide','surge']) assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
  assert.match(await p.innerText('#detail'),/上下文沼泽 · 纪念票/);assert.match(await p.innerText('#detail'),/123 → 126/);
  assert.match(await p.innerText('#detail'),/第二章印槽/);assert.match(await p.innerText('#detail'),/免费试用泥靴精修/);
  const usage=(await p.innerText('#detail')).match(/泥靴触发 (\d+) 次 · 各波 ([012] \/ [012] \/ [012] \/ [012])/);
  assert.ok(usage,'the trial should report four separate boot counts');
  assert.equal(usage[2].split(' / ').reduce((sum,n)=>sum+Number(n),0),Number(usage[1]));
  assert.match(await p.innerText('#detail'),/洪潮伤害/);assert.match(await p.innerText('#detail'),/零件 \+5.*库存 22/);
  assert.match(await p.innerText('#options .gold'),/前往 13 · 第一次重试/);await screen(p,'gate-end');
  assert.equal(JSON.parse(await saved()).campaign.selected,'n03-r1');
  await p.click('#options .growth');await progressBadge(p,12);
  assert.equal(await p.locator('.souvenir').count(),2);assert.match(await p.innerText('#detail'),/章印 1\/2/);
  assert.match(await p.innerText('.refine'),/精修泥靴.*10 零件/);await p.click('.refine');
  assert.match(await p.innerText('#detail'),/泥靴（已精修）.*5 秒/);
  assert.equal(await p.locator('.refine').count(),0);await screen(p,'flood-refined');
  await p.getByRole('button',{name:/装备余辉/}).click();assert.match(await p.innerText('#detail'),/章印 2\/2/);
  await screen(p,'gate-stamps');
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.equal(await p.innerText('#parts'),'12');assert.match(await p.innerText('#route-rule'),/泥靴已精修.*余辉已精修/);
  assert.match(await p.innerText('#brief'),/12 丢失中段的守门者/);
  assert.deepEqual(await measure(p,false),[],'six cleared stations and both stamps');
  await p.setViewportSize({width:390,height:844});
  await p.click('#logbook');await p.click('#options .gold');assert.equal(await p.innerText('#life'),'126/126');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/泥靴已精修/);assert.match(await p.innerText('#detail'),/余辉已精修/);
  assert.doesNotMatch(await p.innerText('#detail'),/试用/);
  await p.click('#options .back');await p.click('#logbook');
  await p.getByRole('button',{name:/卸下泥靴/}).click();await p.click('#options .back');
  assert.doesNotMatch(await p.innerText('#route-rule'),/泥靴/);
  assert.match(await p.innerText('#route-rule'),/余辉已精修/);
  await p.click('#logbook');await p.getByRole('button',{name:'装备泥靴'}).click();await p.click('#options .back');
  await chapter(/第三章.*工具港/);
  assert.equal(await p.locator('[data-stage]').count(),6);assert.ok(await p.isDisabled('[data-stage="n03-r2"]'));
  assert.ok(await p.isDisabled('[data-stage="n03-e"]'));assert.ok(await p.isDisabled('[data-stage="n03-b"]'));
  assert.ok(await p.isDisabled('[data-stage="n03-r3"]'));assert.ok(await p.isDisabled('[data-stage="n03-r4"]'));
  assert.match(await p.innerText('#brief'),/13 第一次重试/);
  assert.deepEqual(await measure(p,false),[],'tool bay with two stamps and chapter switcher');
  await p.setViewportSize({width:390,height:844});await screen(p,'harbor-station');
  await p.click('#start');await p.clock.runFor(360);await screen(p,'harbor-orbit');
  assert.equal(await p.getAttribute('#arena','data-orbit'),'1');
  await p.click('#pause');await pauseLayout(p);assert.match(await p.innerText('#detail'),/工具回响.*1.4 秒/);
  await p.click('#options .gold');await p.clock.runFor(2200);
  assert.equal(await p.getAttribute('#arena','data-dive'),'1');await finish();
  assert.match(await p.innerText('#detail'),/引星 III/);assert.match(await p.innerText('#detail'),/18 → 22/);
  assert.match(await p.innerText('#detail'),/回响伤害/);assert.match(await p.innerText('#detail'),/零件 \+4.*库存 16/);
  assert.match(await p.innerText('#options .gold'),/前往 14 · 断开依赖/);await p.click('#options .gold');
  await p.clock.runFor(150);assert.equal(await p.getAttribute('#arena','data-shared'),'1');await screen(p,'harbor-link');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/共享护盾.*18%/);
  assert.match(await p.innerText('#detail'),/引星 III · 22 伤害/);
  await p.click('#options .gold');await finish();
  assert.equal(await p.getAttribute('#arena','data-unlinked'),'1');
  assert.match(await p.innerText('#detail'),/永久章印 · 剪线/);assert.match(await p.innerText('#detail'),/保留余辉和泥靴/);
  assert.match(await p.innerText('#detail'),/零件 \+2.*库存 18/);
  assert.match(await p.innerText('#options .gold'),/前往 15 · 循环与地狱/);await screen(p,'harbor-end');
  assert.equal(JSON.parse(await saved()).campaign.selected,'n03-r3');
  await p.click('#options .growth');await progressBadge(p,14);
  assert.equal(await p.locator('.refine').count(),0,'no early cutter refinement');
  const full=await saved();await p.setViewportSize({width:320,height:480});
  await swap('换上剪线');await swap('取消');assert.equal(await saved(),full);
  await swap('换上剪线');await screen(p,'harbor-slots');
  await swap('替换槽 2 · 泥靴');await swap('换上泥靴');await swap('替换槽 1 · 余辉');
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.equal(await p.innerText('#parts'),'18');assert.match(await p.innerText('#route-rule'),/引星 III.*剪线已装/);
  assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','cutter']);
  assert.match(await p.innerText('#brief'),/14 断开依赖/);
  assert.ok(await p.isEnabled('[data-stage="n03-r3"]'));assert.ok(await p.isDisabled('[data-stage="n03-r4"]'));
  assert.deepEqual(await measure(p,false),[],'14-stop save can continue');await p.setViewportSize({width:390,height:844});
  const equipped=await saved();await p.click('#logbook');await p.click('#options .gold');
  await p.clock.runFor(540);assert.equal(await p.getAttribute('#arena','data-cutter'),'1');await screen(p,'harbor-cut');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/剪线 1 次/);
  await p.click('#options .back');assert.equal(await saved(),equipped);
  await p.click('[data-stage="n03-r3"]');assert.match(await p.innerText('#brief'),/15 循环与地狱/);
  assert.match(await p.innerText('#route-rule'),/泥靴已精修.*剪线已装/);
  await p.click('#start');await p.click('#pause');await pauseLayout(p);
  assert.match(await p.innerText('#detail'),/原地.*余震/);assert.match(await p.innerText('#detail'),/渡桥蛛/);
  assert.doesNotMatch(await p.innerText('#detail'),/冷却多 1.5|中线伏击|拼接螨/);
  await p.click('#options .gold');await finish(3,false,['bridge']);
  assert.equal(await p.getAttribute('#arena','data-bridge'),'1');
  assert.match(await p.innerText('#detail'),/交替断链.*剪线/);assert.match(await p.innerText('#detail'),/余震伤害/);
  assert.match(await p.innerText('#detail'),/零件 \+2.*库存 20/);
  assert.match(await p.innerText('#options .gold'),/前往 16 · 港口拥堵/);
  await p.click('#options .gold');await p.clock.runFor(160);await screen(p,'harbor-bee');
  for(const key of ['bee','repair','noise']) assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
  await p.click('#pause');await pauseLayout(p);assert.match(await p.innerText('#detail'),/补链蜂.*2.4 秒/);
  assert.match(await p.innerText('#detail'),/杂讯.*不计/);assert.doesNotMatch(await p.innerText('#detail'),/冷却多 1.5|余震伤害/);
  await p.click('#options .gold');await finish();
  assert.match(await p.innerText('#detail'),/开放 · 剪线精修/);assert.match(await p.innerText('#detail'),/截蜂回冲 [1-9].*扫除杂讯/);
  assert.match(await p.innerText('#detail'),/零件 \+2.*库存 22/);assert.match(await p.innerText('#options'),/前往 17 · 依赖调度员/);
  await screen(p,'harbor-cargo');await p.click('#options .growth');await progressBadge(p,16);
  assert.match(await p.innerText('.refine'),/精修剪线.*10 零件/);
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.match(await p.innerText('#brief'),/16 港口拥堵/);assert.ok(await p.isDisabled('[data-stage="n03-b"]'));
  await p.click('[data-stage="n03-e"]');assert.match(await p.innerText('#brief'),/17 依赖调度员/);
  assert.deepEqual(await measure(p,false),[],'16-stop save continues at 17');await p.setViewportSize({width:390,height:844});
  await p.click('#start');await p.click('#pause');await pauseLayout(p);
  assert.match(await p.innerText('#detail'),/假端.*1.5 秒/);assert.match(await p.innerText('#detail'),/蓄泥囊/);
  assert.doesNotMatch(await p.innerText('#detail'),/渡桥蛛|蚀兽|腐化|剪线精修试用/);
  await p.click('#options .gold');await finish(4,false,['bait']);
  assert.equal(await p.getAttribute('#arena','data-bait'),'1');
  assert.match(await p.innerText('#detail'),/最长连续无盾 (?!0\.00 )\d+\.\d{2} 秒/);
  assert.match(await p.innerText('#detail'),/零件 \+3.*库存 25/);assert.match(await p.innerText('#options .gold'),/前往 18 · 工具环枢纽/);
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.match(await p.innerText('#route-rule'),/剪线精修免费试用中/);
  const unpaid=await saved();await p.click('#start');await p.clock.runFor(200);await p.click('#pause');await pauseLayout(p);
  assert.match(await p.innerText('#detail'),/旋转双锚/);assert.match(await p.innerText('#detail'),/剪线精修试用/);
  assert.equal(await saved(),unpaid);await p.click('#options .gold');await finish(4,false,['anchors','hub','reconnect']);
  for(const key of ['loan','anchors','hub','reconnect']) assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
  assert.match(await p.innerText('#detail'),/工具港 · 纪念票/);assert.match(await p.innerText('#detail'),/126 → 129/);
  assert.match(await p.innerText('#detail'),/免费试用剪线精修，未扣零件/);assert.match(await p.innerText('#detail'),/零件 \+5.*库存 30/);
  assert.match(await p.innerText('#options .gold'),/前往 19 · 429 预告/);assert.deepEqual(JSON.parse(await saved()).campaign.mastered,['afterglow','boots']);
  await screen(p,'hub-receipt');await p.click('#options .growth');await progressBadge(p,18);
  assert.equal(await p.locator('.souvenir').count(),3);
  assert.match(await p.innerText('.refine'),/精修剪线.*10 零件/);await p.click('.refine');
  assert.equal(await p.locator('.refine').count(),0);assert.match(await p.innerText('#detail'),/剪线（已精修）.*2 秒/);
  await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
  assert.equal(await p.innerText('#parts'),'20');assert.match(await p.innerText('#route-rule'),/剪线已精修/);
  assert.deepEqual(JSON.parse(await saved()).campaign.mastered,['afterglow','boots','cutter']);
  assert.deepEqual(await measure(p,false),[],'18 stops, two stamps and chapter switch');await p.setViewportSize({width:390,height:844});
  for(const [id,metric] of [['n03-b',/穿过双锚[\s\S]*冻蜂星爆[\s\S]*截断重连/],['n03-e',/最长连续无盾[\s\S]*清除假端[\s\S]*换接无人机/]]) {
    await p.click(`[data-stage="${id}"]`);const snap=await saved();
    await p.click('#logbook');assert.equal(await p.locator('.souvenir').count(),3);await p.click('#options .gold');
    assert.equal(await p.innerText('#life'),'129/129');await p.click('#pause');assert.doesNotMatch(await p.innerText('#detail'),/精修试用/);
    await p.click('#options .gold');await finish(4);await p.click('#options .gold');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    assert.match(await p.innerText('#comparison'),metric);assert.equal(await saved(),snap);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await p.setViewportSize({width:390,height:844});await screen(p,`${id}-comparison`);await p.click('#options .back');
  }
  await p.click('[data-stage="n03-r2"]');const refined=await saved();
  await p.click('#logbook');await p.click('#options .gold');await p.clock.runFor(540);
  assert.equal(await p.getAttribute('#arena','data-master'),'1');await screen(p,'harbor-master');
  await p.click('#pause');assert.match(await p.innerText('#detail'),/支线切断 1 次/);
  await p.click('#options .back');assert.equal(await saved(),refined);
  // Reverse order from the 01 comparison below. Switching directly between
  // practice modes must carry the actual cuts, not mutate the station save.
  await p.click('[data-stage="n03-r4"]');const beforePractice=await saved();
  await p.click('#logbook');await p.click('#options .gold');await finish();
  assert.match(await p.innerText('#detail'),/练习不结算/);
  assert.equal(await p.locator('#comparison').count(),0);
  await p.click('#options .gold');await finish();
  assert.deepEqual(await p.locator('#comparison thead th').allTextContents(),['同种练习','原始 · 本局','成长']);
  const portTable=await p.innerText('#comparison');
  assert.match(portTable,/剪线触发\s+关闭\s+精修 ×[1-9]/);
  assert.match(portTable,/断口累计\s+0\.00 秒\s+(?!0\.00 )\d+\.\d{2} 秒/);
  assert.match(portTable,/支线切断\s+0\s+[1-9]/);
  assert.match(portTable,/截蜂回冲\s+\d+\s+\d+/);assert.match(portTable,/敌方修复\s+\d+\s+\d+/);
  assert.doesNotMatch(portTable,/交替打断/);
  await p.setViewportSize({width:320,height:480});
  assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
  await p.setViewportSize({width:390,height:844});await screen(p,'harbor-comparison');
  assert.equal(await saved(),beforePractice);await p.click('#options .back');
  await spire();
  await garden();
  await lab();
  await reef();
  await vault();
  await ring();
  await core();
  async function spire() {
    const mobile=()=>p.setViewportSize({width:390,height:844});
    const cue=async key=>assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
    await chapter(/第四章.*限流尖塔/);assert.match(await p.innerText('#brief'),/19 429 预告/);
    assert.equal(await p.locator('[data-stage]:disabled').count(),5);
    assert.deepEqual(await measure(p,false),[],'spire with full slots');await mobile();await screen(p,'spire-station');
    await p.click('#start');await p.clock.runFor(320);await cue('tempo');await cue('arc');await screen(p,'spire-arc');
    assert.deepEqual(await measure(p,true),[],'spire controls');await mobile();
    await p.click('#pause');await pauseLayout(p);assert.match(await p.innerText('#detail'),/第三次.*35%/);
    await p.click('#options .gold');await finish();assert.match(await p.innerText('#detail'),/引星 IV.*22 → 26/s);
    await p.click('#options .gold');await finish();assert.match(await p.innerText('#detail'),/永久章印 · 节拍.*保留泥靴和剪线/s);
    await p.click('#options .growth');await progressBadge(p,20);assert.equal(await p.locator('.refine').count(),0);
    const full=await saved();await swap('换上节拍');await swap('取消');assert.equal(await saved(),full);
    await swap('换上节拍');await swap('替换槽 2 · 剪线');await p.click('#options .back');
    assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','beat']);
    await p.click('[data-stage="n04-r3"]');await p.click('#start');await finish();assert.match(await p.innerText('#detail'),/节拍触发.*返能/);
    await p.click('#options .gold');await finish();assert.match(await p.innerText('#detail'),/开放 · 节拍精修.*三连击/s);
    await p.click('#options .growth');await progressBadge(p,22);assert.match(await p.innerText('.refine'),/精修节拍.*10 零件/);
    await p.click('#options .back');await p.click('[data-stage="n04-e"]');await p.click('#start');
    await finish(4,false,['warp','outage']);await cue('warp');await cue('outage');
    assert.match(await p.innerText('#detail'),/延迟到账 [1-9]/);assert.match(await p.innerText('#options .gold'),/前往 24/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#route-rule'),/节拍精修免费试用中/);
    const unpaid=await saved();await p.click('#start');await p.clock.runFor(300);await cue('beat');await p.click('#pause');
    await pauseLayout(p);assert.match(await p.innerText('#detail'),/计数炮.*节拍精修试用/s);assert.equal(await saved(),unpaid);
    await p.click('#options .gold');await finish(4,false,['cannon','mainframe']);await cue('cannon');await cue('mainframe');
    assert.match(await p.innerText('#detail'),/限流尖塔 · 纪念票.*129 → 132.*库存 38.*免费试用节拍精修/s);
    assert.match(await p.innerText('#options .gold'),/前往 25 · 真假花粉/);await screen(p,'spire-receipt');
    await p.click('#options .growth');await progressBadge(p,24);assert.equal(await p.locator('.souvenir').count(),4);
    await p.click('.refine');assert.match(await p.innerText('#detail'),/节拍（已精修）.*9 能量/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    const snap=await saved(),book=JSON.parse(snap);assert.equal(book.parts,28);
    assert.equal(new Set(book.campaign.cleared).size,24);assert.deepEqual(book.campaign.mastered,['afterglow','boots','cutter','beat']);
    assert.deepEqual(await measure(p,false),[],'24 restored with mastery');await mobile();
    await p.click('#logbook');await p.click('#options .base');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    await p.click('#options .gold');assert.equal(await p.innerText('#life'),'132/132');await finish(4);
    assert.match(await p.innerText('#comparison'),/节拍返能\s+0\s+[1-9].*星爆打断.*护幕挡炮.*炮伤/s);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await mobile();await screen(p,'spire-comparison');await p.click('#options .back');assert.equal(await saved(),snap);
    console.log('PASS: 19–24, four tickets, beat loan, replacement, mastery, paired practice, 13 viewports');
  }
  async function garden() {
    const mobile=()=>p.setViewportSize({width:390,height:844});
    const cue=async key=>assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
    await chapter(/第五章.*幻觉花园/);assert.match(await p.innerText('#brief'),/25 真假花粉/);
    assert.equal(await p.locator('[data-stage]:disabled').count(),5);
    assert.deepEqual(await measure(p,false),[],'garden station');await mobile();await screen(p,'garden-station');
    await p.click('#start');await p.clock.runFor(550);await cue('pollen');await screen(p,'garden-pollen');
    assert.deepEqual(await measure(p,true),[],'garden controls');await mobile();
    await p.click('#pause');await pauseLayout(p);assert.match(await p.innerText('#detail'),/双紫环.*减速 18%/s);
    await p.click('#options .gold');await finish();assert.match(await p.innerText('#detail'),/引星 V.*26 → 30.*纠偏命中/s);
    await p.click('#options .gold');await finish(3,false,['mouse']);await cue('mouse');await cue('unfold');
    assert.match(await p.innerText('#detail'),/永久章印 · 真视.*保留泥靴和节拍.*假票收益 0/s);
    await p.click('#options .growth');await progressBadge(p,26);assert.equal(await p.locator('.refine').count(),0);
    const full=await saved();await swap('换上真视');await swap('取消');assert.equal(await saved(),full);
    await swap('换上真视');await swap('替换槽 2 · 节拍');await p.click('#options .back');
    assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','sight']);
    await p.click('[data-stage="n05-r3"]');await p.click('#start');await p.click('#pause');
    assert.doesNotMatch(await p.innerText('#detail'),/截蜂|补链蜂|回冲车/);await p.click('#options .gold');await finish();
    assert.match(await p.innerText('#detail'),/工具回响.*真视触发.*每次 2 秒/s);await cue('correct');
    await p.click('#options .gold');await finish(3,false,['chest']);await cue('ticket');await cue('chest');
    assert.match(await p.innerText('#detail'),/开放 · 真视精修.*假票收益 0/s);
    await p.click('#options .growth');await progressBadge(p,28);assert.match(await p.innerText('.refine'),/精修真视.*10 零件/);
    await p.click('#options .back');await p.click('[data-stage="n05-e"]');await p.click('#start');await p.click('#pause');
    assert.doesNotMatch(await p.innerText('#detail'),/503|停伤|补链蜂/);await p.click('#options .gold');
    await finish(4,false,['yellow']);await cue('yellow');assert.match(await p.innerText('#detail'),/黄线切换 [1-9]/);
    assert.match(await p.innerText('#options .gold'),/前往 30 · 幻觉园丁/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#route-rule'),/真视精修免费试用中/);
    const unpaid=await saved();await p.click('#start');await p.clock.runFor(300);await cue('sight');await p.click('#pause');
    await pauseLayout(p);assert.match(await p.innerText('#detail'),/幻觉园丁.*真视精修试用/s);assert.equal(await saved(),unpaid);
    await p.click('#options .gold');await finish(4,false,['root','gardener']);await cue('root');await cue('gardener');await cue('exposed');
    assert.match(await p.innerText('#detail'),/幻觉花园 · 纪念票.*132 → 135.*库存 46.*破绽 [1-9].*免费试用真视精修/s);
    assert.match(await p.innerText('#options .gold'),/前往 31 · 解析环入门/);await screen(p,'garden-receipt');
    await p.click('#options .growth');await progressBadge(p,30);assert.equal(await p.locator('.souvenir').count(),5);
    await p.click('.refine');assert.match(await p.innerText('#detail'),/真视（已精修）.*4 秒/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    const snap=await saved(),book=JSON.parse(snap);assert.equal(book.parts,36);
    assert.equal(new Set(book.campaign.cleared).size,30);assert.deepEqual(book.campaign.mastered,['afterglow','boots','cutter','beat','sight']);
    assert.deepEqual(await measure(p,false),[],'30 restored with mastery');await mobile();
    await p.click('#logbook');await p.click('#options .base');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    await p.click('#options .gold');assert.equal(await p.innerText('#life'),'135/135');await finish(4);
    assert.match(await p.innerText('#comparison'),/误击假目标.*纠偏命中轮数.*真视触发\s+0\s+[1-9].*放弃假奖励.*切根.*星爆清花/s);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await mobile();await screen(p,'garden-comparison');await p.click('#options .back');assert.equal(await saved(),snap);
    console.log('PASS: 25–30, five tickets, sight loan, replacement, mastery, paired practice, 13 viewports');
  }
  async function lab() {
    const mobile=()=>p.setViewportSize({width:390,height:844});
    const cue=async key=>assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
    const detail=async pattern=>{
      const text=await p.innerText('#detail');assert.match(text,pattern);
      assert.doesNotMatch(text,/undefined|NaN|429 限流|幻觉园丁|主机仍能|误击分身/);
    };
    await chapter(/第六章.*解析实验室/);assert.match(await p.innerText('#brief'),/31 解析环入门/);
    assert.equal(await p.locator('[data-stage]:disabled').count(),5);
    assert.deepEqual(await measure(p,false),[],'lab station');await mobile();await screen(p,'lab-station');
    await p.click('#help');await detail(/双缺口.*折光棱/s);await p.click('#options .gold');
    await p.click('#start');await p.clock.runFor(470);await cue('prism');await cue('refract');await screen(p,'lab-prism');
    assert.deepEqual(await measure(p,true),[],'lab controls');await mobile();
    await p.click('#pause');await pauseLayout(p);await detail(/双缺口.*折光棱.*无伤穿环/s);
    await p.click('#options .gold');await finish();await detail(/引星 VI.*30 → 32.*2×16.*不足时合击.*无伤穿环/s);
    assert.equal(await p.locator('.twin .icon').count(),2);
    assert.equal(await p.locator('.twin .icon').first().evaluate(e=>getComputedStyle(e).animationName),'none');
    await screen(p,'lab-twins');await p.click('#options .gold');await finish();
    await detail(/永久章印 · 穿隙.*保留泥靴和真视.*黄线切换 [1-9]/s);
    await p.click('#options .growth');await progressBadge(p,32);assert.equal(await p.locator('.refine').count(),0);
    const full=await saved();await swap('换上穿隙');await swap('取消');assert.equal(await saved(),full);
    await swap('换上穿隙');await swap('替换槽 2 · 真视');await p.click('#options .back');
    assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','slip']);
    await p.click('[data-stage="n06-r3"]');await p.click('#start');await p.click('#pause');
    await detail(/503 停伤.*双星分击 2×16.*穿隙已装/s);await p.click('#options .gold');await finish();
    await detail(/停伤 [1-9].*穿隙中射击 \d+ 轮 \/ 总射击 [1-9]/s);
    await p.click('#options .gold');await finish(3,false,['smith']);await cue('smith');await cue('rollback');
    await detail(/开放 · 穿隙精修.*金闸回冲.*三连击 [1-9]/s);
    await p.click('#options .growth');await progressBadge(p,34);assert.match(await p.innerText('.refine'),/精修穿隙.*10 零件/);
    await p.click('#options .back');await p.click('[data-stage="n06-e"]');await p.click('#start');await p.click('#pause');
    await detail(/假脉冲.*没有回冲车/s);await p.click('#options .gold');await finish(4,false,['shadow']);await cue('shadow');
    await detail(/首通 36 前.*无伤穿环/s);assert.match(await p.innerText('#options .gold'),/前往 36 · 格式守门人/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#route-rule'),/穿隙精修免费试用中/);
    const unpaid=await saved();await p.click('#start');await p.clock.runFor(300);await cue('slip');await p.click('#pause');
    await pauseLayout(p);await detail(/格式守门人.*第二环.*穿隙精修试用/s);assert.equal(await saved(),unpaid);
    await p.click('#options .gold');await finish(4,false,['keeper','double']);await cue('keeper');await cue('double');
    await detail(/解析实验室 · 纪念票.*135 → 138.*库存 54.*穿环追核.*冻卫挡环.*第二环 [1-9].*免费试用穿隙精修/s);
    assert.match(await p.innerText('#options .gold'),/前往 37 · 503 红框/);await screen(p,'lab-receipt');
    await p.click('#options .growth');await progressBadge(p,36);assert.equal(await p.locator('.souvenir').count(),6);
    assert.deepEqual(JSON.parse(await saved()).campaign.mastered,['afterglow','boots','cutter','beat','sight']);
    await p.click('.refine');assert.match(await p.innerText('#detail'),/穿隙（已精修）.*2 秒/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    const snap=await saved(),book=JSON.parse(snap);assert.equal(book.parts,44);
    assert.equal(new Set(book.campaign.cleared).size,36);assert.equal(book.campaign.mastered.at(-1),'slip');
    assert.deepEqual(await measure(p,false),[],'36 restored with mastery');await mobile();
    await p.click('#logbook');await p.click('#options .base');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    await p.click('#options .gold');assert.equal(await p.innerText('#life'),'138/138');await finish(4);
    assert.match(await p.innerText('#comparison'),/无伤穿环.*护幕挡环.*穿隙触发\s+0\s+\d+.*总射击轮数.*穿隙中射击.*环伤.*穿环追核.*冻卫挡环/s);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await mobile();await screen(p,'lab-comparison');await p.click('#options .back');assert.equal(await saved(),snap);
    console.log('PASS: 31–36, twin stars, six tickets, slip loan, replacement, mastery, paired practice, 13 viewports');
  }
  async function reef() {
    const mobile=()=>p.setViewportSize({width:390,height:844});
    const cue=async key=>assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
    const detail=async pattern=>{
      const text=await p.innerText('#detail');assert.match(text,pattern);
      assert.doesNotMatch(text,/undefined|NaN|格式守门人|主机仍能|误击分身/);
    };
    await chapter(/第七章.*延迟礁/);assert.match(await p.innerText('#brief'),/37 503 红框/);
    assert.equal(await p.locator('[data-stage]:disabled').count(),5);
    assert.deepEqual(await measure(p,false),[],'reef station');await mobile();await screen(p,'reef-station');
    await p.click('#help');await detail(/503 红框.*1.2 秒.*资源在途/s);await p.click('#options .gold');
    await p.click('#start');await p.clock.runFor(360);assert.equal(await p.innerText('#life'),'138/138');
    assert.deepEqual(await measure(p,true),[],'reef controls');await mobile();
    await p.click('#pause');await pauseLayout(p);await detail(/资源在途.*在途峰值.*双星分击 2×16/s);
    await p.click('#options .gold');await finish(3,false,['debt']);await cue('debt');
    await detail(/引星 VII.*32 → 36.*2×18.*停伤 [1-9].*延迟到账 [1-9].*在途峰值 [1-9].*仍在途 0/s);
    await p.click('#options .gold');await p.clock.runFor(300);await cue('eel');await screen(p,'reef-eel');await finish();
    await detail(/永久章印 · 候车.*保留泥靴和穿隙.*截尾灯.*折返/s);
    await p.click('#options .growth');await progressBadge(p,38);assert.equal(await p.locator('.refine').count(),0);
    const full=await saved();await swap('换上候车');await swap('取消');assert.equal(await saved(),full);
    await swap('换上候车');await swap('替换槽 2 · 穿隙');await p.click('#options .back');
    assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','wait']);
    await p.click('[data-stage="n07-r3"]');await p.click('#start');await p.click('#pause');
    await detail(/余浪.*补链蜂.*双星分击 2×18.*候车已装/s);await p.click('#options .gold');await finish();
    await detail(/候车触发 [1-9].*追踪 [1-9].*解封后首击 \d+\.\d+ 秒.*余浪伤害/s);
    await p.click('#options .gold');await p.clock.runFor(260);await cue('crab');await screen(p,'reef-crab');await finish();
    await detail(/开放 · 候车精修.*侧盾换面.*背击.*金闸回冲/s);
    await p.click('#options .growth');await progressBadge(p,40);assert.match(await p.innerText('.refine'),/精修候车.*10 零件/);
    await p.click('#options .back');await p.click('[data-stage="n07-e"]');await p.click('#start');await p.click('#pause');
    await detail(/落点拼接.*错位匠/s);await p.click('#options .gold');await finish(4);
    await detail(/首通 42 前.*落点拼接.*换列/s);assert.match(await p.innerText('#options .gold'),/前往 42 · 503 礁主/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#route-rule'),/候车精修免费试用中/);
    const unpaid=await saved();await p.click('#start');await p.clock.runFor(300);await cue('wait');await p.click('#pause');
    await pauseLayout(p);await detail(/503 礁主.*真落点.*残影.*候车精修试用/s);assert.equal(await saved(),unpaid);
    await p.click('#options .gold');await finish(4,false,['landing','feint','lord']);for(const key of ['landing','feint','lord']) await cue(key);
    await detail(/延迟礁 · 纪念票.*138 → 141.*库存 62.*真点追击.*换边反打.*换位残影 [1-9].*免费试用候车精修/s);
    assert.match(await p.innerText('#options .gold'),/前往 43 · 首个内存块/);await screen(p,'reef-receipt');
    await p.click('#options .growth');await progressBadge(p,42);assert.equal(await p.locator('.souvenir').count(),7);
    assert.deepEqual(JSON.parse(await saved()).campaign.mastered,['afterglow','boots','cutter','beat','sight','slip']);
    await p.click('.refine');assert.match(await p.innerText('#detail'),/候车（已精修）.*4 秒内最多 3 轮/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    const snap=await saved(),book=JSON.parse(snap);assert.equal(book.parts,52);
    assert.equal(new Set(book.campaign.cleared).size,42);assert.equal(book.campaign.mastered.at(-1),'wait');
    assert.deepEqual(await measure(p,false),[],'42 restored with mastery');await mobile();
    await p.click('#logbook');await p.click('#options .base');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    await p.click('#options .gold');assert.equal(await p.innerText('#life'),'141/141');await finish(4);
    assert.match(await p.innerText('#comparison'),/停伤次数.*追踪轮数\s+0\s+[1-9].*追踪命中.*解封后首击.*在途峰值.*延迟到账.*真点追击.*换边反打.*撞击伤害/s);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await mobile();await screen(p,'reef-comparison');await p.click('#options .back');assert.equal(await saved(),snap);
    console.log('PASS: 37–42, debt, tracking, seven tickets, wait loan, replacement, mastery, paired practice, 13 viewports');
  }
  async function vault() {
    const mobile=()=>p.setViewportSize({width:390,height:844});
    const cue=async key=>assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
    const detail=async pattern=>{
      const text=await p.innerText('#detail');assert.match(text,pattern);
      assert.doesNotMatch(text,/undefined|NaN|泄泥口|冷启动|真落点|礁主/);
    };
    await chapter(/第八章.*记忆库/);assert.match(await p.innerText('#brief'),/43 首个内存块/);
    assert.equal(await p.locator('[data-stage]:disabled').count(),5);
    assert.deepEqual(await measure(p,false),[],'vault station');await mobile();await screen(p,'vault-station');
    await p.click('#help');await detail(/记忆巨像.*12%.*0.8 秒.*6 能量.*压印.*15%/s);await p.click('#options .gold');
    await p.click('#start');await p.clock.runFor(300);await cue('page');assert.equal(await p.innerText('#life'),'141/141');
    assert.deepEqual(await measure(p,true),[],'vault controls');await mobile();
    await p.click('#pause');await pauseLayout(p);await detail(/记忆块峰值.*双星分击 2×18/s);
    await p.click('#options .gold');await finish(3,false,['press']);await cue('press');
    await detail(/引星 VIII.*36 → 40.*2×20.*记忆块峰值 [1-4].*清除 [1-9].*蓝页扩张 2/s);
    await p.click('#options .gold');await p.clock.runFor(300);await cue('worm');await screen(p,'vault-worm');await finish();
    await detail(/永久章印 · 清障.*保留泥靴和候车.*碎片经验 0.*吞页虫/s);
    await p.click('#options .growth');await progressBadge(p,44);assert.equal(await p.locator('.refine').count(),0);
    const full=await saved();await swap('换上清障');await swap('取消');assert.equal(await saved(),full);
    await swap('换上清障');await swap('替换槽 2 · 候车');await p.click('#options .back');
    assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','clear']);
    await p.click('[data-stage="n08-r3"]');await p.click('#start');await p.click('#pause');
    await detail(/蓄泥囊.*双星分击 2×20.*清障已装/s);await p.click('#options .gold');await finish();
    await detail(/破囊 [1-9].*清障触发 [1-3].*实际修复 \d+ 生命/s);
    await p.click('#options .gold');await finish();await cue('crab');
    await detail(/开放 · 清障精修.*停伤 [1-9].*延迟到账 [1-9].*金闸回冲.*在途峰值 [1-9]/s);
    await p.click('#options .growth');await progressBadge(p,46);assert.match(await p.innerText('.refine'),/精修清障.*10 零件/);
    await p.click('#options .back');await p.click('[data-stage="n08-e"]');await p.click('#start');await p.click('#pause');
    await detail(/溢出管理员.*吞页虫.*503 红框/s);await p.click('#options .gold');await finish(4);
    await detail(/首通 48 前.*碎片 [1-9].*吞页虫/s);assert.match(await p.innerText('#options .gold'),/前往 48 · OOM 典藏体/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#route-rule'),/清障精修免费试用中/);
    const unpaid=await saved();await p.click('#start');await p.clock.runFor(300);await cue('clear');await p.click('#pause');
    await pauseLayout(p);await detail(/OOM 典藏体.*空轨侧击.*清障精修试用/s);assert.equal(await saved(),unpaid);
    await p.click('#options .gold');await finish(4,false,['lock','curator']);await cue('lock');await cue('curator');
    await detail(/记忆库 · 纪念票.*141 → 144.*库存 70.*实际修复.*范围破锁.*空轨侧击.*免费试用清障精修/s);
    assert.match(await p.innerText('#options .gold'),/前往 49 · 重复分数/);await screen(p,'vault-receipt');
    await p.click('#options .growth');await progressBadge(p,48);assert.equal(await p.locator('.souvenir').count(),8);
    assert.equal(JSON.parse(await saved()).campaign.mastered.length,7);
    await p.click('.refine');assert.match(await p.innerText('#detail'),/清障（已精修）.*每波前两次.*4 生命/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    const snap=await saved(),book=JSON.parse(snap);assert.equal(book.parts,60);
    assert.equal(new Set(book.campaign.cleared).size,48);assert.equal(book.campaign.mastered.at(-1),'clear');
    assert.deepEqual(await measure(p,false),[],'48 restored with mastery');await mobile();
    await p.click('#logbook');await p.click('#options .base');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    await p.click('#options .gold');assert.equal(await p.innerText('#life'),'144/144');await finish(4);
    assert.match(await p.innerText('#comparison'),/记忆块峰值.*清除页数.*实收能量.*实际修复\s+0\s+\d+.*压印伤害.*范围破锁.*追核命中.*空轨侧击/s);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await mobile();await screen(p,'vault-comparison');await p.click('#options .back');assert.equal(await saved(),snap);
    console.log('PASS: 43–48, pages, repairs, eight tickets, clear loan, replacement, mastery, paired practice, 13 viewports');
  }
  async function ring() {
    const mobile=()=>p.setViewportSize({width:390,height:844});
    const cue=async key=>assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
    const detail=async pattern=>{
      const text=await p.innerText('#detail');assert.match(text,pattern);
      assert.doesNotMatch(text,/undefined|NaN|压印|落粉|泄泥口|典藏体/);
    };
    await chapter(/第九章.*基准环/);assert.match(await p.innerText('#brief'),/49 重复分数/);
    assert.equal(await p.locator('[data-stage]:disabled').count(),5);
    assert.deepEqual(await measure(p,false),[],'ring station');await mobile();await screen(p,'ring-station');
    await p.click('#help');await detail(/基准过拟猎手.*4 次.*25%.*联动弹.*双紫环/s);await p.click('#options .gold');
    await p.click('#start');await p.clock.runFor(300);await cue('hunter');assert.equal(await p.innerText('#life'),'144/144');
    assert.deepEqual(await measure(p,true),[],'ring controls');await mobile();
    await p.click('#pause');await pauseLayout(p);await detail(/首次抗性.*双星分击 2×20/s);
    await p.click('#options .gold');await finish();await detail(/引星 IX.*40 → 44.*2×22.*破抗.*误击假目标/s);
    await p.click('#options .gold');await p.clock.runFor(350);await cue('crow');await cue('copy');await screen(p,'ring-crow');await finish();
    await detail(/永久章印 · 换挡.*保留泥靴和清障.*复写回放 [1-9].*假票收益 0/s);
    await p.click('#options .growth');await progressBadge(p,50);assert.equal(await p.locator('.refine').count(),0);
    const full=await saved();await swap('换上换挡');await swap('取消');assert.equal(await saved(),full);
    await swap('换上换挡');await swap('替换槽 2 · 清障');await p.click('#options .back');
    assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','shift']);
    // Scan can clear the entire wave before a guard or close-range burst
    // ever fires. Equip an offensive link through the actual loadout UI.
    await p.click('#kit button:nth-child(4)');await p.locator('.offer').filter({hasText:'超频'}).click();
    await p.locator('#crew button').nth(3).click();
    assert.deepEqual(JSON.parse(await saved()).skills,['burst','rush']);
    await p.click('[data-stage="n09-r3"]');await p.click('#start');await p.click('#pause');
    await detail(/工具回响.*余震.*双星分击 2×22.*换挡已装/s);await p.click('#options .gold');await finish();
    await detail(/基准计分板.*交替打断.*换挡触发 [1-9].*实际附伤 [1-9]/s);
    await p.click('#options .gold');await finish(3,false,['resist'],true);await cue('resist');
    await detail(/开放 · 换挡精修.*限流.*青弧伤害.*继承抗性 2 次.*黄线切换 [1-9]/s);
    await p.click('#options .growth');await progressBadge(p,52);assert.match(await p.innerText('.refine'),/精修换挡.*10 零件/);
    await p.click('#options .back');await p.click('[data-stage="n09-e"]');await p.click('#start');await p.clock.runFor(300);await cue('imitator');await p.click('#pause');
    await detail(/过拟合评审.*假猎手.*复写鸦/s);await p.click('#options .gold');await finish(4,false,[],true);
    await detail(/首通 54 前.*腐化刷新.*误击假目标.*继承抗性 3 次/s);assert.match(await p.innerText('#options .gold'),/前往 54 · 基准裁判/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#route-rule'),/换挡精修免费试用中/);
    const unpaid=await saved();await p.click('#start');await p.clock.runFor(300);await cue('shift');await p.click('#pause');
    await pauseLayout(p);await detail(/基准裁判.*清影揭示.*换挡精修试用/s);assert.equal(await saved(),unpaid);
    await p.click('#options .gold');await finish(4,false,['judge','verdict','reflection'],true);
    for(const key of ['judge','verdict','reflection']) await cue(key);
    await detail(/基准环 · 纪念票.*144 → 147.*库存 78.*轮换重击.*清影揭示.*免费试用换挡精修/s);
    assert.match(await p.innerText('#options .gold'),/前往 55 · 共识预热/);await screen(p,'ring-receipt');
    await p.click('#options .growth');await progressBadge(p,54);assert.equal(await p.locator('.souvenir').count(),9);
    assert.equal(JSON.parse(await saved()).campaign.mastered.length,8);
    await p.click('.refine');assert.match(await p.innerText('#detail'),/换挡（已精修）.*附伤 14 点/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    const snap=await saved(),book=JSON.parse(snap);assert.equal(book.parts,68);
    assert.equal(new Set(book.campaign.cleared).size,54);assert.equal(book.campaign.mastered.at(-1),'shift');
    assert.deepEqual(await measure(p,false),[],'54 restored with mastery');await mobile();
    await p.click('#logbook');await p.click('#options .base');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    await p.click('#options .gold');assert.equal(await p.innerText('#life'),'147/147');await finish(4);
    assert.match(await p.innerText('#comparison'),/抗性亮牌.*破抗次数.*误击假目标.*换挡附伤\s+0\s+[1-9].*轮换重击.*清影揭示/s);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await mobile();await screen(p,'ring-comparison');await p.click('#options .back');assert.equal(await saved(),snap);
    console.log('PASS: 49–54, tag preview, nine tickets, shift loan, replacement, mastery, paired practice, 13 viewports');
  }
  async function core() {
    const mobile=()=>p.setViewportSize({width:390,height:844});
    const cue=async key=>assert.equal(await p.getAttribute('#arena',`data-${key}`),'1',key);
    const detail=async pattern=>{
      const text=await p.innerText('#detail');assert.match(text,pattern);
      assert.doesNotMatch(text,/undefined|NaN|前往 61|下一站 · undefined/);
    };
    const previous=JSON.parse(await saved());
    assert.equal(previous.parts,68);assert.equal(previous.campaign.cleared.length,54);
    assert.deepEqual(previous.campaign.equipped,['boots','shift']);assert.equal(previous.campaign.mastered.length,9);
    await chapter(/第十章.*共识核心/);assert.match(await p.innerText('#brief'),/55 共识预热/);
    assert.equal(await p.locator('[data-stage]:disabled').count(),5);
    assert.deepEqual(await measure(p,false),[],'core station');await mobile();await screen(p,'core-station');
    await p.click('#help');await detail(/503 红框.*工具回响.*回港鳗/s);await p.click('#options .gold');
    await p.click('#start');assert.equal(await p.innerText('#life'),'147/147');
    await p.clock.runFor(300);assert.deepEqual(await measure(p,true),[],'core controls');await mobile();
    await p.click('#pause');await pauseLayout(p);await detail(/双星分击 2×22/);
    await p.click('#options .gold');await finish();await detail(/引星 X.*44 → 48.*2×24/s);
    await p.click('#options .gold');await p.clock.runFor(300);await cue('battery');await screen(p,'core-battery');
    await p.click('#pause');await detail(/隔离灯塔.*电池/s);await p.click('#options .gold');await finish();
    await detail(/永久章印 · 接力.*保留泥靴和换挡.*击破电池 [1-9]/s);
    await p.click('#options .growth');await progressBadge(p,56);assert.equal(await p.locator('.refine').count(),0);
    const full=await saved();await swap('换上接力');await swap('取消');assert.equal(await saved(),full);
    await swap('换上接力');await swap('替换槽 2 · 换挡');await p.click('#options .back');
    assert.deepEqual(JSON.parse(await saved()).campaign.equipped,['boots','relay']);
    await p.click('[data-stage="n10-r3"]');await p.click('#start');await p.click('#pause');
    await detail(/三路协议.*双星分击 2×24.*接力已装/s);await p.click('#options .gold');await finish();
    await detail(/接力 1 → 2.*实际缩短/s);assert.match(await p.innerText('#options .gold'),/前往 58 · 共识压力测试/);
    await p.click('#options .gold');await finish();await detail(/开放 · 接力精修.*记忆块峰值 [1-4].*击破电池 [1-9]/s);
    await p.click('#options .growth');await progressBadge(p,58);assert.match(await p.innerText('.refine'),/精修接力.*10 零件/);
    await p.click('#options .back');await p.click('[data-stage="n10-e"]');await p.click('#start');
    const orders=['shielding','armour','resisting'];await finish(4,false,orders);for(const key of orders) await cue(key);
    await detail(/首通 60 前.*仲裁切换 [1-9]/s);assert.match(await p.innerText('#options .gold'),/前往 60 · NEXUS 最后一问/);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    assert.match(await p.innerText('#route-rule'),/接力精修免费试用中/);
    const unpaid=await saved();assert.equal(JSON.parse(unpaid).parts,81);
    await p.click('#start');await p.clock.runFor(300);await cue('handoff');await p.click('#pause');await pauseLayout(p);
    await detail(/最后一问.*拆链.*清页.*换标签.*接力精修试用/s);assert.equal(await saved(),unpaid);
    await p.click('#options .gold');assert.deepEqual(await measure(p,true),[],'final boss title and controls');await mobile();
    const phases=['chain','release','final'];await finish(4,false,phases);for(const key of phases) await cue(key);
    await detail(/共识核心 · 纪念票.*147 → 150.*全线通车.*零件 \+5.*库存 86.*拆链追核.*解封命中.*换标签重击.*末车命中.*免费试用接力精修/s);
    assert.doesNotMatch(await p.innerText('#options'),/前往 61|undefined/);await screen(p,'core-receipt');
    const win=JSON.parse(await saved()),{STAGES}=await import('./campaign/progression.js');
    assert.equal(win.parts,86);assert.equal(win.campaign.selected,'n10-b');
    assert.equal(new Set(win.campaign.cleared).size,60);assert.deepEqual(win.campaign.cleared,STAGES.map(l=>l.id));
    assert.deepEqual(win.campaign.mastered,previous.campaign.mastered,'the free trial is not a purchase');
    assert.equal(win.campaign.seeds['n10-b'],42);
    await p.click('#options .growth');await progressBadge(p,60);
    assert.match(await p.innerText('#album'),/通车纪念册.*60 站.*10 张纪念票.*150 生命/s);
    assert.match(await p.innerText('#album'),/首通共获 180 零件.*已精修 9\/10/s);
    assert.deepEqual(await p.locator('.souvenir strong').allTextContents(),['01','02','03','04','05','06','07','08','09','10']);
    await screen(p,'core-album');await p.click('.refine');await detail(/接力（已精修）.*双向/s);
    assert.match(await p.innerText('#album'),/已精修 10\/10/);
    assert.equal(await p.locator('.refine').count(),0);
    await p.reload();await p.waitForSelector('#start:enabled');await watchEnemies();
    const snap=await saved(),book=JSON.parse(snap);
    assert.equal(book.parts,76);assert.deepEqual(book.campaign.mastered,[...previous.campaign.mastered,'relay']);
    assert.match(await p.innerText('#route-rule'),/接力已精修/);assert.match(await p.innerText('#chapter'),/自由选站/);
    assert.deepEqual(await measure(p,false),[],'60 restored with ten stamps');await mobile();
    await p.click('#logbook');await p.click('#options .base');assert.equal(await p.innerText('#life'),'120/120');await finish(4);
    await detail(/守住防线.*练习不结算/s);assert.equal(await saved(),snap);
    await p.click('#options .gold');assert.equal(await p.innerText('#life'),'150/150');await finish(4);
    await detail(/守住防线.*练习不结算/s);assert.match(await p.innerText('.compare-note'),/种子 42/);
    assert.match(await p.innerText('#comparison'),/接力缩短.*击破电池.*隔离次数.*解封命中.*换标签重击.*末车命中/s);
    await p.setViewportSize({width:320,height:480});assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await mobile();await screen(p,'core-comparison');await p.click('#options .back');assert.equal(await saved(),snap);
    await p.setViewportSize({width:320,height:480});await p.click('#help');
    await p.click('#roster summary');
    const entries=p.locator('#roster li');assert.equal(await entries.count(),24);
    await entries.first().waitFor({state:'visible'});
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('#roster canvas')).every(canvas=>
      canvas.getContext('2d').getImageData(0,0,128,128).data.some((v,i)=>i%4===3 && v)),null,{polling:50,timeout:3000});
    assert.equal(await entries.evaluateAll(nodes=>new Set(nodes.map(n=>n.querySelector('canvas').toDataURL())).size),24);
    assert.match(await entries.first().innerText(),/注入蚀虫.*首见 01 站/s);
    assert.match(await entries.last().innerText(),/隔离灯塔.*首见 56 站.*击破电池/s);
    assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    await entries.last().scrollIntoViewIfNeeded();await screen(p,'core-roster');
    await p.click('#roster summary');await p.click('#options .gold');assert.equal(await saved(),snap);
    console.log('PASS: 24 unique field-guide portraits, first and last entry, 320×480, unchanged save');
    await p.click('#logbook');
    assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
    const stubs=p.locator('#album [data-visit]');
    assert.deepEqual(await stubs.evaluateAll(nodes=>nodes.map(n=>n.dataset.visit)),STAGES.filter(l=>l.type==='boss').map(l=>l.id));
    await stubs.first().click();assert.equal(JSON.parse(await saved()).campaign.selected,'n01-b');
    await p.click('#logbook');await stubs.last().click();assert.equal(await saved(),snap);await mobile();
    // Visit every chapter via the actual picker. A complete save alone does
    // not prove that all six buttons in each chapter can still be selected.
    await p.click('#logbook');await p.click('#options .free');
    for(let i=0;i<10;i++) {
      if(i) await p.click('#chapter');
      const choices=p.locator('#options .chapter-stop');assert.equal(await choices.count(),10);
      await choices.nth(i).click();
      const ids=await p.locator('[data-stage]:enabled').evaluateAll(nodes=>nodes.map(n=>n.dataset.stage));
      assert.deepEqual(ids,book.campaign.cleared.slice(i*6,i*6+6));
      await p.click(`[data-stage="${ids[0]}"]`);assert.equal(JSON.parse(await saved()).campaign.selected,ids[0]);
    }
    await p.click('[data-stage="n10-b"]');assert.equal(await saved(),snap,'free selection preserves every earned reward and seed');
    console.log('PASS: 55–60, battery, arbitration, three phases, relay trial and mastery, 60 unique clears, ten tickets, 150 HP, free selection, paired practice, 13 viewports');
  }
  await chapter(/第二章/);assert.match(await p.innerText('#brief'),/12 丢失中段的守门者/);
  await chapter(/第一章/);assert.ok(await p.isVisible('[data-stage="n01-b"]'));
  await p.click('#kit .secondary');await p.click('#options .aux');
  assert.match(await p.innerText('#kit .secondary'),/添加/);
  await p.click('[data-stage="n01-r1"]');
  const before=await saved();
  await p.click('#logbook');await p.click('#options .base');
  assert.equal(await p.innerText('#life'),'120/120');
  await p.clock.runFor(750);assert.match(await p.textContent('#score'),/引星 0/);
  await finish();
  assert.match(await p.innerText('#detail'),/练习不结算/);
  assert.match(await p.innerText('#detail'),/守住防线/);
  assert.match(await p.innerText('#detail'),/真敌平均在场/);
  assert.equal(await p.locator('#comparison').count(),0);
  await p.click('#options .gold');await p.clock.runFor(750);
  assert.match(await p.textContent('#score'),/引星 1/);
  await finish();
  assert.deepEqual(await p.locator('#comparison thead th').allTextContents(),['同种练习','原始','成长 · 本局']);
  assert.match(await p.innerText('#comparison'),/真敌平均在场/);
  assert.match(await p.innerText('#comparison'),/有效追击\s+0\s+[1-9]/);
  assert.doesNotMatch(await p.innerText('#comparison'),/剪线|截蜂|断口/);
  assert.equal(await p.locator('#frame-report').count(),0,'normal mode never measures RAF');
  await p.setViewportSize({width:320,height:480});
  assert.ok(await p.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth));
  await p.setViewportSize({width:390,height:844});await screen(p,'practice-comparison');
  assert.equal(await saved(),before);
  await p.click('#options .back');
  assert.deepEqual(await measure(p,false),[]);
  await p.close();
  console.log('Campaign: clear 01–60, ten tickets, mastery, restore, free selection and practice PASS');
}
async function firstDeparture(p,mobile) {
  const activate=selector=>mobile?p.locator(selector).tap():p.click(selector);
  await p.evaluate(()=>localStorage.setItem('dawn.junction.controls.v3','1'));
  await activate('#start');
  assert.equal(await p.textContent('#panel-title'),'操作提示');
  const tips=await p.innerText('#detail');
  assert.match(tips,mobile?/摇杆.*松手/:/A.*D.*←.*→/);
  assert.match(tips,mobile?/右手发车/:/空格或 4 发车/);
  assert.match(tips,/自动协战.*自动触发/);
  assert.doesNotMatch(tips,/J.*K.*L/s);
  assert.match(tips,/列车支援/);
  assert.match(tips,/完美闪避/);
  assert.match(tips,mobile?/左冲.*右冲/:/Q.*E/);
  assert.ok(await p.isHidden('#battle'),'first tip precedes the battle clock');
  await screen(p,mobile?'first-touch':'first-keys');
  await activate('#options .gold');
  assert.equal(await p.evaluate(()=>localStorage.getItem('dawn.junction.controls.v4')),'1');
  assert.equal(await p.locator('#keys button').count(),1);
  assert.equal(await p.locator('#auto-slots [data-auto]').count(),3);
  assert.ok(await p.isVisible('#arena'));
  assert.match(await p.getAttribute('#arena','aria-label'),/列车范围/);
}
async function measure(page,inBattle) {
  const warnings=[];
  // Geometry assertions describe the settled station, not the first frame of
  // the crew's 14px entrance slide when motion is enabled.
  if(!inBattle) await page.locator('#figure').evaluate(el=>el.getAnimations().forEach(a=>a.finish()));
  for(const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const issues=await page.evaluate(battle=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const els=document.querySelectorAll(battle?'#battle button,#arena,.instrument,.head':'#station button:not([hidden]),#sign,#figure,.ticket');
      const bad=[];
      for(const node of els) {
        const r=node.getBoundingClientRect();
        if(r.left< -1 || r.top< -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1 ||
            node.tagName==='BUTTON' && (r.height<43 || r.width<43 || node.scrollWidth>node.clientWidth+2 && !node.querySelector('img'))) {
          bad.push([node.id || node.className, ...[r.x,r.y,r.width,r.height].map(Math.round),node.scrollWidth]);
        }
      }
      if (battle) {
        const a=rect('#arena'), stick=rect('#stick'), auto=rect('#auto'), train=rect('#support');
        const overlaps=(a,b)=>a.left<b.right-1 && a.right>b.left+1 && a.top<b.bottom-1 && a.bottom>b.top+1;
        const controls=[a,rect('.head'),rect('.instrument'),auto,train,rect('#dash-left'),rect('#dash-right')];
        if(Math.abs(a.width/a.height-.72)>.002) bad.push('arena');
        if(matchMedia('(any-pointer: coarse)').matches) {
          if(stick.width<88 || stick.height<44 || stick.left<0 || stick.bottom>innerHeight || stick.right>auto.left ||
             auto.bottom>train.top || train.width<108 || train.height<44) bad.push('thumb layout');
          controls.push(stick);
        }
        if(controls.some((r,i)=>controls.slice(i+1).some(s=>overlaps(r,s)))) bad.push('control overlap');
        for(const el of document.querySelectorAll('.key b,.key small,.key kbd,.dash b,.dash kbd')) {
          const box=el.getBoundingClientRect(),key=el.closest('button').getBoundingClientRect();
          if(box.width && (box.left<key.left || box.right>key.right+1 || box.top<key.top || box.bottom>key.bottom+1)) bad.push(el.textContent);
        }
        for(const part of ['#auto-log','#auto-slots']) {
          const r=rect(part);
          if(r.left<auto.left-1 || r.right>auto.right+1 || r.right>innerWidth) bad.push(['auto',part,r.width,auto.width]);
        }
        const weapon=rect('#weapon'), energy=rect('.voltage'), bar=rect('.voltage .gauge');
        if((weapon.right>energy.left && weapon.bottom>energy.top) || bar.width<24)
          bad.push(['weapon meter',weapon.right,weapon.bottom,energy.left,energy.top,bar.width]);
      } else if(rect('#sign').bottom>rect('.ticket').top+1 && rect('#sign').right>rect('.ticket').left+1) bad.push('sign');
      return bad;
    },inBattle);
    if(issues.length) warnings.push({width,height,inBattle,issues});
  }
  return warnings;
}
async function mobile(browser) {
  const p=await open(browser,true);
  const warnings=await measure(p,false);
  await p.setViewportSize({width:390,height:844});
  await screen(p,'station');
  await p.locator('#talents').tap();
  assert.equal(await p.textContent('#panel-title'),'汐澜 · 核心技能树');
  assert.equal(await p.locator('.talent-node').count(),3);
  assert.match(await p.innerText('#detail'),/会保留到下一局/);
  assert.match(await p.innerText('#options'),/深潜延长/);
  await p.locator('#options .back').tap();
  assert.match(await p.textContent('#route-rule'),/列车支援/);
  await p.locator('#kit button').first().tap();
  assert.equal(await p.locator('.offer .diagram').count(),3);
  assert.match(await p.textContent('#detail'),/紫色虚线/);
  await screen(p,'shot-guide');
  await p.locator('.offer').nth(1).tap();
  await p.locator('#kit button').nth(2).tap();
  await p.locator('.offer').nth(2).tap();
  await p.locator('#crew button').nth(2).tap();
  await p.reload(); await p.waitForSelector('#start:enabled');
  assert.match(await p.textContent('#kit'),/跳弹.*霜轨.*反击幕/);
  assert.equal(await p.textContent('#name'),'橙夏');
  await firstDeparture(p,true);
  await p.clock.runFor(1300);
  assert.match(await p.textContent('#auto-slots'),/霜轨反击幕调度/);
  assert.equal(await p.textContent('#power'),'100','the lock-on does not trigger guard');
  warnings.push(...await measure(p,true));
  await p.setViewportSize({width:844,height:390});
  await screen(p,'landscape');
  await p.setViewportSize({width:390,height:844});
  await p.clock.runFor(2200);
  assert.ok(await p.isDisabled('[data-key=support]'));
  assert.match(await p.textContent('[data-key=support] small'),/\d\/6|移向敌群/);
  assert.match(await p.textContent('#linked'),/跨线/);
  assert.deepEqual(await p.locator('#arena').evaluate(c=>Array.from(c.getContext('2d').getImageData(8,8,1,1).data)),
    [132,37,57,255],'red warning strip is drawn on the battlefield');
  await screen(p,'battle');
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const a=await p.locator('#arena').boundingBox();
  const aim={id:1,x:a.x+a.width*.14,y:a.y+a.height*.68};
  await touch('touchStart',aim);
  await p.clock.runFor(1950);
  assert.match(await p.textContent('#auto-log'),/自动 · 调度触发/);
  assert.equal(await p.locator('[data-auto=frost].cooling').count(),0,'first raid uses the bonus car');
  await p.clock.runFor(1300);
  assert.ok(await p.locator('[data-auto=frost].cooling').count(),'frost triggers against raiders with no tap');
  assert.match(await p.textContent('#linked'),/跨线 [\d.]+s/);
  assert.match(await p.textContent('#auto-log'),/自动 · 霜轨触发/);
  await screen(p,'freeze');
  assert.ok(Number(await p.textContent('#power'))<90);
  await touch('touchEnd'); await cdp.detach();
  await p.locator('#pause').tap();
  assert.equal(await p.textContent('#panel-title'),'战斗暂停');
  await p.locator('#options .back').tap();
  assert.equal(await p.textContent('#parts'),'0');
  await p.reload(); await p.locator('#start').tap();
  assert.ok(await p.isVisible('#arena'),'tip is remembered on reload');
  await thumbControls(p);
  await p.setViewportSize({width:844,height:390});
  await p.reload(); await p.locator('#start').tap();
  await thumbControls(p);
  await p.close();
  console.log('Layout issues:',JSON.stringify(warnings));
  return warnings;
}
// Observe the crew sprite that actually reaches the canvas, without editing the run.
async function watchPilot(p) {
  await p.locator('#arena').evaluate(canvas=>{
    const ctx=canvas.getContext('2d'), draw=ctx.drawImage;
    ctx.drawImage=function(image,x,y,w,h) {
      if(y>400 && w===62 && h===62) canvas.dataset.pilotX=String(x+w/2);
      return draw.apply(this,arguments);
    };
  });
  return async ms=>{
    await p.clock.runFor(ms);
    return Number(await p.getAttribute('#arena','data-pilot-x'));
  };
}
async function thumbControls(p) {
  const pilot=await watchPilot(p);
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const box=await p.locator('#stick').boundingBox();
  const at=f=>({id:1,x:box.x+box.width*f,y:box.y+box.height/2});
  const status=await p.locator('#auto').boundingBox();
  const tap={id:2,x:status.x+status.width/2,y:status.y+status.height/2};
  assert.equal(await pilot(60),180);
  await touch('touchStart',at(.1));
  const left=await pilot(160);
  assert.ok(left<155,'stick drives left');
  await touch('touchStart',at(.1),tap);
  assert.equal(await p.textContent('#power'),'100','automatic status is not an action');
  assert.ok(await pilot(120)<left-15,'touching status does not stop movement');
  await touch('touchEnd',tap);
  await touch('touchMove',at(.9));
  const right=await pilot(260);
  assert.ok(right>left,'same thumb can slide across to reverse');
  await screen(p,p.viewportSize().width>600?'stick-landscape':'stick-active');
  await touch('touchMove',at(.5));
  assert.equal(await pilot(100),right,'center is neutral');
  await touch('touchMove',at(.1));
  const stop=await pilot(120);
  await touch('touchEnd');
  assert.equal(await p.getAttribute('#stick','aria-valuenow'),'0');
  assert.equal(await pilot(140),stop,'release stops movement');
  await touch('touchStart',at(.9));
  const cancel=await pilot(120);
  await touch('touchCancel');
  assert.equal(await pilot(140),cancel,'cancel stops movement');
  await touch('touchStart',at(.1));
  const paused=await pilot(120);
  await p.keyboard.press('p');
  assert.equal(await p.getAttribute('#stick','aria-valuenow'),'0');
  assert.match(await p.innerText('#detail'),/左手移动/);
  await touch('touchEnd'); await p.keyboard.press('Escape');
  assert.equal(await pilot(140),paused,'pause clears held input');
  const a=await p.locator('#arena').boundingBox();
  await touch('touchStart',{id:1,x:a.x+a.width*.9,y:a.y+a.height*.5});
  assert.ok(await pilot(140)>paused+15,'arena drag still works');
  await touch('touchEnd');
  const dash=await p.locator('#dash-right').boundingBox();
  const dashTap={id:2,x:dash.x+dash.width/2,y:dash.y+dash.height/2};
  await touch('touchStart',at(.1));
  const start=await pilot(60);
  await touch('touchStart',at(.1),dashTap);
  assert.equal(await p.getAttribute('#stick','aria-valuenow'),'-1');
  assert.ok(await p.isDisabled('#dash-left'));
  await touch('touchEnd',dashTap);
  const end=await pilot(150);
  assert.ok(end>start+80,'second thumb locks a right dash against leftward motion');
  assert.ok(await pilot(120)<end-15,'first thumb still steers after dash');
  await touch('touchCancel'); await cdp.detach();
  console.log('Stick reversal, read-only status, dash, neutral, release, cancellation, pause and drag PASS',p.viewportSize());
}
async function shortcuts(browser) {
  const p=await open(browser,false);
  await p.click('#kit button:nth-child(3)'); await p.click('.offer:nth-child(3)');
  await firstDeparture(p,false);
  assert.deepEqual(await measure(p,true),[],'desktop and narrow-window layout');
  await p.setViewportSize({width:1024,height:600});
  for(const keys of ['jkl','123']) {
    if(keys==='123') {
      await p.reload(); await p.click('#start');
      assert.ok(await p.isVisible('#arena'));
    }
    const pilot=await watchPilot(p);
    const move=keys==='jkl'?'a':'ArrowLeft';
    await p.keyboard.down(move);
    for(const key of keys) await p.keyboard.press(key);
    assert.ok(await p.isVisible('#support kbd'));
    assert.equal(await p.locator('#auto-slots .cooling').count(),0);
    assert.ok(await pilot(180)<155);
    await p.keyboard.up(move);
    assert.equal(await p.textContent('#power'),'100','old aliases cannot spend energy');
    await p.keyboard.down('ArrowRight');
    const before=await pilot(120);
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
    assert.equal(await p.textContent('#panel-title'),'战斗暂停');
    await p.keyboard.press('Escape');
    assert.equal(await pilot(160),before,'losing focus releases held keys');
    await p.keyboard.up('ArrowRight');
  }
  await p.reload(); await p.click('#start');
  const pilot=await watchPilot(p);
  assert.equal(await pilot(70),180);
  await p.keyboard.down('q');
  assert.equal(await pilot(170),84);
  await p.keyboard.press('e'); assert.equal(await pilot(60),84,'shared cooldown');
  await pilot(2260); await p.keyboard.down('q');
  assert.equal(await pilot(80),84,'key repeat does not spend another dash');
  await p.keyboard.up('q'); await p.keyboard.press('e');
  assert.equal(await pilot(170),180);
  await p.keyboard.press('p');
  assert.match(await p.innerText('#detail'),/完美闪避/);
  await p.click('#options .back'); await p.click('#start');
  await pilot(1840); await screen(p,'dash-desktop');
  await p.click('#dash-left'); assert.equal(await pilot(250),84);
  assert.equal(await p.textContent('#life'),'120/120');
  console.log('Movement, dash and removal of manual skill aliases PASS');
  await p.close();
}
async function desktop(browser) {
  const p=await open(browser,false);
  await firstDeparture(p,false);
  await p.clock.runFor(3700);
  await screen(p,'desktop');
  await p.keyboard.press('p');
  const life=await p.textContent('#life');
  await p.clock.runFor(4000);
  assert.equal(await p.textContent('#life'),life);
  await p.keyboard.press('Escape');
  let ups=0,breaks=0,activated=false,launched=0;
  for(let i=0;i<110;i++) {
    if(await p.locator('dialog').isVisible()) {
      const title=await p.textContent('#panel-title');
      if(title==='选择强化') {
        if(!ups++) {
          const before=await p.textContent('#options');
          await p.click('#options .aux');
          assert.notEqual(await p.textContent('#options'),before);
          assert.ok(await p.isDisabled('#options .aux'));
          await screen(p,'mods');
        }
        assert.equal(await p.locator('.offer').count(),3);
        if(ups===2) {
          assert.match(await p.textContent('.offer:nth-child(2)'),/延长联动/);
          await screen(p,'evolution');
          await p.click('.offer:nth-child(2)');
          assert.match(await p.textContent('#ammo'),/轨道歼灭炮/);
        } else await p.click('.offer:first-child');
      } else if(title==='下一段怎么走？') { breaks++; await p.click('#options .gold'); }
      else break;
    } else {
      if(await p.isEnabled('[data-key=support]')) {
        if(!launched) await screen(p,'support-ready');
        await p.keyboard.press(launched%2?'4':'Space');
        assert.ok(await p.isDisabled('[data-key=support]'));
        assert.match(await p.textContent('#score'),new RegExp('派车 '+(++launched)));
        if(launched===1) { await p.clock.runFor(160); await screen(p,'support-launch'); }
      }
      if(await p.locator('#auto-slots .active').count()) activated=true;
      if(ups===2) assert.equal(await p.locator('#auto-slots .connected').count(),1);
      await p.keyboard.up('d'); await p.keyboard.up('a');
      await p.keyboard.down(Math.floor(i/3)%2?'a':'d');
    }
    await p.clock.runFor(480);
  }
  assert.equal(await p.textContent('#panel-title'),'列车已到站');
  assert.ok(activated,'auto activation is visible');
  assert.ok(launched>=2,'both train shortcuts launch a car');
  assert.match(await p.textContent('#detail'),/列车击破[1-9]/);
  assert.match(await p.textContent('#detail'),/自动施技 \d+ 次 · 洞察 [1-9]/);
  assert.ok(ups===2 && breaks===1);
  assert.match(await p.textContent('#detail'),/零件 \+4/);
  await p.click('#options .gold');
  assert.match(await p.textContent('#depart'),/双岔桥/);
  await p.click('#shop');
  await p.click('.offer:first-child');
  assert.match(await p.textContent('#options'),/已安装/);
  await p.reload(); await p.waitForSelector('#start:enabled');
  assert.equal(await p.textContent('#parts'),'0');
  assert.match(await p.textContent('#depart'),/双岔桥/);
  await p.click('#start');
  for(let i=0;i<15;i++) {
    await p.clock.runFor(4500);
    if(!await p.locator('dialog').isVisible()) continue;
    if(await p.textContent('#panel-title')==='防线失守') break;
    await p.click('#options button:first-child');
  }
  assert.equal(await p.textContent('#panel-title'),'防线失守');
  const seed=await p.locator('#detail > p:last-child').textContent();
  await p.click('#options .back');
  assert.match(await p.textContent('#seed-mode'),/种子 42/);
  assert.deepEqual(await measure(p,false),[],'layout with saved seed');
  await p.setViewportSize({width:1366,height:768});
  await p.click('#kit button:first-child');
  await p.click('.offer:nth-child(3)');
  assert.match(await p.textContent('#depart'),/同种出发/);
  await p.click('#start'); await p.keyboard.press('p');
  assert.equal(await p.locator('#detail > p:last-child').textContent(),seed);
  assert.match(await p.textContent('#weapon'),/霰弹/);
  assert.equal(await p.textContent('#life'),'120/120');
  console.log('Victory, upgrades, workshop, save, defeat and replay PASS',{ups,breaks});
  await p.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PW_HEADLESS_SHELL||undefined});
  try {
    if(focus) {await campaign(browser);assert.deepEqual(errors,[]);return;}
    await playtest(browser);
    await campaign(browser);
    const warnings=await mobile(browser);
    await shortcuts(browser);
    await desktop(browser);
    assert.deepEqual(errors,[]); assert.deepEqual(warnings,[]);
    console.log(source?'Source PASS':'Offline PASS',sizes.length,'viewports');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });

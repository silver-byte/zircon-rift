// Playwright Core is a review-only dependency. Point PLAYWRIGHT_MODULE at its entry file.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root = fileURLToPath(new URL('..', import.meta.url));
const base = pathToFileURL(resolve(root, 'game/index.html')).href;
const capture = process.argv.includes('--capture');
const shots = resolve(root, 'screenshots');
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium', headless:true,
  args:['--no-sandbox','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const context = await browser.newContext({ viewport:{width:960,height:540}, offline:true });
const page = await context.newPage();
page.setDefaultTimeout(45000);
const errors=[], network=[];
page.on('pageerror', error=>errors.push(String(error)));
page.on('console', msg=>{if(msg.type()==='error')errors.push(msg.text());});
page.on('request', request=>{if(!request.url().startsWith('file:')&&!request.url().startsWith('data:'))network.push(request.url());});

async function shot(name) {
  if(!capture)return;
  mkdirSync(shots,{recursive:true});
  const data=await page.screenshot({type:'jpeg',quality:93});
  assert(data.length<=262144,`${name}: ${data.length} is over limit`);
  writeFileSync(resolve(shots,name),data);
}
try {
  await page.goto(base);
  assert.equal(await page.title(),'Zircon Rift — Solar Rally Series');
  await page.locator('#start').waitFor({state:'visible'});
  await page.getByRole('button',{name:/Glasswater Cut/}).click();
  await page.getByRole('button',{name:/Mako/}).click();
  assert.equal(await page.locator('#track-title').textContent(),'GLASSWATER CUT');
  await page.locator('#start').click();
  await page.waitForFunction(()=>document.body.dataset.phase==='race');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>27);
  await page.keyboard.up('KeyW');
  await page.keyboard.press('Escape');
  await page.locator('#modal-title').waitFor({state:'visible'});
  const clock=await page.locator('#clock').textContent();
  await page.waitForTimeout(180);
  assert.equal(await page.locator('#clock').textContent(),clock);
  await page.locator('#again').click();
  await page.keyboard.press('KeyV');
  await page.mouse.move(580,300);await page.mouse.down();
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>50);
  await page.mouse.up();
  const full=Number(await page.locator('#speed').textContent());
  await page.mouse.down({button:'right'});
  await page.waitForFunction(v=>Number(document.querySelector('#speed').textContent)<v-12,full);
  await page.mouse.up({button:'right'});
  await page.keyboard.press('KeyC');
  assert.match(await page.locator('#view').textContent(),/SURVEY/);
  await page.locator('#sound').click();assert.match(await page.locator('#sound').textContent(),/OFF/);
  console.log('Live browser: selection, countdown, keyboard throttle, pause/resume, mouse throttle and brake, camera and audio controls');

  await page.setViewportSize({width:1280,height:720});
  await page.goto(`${base}?lab=1`);
  assert.equal(await page.evaluate(()=>Boolean(window.rallyLab)),true,errors.join('\n'));
  for (let i=0;i<2;i++) {
    await page.evaluate(i=>{rallyLab.configure(i,i);rallyLab.grid();},i);
    const tick=async opts=>await page.evaluate(opts=>{
      const l=rallyLab,r=l.race,c=r.pilot,course=l.course,Z=window.Zircon;
      const step=()=>{
        const plan=course.brakePlan(c.s,c), bend=course.curveAt(c.s+17), target=plan.target;
        const aim=r.referenceLane(c,1.04);
        const drift=opts.drift && r.phase==='race' && c.s-course.line>134 && c.s-course.line<155;
        const steer=drift?Z.clamp((Math.sign(course.curveAt(c.s))*2.9-c.lane)*.6-c.lateral*.09,-1,1):Z.clamp((aim-c.lane)*.42-c.lateral*.12,-1,1);
        const boost=Math.abs(bend)<.009 && target>c.max-1 && c.v>27 && c.energy>8;
        l.advance({gas:Z.clamp((target-c.v+3.8)*.37,0,1),brake:Z.clamp((c.v-target-1)*.30,0,1),steer,drift,boost});
      };
      let n=0;while(n++<(opts.steps??11000)&&l.phase!=='finish'&&(opts.distance===undefined||c.s-course.line<opts.distance))step();
      if(opts.view!==undefined)l.view(opts.view);l.draw();
      return {phase:l.phase, distance:+(c.s-course.line).toFixed(1), length:+course.length.toFixed(1),
        speed:+(c.v*3.6).toFixed(1),energy:Math.round(c.energy),slide:+c.slide.toFixed(2),scrape:c.scrape,laps:r.laps,
        place:r.position,time:+r.elapsed.toFixed(3),splits:r.splits.map(x=>+x.toFixed(3)), order:r.order.map(x=>x.name)};
    },opts);
    const grid=await tick({steps:96});assert.equal(grid.phase,'grid');assert.equal(grid.speed,0);
    if(i===0)await shot('03-start-grid.jpg');
    const overview=await tick({distance:48,view:1});assert.equal(overview.phase,'race');assert(overview.speed>110);
    if(i===0)await shot('01-sunsplit-basin.jpg');
    const corner=await tick({distance:148,view:0,drift:true});assert(corner.speed>55);
    if(i===0){assert(corner.slide>.25);await shot('02-braking-drift.jpg');}
    const finish=await tick({});assert.equal(finish.phase,'finish');assert.equal(finish.laps,3);
    assert(finish.splits.every(n=>n>7&&n<30));
    assert.equal(await page.locator('#classification .result-row').count(),6);
    if(i===1)await shot('04-glasswater-finish.jpg');
    await page.getByRole('button',{name:'RACE AGAIN'}).click();
    assert.equal(await page.evaluate(()=>rallyLab.phase),'grid');
    console.log(JSON.stringify({course:i+1,overview,corner,finish}));
  }
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('Chromium file:// offline: 2 complete races, 6 timed laps, 0 external requests, 0 page/console errors');
} catch (error) {
  console.error({errors,network,phase:await page.locator('body').getAttribute('data-phase'),signal:await page.locator('#signal-text').textContent()});
  throw error;
} finally {await browser.close();}

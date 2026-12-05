import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium, launchBrowser } from './browser.mjs';
import { id, titles, workDir } from './sol-shrine-group-entries.mjs';

const output = `shots/${id}/sol`;
await mkdir(output, { recursive: true });
await mkdir(`${workDir}/preview`, { recursive: true });
const target = pathToFileURL(`${process.cwd()}/${workDir}/index-sol.html`).href;
const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
const messages = [];
let inspected = 0;
async function open(options, suffix) {
  const page = await browser.newPage(options);
  page.on('console', message => {
    if (['error','warning'].includes(message.type())) messages.push(message.text());
  });
  page.on('pageerror', error => messages.push(error.message));
  page.on('requestfailed', request => messages.push(request.url() + ': ' + request.failure()?.errorText));
  page.on('response', response => {
    if (response.status() >= 400) messages.push(response.url() + ': ' + response.status());
  });
  await page.goto(target + suffix, {waitUntil:'load'});
  try {
    await page.locator('canvas.stage[data-ready=true]').waitFor({timeout:22000});
  } catch (error) {
    throw new Error('Scene did not render: '+messages.join(' / '), { cause: error });
  }
  assert.equal(await page.title(), titles[id][0]);
  assert(await page.evaluate(() => {
    const canvas = document.querySelector('canvas.stage');
    return document.documentElement.scrollWidth === innerWidth && canvas.clientWidth === innerWidth
      && canvas.clientHeight === innerHeight;
  }));
  inspected++;
  return page;
}
async function changed(page, action, bounds) {
  const before=await page.screenshot({clip:bounds});
  await action();
  await page.waitForTimeout(350);
  const after=await page.screenshot({clip:bounds});
  assert.notDeepEqual(before,after);
}
async function touch(page, twoFingers) {
  const cdp=await page.context().newCDPSession(page);
  const points = twoFingers ? [{x:130,y:375,id:1},{x:260,y:375,id:2}] : [{x:135,y:370,id:1}];
  const next=twoFingers ? [{x:95,y:375,id:1},{x:306,y:375,id:2}] : [{x:232,y:411,id:1}];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
  for(let i=1;i<=8;i++) {
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',
      touchPoints:points.map(({x,y,id},j)=>({x:x+(next[j].x-x)*i/8,y:y+(next[j].y-y)*i/8,id}))});
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
try {
  const still = { 'hakurei-shrine': 1.7 }[id] ?? 0;
  const desktop=await open({viewport:{width:1600,height:1000}},'?still='+still);
  await desktop.screenshot({path:`${output}/desktop.png`});
  const desktopCrop={x:475,y:225,width:645,height:520};
  await changed(desktop, async()=>{
    await desktop.mouse.move(800,500);
    await desktop.mouse.down();
    await desktop.mouse.move(992,580,{steps:10});
    await desktop.mouse.up();
  },desktopCrop);
  await changed(desktop,()=>desktop.mouse.wheel(0,-240),desktopCrop);
  await desktop.close();

  const mobile=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1},'?still='+still);
  await mobile.screenshot({path:`${output}/mobile.png`});
  const mobileCrop={x:15,y:235,width:360,height:360};
  await changed(mobile,()=>touch(mobile,false),mobileCrop);
  await changed(mobile,()=>touch(mobile,true),mobileCrop);
  if(id==='lunar-resin-prompt-v1') {
    const touchMoon=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1},'');
    await touchMoon.touchscreen.tap(232,466);
    await touchMoon.waitForFunction(()=>document.querySelector('canvas.stage').dataset.ripples==='1');
    await touchMoon.close();
  }
  if(id==='shiosai-shrine') {
    await mobile.locator('#reset').tap();
    await mobile.touchscreen.tap(111,504);
    await mobile.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.splashes>=1);
    await mobile.locator('#tune').tap();
    const panel=mobile.locator('#panel');
    await panel.waitFor({state:'visible'});
    const b=await panel.boundingBox();
    assert(b.x>=0&&b.x+b.width<=390&&b.y>=0&&b.y+b.height<=844);
    await mobile.screenshot({path:`${output}/mobile-tune.png`});
    await mobile.locator('#close-panel').tap();
    await panel.waitFor({state:'hidden'});
  }
  await mobile.close();

  if(id==='lunar-resin-prompt-v1') {
    const moon=await open({viewport:{width:1600,height:1000}},'');
    const canvas=moon.locator('canvas.stage');
    await moon.mouse.click(1015,611);
    await moon.mouse.click(1000,575);
    await moon.waitForFunction(()=>document.querySelector('canvas.stage').dataset.activeRipples==='2');
    assert.equal(await canvas.getAttribute('data-ripples'),'2');
    await moon.waitForTimeout(220);
    await moon.screenshot({path:`${output}/two-ripples.png`});
    await moon.mouse.click(630,408);
    assert.equal(await canvas.getAttribute('data-ripples'),'2');
    await moon.mouse.move(1030,620);
    await moon.mouse.down();
    await moon.mouse.move(1170,641,{steps:12});
    await moon.mouse.up();
    assert.equal(await canvas.getAttribute('data-drag-releases'),'1');
    assert.equal(await canvas.getAttribute('data-ripples'),'2');
    await moon.waitForFunction(()=>document.querySelector('canvas.stage').dataset.activeRipples==='0',null,{timeout:8500});
    await moon.close();
  }
  if(id==='fuji-lake') {
    const roadView=await open({viewport:{width:1600,height:1000}},'?still=4.8');
    await roadView.screenshot({path:`${output}/traffic.png`});
    await roadView.close();
  }
  if(id==='hakurei-shrine') {
    const a=await open({viewport:{width:1600,height:1000}},'?still=4.41');
    const hop=await a.screenshot({path:`${output}/hop.png`});
    await a.goto(target+'?still=5.7');
    await a.locator('canvas.stage[data-ready=true]').waitFor();
    const alternate=await a.screenshot({path:`${output}/alternate.png`});
    assert.notDeepEqual(hop,alternate);
    await a.close();
  }
  if(id==='shiosai-shrine') {
    const cove=await open({viewport:{width:1600,height:1000}},'');
    await cove.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.tide>-.012);
    await cove.mouse.click(848,635);
    await cove.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.splashes>=1,null,{timeout:5000});
    await cove.screenshot({path:`${output}/ripple.png`});
    await cove.locator('#tide').click();
    await cove.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.tide<-.532);
    assert.equal(await cove.locator('#tide').innerText(),'Low tide');
    await cove.screenshot({path:`${output}/low-tide.png`});
    await cove.locator('#season').click();
    assert.equal(await cove.locator('#season').innerText(),'Summer');
    await cove.locator('#season').click();
    await cove.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.season>1.9);
    assert.match(await cove.locator('#status').innerText(),/Autumn/i);
    await cove.locator('#tune').click();
    await cove.locator('#season-select').selectOption('3');
    await cove.locator('#time').fill('490');
    await cove.locator('#particles').uncheck();
    await cove.locator('#water-color').fill('#4f8aa8');
    await cove.locator('#waves').fill('0.6');
    await cove.locator('#ripples').fill('0.8');
    await cove.locator('#clarity').fill('0.5');
    await cove.locator('#caustics').fill('0.4');
    await cove.locator('#sun-angle').fill('-65');
    await cove.locator('#tilt').fill('0.4');
    await cove.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.season>2.9);
    assert.match(await cove.locator('#status').innerText(),/Winter · 19:10/i);
    await cove.locator('#panel summary').click();
    assert.equal(await cove.locator('#panel details').getAttribute('open'),'');
    await cove.keyboard.press('Escape');
    await cove.locator('#panel').waitFor({state:'hidden'});
    await cove.screenshot({path:`${output}/winter-dusk.png`});
    await cove.locator('#tide').click();
    await cove.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.tide>-.018);
    await cove.locator('#fullscreen').click();
    await cove.waitForFunction(()=>Boolean(document.fullscreenElement));
    await cove.evaluate(()=>document.exitFullscreen());
    await changed(cove, async()=>{
      await cove.mouse.move(1120,470);
      await cove.mouse.down();
      await cove.mouse.move(1230,530,{steps:8});
      await cove.mouse.up();
    },{x:720,y:330,width:540,height:380});
    await cove.locator('#reset').click();
    await cove.close();
  }
  const live=await open({viewport:{width:920,height:620}},'');
  await changed(live,()=>live.waitForTimeout(600),{x:280,y:140,width:390,height:365});
  await live.close();

  assert.deepEqual(messages,[]);
  execFileSync('cwebp',['-quiet','-q','92',`${output}/desktop.png`,'-o',`${workDir}/preview/sol-stage.webp`]);
  console.log(`PASS ${id}: ${inspected} file:// views, 1600×1000, 390×844, mouse rotate/zoom, touch rotate/pinch, live motion, no errors or warnings`);
} finally {
  await browser.close();
}

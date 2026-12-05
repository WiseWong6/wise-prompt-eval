// node scripts/shot-penguin-island.mjs [preview]
// Set PENGUIN_BROWSER to a local Chromium executable when the default browser is unavailable.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import('playwright').catch(error => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href);
});
const root=fileURLToPath(new URL('../',import.meta.url));
const work=path.join(root,'works/penguin-island');
const out=path.join(root,'shots/penguin-island');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({
  headless:true,
  ...(process.env.PENGUIN_BROWSER?{executablePath:process.env.PENGUIN_BROWSER}:{channel:'chrome'})
});
const errors=[],remote=[];
function observe(page){
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>{if(/^https?:/i.test(r.url()))remote.push(r.url());});
}
const url=pathToFileURL(path.join(work,'index.html')).href;
async function ready(page){
  await page.goto(url);
  await page.waitForFunction(()=>document.documentElement.dataset.threeRevision==='184' &&
    document.querySelector('.scene-label:not([hidden])')?.style.transform);
}
async function stable(page){
  // A camera flight settles when the projected landmark stops moving.
  await page.evaluate(()=>new Promise(resolve=>{
    let stableCount=0,previous='',frame=0;
    function sample(){
      const pos=[...document.querySelectorAll('.scene-label:not([hidden])')].map(b=>b.style.transform).join('|');
      stableCount=pos===previous?stableCount+1:0;previous=pos;
      if((frame++>10&&stableCount>=7)||frame>180)resolve();else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }));
}
try{
  const desktop=await browser.newContext({viewport:{width:1600,height:1000},offline:true,deviceScaleFactor:1});
  const page=await desktop.newPage();observe(page);await ready(page);
  await page.screenshot({path:path.join(out,'overview.png')});
  const camera=page.locator('#viewport canvas');
  const beforeDrag=await page.locator('.scene-label').allTextContents();
  assert.equal(beforeDrag.length,5);
  const beforePose=await page.locator('.scene-label').first().getAttribute('style');
  await page.mouse.move(1230,545);await page.mouse.down();await page.mouse.move(1310,564,{steps:8});await page.mouse.up();
  await stable(page);
  assert.notEqual(await page.locator('.scene-label').first().getAttribute('style'),beforePose,'drag rotates view');
  await page.locator('#home-button').click();await stable(page);
  for(const id of ['spiral','museum']){
    await page.locator('[data-place='+id+']').click();await stable(page);
    await page.screenshot({path:path.join(out,id+'.png')});
  }
  assert.equal(await page.locator('#detail-note').innerText(),'图像拟合、非测绘');
  await page.locator('[data-place=spiral]').click();await stable(page);
  await page.locator('[data-tool=cut]').click();
  const cut=page.locator('#cut-control');await cut.focus();await cut.press('Home');
  for(let n=0;n<5;n++)await cut.press('PageUp');
  assert.equal(await cut.inputValue(),'50');
  await page.screenshot({path:path.join(out,'section.png')});
  await page.locator('#cut-reset').click();await page.locator('#cut-menu .dismiss-pop').click();
  await page.locator('#home-button').click();await stable(page);
  const surface=await page.locator('.topbar').evaluate(el=>getComputedStyle(el).backgroundColor);
  await page.locator('[data-light=night]').click();
  await page.locator('#weather-button').click();await page.locator('[data-weather=rain]').click();
  await page.waitForTimeout(1900);
  assert.equal(await page.locator('.topbar').evaluate(el=>getComputedStyle(el).backgroundColor),surface);
  await page.screenshot({path:path.join(out,'night-rain.png')});
  await page.locator('[data-light=day]').click();await page.locator('#weather-button').click();await page.locator('[data-weather=clear]').click();
  await page.locator('[data-tool=walk]').click();await page.locator('[data-walk=third]').click();
  await page.waitForTimeout(1200);await page.screenshot({path:path.join(out,'penguin.png')});
  const getMap=()=>page.locator('#minimap').evaluate(el=>el.toDataURL());
  const initial=await getMap();
  await camera.focus();await page.keyboard.down('w');await page.waitForTimeout(1150);await page.keyboard.up('w');
  await page.waitForTimeout(250);assert.notEqual(await getMap(),initial,'movement changes position on plan');
  await page.locator('[data-tool=walk]').click();await page.locator('[data-walk=first]').click();
  await page.waitForTimeout(350);await page.screenshot({path:path.join(out,'pedestrian.png')});
  await page.keyboard.press('h');assert(await page.locator('#ui-restore').isVisible());
  await page.keyboard.press('h');assert(await page.locator('#hide-tools').isVisible());
  await desktop.close();
  const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,offline:true});
  const phone=await mobile.newPage();observe(phone);await ready(phone);
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
  await phone.screenshot({path:path.join(out,'mobile.png')});
  await phone.locator('#index-open').click();await phone.locator('[data-place=museum]').click();
  assert(await phone.locator('#detail-note').isVisible());
  await mobile.close();
  assert.deepEqual(errors,[],'console errors');assert.deepEqual(remote,[],'remote dependencies');
  if(process.argv.includes('preview')){
    const dir=path.join(work,'preview');await mkdir(dir,{recursive:true});
    execFileSync('magick',[path.join(out,'overview.png'),'-quality','86',path.join(dir,'hero-stage.webp')]);
    execFileSync('magick',[path.join(out,'spiral.png'),'-gravity','center','-crop','820x820+100+0','+repage','-resize','260x260','-quality','86',path.join(dir,'hero-thumb.webp')]);
  }
  console.log('断网 file:// 桌面和窄屏验收通过',out);
}finally{await browser.close();}

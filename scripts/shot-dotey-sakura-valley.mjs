
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)), work=path.join(root,'works','dotey-sakura-valley'), shots=path.join(root,'shots','dotey-sakura-valley');
await mkdir(shots,{recursive:true});
const url=pathToFileURL(path.join(work,'index.html')).href, errors=[], remote=[];
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
for(const narrow of [false,true]){
 const context=await browser.newContext({viewport:narrow?{width:390,height:844}:{width:1600,height:1000}, deviceScaleFactor:1,offline:true,isMobile:narrow, hasTouch:narrow});
 const page=await context.newPage();
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
 await page.goto(url); await page.waitForFunction(()=>document.documentElement.dataset.ready==='1');await page.waitForTimeout(450);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),narrow?390:1600);
 await page.screenshot({path:path.join(shots,narrow?'mobile.png':'desktop.png')});
 if(narrow){assert.equal(await page.locator('body').getAttribute('data-quality'),'light');await page.locator('[data-view=path]').tap();await page.locator('[data-sky=rain]').tap();assert.equal(await page.locator('body').getAttribute('data-weather'),'rain');await page.locator('#hide').tap();await page.locator('#restore').tap();}else{for(const k of ['river','path','hill','valley']){await page.locator('[data-view='+k+']').click();await page.waitForTimeout(1100);await page.screenshot({path:path.join(shots,k+'.png')})}for(const k of ['dawn','rain','blue']){await page.locator('[data-sky='+k+']').click();await page.waitForTimeout(200);await page.screenshot({path:path.join(shots,k+'.png')})}await page.locator('#quality').click();assert.equal(await page.locator('body').getAttribute('data-quality'),'light');await page.mouse.move(875,506);await page.mouse.down();await page.mouse.move(920,515,{steps:5});await page.mouse.up();await page.mouse.wheel(0,-95);await page.locator('#reset').click();const saved=page.waitForEvent('download');await page.locator('#save').click();assert.match((await saved).suggestedFilename(),/\.png$/);await page.locator('#hide').click();assert(await page.locator('#restore').isVisible());await page.keyboard.press('h');assert(await page.locator('#hide').isVisible());}
 await context.close();
}
assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
const preview=path.join(work,'preview');await mkdir(preview,{recursive:true});
for(const [name,args] of [['hero-stage',[]],['hero-thumb',['-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260']]]){
 execFileSync('magick',[path.join(shots,'desktop.png'),...args,'-quality','89',path.join(preview,name+'.webp')]);
}
console.log('桌面、窄屏、交互、控制台、离线请求通过');
}finally{await browser.close()}


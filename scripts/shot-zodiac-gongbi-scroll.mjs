
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)), work=path.join(root,'works','zodiac-gongbi-scroll'), shots=path.join(root,'shots','zodiac-gongbi-scroll');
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
 await page.goto(url); await page.waitForFunction(()=>document.documentElement.dataset.ready==='1');await page.waitForTimeout(35);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),narrow?390:1600);
 await page.screenshot({path:path.join(shots,narrow?'mobile.png':'desktop.png')});
 if(narrow){const b=await page.locator('canvas').boundingBox();assert(Math.abs(b.width-390)<1&&b.y>=0);assert.equal(await page.locator('button').count(),0);await page.touchscreen.tap(190,421);assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight),844);}else{const cv=page.locator('canvas');const dim=await cv.evaluate(e=>[e.width,e.height]);assert.deepEqual(dim,[1920,1080]);const loadTime=await page.evaluate(()=>performance.getEntriesByType('navigation')[0].loadEventEnd);assert(loadTime>0&&loadTime<3000,'first load under 3 seconds');const original=await cv.screenshot({path:path.join(shots,'repeat-first.png')});await page.mouse.move(780,480);await page.mouse.click(640,550);assert(original.equals(await cv.screenshot()),'unchanged after pointer input');await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.ready==='1');assert(original.equals(await cv.screenshot({path:path.join(shots,'repeat-second.png')})),'repeat paint matches');await page.setViewportSize({width:1920,height:1080});await page.screenshot({path:path.join(shots,'scroll-1920.png')});console.log('本次桌面 loadEventEnd 毫秒',loadTime);}
 await context.close();
}
assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
const preview=path.join(work,'preview');await mkdir(preview,{recursive:true});
for(const [name,args] of [['hero-stage',[]],['hero-thumb',['-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260']]]){
 execFileSync('magick',[path.join(shots,'desktop.png'),...args,'-quality','89',path.join(preview,name+'.webp')]);
}
console.log('桌面、窄屏、交互、控制台、离线请求通过');
}finally{await browser.close()}



import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)), work=path.join(root,'works','mogao-caijing-xinghe'), shots=path.join(root,'shots','mogao-caijing-xinghe');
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
 await page.goto(url); await page.waitForFunction(()=>document.documentElement.dataset.ready==='1');await page.waitForTimeout(200);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),narrow?390:1600);
 await page.waitForFunction(()=>+document.body.dataset.time>0);
 await page.evaluate(()=>window.renderAt(42.2));
 await page.screenshot({path:path.join(shots,narrow?'mobile.png':'desktop.png')});
 if(narrow){await page.locator('#visit').tap();await page.locator('[data-view=buddha]').tap();assert(await page.locator('#places').isVisible());await page.locator('#visit').tap();}else{await page.evaluate(()=>renderAt(43));const a=await page.screenshot({path:path.join(shots,'det-a.png')});await page.evaluate(()=>renderAt(57));assert(await page.locator('.end').isVisible());await page.evaluate(()=>renderAt(43));const again=await page.screenshot({path:path.join(shots,'det-b.png')});if(!a.equals(again)){const extrema=execFileSync('magick',[path.join(shots,'det-a.png'),path.join(shots,'det-b.png'),'-compose','difference','-composite','-format','%[fx:maxima]','info:'],{encoding:'utf8'});assert(+extrema<=1.01/255,'seek changed image by over one color level')}await page.locator('#visit').click();for(const k of ['wall','door','buddha','roof']){await page.locator('[data-view='+k+']').click();await page.screenshot({path:path.join(shots,'view-'+k+'.png')})}await page.mouse.move(815,422);await page.mouse.down();await page.mouse.move(868,439,{steps:6});await page.mouse.up();await page.mouse.wheel(0,-80);await page.locator('#sound').click();assert.equal(await page.locator('#sound').innerText(),'静音');await page.locator('#sound').click();await page.locator('#visit').click();await page.locator('#time').focus();await page.keyboard.press('End');await page.locator('#play').click();await page.waitForFunction(()=>+document.body.dataset.time>0&&+document.body.dataset.time<5);await page.goto(url+'?render=1');await page.waitForFunction(()=>window.renderAt);await page.evaluate(()=>renderAt(58));assert.equal(await page.locator('#play').isVisible(),false);}
 await context.close();
}
assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
const preview=path.join(work,'preview');await mkdir(preview,{recursive:true});
for(const [name,args] of [['hero-stage',[]],['hero-thumb',['-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260']]]){
 execFileSync('magick',[path.join(shots,'desktop.png'),...args,'-quality','89',path.join(preview,name+'.webp')]);
}
console.log('桌面、窄屏、交互、控制台、离线请求通过');
}finally{await browser.close()}


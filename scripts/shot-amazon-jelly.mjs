
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)), work=path.join(root,'works','amazon-jelly'), shots=path.join(root,'shots','amazon-jelly');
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
 await page.goto(url); await page.waitForFunction(()=>document.documentElement.dataset.ready==='1');await page.waitForTimeout(600);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),narrow?390:1600);
 await page.screenshot({path:path.join(shots,narrow?'mobile.png':'desktop.png')});
 if(narrow){await page.locator('#toggle').tap();await page.locator('[data-event=flood]').tap();assert.match(await page.locator('#status').innerText(),/洪水/);await page.locator('#reset').tap();await page.locator('#toggle').tap();}else{await page.locator('[data-event=feed]').click();await page.waitForFunction(()=>/咬食 [1-9]/.test(document.querySelector('#status').textContent));await page.locator('[data-event=boat]').click();await page.locator('[data-event=storm]').click();await page.locator('[data-event=flood]').click();await page.locator('#mute').click();await page.locator('#palette').selectOption({index:2});await page.locator('#hard').focus();await page.keyboard.press('End'); await page.mouse.move(142,560);await page.mouse.down();await page.mouse.move(207,574,{steps:5});await page.mouse.up(); await page.mouse.move(831,578);await page.mouse.down();await page.mouse.move(871,559,{steps:6});await page.mouse.up();await page.locator('#pause').click();assert.equal(await page.locator('#pause').innerText(),'继续');await page.locator('#pause').click();await page.mouse.move(760,480);await page.mouse.wheel(0,-150);await page.waitForFunction(()=>document.querySelector('#toggle').getAttribute('aria-expanded')==='false');await page.locator('#toggle').click();await page.waitForFunction(()=>!document.querySelector('[data-event=flood]').classList.contains('active'),null,{timeout:200000});await page.locator('#reset').click();assert.match(await page.locator('#status').innerText(),/咬食 0/);}
 await context.close();
}
assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
const preview=path.join(work,'preview');await mkdir(preview,{recursive:true});
for(const [name,args] of [['hero-stage',[]],['hero-thumb',['-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260']]]){
 execFileSync('magick',[path.join(shots,'desktop.png'),...args,'-quality','89',path.join(preview,name+'.webp')]);
}
console.log('桌面、窄屏、交互、控制台、离线请求通过');
}finally{await browser.close()}


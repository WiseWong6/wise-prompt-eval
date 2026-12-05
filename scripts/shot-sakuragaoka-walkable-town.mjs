import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)),id='sakuragaoka-walkable-town';
const work=path.join(root,'works',id),out=path.join(root,'shots',id),preview=path.join(work,'preview');
await Promise.all([out,preview].map(p=>mkdir(p,{recursive:true})));
const source=path.join(work,'index.html');
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
async function open(file,width,height,mobile=false){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,offline:true});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('requestfailed',r=>errors.push(r.url()));
 await page.goto(pathToFileURL(file).href);await page.waitForFunction(()=>document.documentElement.dataset.ready==='true',{},{timeout:60000});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return page;
}
try{
 const p=await open(source,1600,1000);
 await p.screenshot({path:path.join(out,'desktop.png')});
 await p.evaluate(()=>{window.states=[];let last='';new MutationObserver(()=>{const root=document.documentElement;const s=root.dataset.train;if(s!==last){window.states.push([s,performance.now(),root.dataset.trainX,root.dataset.carZ]);last=s}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-train']})});
 await p.locator('canvas').click({position:{x:760,y:380}});await p.waitForFunction(()=>!!document.pointerLockElement);const before=await p.locator('html').getAttribute('data-z');await p.keyboard.down('w');await p.waitForTimeout(660);await p.keyboard.up('w');await p.waitForFunction(z=>document.documentElement.dataset.z!==z,before);await p.mouse.move(830,420);await p.evaluate(()=>document.exitPointerLock());await p.keyboard.press('f');await p.waitForFunction(()=>document.documentElement.dataset.flight==='true');await p.keyboard.down('Space');await p.waitForTimeout(450);await p.keyboard.up('Space');assert(+await p.locator('html').getAttribute('data-y')>.15);await p.keyboard.press('f');await p.keyboard.press('h');assert(await p.locator('#restore').isVisible());await p.locator('#restore').click();await p.keyboard.press('m');assert.match(await p.locator('#sound').innerText(),/关/);
 for(const [i,file] of [[1,'station'],[2,'plaza'],[3,'shrine'],[4,'river']]){await p.keyboard.press(String(i+1));await p.waitForFunction(i=>+document.documentElement.dataset.place===i,i);await p.screenshot({path:path.join(out,file+'.png')})}
 await p.locator('[data-time="1"]').click();await p.locator('[data-time="2"]').click();await p.keyboard.press('1');await p.screenshot({path:path.join(out,'night.png')});await p.locator('#quality').selectOption('低画质');await p.locator('#quality').selectOption('高画质');await p.locator('#guide').click();assert(await p.locator('.help').isVisible());await p.locator('#guide').click();
 await p.waitForFunction(()=>window.states.some((e,i,a)=>e[0]==='leaving'&&a[i-1]?.[0]==='dwell'&&e[1]-a[i-1][1]>13300),null,{timeout:75000});
 await p.waitForFunction(()=>document.documentElement.dataset.gate==='1.000',null,{timeout:53000});
 console.log('铁路记录',await p.evaluate(()=>window.states));
 const dwellPair=await p.evaluate(()=>{const i=window.states.findIndex((s,i,a)=>s[0]==='leaving'&&a[i-1]?.[0]==='dwell');return window.states.slice(i-1,i+1)});assert.equal(dwellPair[0][3],dwellPair[1][3],'car waits across dwell');
 await p.keyboard.press('2');await p.keyboard.down('s');await p.waitForFunction(()=>+document.documentElement.dataset.x<.35,null,{timeout:12000});await p.keyboard.up('s');assert(+await p.locator('html').getAttribute('data-y')<.5);await p.keyboard.down('w');await p.waitForFunction(()=>+document.documentElement.dataset.x>4.3,null,{timeout:12000});await p.keyboard.up('w');assert(+await p.locator('html').getAttribute('data-y')>1.25);await p.keyboard.press('Space');await p.waitForFunction(()=>+document.documentElement.dataset.y>1.52);
 await p.close();
 const m=await open(source,390,844,true);
 await m.screenshot({path:path.join(out,'mobile.png')});
 await m.locator('.places button').nth(3).tap();await m.locator('[data-time="2"]').tap();assert(await m.locator('body.night').count());const cdp=await m.context().newCDPSession(m);const startZ=await m.locator('html').getAttribute('data-z');await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:95,y:520}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:95,y:445}]});await m.waitForTimeout(750);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForFunction(z=>document.documentElement.dataset.z!==z,startZ);const oldYaw=await m.locator('html').getAttribute('data-yaw');await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:275,y:480}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:312,y:492}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForFunction(y=>document.documentElement.dataset.yaw!==y,oldYaw);
 await m.close();
 assert.deepEqual(errors,[]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-quality','90',path.join(preview,'hero-stage.webp')]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260','-quality','89',path.join(preview,'hero-thumb.webp')]);
 console.log(id,'file:// 双入口、交互及控制台通过',out);
}finally{await browser.close()}

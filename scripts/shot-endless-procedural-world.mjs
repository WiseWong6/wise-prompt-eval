import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)),id='endless-procedural-world';
const work=path.join(root,'works',id),out=path.join(root,'shots',id),preview=path.join(work,'preview');
await Promise.all([out,preview].map(p=>mkdir(p,{recursive:true})));
const source=path.join(work,'index.html');
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
async function open(file,width,height,mobile=false){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,offline:true});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('requestfailed',r=>errors.push(r.url()));
 await page.goto(pathToFileURL(file).href+'?seed=fern-post');await page.waitForFunction(()=>document.documentElement.dataset.ready==='true',{},{timeout:60000});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return page;
}
try{
 const p=await open(source,1600,1000);
 await p.screenshot({path:path.join(out,'desktop.png')});
 const start=await p.locator('html').getAttribute('data-chunk');assert.equal(start,'0,0');await p.locator('#meet').click();assert.equal(await p.locator('html').getAttribute('data-met'),start);await p.locator('#book').click();assert.equal(await p.locator('aside li').count(),1);await p.locator('#route').selectOption('1,0');await p.locator('#go').click();await p.keyboard.down('Shift');await p.waitForFunction(()=>document.documentElement.dataset.near==='1,0',null,{timeout:32000});await p.keyboard.up('Shift');assert.equal(await p.locator('html').getAttribute('data-loaded'),'25');assert.notEqual(await p.locator('html').getAttribute('data-kind'),'0');await p.keyboard.press('e');await p.waitForFunction(()=>document.documentElement.dataset.met==='1,0');await p.screenshot({path:path.join(out,'encounter.png')});await p.locator('#book').click();assert.equal(await p.locator('aside li').count(),2);await p.locator('#close').click();const before=await p.locator('html').getAttribute('data-yaw');await p.mouse.move(750,510);await p.mouse.down();await p.mouse.move(819,515,{steps:3});await p.mouse.up();await p.waitForFunction(a=>document.documentElement.dataset.yaw!==a,before);await p.mouse.wheel(0,120);await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.ready==='true');await p.locator('#book').click();assert.equal(await p.locator('aside li').count(),2);
 if(process.argv.includes('--expedition')){
  const seen=new Set(),regions=new Set();const names=()=>p.locator('aside li').allTextContents();for(const n of await names())seen.add(n.split(' · ').at(-1).replace(/[-\d /]+$/,''));
  for(let step=0;step<22&&seen.size<8;step++){
   if(!await p.locator('aside').isVisible())await p.locator('#book').click();
   const options=await p.locator('#route option').evaluateAll(nodes=>nodes.map(n=>({id:n.value,name:n.textContent.split(' · ').at(-1)})));
   const choice=options.find(o=>!seen.has(o.name))||options.find(o=>!regions.has(o.id));assert(choice,'available unvisited destination');
   await p.locator('#route').selectOption(choice.id);await p.locator('#go').click();await p.keyboard.down('Shift');
   await p.waitForFunction(id=>document.documentElement.dataset.near===id,choice.id,{timeout:35000});await p.keyboard.up('Shift');await p.keyboard.press('e');await p.waitForFunction(id=>document.documentElement.dataset.met===id,choice.id);regions.add(choice.id);seen.add(choice.name);
   console.log('实访',choice.id,choice.name,seen.size);assert.equal(await p.locator('html').getAttribute('data-loaded'),'25');
  }assert.equal(seen.size,8);
 }
 await p.close();
 const m=await open(source,390,844,true);
 await m.screenshot({path:path.join(out,'mobile.png')});
 await m.locator('#meet').tap();await m.locator('#book').tap();assert.equal(await m.locator('aside li').count(),1);await m.locator('#close').tap();const cdp=await m.context().newCDPSession(m),b=await m.locator('.joystick').boundingBox(),sx=b.x+b.width/2,sy=b.y+b.height/2,from=await m.locator('html').getAttribute('data-x');await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sx,y:sy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sx+30,y:sy}]});await m.waitForTimeout(500);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForFunction(x=>x!==document.documentElement.dataset.x,from);
 await m.close();
 assert.deepEqual(errors,[]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-quality','90',path.join(preview,'hero-stage.webp')]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260','-quality','89',path.join(preview,'hero-thumb.webp')]);
 console.log(id,'file:// 双入口、交互及控制台通过',out);
}finally{await browser.close()}

import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import path from 'node:path';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs'))));
const root=fileURLToPath(new URL('../',import.meta.url)), dir=path.join(root,'works/haunted-victorian-mansion'), shots=path.join(root,'shots/haunted-victorian-mansion'), preview=path.join(dir,'preview');
const entry=path.join(dir,'index.html');
await mkdir(shots,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}), errors=[];
try {
 for(const mobile of [false,true]){
  const w=mobile?390:1600,h=mobile?844:1000,page=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()));
  await page.goto(pathToFileURL(entry).href);await page.waitForTimeout(650);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const action=async(selector)=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const drag=async(x,y,dx,dy)=>{if(mobile){const s=await page.context().newCDPSession(page);await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y:y+dy}]});await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await s.detach()}else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up()}};
  const img=path.join(shots,mobile?'mobile.png':'desktop.png');
  await page.screenshot({path:img});
  if(!mobile){execFileSync('magick',[img,'-quality','89',path.join(preview,'hero-stage.webp')]);execFileSync('magick',[img,'-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260','-quality','89',path.join(preview,'hero-thumb.webp')])}
    await action('#play');let t=await page.evaluate(()=>clock);await page.waitForTimeout(110);assert.equal(await page.evaluate(()=>clock),t);await page.locator('#scrub').fill('7.8');await page.waitForFunction(()=>lightning.visible);await action('#play');await drag(w*.55,h*.55,38,12);assert.ok(await page.evaluate(()=>playing));assert.deepEqual(await page.evaluate(()=>{sample(0);let v=spirit.position.toArray();sample(12);return v.map((a,i)=>Math.abs(a-spirit.position.toArray()[i])<1e-8)}),[true,true,true]);

  await page.screenshot({path:path.join(shots,mobile?'mobile-action.png':'desktop-action.png')});await page.close();
 }
 assert.deepEqual(errors,[]);console.log('桌面 / 390px / 操作 / 控制台通过');
} finally{await browser.close()}

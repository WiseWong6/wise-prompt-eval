import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import path from 'node:path';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs'))));
const root=fileURLToPath(new URL('../',import.meta.url)), dir=path.join(root,'works/fresh-coat-graffiti'), shots=path.join(root,'shots/fresh-coat-graffiti'), preview=path.join(dir,'preview');
const entry=path.join(dir,'index.html');
await mkdir(shots,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}), errors=[];
try {
 for(const mobile of [false,true]){
  const w=mobile?390:1600,h=mobile?844:1000,page=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()));
  await page.goto(pathToFileURL(entry).href);await page.waitForTimeout(650);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const action=async(selector)=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const drag=async(x,y,dx,dy)=>{if(mobile){const s=await page.context().newCDPSession(page);await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y:y+dy}]});await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await s.detach()}else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up()}};
  const img=path.join(shots,mobile?'mobile.png':'desktop.png');
  await page.screenshot({path:img});
  if(!mobile){execFileSync('magick',[img,'-quality','89',path.join(preview,'hero-stage.webp')]);execFileSync('magick',[img,'-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260','-quality','89',path.join(preview,'hero-thumb.webp')])}
    if(mobile)await action('#menu');await action('#pause');const counter=await page.evaluate(()=>clock);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>clock),counter);await action('#pause');await action('#replay');await action('#raid');await action('#respect');await action('#gust');await action('#theme');await action('#mode');await action('#wall');await action('#audio');await page.selectOption('#day','Night');await page.selectOption('#weather','Rain');await page.waitForFunction(()=>wet>.05);assert.deepEqual(await page.evaluate(()=>[respect,gust,pixelMode,wallView,activeSound]),[false,true,false,true,true]);await action('#audio');await action('#mode');await action('#dither');if(mobile)await action('#menu');await drag(w*.43,h*.51,60,10);await page.waitForFunction(()=>!wallView);assert.ok(await page.evaluate(()=>inkOrder>10000&&layer.some(x=>x>3))); 
  if(!mobile){await page.selectOption('#weather','Dry');await page.selectOption('#day','Day');await action('#clean');await action('#clean');await page.evaluate(()=>patrolAt=clock+.15);await page.waitForFunction(()=>cleanTime>0,null,{timeout:15000});await page.waitForFunction(()=>cleanTime===0,null,{timeout:45000});assert.ok(await page.evaluate(()=>log.some(s=>s.includes('buffed'))||slots.some(o=>o.birth>6)));}

  await page.screenshot({path:path.join(shots,mobile?'mobile-action.png':'desktop-action.png')});await page.close();
 }
 assert.deepEqual(errors,[]);console.log('桌面 / 390px / 操作 / 控制台通过');
} finally{await browser.close()}

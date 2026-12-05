import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)),id='mangrove-lights';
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
 await p.locator('#night').click();await p.waitForFunction(()=>document.body.classList.contains('day'));await p.locator('#tide').click();await p.waitForFunction(()=>document.querySelector('#tide').textContent==='High tide');await p.screenshot({path:path.join(out,'day-low.png')});await p.mouse.click(1000,530);await p.waitForFunction(()=>+document.documentElement.dataset.interactions>0);await p.mouse.move(933,530);await p.mouse.down();await p.mouse.move(1003,543,{steps:5});await p.mouse.up();await p.locator('#tune').click();assert.equal(await p.locator('#panel input').count(),11);for(const el of await p.locator('#panel input').all()){await el.focus();await el.press('Home');assert.equal(await el.inputValue(),'0')}await p.locator('#full').click();await p.waitForFunction(()=>!!document.fullscreenElement);await p.locator('#full').click();await p.locator('#reset').click();await p.waitForFunction(()=>!document.body.classList.contains('day'));await p.locator('summary').click();assert(await p.locator('details[open]').count());
 await p.close();
 const m=await open(source,390,844,true);
 await m.screenshot({path:path.join(out,'mobile.png')});
 await m.locator('#tune').tap();assert(await m.locator('#panel').isVisible());await m.locator('#tune').tap();await m.locator('#night').tap();await m.waitForFunction(()=>document.body.classList.contains('day'));
 await m.close();
 const fallback=await browser.newPage({viewport:{width:390,height:844},offline:true});
 await fallback.addInitScript(()=>{const previous=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:previous.call(this,type,...args)}});
 fallback.on('pageerror',e=>errors.push(e.message));await fallback.goto(pathToFileURL(source).href);await fallback.waitForFunction(()=>document.querySelector('#sync').textContent==='Field sketch');await fallback.close();
 assert.deepEqual(errors,[]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-quality','90',path.join(preview,'hero-stage.webp')]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260','-quality','89',path.join(preview,'hero-thumb.webp')]);
 console.log(id,'file:// 双入口、交互及控制台通过',out);
}finally{await browser.close()}

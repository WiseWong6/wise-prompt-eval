import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(path.join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
const root=fileURLToPath(new URL('../',import.meta.url)),id='rice-field-breeze';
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
 await p.locator('#wind').focus();await p.keyboard.press('End');await p.waitForFunction(()=>+document.documentElement.dataset.wind>.92);await p.locator('[data-l="1"]').click();await p.waitForFunction(()=>document.documentElement.dataset.light==='1');await p.locator('[data-l="2"]').click();await p.locator('[data-v="1"]').click();await p.waitForFunction(()=>+document.documentElement.dataset.view>.90);await p.screenshot({path:path.join(out,'golden-close.png')});await p.locator('#pause').click();await p.waitForTimeout(300);const t=await p.locator('html').getAttribute('data-clock');await p.waitForTimeout(300);assert.equal(await p.locator('html').getAttribute('data-clock'),t);await p.locator('#pause').click();await p.waitForFunction(t=>document.documentElement.dataset.clock!==t,t);
 await p.close();
 const m=await open(source,390,844,true);
 await m.screenshot({path:path.join(out,'mobile.png')});
 await m.locator('[data-l="2"]').tap();await m.locator('[data-v="1"]').tap();await m.waitForFunction(()=>+document.documentElement.dataset.view>.8);assert.equal(await m.locator('html').getAttribute('data-light'),'2');
 await m.close();
 assert.deepEqual(errors,[]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-quality','90',path.join(preview,'hero-stage.webp')]);
 execFileSync('magick',[path.join(out,'desktop.png'),'-gravity','center','-crop','1000x1000+0+0','+repage','-resize','260x260','-quality','89',path.join(preview,'hero-thumb.webp')]);
 console.log(id,'file:// 双入口、交互及控制台通过',out);
}finally{await browser.close()}

import {homedir} from 'node:os';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(resolve(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
import {mkdirSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const id="voxel-mammoth-fortress",work=resolve('works',id),shots=resolve('shots',id);
mkdirSync(shots,{recursive:true});mkdirSync(work+'/preview',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--ignore-gpu-blocklist']});
try{
const page=await browser.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()));
for(const mobile of [false,true]){
await page.setViewportSize(mobile?{width:390,height:844}:{width:1600,height:1000});
await page.goto(pathToFileURL(work+'/index.html').href);await page.waitForSelector('body[data-ready=true]',{state:'attached',timeout:60000});await page.waitForTimeout(450);
await page.screenshot({path:shots+(mobile?'/mobile.png':'/desktop.png')});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
const btn=page.getByRole('button');await btn.click();assert.equal(await btn.getAttribute('aria-pressed'),'false');await page.mouse.move(mobile?180:780,400);await page.mouse.down();await page.mouse.move(mobile?230:900,430,{steps:8});await page.mouse.up();await page.mouse.wheel(0,-120);await btn.click();assert.equal(await btn.getAttribute('aria-pressed'),'true');

}
assert.deepEqual(errors,[]);execFileSync('cwebp',['-quiet','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-stage.webp']);execFileSync('cwebp',['-quiet','-crop','300','0','1000','1000','-resize','260','260','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-thumb.webp']);console.log(id,'desktop + mobile PASS');
}finally{await browser.close()}

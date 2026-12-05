import {homedir} from 'node:os';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(resolve(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
import {mkdirSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const id="wonderlight-amusement-park",work=resolve('works',id),shots=resolve('shots',id);
mkdirSync(shots,{recursive:true});mkdirSync(work+'/preview',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--ignore-gpu-blocklist']});
try{
const page=await browser.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()));
for(const mobile of [false,true]){
await page.setViewportSize(mobile?{width:390,height:844}:{width:1600,height:1000});
await page.goto(pathToFileURL(work+'/index.html').href);await page.waitForSelector('body[data-ready=true]',{state:'attached',timeout:60000});await page.waitForTimeout(450);
await page.screenshot({path:shots+(mobile?'/mobile.png':'/desktop.png')});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
let selected=false;
for (const [x,y] of (mobile?[[.36,.44],[.38,.42],[.36,.45],[.34,.43],[.52,.52]]:[[.38,.29],[.39,.27],[.38,.24],[.34,.41],[.25,.54]])){
await page.mouse.click((mobile?390:1600)*x,(mobile?844:1000)*y);
if((await page.locator('#focus').innerText()).includes('reset')){selected=true;break}}
assert(selected,'select an actual ride');await page.keyboard.press('Escape');
await page.locator('#play').click();assert.equal(await page.locator('#play').innerText(),'Resume');await page.locator('#play').click();await page.locator('#follow').click();assert.equal(await page.locator('#follow').getAttribute('aria-pressed'),'true');await page.waitForTimeout(230);await page.locator('#follow').click();for(const [id,val] of [['speed','2'],['px','2'],['mode','Golden hour'],['mode','Night']])await page.locator('#'+id).selectOption(val);await page.locator('#spark').click();assert.match(await page.locator('#focus').innerText(),/Fireworks/);await page.locator('#hide').click();assert(await page.locator('nav').isHidden());await page.keyboard.press('h');assert(await page.locator('nav').isVisible());

}
assert.deepEqual(errors,[]);execFileSync('cwebp',['-quiet','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-stage.webp']);execFileSync('cwebp',['-quiet','-crop','300','0','1000','1000','-resize','260','260','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-thumb.webp']);console.log(id,'desktop + mobile PASS');
}finally{await browser.close()}

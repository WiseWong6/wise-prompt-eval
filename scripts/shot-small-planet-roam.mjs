import {homedir} from 'node:os';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(resolve(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
import {mkdirSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const id="small-planet-roam",work=resolve('works',id),shots=resolve('shots',id);
mkdirSync(shots,{recursive:true});mkdirSync(work+'/preview',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--ignore-gpu-blocklist']});
try{
const page=await browser.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()));
for(const mobile of [false,true]){
await page.setViewportSize(mobile?{width:390,height:844}:{width:1600,height:1000});
await page.goto(pathToFileURL(work+'/index.html').href);await page.waitForSelector('body[data-ready=true]',{state:'attached',timeout:60000});await page.waitForTimeout(450);
await page.screenshot({path:shots+(mobile?'/mobile.png':'/desktop.png')});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
const body=page.locator('body');async function hold(k,ms){if(mobile){let b=await page.locator('[data-k='+k+']').boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down()}else await page.keyboard.down(k);await page.waitForTimeout(ms);if(mobile)await page.mouse.up();else await page.keyboard.up(k)}
let p=await body.getAttribute('data-position');await hold('w',900);assert.notEqual(await body.getAttribute('data-position'),p,'player changes spherical position');let dir=await body.getAttribute('data-facing');await hold('a',600);assert.notEqual(await body.getAttribute('data-facing'),dir);await hold('d',320);await hold('s',350);await page.locator('#map').click();assert.equal(await page.locator('#map').getAttribute('aria-pressed'),'true');await page.waitForTimeout(1200);await page.screenshot({path:shots+(mobile?'/mobile-street.png':'/street.png')});await page.mouse.move(mobile?190:800,415);await page.mouse.down();await page.mouse.move(mobile?270:1030,448,{steps:8});await page.mouse.up();await page.locator('#map').click();assert.equal(await page.locator('#map').getAttribute('aria-pressed'),'false');

}
assert.deepEqual(errors,[]);execFileSync('cwebp',['-quiet','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-stage.webp']);execFileSync('cwebp',['-quiet','-crop','300','0','1000','1000','-resize','260','260','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-thumb.webp']);console.log(id,'desktop + mobile PASS');
}finally{await browser.close()}

import {homedir} from 'node:os';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(resolve(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')).href));
import {mkdirSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const id="viking-longship-northbound",work=resolve('works',id),shots=resolve('shots',id);
mkdirSync(shots,{recursive:true});mkdirSync(work+'/preview',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--ignore-gpu-blocklist']});
try{
const page=await browser.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()));
for(const mobile of [false,true]){
await page.setViewportSize(mobile?{width:390,height:844}:{width:1600,height:1000});
await page.goto(pathToFileURL(work+'/index.html').href);await page.waitForSelector('body[data-ready=true]',{state:'attached',timeout:60000});await page.waitForTimeout(450);
await page.screenshot({path:shots+(mobile?'/mobile.png':'/desktop.png')});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
const body=page.locator('body');await page.waitForFunction(()=>+document.body.dataset.rowmarks>0);await page.locator('#pilot').click();let h=await body.getAttribute('data-heading'),s=await body.getAttribute('data-speed');
async function control(key){if(mobile){const b=await page.locator('[data-move='+key+']').boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down()}else await page.keyboard.down(key);await page.waitForTimeout(950);if(mobile)await page.mouse.up();else await page.keyboard.up(key)}
await control('a');assert.notEqual(await body.getAttribute('data-heading'),h);await control('w');assert(+await body.getAttribute('data-speed')>+s);await control('d');await control('s');await page.locator('#cam').selectOption('Follow');await page.waitForTimeout(250);await page.locator('#cam').selectOption('Orbit');await page.mouse.move(mobile?190:800,450);await page.mouse.down();await page.mouse.move(mobile?270:1140,330,{steps:10});await page.mouse.up();await page.waitForTimeout(250);await page.screenshot({path:shots+(mobile?'/mobile-orbit.png':'/orbit.png')});await page.locator('#light').selectOption('Overcast');await page.waitForTimeout(450);await page.locator('#light').selectOption('Moonlight');await page.waitForTimeout(1300);await page.screenshot({path:shots+(mobile?'/mobile-moon.png':'/moon.png')});await page.locator('#sound').click();assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');await page.locator('#play').click();assert.equal(await page.locator('#play').innerText(),'Resume');await page.locator('#hide').click();assert(await page.locator('nav').isHidden());await page.keyboard.press('h');await page.locator('#full').click();await page.waitForFunction(()=>!!document.fullscreenElement);await page.locator('#full').click();await page.locator('#reset').click();assert.equal(await page.locator('#cam').inputValue(),'Cinematic');assert.equal(await page.locator('#light').inputValue(),'Dawn');

}
assert.deepEqual(errors,[]);execFileSync('cwebp',['-quiet','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-stage.webp']);execFileSync('cwebp',['-quiet','-crop','300','0','1000','1000','-resize','260','260','-q','90',shots+'/desktop.png','-o',work+'/preview/hero-thumb.webp']);console.log(id,'desktop + mobile PASS');
}finally{await browser.close()}

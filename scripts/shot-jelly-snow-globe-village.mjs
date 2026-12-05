import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {homedir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs'))));
const root=fileURLToPath(new URL('../',import.meta.url)), id="jelly-snow-globe-village", title="充分摇匀 · 果冻雪花球";
const shot=resolve(root,'shots',id),work=resolve(root,'works',id),preview=resolve(work,'preview');
await mkdir(shot,{recursive:true});await mkdir(preview,{recursive:true});
const file=resolve(work,'index.html');
const browser=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
const issues=[];const wait=(p,ms=250)=>p.waitForTimeout(ms);
async function view(p,name){await p.screenshot({path:resolve(shot,name+'.png'),timeout:60000})}
try{for(const mobile of [false,true]){
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1600,height:1000},hasTouch:mobile,deviceScaleFactor:1});
 p.on('pageerror',e=>issues.push(e.message));p.on('console',m=>{if(m.type()==='error')issues.push(m.text())});p.on('requestfailed',r=>issues.push(r.url()));p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())});
 await p.goto(pathToFileURL(file).href);await p.locator('body[data-ready=true]').waitFor({state:'attached',timeout:60000});await wait(p,320);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const b of await p.locator('nav button').all()){const r=await b.boundingBox();assert(r.x>=0&&r.y>=0&&r.x+r.width<=await p.evaluate(()=>innerWidth+1)&&r.y+r.height<=await p.evaluate(()=>innerHeight+1))}
 await view(p,mobile?'mobile':'full');
 const act=async id=>{const b=p.locator('#'+id);if(mobile)await b.tap();else await b.click();await wait(p,150)};
 const mid=mobile?{x:195,y:410}:{x:800,y:520};
 await act('shake');assert.equal(await p.locator('body').getAttribute('data-shaken'),'true');await act('night');assert.equal(await p.locator('#night').getAttribute('aria-pressed'),'true');await act('inside');assert.equal(await p.locator('#drop').isDisabled(),true);await act('shake');await p.keyboard.down('w');await wait(p);await p.keyboard.up('w');await act('inside');await act('drop');await p.waitForFunction(()=>document.body.dataset.broken==='true');if(!mobile)await view(p,'broken');await act('reset');await act('demo');assert.equal(await p.locator('#demo').getAttribute('aria-pressed'),'true');await act('reset');

 await p.close();
}assert.deepEqual(issues,[]);for(const [name,args] of [['hero-stage',[]],['hero-thumb',['-resize','260x260^','-gravity','center','-extent','260x260']]])execFileSync('magick',[resolve(shot,'full.png'),...args,'-quality','90',resolve(preview,name+'.webp')]);
console.log(id+' · 桌面与 390px 操作通过，控制台与网络错误 0');
}finally{await browser.close()}


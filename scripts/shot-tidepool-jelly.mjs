import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {homedir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import('playwright').catch(()=>import(pathToFileURL(join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs'))));
const root=fileURLToPath(new URL('../',import.meta.url)), id="tidepool-jelly", title="潮池水母";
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
 if(mobile)await act('drawer');await act('auto');assert.equal(await p.locator('#auto').getAttribute('aria-pressed'),'false');await p.locator('#tide').press('Home');await p.locator('#tide').press('End');await p.locator('#wave').press('End');await p.locator('#clear').press('Home');await p.locator('#soft').press('End');await act('night');await p.locator('aside summary').click();await p.locator('#kind1').uncheck();await p.locator('#kind1').check();await act('pause');await act('pause');await act('random');assert.equal(await p.locator('body').getAttribute('data-generation'),'1');await act('reset');if(mobile)await act('drawer');const pts=await p.evaluate(()=>{const c=document.querySelector('canvas');return [c.width,c.height]});assert(pts[0]>0);
// Locate a tidepool creature through the actual canvas and confirm that the field card opens.
const xs=mobile?[.22,.33,.43,.5,.58,.66,.72,.8]:[.39,.45,.51,.54,.58,.62,.65,.42],ys=mobile?[.49,.51,.47,.53,.45,.55,.57,.43]:[.49,.51,.53,.47,.55,.46,.57,.43,.59,.61];let found=false;
for(const y of ys){for(const x of xs){const pt={x:Math.round((mobile?390:1600)*x),y:Math.round((mobile?844:1000)*y)};await p.mouse.click(pt.x,pt.y);if(await p.locator('#card').isVisible()){found=true;break}}if(found)break}assert(found,'真实点击生物可打开图鉴');if(!mobile)await view(p,'field-card');await act('close');

if(!mobile){let stirred=false;for(let y=.49;y<.70&&!stirred;y+=.035){for(let x=.39;x<.64&&!stirred;x+=.045){const old=+(await p.locator('body').getAttribute('data-ripples'));await p.mouse.move(x*1600,y*1000);await p.mouse.down();await p.mouse.move(x*1600+13,y*1000+3,{steps:3});await p.mouse.up();stirred=+(await p.locator('body').getAttribute('data-ripples'))>old}}assert(stirred,'划过水面产生局部波纹')}
 await p.close();
}assert.deepEqual(issues,[]);for(const [name,args] of [['hero-stage',[]],['hero-thumb',['-resize','260x260^','-gravity','center','-extent','260x260']]])execFileSync('magick',[resolve(shot,'full.png'),...args,'-quality','90',resolve(preview,name+'.webp')]);
console.log(id+' · 桌面与 390px 操作通过，控制台与网络错误 0');
}finally{await browser.close()}


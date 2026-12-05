import { mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath,pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const {chromium}=await import('playwright').catch(e=>{
  if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;
  return import(pathToFileURL(join(homedir(),'.npm-global/lib/node_modules/playwright/index.mjs')));
});
const root=fileURLToPath(new URL('../',import.meta.url)), shots=join(root,'shots/tsukimi-mart');
const dir=join(root,'works/tsukimi-mart'), preview=join(dir,'preview');
const url=pathToFileURL(join(dir,'index.html')).href+'?inspect';
await mkdir(shots,{recursive:true});
const cache=join(homedir(),'Library/Caches/ms-playwright');
const cached=existsSync(cache) && readdirSync(cache).filter(n=>n.startsWith('chromium_headless_shell-')).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true})).map(n=>join(cache,n,'chrome-headless-shell-mac-arm64/chrome-headless-shell')).find(existsSync);
const executablePath=process.env.CHROMIUM_PATH || (cached || undefined);
const browser=await chromium.launch({headless:true,executablePath,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
const issues=[];
function monitor(p) {
  p.on('pageerror',e=>{issues.push(e.message);console.error(e.message);});
  p.on('console',m=>{if(m.type()==='error'){issues.push(m.text());console.error(m.text());}});
  p.on('requestfailed',r=>issues.push(r.url()+' '+r.failure()?.errorText));
  p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url());});
}
async function ready(p) {
  await p.locator('body[data-ready="true"]').waitFor({state:'attached',timeout:35000});
}
async function pose(p,eye,at,t=3.15) {
  await p.evaluate(({eye,at,t})=>{
    const a=window.tsukimi;
    a.paused=true;
    if(eye){a.camera.position.fromArray(eye);a.controls.target.fromArray(at);}
    a.renderAt(t);
  },{eye,at,t});
  await p.waitForTimeout(120);
}
async function snap(p,name) {
  await p.screenshot({path:join(shots,name+'.png')});
}
try {
  const p=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});
  monitor(p);await p.goto(url);await ready(p);
  await pose(p);await snap(p,'street');
  const read=()=>p.evaluate(()=>({eye:window.tsukimi.camera.position.toArray(),at:window.tsukimi.controls.target.toArray(),z:window.tsukimi.camera.position.distanceTo(window.tsukimi.controls.target)}));
  console.log('机位和渲染数据',await read(),await p.evaluate(()=>window.tsukimi.renderer.info.render));
  await pose(p,[-.74,2.45,8.24],[-1.84,1.38,-1.28],9.1);await snap(p,'window');
  await pose(p,[9.8,6.9,-13.9],[-.32,2.16,-2.2]);await snap(p,'alley');
  await p.evaluate(()=>{window.tsukimi.fit();window.tsukimi.paused=false;});
  let before=await read();
  await p.mouse.move(850,490);await p.mouse.down();await p.mouse.move(1040,515,{steps:8});await p.mouse.up();
  await p.waitForTimeout(300);
  assert.ok(Math.abs((await read()).eye[0]-before.eye[0])>1,'左键拖动环绕');
  before=await read();await p.mouse.wheel(0,-390);await p.waitForTimeout(350);
  assert.ok((await read()).z<before.z-.6,'滚轮拉近');
  before=await read();await p.mouse.move(830,480);await p.mouse.down({button:'right'});await p.mouse.move(934,489,{steps:6});await p.mouse.up({button:'right'});await p.waitForTimeout(240);
  assert.ok(Math.abs((await read()).at[0]-before.at[0])>.05,'右键平移');
  await p.close();
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  monitor(phone);await phone.goto(url);await ready(phone);await pose(phone);await snap(phone,'mobile');
  const client=await phone.context().newCDPSession(phone);
  const state=()=>phone.evaluate(()=>{const a=window.tsukimi;return [a.camera.position.x,a.camera.position.distanceTo(a.controls.target)];});
  const a=await state();
  const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))});
  await phone.evaluate(()=>window.tsukimi.paused=false);
  await touch('touchStart',[[175,430,1]]);await touch('touchMove',[[244,453,1]]);await touch('touchEnd',[]);
  await phone.waitForTimeout(250);const b=await state();assert.ok(Math.abs(b[0]-a[0])>1);
  await touch('touchStart',[[140,420,1],[240,420,2]]);await touch('touchMove',[[100,420,1],[280,420,2]]);await touch('touchEnd',[]);
  await phone.waitForTimeout(250);assert.ok((await state())[1]<b[1]-.5,'双指缩放');
  assert.equal(await phone.locator('button,input,select').count(),0);
  await phone.close();
  if(process.argv.includes('preview')){
    await mkdir(preview,{recursive:true});
    for(const [source,target,width] of [['street','hero-stage',1600],['window','window',1350],['alley','alley',1200]]){
      execFileSync('magick',[join(shots,source+'.png'),'-resize',String(width)+'x','-quality','91',join(preview,target+'.webp')]);
    }
    execFileSync('magick',[join(shots,'street.png'),'-gravity','center','-crop','1150x1000+0+0','+repage','-resize','260x260^','-gravity','center','-extent','260x260','-quality','90',join(preview,'hero-thumb.webp')]);
  }
  const catalog=await browser.newPage({viewport:{width:1600,height:1000}});
  catalog.on('pageerror',e=>issues.push(e.message));
  await catalog.goto(pathToFileURL(join(root,'目录.html')).href+'#tsukimi-mart');
  const frame=catalog.frameLocator('#scene');
  await ready(frame);
  assert.match(await catalog.locator('#open-standalone').getAttribute('href'),/works\/tsukimi-mart\/index.html/);
  assert.equal(await frame.locator('canvas').count(),1);
  assert.match(await catalog.locator('#prompt-text').textContent(),/屋檐滴水/);
  await catalog.close();
  assert.deepEqual(issues,[]);
  console.log('收藏页、桌面环绕、平移、滚轮缩放、触控环绕与捏合、离线加载通过。');
} finally {await browser.close();}

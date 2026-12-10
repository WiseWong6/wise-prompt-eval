/** Decode real media for visual review; never rely on DOM checks as picture acceptance. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SCENES, SCENE_STARTS } from './compare-pages.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const PROJECT = path.join(ROOT, 'showreel-gemini-x-minimax-3x4');
const final = process.argv.find(a => a.startsWith('--final='))?.slice(8);
const OUT = path.join(ROOT, '临时产物/compare-record-4k/review', final ? 'final' : 'sources');
fs.mkdirSync(OUT, {recursive:true});
const font = path.join(PROJECT, 'assets/fonts/SourceHanSansSC-Regular.otf');
const run = (cmd,args) => { const r=spawnSync(cmd,args,{maxBuffer:1<<24});if(r.status!==0) throw new Error(cmd+': '+r.stderr.toString().slice(-1000)); };
const image = (file,t,out,w,h) => run('ffmpeg',['-v','error','-y','-ss',String(t),'-i',file,'-vf',`scale=${w}:${h}`,'-frames:v','1','-pix_fmt','yuvj420p',out]);
const sheets=[];
for (let i=0;i<SCENES.length;i++) {
 const scene=SCENES[i];
 const stem=String(i+1).padStart(2,'0')+'-'+scene.id;
 const sheet=path.join(OUT,stem+'.jpg');
 const files=['gemini','minimax'].map(side=>path.join(PROJECT,'assets/clips-native-4k',scene.id+'__'+side+'.mp4'));
 if (!final && files.some(f=>!fs.existsSync(f))) continue;
 if (!final && fs.existsSync(sheet) && files.every(f=>fs.statSync(f).mtimeMs < fs.statSync(sheet).mtimeMs)) {sheets.push(sheet);continue;}
 if (!final && files.some(f => Number(spawnSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',f]).stdout.toString().trim()) !== scene.frames)) continue;
 const columns=[];
 for(let j=0;j<3;j++) {
  const column=path.join(OUT,stem+'-'+j+'.jpg');
  if(final) image(path.resolve(ROOT,final),SCENE_STARTS[i]+[0.7,scene.duration/2,scene.duration-(i===17?0.1:0.7)][j],column,360,480);
  else {
   const frames=files.map((f,k)=> {const o=path.join(OUT,stem+'-'+j+'-'+k+'.jpg');image(f,[0.1,scene.duration/2,scene.duration-0.1][j],o,360,240);return o;});
   run('magick',[...frames,'-append',column]);
   frames.forEach(f=>fs.unlinkSync(f));
  }
  columns.push(column);
 }
 run('magick',[...columns,'+append','-background','#17191e','-fill','white','-font',font,'-pointsize','20','-gravity','northwest','-splice','0x32','-annotate','+12+4',`${scene.number} ${scene.title} · ${final?'成片：首 / 中 / 尾':'源片段：首 / 中 / 尾；上Gemini / 下MiniMax'}`,sheet]);
 columns.forEach(f=>fs.unlinkSync(f));sheets.push(sheet);
 console.log(sheet);
}
for(let i=0;i<sheets.length;i+=6) {
 const out=path.join(OUT,`sheet-${i/6+1}.jpg`);
 run('magick',[...sheets.slice(i,i+6),'-append',out]);
}
if(final) {
 for(let i=1;i<18;i++) {
  const frames=[];
  for(let k=0;k<3;k++) {const out=path.join(OUT,`seam-${i}-${k}.jpg`);image(path.resolve(ROOT,final),SCENE_STARTS[i]+[0.02,0.28,0.55][k],out,240,320);frames.push(out);}
  const out=path.join(OUT,`seam-${String(i).padStart(2,'0')}.jpg`);
  run('magick',[...frames,'+append',out]);frames.forEach(f=>fs.unlinkSync(f));
 }
}
console.log('已生成 '+sheets.length+' / 18组视觉证据：'+OUT);

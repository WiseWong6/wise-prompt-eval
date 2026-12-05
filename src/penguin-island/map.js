const NUMBER = {cloud:'01', towers:'02', homes:'03', spiral:'04', museum:'05'};

export function setupMap(land, landmarks, onSelect, onMove) {
  const canvas = document.querySelector('#minimap');
  const ctx = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const bg = base.getContext('2d');
  let width=0, height=0, scale=1, angle=-.92;
  let x0=0, y0=0;
  const project=(x,z)=>({
    x:x0+(Math.cos(angle)*x+Math.sin(angle)*z)*scale,
    y:y0+(-Math.sin(angle)*x+Math.cos(angle)*z)*scale
  });
  const unproject=(x,y)=>({
    x:(Math.cos(angle)*(x-x0)-Math.sin(angle)*(y-y0))/scale,
    z:(Math.sin(angle)*(x-x0)+Math.cos(angle)*(y-y0))/scale
  });
  function path(points){
    bg.beginPath();
    points.forEach((p,i)=>{
      const q=project(p.x,p.z);
      if(i===0) bg.moveTo(q.x,q.y); else bg.lineTo(q.x,q.y);
    });
  }
  function resize(){
    const rect=canvas.getBoundingClientRect();
    width=Math.round(rect.width); height=Math.round(rect.height);
    if(!width||!height)return;
    const pixelRatio=Math.min(window.devicePixelRatio||1,2);
    base.width=canvas.width=Math.round(pixelRatio*width);
    base.height=canvas.height=Math.round(pixelRatio*height);
    bg.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    angle=width/height>1.2?-1.12:-.57;
    x0=0; y0=0; scale=1;
    const points=land.outline.map(p=>project(p.x,p.z));
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    scale=Math.min((width-20)/(right-left),(height-13)/(bottom-top));
    x0=width*.50-(left+right)*.5*scale;
    y0=height*.50-(top+bottom)*.5*scale;
    bg.fillStyle='#d4e5e7'; bg.fillRect(0,0,width,height);
    bg.lineJoin='round'; bg.lineCap='round';
    // Nearshore contours share the model's coastline and remain legible at small sizes.
    path(land.outline); bg.closePath();
    bg.strokeStyle='#e0edec';bg.lineWidth=8;bg.stroke();
    bg.strokeStyle='#a7c6c8';bg.lineWidth=1.7;bg.stroke();
    bg.fillStyle='#e3e8da';bg.fill();
    bg.save(); bg.clip();
    bg.strokeStyle='#acbdaa';bg.lineWidth=Math.max(1,6*scale);
    path([{x:-5,z:159},{x:0,z:103},{x:-6,z:54},{x:-2,z:3},{x:1,z:-48},{x:1,z:-140}]);bg.stroke();
    for(const road of land.mapRoads||[]){
      path(road);bg.strokeStyle='#b0bcb7';bg.lineWidth=2;bg.stroke();
      bg.strokeStyle='#f8faf4';bg.lineWidth=1;bg.stroke();
    }
    // Rasterize the walkable model's footprints into the miniature plan.
    for(const b of Object.values(landmarks)){
      if(!b.isSolid)continue;
      bg.fillStyle='#adbcb9';
      for(let x=b.center.x-37;x<=b.center.x+37;x+=2.4){
        for(let z=b.center.z-48;z<=b.center.z+48;z+=2.4){
          if(b.isSolid(x,z)){
            const p=project(x,z);bg.fillRect(p.x,p.y,2.9*scale,2.9*scale);
          }
        }
      }
    }
    bg.restore();
    const north=project(0,-1), origin=project(0,0);
    const rot=Math.atan2(north.y-origin.y,north.x-origin.x)+Math.PI/2;
    bg.save();bg.translate(14,19);bg.rotate(rot);
    bg.beginPath();bg.moveTo(0,-6);bg.lineTo(2.5,3);bg.lineTo(0,1);bg.lineTo(-2.5,3);bg.closePath();
    bg.fillStyle='#4c6669';bg.fill();bg.restore();
    bg.font='600 7px sans-serif';bg.fillStyle='#50696c';bg.fillText('N',10,9);
    const bar=document.querySelector('#scale-bar'), label=document.querySelector('#scale-text');
    if(bar&&label){
      const units=scale*50<48?50:25;
      bar.style.width=(units*scale)+'px';label.textContent=units+' m';
      document.querySelector('#scale-readout').hidden=false;
    }
  }
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('click',e=>{
    const r=canvas.getBoundingClientRect(), mx=e.clientX-r.left,my=e.clientY-r.top;
    let closest=null, distance=11;
    for(const [id,b] of Object.entries(landmarks)){
      const p=project(b.center.x,b.center.z), d=Math.hypot(mx-p.x,my-p.y);
      if(d<distance){closest=id;distance=d;}
    }
    if(closest)onSelect(closest);
    else{
      const p=unproject(mx,my); if(land.contains(p.x,p.z))onMove(p);
    }
  });
  resize();
  return (eye, direction, selected, walking, target)=>{
    if(!width||!height||!canvas.getClientRects().length)return;
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(base,0,0,width,height);
    for(const [id,b] of Object.entries(landmarks)){
      const p=project(b.center.x,b.center.z);
      const active=id===selected, r=active?5.6:4.5;
      ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);
      ctx.fillStyle=active?'#146d68':'#fffdf3';ctx.fill();
      ctx.strokeStyle=active?'#fff':'#789490';ctx.lineWidth=1;ctx.stroke();
      ctx.font='700 6px sans-serif';ctx.fillStyle=active?'#fff':'#395958';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(NUMBER[id],p.x,p.y+.45);
    }
    let q=project(eye.x,eye.z);
    if(!walking){
      const center=project(target.x,target.z);
      const dx=q.x-center.x,dy=q.y-center.y, distance=Math.hypot(dx,dy)||1;
      const fit=Math.min(1,38/distance);
      q={x:center.x+dx*fit,y:center.y+dy*fit};
    }
    q.x=Math.max(7,Math.min(width-7,q.x));q.y=Math.max(7,Math.min(height-7,q.y));
    const a=project(direction.x,direction.z),o=project(0,0);
    const bearing=Math.atan2(a.y-o.y,a.x-o.x);
    ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.arc(q.x,q.y,16,bearing-.45,bearing+.45);ctx.closePath();
    ctx.fillStyle='rgba(18,114,108,.22)';ctx.fill();
    ctx.beginPath();ctx.arc(q.x,q.y,2.8,0,Math.PI*2);ctx.fillStyle='#0a6766';ctx.fill();ctx.strokeStyle='white';ctx.stroke();
  };
}

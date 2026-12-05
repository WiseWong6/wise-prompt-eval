// The silk ground, weave and mounting are drawn at the same fixed resolution as the animals.
c.fillStyle='#a49071';c.fillRect(0,0,1920,1080);
for(let y=0;y<1080;y+=15)for(let x=-15;x<1920;x+=17){let xx=x+(y%30?8:0);L(`M${xx} ${y+7}l8 -6 8 6 -8 6Z`,'#76674d55',.57);E(xx+8,y+7,1.3,1.05,'#bda888')}
const xx=40,yy=44,ww=1840,hh=992;c.fillStyle='#706249';c.fillRect(xx-4,yy-3,ww+8,hh+6);c.fillStyle='#c9b18b';c.fillRect(xx-2,yy-1,ww+4,hh+2);c.save();c.beginPath();c.rect(xx,yy,ww,hh);c.clip();
c.fillStyle=grad(0,0,1730,1080,['#d7c29d','#e2cfac','#dbc8a5','#e4d1af','#d6c09c']);c.fillRect(xx,yy,ww,hh);
for(let i=0;i<85;i++){const x=xx+rnd()*ww,y=yy+rnd()*hh,r=40+rnd()*155;wash(x,y,r,i%4?'rgba(153,117,69,.048)':'rgba(247,227,181,.17)')}
for(let y=45;y<1036;y+=1.55){c.strokeStyle=y%2<1?'rgba(117,95,62,.067)':'rgba(255,239,203,.16)';c.lineWidth=.54;c.beginPath();c.moveTo(40,y);c.bezierCurveTo(430,y+.34,1170,y-.31,1880,y);c.stroke()}
for(let x=40;x<1880;x+=1.83){c.fillStyle=x%4<2?'#6657390b':'#fff1d212';c.fillRect(x,44,.56,992)}
for(let i=0;i<59000;i++){let x=xx+rnd()*ww,y=yy+rnd()*hh;c.fillStyle=i%3?'#81623e19':'#fff1d137';c.fillRect(x,y,rnd()*1.5+.23,.25+rnd()*.72)}
for(const x of [474,1035,1551]){const gg=c.createLinearGradient(x-10,0,x+13,0);gg.addColorStop(0,'#8b6c4200');gg.addColorStop(.44,'#886b4111');gg.addColorStop(.50,'#f6e4c215');gg.addColorStop(1,'#ac8c5600');c.fillStyle=gg;c.fillRect(x-10,44,23,992)}
function meadow(x,y,w,kind){c.save();c.translate(x,y);let rg=c.createRadialGradient(0,0,1,0,0,w*.52);rg.addColorStop(0,'#887f5832');rg.addColorStop(1,'#9c926c00');c.save();c.scale(1,.16);c.fillStyle=rg;c.fillRect(-w,-w,w*2,w*2);c.restore();
for(let j=0;j<20;j++){const X=(rnd()-.5)*w,Y=(rnd()-.5)*8;L(`M${X} ${Y}q4 -1 10 0`,'#a5977580',.42)}
let side=kind%2?-1:1;for(let i=0;i<6+(kind%3)*3;i++){let X=side*(w*(.32+rnd()*.18)),Y=-1+rnd()*6,l=4+rnd()*10;L(`M${X} ${Y}q${side*l*.11} ${-l*.70} ${side*l*.60} ${-l}`,'#77805fbb',.71);if(i%4===0)P(`M${X} ${Y}q-4 -5 -5 -11q5 3 5 11Z`,'#8b93718f',null)}
c.restore()}
function rock(x,y,w){c.save();c.translate(x,y);c.scale(w/20,w/20);P('M-11 1 Q-10 -4 -6 -6 L1 -8 L5 -6 Q10 -7 11 -1 Q7 2 -2 3Z',grad(0,-8,0,3,['#acac93','#a0a18b','#c3b89a']),'#85816d',.47);L('M-7 -3l6 -3 4 1 M2 -2q5 -3 7 -2','#85816d',.44);c.restore()}
function sprig(x,y,h,flip){c.save();c.translate(x,y);c.scale(flip*h/55,h/55);L('M0 0Q-3 -25 13 -49M3 -21Q-7 -26 -16 -29M7 -34Q13 -34 22 -39','#83876a',.78);for(let i=0;i<8;i++){let a=i/8,X=2+a*a*11,Y=-7-a*43,s=i%2?1:-1;P(`M${X} ${Y}q${s*8} -10 ${s*14} -9q-3 8 ${-s*14} 9Z`,'#939979aa','#878a72',.40)}c.restore()}
function clouds(x,y,w){c.save();c.translate(x,y);c.scale(w/100,w/100);for(const [i,d] of ['M-45 2Q-29 3 -31 -7Q-33 -15 -21 -16Q-14 -30 0 -20Q13 -27 19 -17Q33 -13 21 -5Q11 -2 12 -12Q4 -15 2 -6Q0 2 -10 3Q-19 5 -25 1','M-41 7Q-27 9 -20 7Q-7 9 0 10Q10 13 16 6Q23 1 34 3'].entries())L(d,i?'#b3ac8b':'#a2a18a',.76);c.restore()}
const subjects=[
 [mouse,.97,4,24,'子鼠','子'],[ox,1.26,-2,3,'丑牛','丑'],[tiger,1.20,-1,9,'寅虎','寅'],[rabbit,1.02,1,12,'卯兔','卯'],[dragon,1.20,-2,-3,'辰龍','辰'],[snake,1.18,-1,17,'巳蛇','巳'],
 [horse,1.26,-4,-2,'午馬','午'],[ram,1.17,-4,11,'未羊','未'],[monkey,1.09,-1,2,'申猴','申'],[rooster,1.03,3,11,'酉雞','酉'],[dog,1.17,-1,5,'戌狗','戌'],[pig,1.20,-6,11,'亥豬','亥']
];
subjects.forEach(([fn,scale,dx,dy,name,mark],i)=>{const col=i%6,row=Math.floor(i/6),cx=1718-col*268,cy=(row?730:330)+dy+(col%3-1)*9;
const labelX=cx+84,labelY=cy-150;vertical(name,labelX,labelY,25,30,'#62513c');seal(labelX,labelY+63,17.2,mark);
const baseY=cy+scale*((i===4?152:i===5?150:i===0?152:165)-99);if(i!==4){meadow(cx,baseY+2,(i===0?124:185)*scale,i);if([0,3,5,8,10].includes(i)){sprig(cx-(i===0?62:90),baseY+2,24+i*1.6,i%2?1:-1);rock(cx-83,baseY+2,13+i*.8)}}else{clouds(cx-63,cy+54,80);clouds(cx+62,cy-43,48)}
c.save();c.translate(cx+dx-112*scale,cy-99*scale);c.scale(scale,scale);fn();details(i);c.restore()});
vertical('十二生肖圖',165,212,48,63,'#504332');seal(164,527,33,'肖');vertical('披圖觀物，各盡其性。'.replace(/[，。]/g,''),118,652,19,27);vertical('丙午仲冬寫於絹上',84,680,17,25);seal(112,910,29,'觀');seal(78,934,23,'藏');c.restore();
document.documentElement.dataset.ready='1';


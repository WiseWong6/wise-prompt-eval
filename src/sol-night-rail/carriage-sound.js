export function createAtmosphere(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  let context, master, windGain, rollingGain, pan, lowpass;
  let lastWhistle=-1, lastBell=-1;

  function init(){
    if(!Audio)return false;
    if(context)return true;
    context=new Audio();
    master=context.createGain();master.gain.value=0;master.connect(context.destination);
    const windSample=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
    const raw=windSample.getChannelData(0);
    let previous=0, seed=301609;
    for(let i=0;i<raw.length;i++){
      seed=(seed*1664525+1013904223)>>>0;
      previous=(previous+(seed/2147483648-1)*.063)*.974;
      raw[i]=previous*.92;
    }
    const wind=context.createBufferSource();wind.buffer=windSample;wind.loop=true;
    const windFilter=context.createBiquadFilter();windFilter.type='lowpass';windFilter.frequency.value=282;
    windGain=context.createGain();windGain.gain.value=.15;
    wind.connect(windFilter).connect(windGain).connect(master);wind.start();

    const iron=context.createOscillator(), andWheel=context.createOscillator();
    iron.type='sawtooth';iron.frequency.value=90;andWheel.type='sine';andWheel.frequency.value=128;
    const andGain=context.createGain();andGain.gain.value=.29;andWheel.connect(andGain); 
    lowpass=context.createBiquadFilter();lowpass.type='lowpass';lowpass.frequency.value=285;lowpass.Q.value=.3;
    rollingGain=context.createGain();rollingGain.gain.value=0;
    pan=typeof context.createStereoPanner==='function'?context.createStereoPanner():context.createGain();
    iron.connect(lowpass);andGain.connect(lowpass);
    lowpass.connect(rollingGain).connect(pan).connect(master);
    iron.start();andWheel.start();
    return true;
  }

  function tone(notes,from,duration,volume,attack,reverb){
    for(const [hz,amp] of notes){
      const o=context.createOscillator(), env=context.createGain();
      const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=reverb;
      o.frequency.setValueAtTime(hz,from);o.frequency.linearRampToValueAtTime(hz*.962,from+duration);
      env.gain.setValueAtTime(.0001,from);
      env.gain.exponentialRampToValueAtTime(volume*amp,from+attack);
      env.gain.exponentialRampToValueAtTime(.0001,from+duration);
      o.connect(filter).connect(env).connect(master);
      o.start(from);o.stop(from+duration+.04);
    }
  }

  function update({time,enabled,playing,hidden,tunnel,leadX,leadZ}){
    if(!context)return;
    const now=context.currentTime, active=enabled&&playing&&!hidden;
    master.gain.setTargetAtTime(active?.69:0,now,hidden?.012:.07);
    if(!active)return;
    const inLap=time%12, cycle=Math.floor(time/12);
    if(inLap<.5){lastWhistle=-1;lastBell=-1;}
    windGain.gain.setTargetAtTime(.105+.033*Math.sin(time*.77),now,.12);
    lowpass.frequency.setTargetAtTime(tunnel?125:302,now,.08);
    if(pan.pan)pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,leadX/15)),now,.13);
    const pulse=(Math.sin(time*7.1*2*Math.PI)*.5+.5)**7;
    const depth=leadZ<0?.46:1;
    rollingGain.gain.setTargetAtTime((tunnel?.011:.027+.11*pulse)*depth,now,.022);
    if(inLap>2.3&&inLap<2.7&&lastWhistle!==cycle){
      lastWhistle=cycle;tone([[264,1],[378,.33],[415,.28]],now,.82,.038,.14,555);
    }
    if(inLap>10.10&&inLap<10.45&&lastBell!==cycle){
      lastBell=cycle;tone([[464,.7],[720,.37],[1007,.19]],now,1.08,.025,.024,1120);
    }
  }

  return {
    async enable(){
      if(!init())return false;
      try{await context.resume();return context.state==='running';}
      catch{return false;}
    },
    update,
    get running(){return context?.state==='running';},
  };
}

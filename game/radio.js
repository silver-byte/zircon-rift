/* Web Audio synthesis: traction, engine, countdown and the solar-radio score. */
(() => {
  'use strict';
  function makeRadio() {
    let audio,master,engine,engineLow,motor,tire,tireGain,enabled=true,nextBeat=0,beat=0;
    function start() {
      if(!enabled)return;
      if(!audio){
        const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
        audio=new Context();master=audio.createGain();master.gain.value=.40;master.connect(audio.destination);
        engine=audio.createOscillator();engine.type='sawtooth';engineLow=audio.createOscillator();engineLow.type='triangle';
        motor=audio.createGain();motor.gain.value=0;
        const lp=audio.createBiquadFilter();lp.type='lowpass';lp.frequency.value=360;
        engine.connect(lp);engineLow.connect(lp);lp.connect(motor);motor.connect(master);engine.start();engineLow.start();
        const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),v=noise.getChannelData(0);
        let last=0;for(let i=0;i<v.length;i++){last=.73*last+.27*(Math.random()*2-1);v[i]=last;}
        tire=audio.createBufferSource();tire.buffer=noise;tire.loop=true;
        const hp=audio.createBiquadFilter();hp.type='highpass';hp.frequency.value=780;
        tireGain=audio.createGain();tireGain.gain.value=0;tire.connect(hp);hp.connect(tireGain);tireGain.connect(master);tire.start();
      }
      audio.resume().catch(()=>{});
    }
    function note(f, time, dur, level, type='sine', tail=1) {
      const source=audio.createOscillator(), env=audio.createGain();source.type=type;
      source.frequency.setValueAtTime(f,time);if(tail!==1)source.frequency.exponentialRampToValueAtTime(f*tail,time+dur*.82);
      env.gain.setValueAtTime(.0002,time);env.gain.exponentialRampToValueAtTime(level,time+Math.min(.025,dur*.23));env.gain.exponentialRampToValueAtTime(.0002,time+dur);
      source.connect(env);env.connect(master);source.start(time);source.stop(time+dur+.02);source.onended=()=>{source.disconnect();env.disconnect();};
    }
    const motif=[57,64,69,71,60,67,72,76,55,62,67,69,53,60,65,67];
    const bass=[45,48,43,41];
    const hz=n=>440*2**((n-69)/12);
    function update(race,phase) {
      if(!audio||audio.state!=='running')return;
      const time=audio.currentTime,c=race.pilot,active=phase==='race'||phase==='grid';
      const hzMotor=41+(c.v*.85)%32+c.v*.51+12*c.boost;
      engine.frequency.setTargetAtTime(hzMotor,time,.09);engineLow.frequency.setTargetAtTime(hzMotor*.5,time,.10);
      motor.gain.setTargetAtTime(active?.075+c.v*.00115+c.boost*.055:0,time,.10);
      tireGain.gain.setTargetAtTime(active?c.slide*.16+c.scrape*.19:0,time,.07);
      if(!enabled||phase==='paused') { nextBeat=time+.08;return; }
      if(nextBeat<time-.30)nextBeat=time+.055;
      while(nextBeat<time+.13){
        const i=beat%16, b=bass[Math.floor(i/4)];
        note(hz(motif[i]),nextBeat,.36,i%2?.032:.058,'triangle');
        if(i%4===0){note(hz(b),nextBeat,.75,.15,'sine');note(hz(b+7),nextBeat+.018,.90,.053,'triangle');}
        if(active&&i%2===0)note(74,nextBeat,.138,.17,'sine',.52);
        if(active&&i%2===1)note(980,nextBeat,.043,.022,'triangle',.59);
        nextBeat+=.236;beat++;
      }
    }
    function cue(kind){if(!audio||!enabled)return;const t=audio.currentTime+.01;
      if(kind==='tick')note(432,t,.19,.24,'triangle');
      if(kind==='go') {note(550,t,.31,.23,'triangle');note(825,t+.075,.39,.15,'triangle');}
      if(kind==='lap'||kind==='finish')for(let i=0;i<(kind==='finish'?5:3);i++)note(hz([64,69,72,76,81][i]),t+i*.095,.32,.13,'triangle');
    }
    function toggle(){enabled=!enabled;if(enabled)start();if(audio)master.gain.setTargetAtTime(enabled?.40:0,audio.currentTime,.045);return enabled;}
    return {start,update,cue,toggle};
  }
  window.Zircon.makeRadio=makeRadio;
})();

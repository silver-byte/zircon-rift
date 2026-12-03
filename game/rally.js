/* Garage, live inputs, race state and the browser's fixed-step loop. */
(() => {
  'use strict';
  const Z=window.Zircon, {$,clamp,STEP}=Z, canvas=$('world');
  let director;
  try{director=Z.makeDirector(canvas);}catch(err){
    $('garage').replaceChildren();const error=document.createElement('p');error.textContent='Zircon Rift needs a browser with WebGL enabled.';$('garage').append(error);console.error(err);return;
  }
  const hud=Z.makeInstruments(),radio=Z.makeRadio(), held=new Set();
  const keys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','Enter','Escape','KeyP','KeyC','KeyM','KeyV'];
  const has=(...any)=>any.some(k=>held.has(k));
  const params=new URLSearchParams(location.search), manual=params.get('lab')==='1';
  let track=0,chassis=0,course,race,fleet,landscape,mouse=false,mx=0,buttons=0,paused=false,prevPhase='',prevLap=0,prevTick=0,clock=0,carry=0,last=performance.now();
  const phase=()=>paused?'paused':race.phase;
  function camera(name){$('view').textContent=`${name.toUpperCase()} · C`;}
  function setup() {
    fleet?.dispose();landscape?.dispose();
    course=Z.makeCourse(Z.courses[track]);race=Z.makeRace(course,Z.cars[chassis]);landscape=Z.makeLandscape(director.scene,course);fleet=Z.makeFleet(director.scene,course,race);
    hud.configure(course,race);hud.menu('garage',race);paused=false;prevPhase='';prevLap=0;prevTick=0;director.cut();
    choices('course-cards',Z.courses,track,i=>{track=i;setup();});
    choices('car-cards',Z.cars,chassis,i=>{chassis=i;setup();});
  }
  function choices(id,items,active,select){
    const root=$(id);root.replaceChildren();items.forEach((v,i)=>{
      const b=document.createElement('button'),a=document.createElement('b'),s=document.createElement('small');
      a.textContent=v.name;s.textContent=v.tag;b.append(a,s);b.setAttribute('aria-pressed',String(i===active));
      b.onclick=()=>{if(i!==active){select(i);root.children[i].focus();}radio.start();};root.append(b);
    });
  }
  function grid(){race.reset();paused=false;prevLap=0;prevTick=0;carry=0;hud.menu('grid',race);camera(director.set(0));radio.start();$('start').blur();$('again').blur();}
  function garage(){paused=false;setup();$('start').focus();}
  function pause(){
    if(!['grid','race'].includes(race.phase))return;
    paused=!paused;carry=0;hud.menu(phase(),race);if(paused)$('again').focus();else $('again').blur();
  }
  function confirm(){if(['garage','finish'].includes(phase()))grid();else if(paused)pause();}
  function toggleMouse(){mouse=!mouse;mx=0;buttons=0;$('mouse-hint').lastChild.textContent=mouse?' MOUSE DRIVE':' MOUSE OFF';}
  function toggleSound(){const enabled=radio.toggle();$('sound').textContent=`SOUND · ${enabled?'ON':'OFF'}`;$('sound').setAttribute('aria-pressed',String(!enabled));}
  $('start').onclick=grid;$('again').onclick=()=>paused?pause():grid();$('back').onclick=garage;
  $('view').onclick=()=>camera(director.cycle());$('pause').onclick=pause;$('sound').onclick=toggleSound;
  addEventListener('keydown',e=>{
    if(!keys.includes(e.code))return;
    if(e.target instanceof HTMLButtonElement && (e.code==='Space'||e.code==='Enter'))return;
    e.preventDefault();held.add(e.code);if(e.repeat)return;
    if(e.code==='Enter')confirm();else if(e.code==='Escape'||e.code==='KeyP')pause();
    else if(e.code==='KeyC')camera(director.cycle());else if(e.code==='KeyV')toggleMouse();else if(e.code==='KeyM')toggleSound();
  });
  addEventListener('keyup',e=>held.delete(e.code));
  canvas.addEventListener('pointermove',e=>{const r=e.clientX/innerWidth*2-1;mx=Math.sign(r)*clamp((Math.abs(r)-.09)*1.48,0,1);});
  canvas.addEventListener('pointerdown',e=>{if(mouse){buttons=e.buttons;canvas.setPointerCapture(e.pointerId);radio.start();}});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{buttons=event==='pointerup'?e.buttons:0;});
  canvas.addEventListener('contextmenu',e=>{if(mouse)e.preventDefault();});
  function release(){held.clear();buttons=0;mx=0;}
  addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(!paused&&['grid','race'].includes(race.phase))pause();}});
  function playerInput(){
    const keySteer=Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft'));
    return {gas:Number(has('KeyW','ArrowUp')||(mouse&&(buttons&1)!==0)),brake:Number(has('KeyS','ArrowDown')||(mouse&&(buttons&2)!==0)),
      steer:keySteer||(mouse?mx:0),drift:has('ShiftLeft','ShiftRight'),boost:has('Space')};
  }
  function storageRecord(r){
    try{const key=`zircon.rift/${course.config.id}/${r.pilot.id}`, old=Number(localStorage.getItem(key));if(old===0||r.best<old){localStorage.setItem(key,String(r.best));return true;}}catch{}
    return false;
  }
  function advance(input){
    if(paused)return;
    race.step(STEP,input);clock+=STEP;fleet.update(STEP);
    if(race.phase==='grid'){
      const tick=Math.min(3,Math.ceil(race.startIn-.16));if(tick!==prevTick&&tick>0)radio.cue('tick');prevTick=tick;
    }
    if(race.phase==='race'&&prevPhase==='grid')radio.cue('go');
    if(race.laps>prevLap&&race.phase!=='finish')radio.cue('lap');prevLap=race.laps;
    if(race.phase==='finish'&&prevPhase!=='finish'){
      hud.menu('finish',race,storageRecord(race));director.cut();radio.cue('finish');
    }
    prevPhase=race.phase;
  }
  function draw(dt=STEP){
    const p=phase();landscape.update(clock,p,p==='grid'?race.startIn:race.go);director.draw(course,race,dt,p==='paused'?race.phase:p);hud.update(course,race,p);radio.update(race,p);
  }
  function frame(now){
    const dt=Math.min(.25,(now-last)/1000);last=now;carry+=dt;
    const input=playerInput();while(carry>=STEP){advance(input);carry-=STEP;}
    draw(dt);requestAnimationFrame(frame);
  }
  setup();fleet.update(0,false);camera(director.set(0));draw();
  // The review driver calls the actual fixed-step loop without waiting on wall-clock rendering.
  if(manual){window.rallyLab={configure(i,j){track=i;chassis=j;setup();fleet.update(0,false);},grid,draw,advance,playerInput,
    view(i){camera(director.set(i));},get phase(){return phase();},get race(){return race;},get course(){return course;}};}
  else requestAnimationFrame(frame);
})();

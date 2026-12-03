/* DOM instrumentation and a map projected from the real circuit centreline. */
(() => {
  'use strict';
  const Z=window.Zircon,$=id=>document.getElementById(id);
  const pad=n=>String(n).padStart(2,'0');
  function clock(seconds){const cent=Math.floor(seconds*100+1e-6);return `${Math.floor(cent/6000)}:${pad(Math.floor(cent/100)%60)}.${pad(cent%100)}`;}
  function set(el,text){if(el.textContent!==text)el.textContent=text;}
  function makeInstruments() {
    const canvas=$('map'),ctx=canvas.getContext('2d'), mapBase=document.createElement('canvas');
    mapBase.width=canvas.width;mapBase.height=canvas.height;
    const width=canvas.width,height=canvas.height;
    const fields=Object.fromEntries(['position','lap','clock','speed','revs','traction','flux','flux-num','signal','lamps','signal-text','signal-sub','corner'].map(id=>[id,$(id)]));
    const lampDots=Array.from({length:5},()=>document.createElement('i'));
    let project,currentPhase;
    function configure(course,race){
      for(const id of ['map-name','track-title'])set($(id),course.config.name.toUpperCase());
      set($('map-id'),course.config.id);
      set($('id-car'),`#${race.pilot.id} · ${Z.cars.find(c=>c.id===race.pilot.id).name.toUpperCase()}`);
      const pts=Array.from({length:250},(_,i)=>course.point(course.length*i/250));
      const minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x));
      const minZ=Math.min(...pts.map(p=>p.z)),maxZ=Math.max(...pts.map(p=>p.z));
      const scale=Math.min((width-44)/(maxX-minX),(height-31)/(maxZ-minZ));
      project=p=>[width/2+(p.x-(minX+maxX)/2)*scale,height/2+(p.z-(minZ+maxZ)/2)*scale];
      const c=mapBase.getContext('2d');c.clearRect(0,0,width,height);c.lineJoin='round';
      for(let i=9;i<width;i+=16)for(let j=8;j<height;j+=16){c.fillStyle='#74959842';c.fillRect(i,j,2,2);}
      c.beginPath();pts.forEach((p,i)=>c[i===0?'moveTo':'lineTo'](...project(p)));c.closePath();c.strokeStyle='#041d24';c.lineWidth=13;c.stroke();c.strokeStyle='#acceca';c.lineWidth=6;c.stroke();
      const p=course.point(course.line),[x,y]=project(p);c.beginPath();c.moveTo(x+p.tz*11,y-p.tx*11);c.lineTo(x-p.tz*11,y+p.tx*11);c.strokeStyle='#ffca68';c.lineWidth=5;c.stroke();
      c.textAlign='center';c.font='bold 15px monospace';c.fillStyle='#fce0a1';c.fillText('S/F',x,y-16);
    }
    function map(course,race){
      ctx.clearRect(0,0,width,height);ctx.drawImage(mapBase,0,0);
      for(const c of race.field){const [x,y]=project(course.point(c.s,c.lane));ctx.fillStyle=c===race.pilot?'#ffca68':'#f8f1db';ctx.strokeStyle='#132b2d';ctx.lineWidth=3;
        if(c===race.pilot){ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.strokeStyle='#ffd6819f';ctx.stroke();ctx.beginPath();ctx.moveTo(x,y-8);ctx.lineTo(x+8,y);ctx.lineTo(x,y+8);ctx.lineTo(x-8,y);ctx.closePath();ctx.fill();}
        else{ctx.fillRect(x-4,y-4,8,8);ctx.strokeRect(x-4,y-4,8,8);}
      }
    }
    function signal(title,subtitle='',dots=0){
      fields.signal.hidden=!title;set(fields['signal-text'],title);set(fields['signal-sub'],subtitle);
      if(dots){if(!fields.lamps.children.length)fields.lamps.append(...lampDots);lampDots.forEach((d,i)=>d.classList.toggle('on',i<dots));}
      else if(fields.lamps.children.length)fields.lamps.replaceChildren();
    }
    function pair(el,a,b){const str=pad(a);if(el.firstChild.textContent!==str)el.firstChild.textContent=str;set(el.lastChild,`/${pad(b)}`);}
    function update(course,race,phase){
      if(currentPhase!==phase){document.body.dataset.phase=phase;$('garage').hidden=phase!=='garage';currentPhase=phase;}
      map(course,race);
      if(phase==='garage'){signal('');return;}
      const p=race.pilot, gear=p.scrape>.4?'SCRAPE':p.slide>.28?'DRIFT':p.contact>.5?'CONTACT':p.boost?'FLUX ACTIVE':p.braking>.15&&p.v>8?'REGEN':'GRIP';
      pair(fields.position,race.position,race.field.length);pair(fields.lap,Math.min(race.laps+1,Z.LAPS),Z.LAPS);
      set(fields.clock,clock(race.elapsed));set(fields.speed,String(Math.round(p.v*3.6)).padStart(3,'0'));
      set(fields.traction,gear);fields.traction.toggleAttribute('data-hot',gear!=='GRIP');
      fields.revs.style.setProperty('--rev',`${Math.min(100,p.v/(p.max+19)*100)}%`);
      fields.flux.style.width=`${p.energy}%`;set(fields['flux-num'],`${Math.round(p.energy)}%`);
      const plan=course.brakePlan(p.s,p), bend=plan.bend||course.curveAt(p.s,7);
      const warning=phase==='race'&&p.v>Math.max(22,plan.target*.95)&&Math.abs(bend)>.018;
      const drift=phase==='race'&&(p.slide>.31||p.scrape>.48);
      fields.corner.hidden=!(warning||drift);
      if(warning||drift)set(fields.corner,p.scrape>.48?'RAIL CONTACT':p.slide>.31?'DRIFT  //  REGEN':`BRAKE  //  ${bend>0?'RIGHT':'LEFT'} ${Math.abs(bend)>.048?'HAIRPIN':'BEND'}`);
      if(phase==='grid'){const n=Math.min(3,Math.max(1,Math.ceil(race.startIn-.16)));signal(String(n),'HOLD FOR GREEN',Math.min(5,Math.floor((3.2-race.startIn)*2.2)+1));}
      else if(phase==='race'&&race.go>0)signal('GO!','THROTTLE OPEN');
      else if(phase==='finish')signal('FINISH',`CHEQUERED FLAG  /  P${pad(race.position)}`);
      else signal('');
    }
    function menu(phase,race,record){
      const el=$('modal'), rows=$('classification');el.hidden=phase!=='paused'&&phase!=='finish';rows.replaceChildren();if(el.hidden)return;
      set($('modal-kicker'),phase==='finish'?'OFFICIAL TIMING / RESULT':'PIT WALL / RADIO');
      set($('modal-title'),phase==='finish'?'Race complete':'Race paused');
      set($('again'),phase==='finish'?'RACE AGAIN':'RESUME');
      if(phase==='paused'){rows.textContent='Press Esc or Enter to resume.';return;}
      for(const [i,c] of race.order.entries()){
        const line=document.createElement('div');line.className=`result-row${c===race.pilot?' you':''}`;
        const gap=c.s-race.pilot.s, tokens=[pad(i+1),`${c.id} · ${c.name.toUpperCase()}`,c.finish===null?`${Math.round(Math.abs(gap))} m back`:clock(c.finish)];
        tokens.forEach((v,j)=>{const node=document.createElement(j===0?'i':'span');node.textContent=v;line.append(node);});rows.append(line);
      }
      const fast=document.createElement('p');fast.textContent=`BEST LAP ${clock(race.best)}${record?'  •  PERSONAL BEST':''}`;rows.append(fast);
    }
    return {configure,update,menu};
  }
  Object.assign(Z,{$,clock,makeInstruments});
})();

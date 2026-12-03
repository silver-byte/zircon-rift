/* Fixed-step racing, contact, brake regeneration, split timing and classification. */
(() => {
  'use strict';
  const Z = window.Zircon, {clamp, wrap, mix} = Z;
  const LAPS = 3, STEP = 1/60;
  const rivals = [
    ['12','Sora Vale',0x74d9f5,1,.99], ['18','Ivo Reed',0xe56f62,0,.96], ['03','Lux Venn',0xefedcf,1,.92],
    ['54','Ada Silt',0x9a8bf5,1,.90], ['26','Ren Quill',0x85dea1,0,.87],
  ];
  function makeRace(course, chassis) {
    const {length, line} = course, edge = course.config.width - .95;
    const field = rivals.map(([id,name,color,style,skill],i) => ({...Z.cars[style],id,name,color,skill,slot:i}));
    field.push({...chassis, name:'You', skill:1, slot:5});
    const pilot = field[5];
    let phase, elapsed, startIn, order, runningLap, laps, splits, shot, go, best;
    function reset(next = 'grid') {
      phase=next; elapsed=0; startIn=3.2; go=0; laps=0; runningLap=0; splits=[]; shot=''; best=Infinity;
      for (const c of field) Object.assign(c,{
        s:line-6-Math.floor(c.slot/2)*6.5-(c.slot%2)*1.7, lane:c.slot%2 ? 2.6 : -2.6, v:0, lateral:0,
        energy:42, slide:0, yaw:0, steer:0, scrape:0, contact:0, boost:0, braking:0, finish:null, finishPlace:null,
      });
      order=field.slice();
    }
    function referenceLane(car, aggressiveness=1) {
      const bend = course.curveAt(car.s + 15), now = course.curveAt(car.s);
      return clamp(bend*280 - now*155,-3.4,3.4) * aggressiveness;
    }
    function opponentInput(car) {
      const plan=course.brakePlan(car.s,car,56);
      const gap=pilot.s-car.s;
      const catchup=clamp(gap*.12,-5,5);
      let aim=referenceLane(car)*.84+Math.sin(car.s*.022+car.slot*1.55)*1.4;
      for (const other of field) {
        if (other===car || other.s < car.s-2 || other.s > car.s+15 || Math.abs(other.lane-aim)>2.8) continue;
        const side = other.lane>=0 ? -1 : 1;
        aim=clamp(other.lane+side*3.0,-edge+.6,edge-.6);
      }
      const target=plan.target*car.skill+catchup+Math.sin(car.s*.038+car.slot)*1.6;
      return {
        gas:clamp((target-car.v+2.8)*.27,0,1), brake:clamp((car.v-target-1)*.28,0,1),
        steer:clamp((aim-car.lane)*.32-car.lateral*.16,-1,1), drift:false,
        boost:!car.finish && gap>7 && Math.abs(course.curveAt(car.s+20))<.007 && car.energy>25 && car.v>29,
      };
    }
    function move(car, keys, dt) {
      const bend=course.curveAt(car.s), speed=car.v;
      const limit=course.pace(car.s,car,40);
      const slip=clamp((speed-limit)/18,0,1.7), pace=clamp(speed/42,0,1.65);
      const drift=keys.drift && speed>16, boost=keys.boost && car.energy>(car.boost?1:6) && speed>12;
      car.energy=clamp(car.energy + dt*(keys.brake*Math.min(23,speed*.49)+(drift?5:0)+(keys.gas>.5?1.6:.6)-(boost?31:0)),0,100);
      car.braking=keys.brake; car.boost=boost ? 1 : 0;
      car.steer=mix(car.steer,keys.steer,Math.min(1,dt*9));
      const drag=1.0+speed*speed*.00148;
      let a=keys.gas*car.accel*(1-.33*clamp(speed/car.max,0,1)) - drag - keys.brake*car.brake;
      if (boost) a+=22;
      const falloff=1-Math.min(1,Math.abs(bend)*12);
      if (drift) a-=2+2.7*pace;
      a-=slip*(1.5+2.2*Math.abs(keys.steer));
      const ceiling=car.max+(boost?19:0);
      if (speed>ceiling) a=Math.min(a,-(speed-ceiling)*1.4-4);
      car.v=clamp(speed+a*dt,0,car.max+20);
      const outward=-Math.sign(bend)*slip*(4.7+pace*2.8);
      const wanted=(car.steer*(drift ? 11 : 8.6)*car.grip+outward)*clamp(speed/12,0,1);
      car.lateral=mix(car.lateral,wanted,Math.min(1,dt*(drift?2.6:5.7)));
      car.lane+=car.lateral*dt;
      car.scrape=Math.max(0,car.scrape-dt*3.7);
      car.contact=Math.max(0,car.contact-dt*4.5);
      if (Math.abs(car.lane)>edge) {
        if (car.lateral*Math.sign(car.lane)>0) { car.v*=1-dt*(.65+slip*.56); car.scrape=1; }
        car.lane=clamp(car.lane,-edge,edge);
        car.lateral*=.63;
      }
      car.slide=clamp(slip*.65+(drift?Math.abs(car.steer)*.82:0),0,1);
      car.yaw=mix(car.yaw,car.steer*(.12+.34*car.slide)-Math.sign(bend)*car.slide*.19,dt*8);
      car.s+=car.v*dt*clamp(1+bend*car.lane*.62,.78,1.2)*(drift ? .97+falloff*.03 : 1);
    }
    function resolveContact() {
      for (let i=0;i<field.length;i++) for (let j=i+1;j<field.length;j++) {
        let a=field[i], b=field[j];
        if (a.finish !== null || b.finish !== null) continue;
        const forward=wrap(b.s-a.s+length/2,length)-length/2;
        const side=b.lane-a.lane;
        if (Math.abs(forward)>3.65 || Math.abs(side)>2.1) continue;
        const pad=(2.14-Math.abs(side))*.22, sign=side>=0?1:-1;
        a.lane=clamp(a.lane-pad*sign,-edge,edge); b.lane=clamp(b.lane+pad*sign,-edge,edge);
        a.contact=b.contact=.95;
        if (forward<0) [a,b]=[b,a];
        if (a.v>b.v) { const impulse=Math.min((a.v-b.v)*.14,.82); a.v-=impulse; b.v+=impulse*.35; }
      }
    }
    function classify() {
      let place=field.filter(c=>c.finish!==null).length;
      const arrivals=field.filter(c=>c.s>=line+LAPS*length && c.finish===null).sort((a,b)=>b.s-a.s);
      for (const c of arrivals) {
        c.finish=elapsed-(c.s-line-LAPS*length)/Math.max(1,c.v);
        c.finishPlace=++place;
      }
      order=field.slice().sort((a,b)=>(a.finishPlace??Infinity)-(b.finishPlace??Infinity)||b.s-a.s);
    }
    function step(dt, keys) {
      if (phase==='grid') {
        startIn=Math.max(0,startIn-dt);
        if (!startIn) {phase='race';go=.95;}
        return;
      }
      if (phase!=='race') return;
      elapsed+=dt; go=Math.max(0,go-dt);
      const prior=pilot.s;
      move(pilot,keys,dt);
      for (const c of field) if (c!==pilot) move(c,opponentInput(c),dt);
      resolveContact(); classify();
      if (prior<line && pilot.s>=line) runningLap=elapsed-(pilot.s-line)/Math.max(1,pilot.v);
      const completed=clamp(Math.floor((pilot.s-line)/length),0,LAPS);
      if (completed>laps) {
        const when=elapsed-(pilot.s-line-completed*length)/Math.max(1,pilot.v);
        const split=when-runningLap; runningLap=when;
        splits.push(split); best=Math.min(split,best); laps=completed;
      }
      if (pilot.finish!==null) phase='finish';
    }
    reset('garage');
    return {field,pilot,reset,step,referenceLane,
      get phase(){return phase;}, get elapsed(){return elapsed;}, get startIn(){return startIn;},
      get order(){return order;}, get laps(){return laps;}, get position(){return order.indexOf(pilot)+1;},
      get splits(){return splits;}, get go(){return go;}, get best(){return best;},
      get shot(){return shot;}, set shot(name){shot=name;},
    };
  }
  Object.assign(Z,{LAPS,STEP,makeRace});
})();

/* Three playable cameras; the survey lens keeps the whole circuit in view. */
(() => {
  'use strict';
  const T=window.THREE,Z=window.Zircon;
  function makeDirector(canvas) {
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.28,1000);
    const goal=new T.Vector3(), look=new T.Vector3(), smoothed=new T.Vector3();
    const beacon=new T.Group();
    const base=new T.Mesh(new T.RingGeometry(2.84,3.32,45),new T.MeshBasicMaterial({color:0xffd169,side:T.DoubleSide}));
    base.rotation.x=-Math.PI/2;base.position.y=.12;beacon.add(base);
    const tracker=new T.Mesh(new T.ConeGeometry(.86,1.55,4),new T.MeshBasicMaterial({color:0xffdb88}));
    tracker.rotation.z=Math.PI;tracker.position.y=4.2;beacon.add(tracker);scene.add(beacon);
    const modes=['Chase','Survey','Hood'];let mode=0, jump=true;
    function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    window.addEventListener('resize',resize);resize();
    function draw(course,race,dt,phase) {
      const c=race.pilot,p=course.point(c.s,c.lane),ahead=course.point(c.s+16,c.lane*.53);
      beacon.visible=mode===1&&phase!=='finish'&&phase!=='garage';
      beacon.position.set(p.x,p.y,p.z);tracker.position.y=3.9+Math.sin(race.elapsed*5)*.25;
      let fov=50;
      if(phase==='garage'){
        const grid=course.point(course.line-14);
        goal.set(grid.x-grid.tx*14+grid.tz*25,grid.y+15,grid.z-grid.tz*14-grid.tx*25);
        look.set(grid.x+grid.tx*7-grid.tz*12,grid.y+1,grid.z+grid.tz*7+grid.tx*12); fov=55;
      }else if(phase==='finish'){
        goal.set(p.x+p.tx*8-p.tz*12,p.y+8,p.z+p.tz*8+p.tx*12);
        look.set(p.x-p.tx*3+ p.tz*3,p.y+1,p.z-p.tz*3-p.tx*3);fov=51;
      }else if(mode===1){
        const [x,y,z]=course.config.survey;
        const wide=Math.max(1,1.39/camera.aspect);
        goal.set(x*wide,y*wide,z*wide);look.set(0,4,0);fov=57;
      }else if(mode===2){
        goal.set(p.x+p.tx*.75,p.y+1.92,p.z+p.tz*.75);look.set(ahead.x,ahead.y+1.73,ahead.z);fov=65+c.v*.10;
      }else {
        const distance=11.2+c.v*.032, back=course.point(c.s-distance,c.lane*.83);
        goal.set(back.x,back.y+5.25+c.v*.028,back.z);look.set(ahead.x,ahead.y+1.18,ahead.z);
        const tremor=c.scrape*.075*Math.sin(race.elapsed*102);goal.y+=tremor;fov=51+c.v*.134+c.boost*3;
      }
      const a=jump?1:1-Math.exp(-dt*(mode===2?17:7.7));jump=false;
      camera.position.lerp(goal,a);smoothed.lerp(look,a);camera.lookAt(smoothed);
      camera.fov=Z.mix(camera.fov,fov,a);camera.updateProjectionMatrix();renderer.render(scene,camera);
    }
    const set=i=>{mode=(i+modes.length)%modes.length;jump=true;return modes[mode];};
    return {scene,draw,set,cycle:()=>set(mode+1),cut(){jump=true;},get mode(){return mode;}};
  }
  Z.makeDirector=makeDirector;
})();

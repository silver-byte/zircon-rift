/* Hand-built rally silhouettes, contact shadows, brake lamps and surface effects. */
(() => {
  'use strict';
  const T=window.THREE,Z=window.Zircon,{box,mat,lit}=Z;
  const rubber=mat(0x18252b), rim=mat(0xb3cede,{metalness:.6,roughness:.34}), dark=mat(0x233d45), cream=mat(0xfaf0d9);
  const blackGlass=mat(0x274955,{roughness:.22,metalness:.25}), cutGlass=mat(0x487989,{roughness:.19,metalness:.18});
  const tire=new T.CylinderGeometry(.47,.47,.32,15), wheelFace=new T.CylinderGeometry(.29,.29,.038,12);
  const shade=new T.MeshBasicMaterial({color:0x102029,transparent:true,opacity:.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
  const oval=new T.CircleGeometry(1,30);oval.rotateX(-Math.PI/2);
  function shell(parent,sections,material) {
    const v=[], ids=[];
    sections.forEach(([x,w,base,top,taper],i)=>{
      v.push(x,base,-w,x,base,w,x,top,w*taper,x,top,-w*taper);
      if(i){const a=(i-1)*4,b=i*4;for(let j=0;j<4;j++){const n=(j+1)%4;ids.push(a+j,b+j,a+n,a+n,b+j,b+n);}}
    });
    const a=v.length/3-4;ids.push(0,1,2,0,2,3,a,a+2,a+1,a,a+3,a+2);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ids);
    const faces=g.toNonIndexed();faces.computeVertexNormals();g.dispose();parent.add(new T.Mesh(faces,material));
  }
  function round(parent,geo,material,x,y,z){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.rotation.x=Math.PI/2;parent.add(m);return m;}
  function numberPlate(parent, car, x,y,w,d) {
    const c=document.createElement('canvas');c.width=256;c.height=256;
    const ctx=c.getContext('2d');ctx.fillStyle='#fff1d8';ctx.fillRect(0,0,256,256);ctx.fillStyle='#132b32';
    ctx.fillRect(0,0,256,32);ctx.fillRect(0,224,256,32);ctx.font='italic 950 139px system-ui';ctx.textAlign='center';ctx.fillText(car.id,121,179);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:texture}));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,0);parent.add(mesh);
  }
  function buildCar(parent,car) {
    const group=new T.Group(), sprung=new T.Group(), shadow=new T.Mesh(oval,shade);
    shadow.scale.set(2.76,1,1.42);shadow.position.y=.015;group.add(shadow,sprung);parent.add(group);
    const shellPaint=mat(car.color,{metalness:.18,roughness:.36}), flank=mat(car.color,{roughness:.52});
    const rear=-2.25, front=2.38, length=car.style?4.75:4.51;
    shell(sprung,car.style?
      [[rear,1.0,.39,.84,.90],[-1.48,1.13,.34,1.02,.93],[.74,1.1,.32,.90,.96],[front,.87,.32,.57,.96]]:
      [[rear,.92,.31,.93,.92],[-1.42,1.05,.31,1.01,.94],[.63,1.06,.34,.92,.90],[2.18,.91,.34,.73,.95]],shellPaint);
    shell(sprung,car.style?
      [[-1.52,.81,.91,.96,.96],[-.81,.87,.91,1.54,.72],[.10,.89,.83,1.53,.71],[1.14,.82,.82,.93,.91]]:
      [[-1.64,.86,.91,1.01,.91],[-1.09,.84,.97,1.70,.83],[.27,.88,.88,1.68,.82],[1.06,.80,.88,.94,.90]],blackGlass);
    box(sprung,shellPaint,car.style?-.34:-.39,car.style?1.542:1.706,0,car.style?.93:1.36,.060,car.style?1.20:1.36);
    numberPlate(sprung,car,-.45,car.style?1.577:1.741,.82,.78);
    const rearLamps=[], tires=[];
    for(const side of [-1,1]){
      box(sprung,flank,-.05,.41,side*1.035,3.60,.24,.14);
      box(sprung,cream,-.09,.62,side*1.104,2.7,.085,.022);
      const glass=box(sprung,cutGlass,-.37,car.style?1.26:1.36,side*.741,.97,.20,.038);glass.rotation.x=side*.24;
      box(sprung,dark,.57,1.13,side*.941,.30,.129,.27);
      box(sprung,lit(0xd1ffeb),front-(car.style?-.009:.21),.566,side*.58,.063,.14,.50);
      const tail=lit(0xff5d49);rearLamps.push(tail);box(sprung,tail,rear-.015,.69,side*.66,.082,.14,.55);
      if(car.style){box(sprung,dark,-1.86,1.25,side*.69,.55,.63,.10);box(sprung,shellPaint,-2.06,1.60,side*1.08,.56,.22,.12);}
      else box(sprung,shellPaint,-1.88,1.07,side*.81,.29,.24,.18);
      for(const axle of [-1.4,1.41]){
        const knuckle=new T.Group();knuckle.position.set(axle,.48,side*1.022);group.add(knuckle);
        const spin=new T.Group();knuckle.add(spin);
        round(spin,tire,rubber,0,0,0);round(spin,wheelFace,rim,0,0,side*.174);
        for(let i=0;i<5;i++){
          const spoke=new T.Group();spoke.rotation.z=i*Math.PI*2/5;spin.add(spoke);box(spoke,dark,0,.15,side*.196,.073,.18,.024);
        }
        tires.push({spin,knuckle,front:axle>0});
      }
    }
    box(sprung,dark,rear+.14,.43,0,.36,.24,1.87);
    box(sprung,dark,front-.28,.39,0,.54,.15,1.45);
    box(sprung,cream,rear-.011,.60,0,.029,.13,.44);
    box(sprung,car.style?shellPaint:dark,-2.00,car.style?1.59:1.19,0,car.style?.63:.46,.11,car.style?2.20:1.86);
    const under=new T.Mesh(oval,new T.MeshBasicMaterial({color:0x8bfde0,transparent:true,opacity:.0,depthWrite:false}));
    under.position.y=.029;under.scale.set(2.7,1,1.32);group.add(under);
    return {group,sprung,shadow,under,tires,rearLamps,length};
  }
  function makeEffects(parent) {
    const total=162, positions=new Float32Array(total*3), rgb=new Float32Array(total*3), sizes=new Float32Array(total);
    const particles=Array.from({length:total},()=>({life:0}));let head=0;
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setAttribute('shade',new T.BufferAttribute(rgb,3));geometry.setAttribute('radius',new T.BufferAttribute(sizes,1));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:`attribute vec3 shade;attribute float radius;varying vec3 col;void main(){col=shade;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(radius*350./max(1.,-p.z),0.,72.);}`,
      fragmentShader:`varying vec3 col;void main(){float d=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.04,1.,d);gl_FragColor=vec4(col,a*max(.25,.65-col.b*.35));}`} );
    const mesh=new T.Points(geometry,material);mesh.frustumCulled=false;parent.add(mesh);
    function spray(x,y,z,tx,tz,kind,rand) {
      const p=particles[head++%total], spark=kind===1, boost=kind===2;
      const spread=(rand()-.5)*(spark?15:boost?4:6), jet=(spark?6:boost?21:4)+rand()*8;
      Object.assign(p,{x,y,z,vx:-tx*jet-tz*spread,vz:-tz*jet+tx*spread,vy:spark?3+rand()*6:rand()*2.6,life:spark?.22+rand()*.31:boost?.32:.54+rand()*.39,size:spark?.18:boost?.5:.98+rand()*.8,kind});
    }
    function step(dt) {
      for(let i=0;i<total;i++){
        const p=particles[i], k=i*3;
        p.life-=dt;
        if(p.life<=0){sizes[i]=0;positions[k+1]=-999;continue;}
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.kind===1)p.vy-=dt*24;
        positions.set([p.x,p.y,p.z],k);sizes[i]=p.size*(p.kind===0?1.38-p.life:Math.min(1,p.life*6));
        rgb.set(p.kind===1?[1,.69,.25]:p.kind===2?[.49,1,.87]:[.83,.86,.79],k);
      }
      for(const a of Object.values(geometry.attributes))a.needsUpdate=true;
    }
    return {step,spray};
  }
  function makeFleet(scene,course,race) {
    const root=new T.Group();scene.add(root);
    const fleet=race.field.map(c=>buildCar(root,c)), fx=makeEffects(root), rand=Z.seeded(59239);
    let last=0;
    function update(dt,simulate=true) {
      race.field.forEach((car,i)=>{
        const model=fleet[i],p=course.point(car.s,car.lane);
        model.group.position.set(p.x,p.y+.063,p.z);model.group.rotation.y=-p.heading;
        model.sprung.rotation.set(-car.steer*.052,-car.yaw,p.pitch-car.braking*.047);
        model.shadow.position.x=.03;model.under.material.opacity=car.boost*.28;
        model.rearLamps.forEach(m=>m.color.setHex(car.braking>.14?0xffac83:0xfa5141));
        for(const t of model.tires){t.spin.rotation.z-=car.v*dt*2.1;t.knuckle.rotation.y=t.front?-car.steer*.21:0;}
        if(!simulate || last<.024) return;
        const kind=Math.max(car.scrape,car.contact)>.55?1:car.boost?2:0;
        if(kind || car.slide>.26)for(const side of [-1,1]){
          fx.spray(p.x-p.tx*1.82-p.tz*side*.80,p.y+.42,p.z-p.tz*1.82+p.tx*side*.80,p.tx,p.tz,kind,rand);
        }
      });
      last+=dt;if(last>=.048)last=0;
      if(simulate)fx.step(dt);
    }
    return {update,dispose(){scene.remove(root);const geo=new Set(),mats=new Set();root.traverse(o=>{if(o.geometry&&![oval,tire,wheelFace].includes(o.geometry))geo.add(o.geometry);if(o.material&&![rubber,rim,dark,cream,blackGlass,cutGlass,shade].includes(o.material))mats.add(o.material);});for(const g of geo)if(g!==Z.sharedCube)g.dispose();for(const m of mats){m.map?.dispose();m.dispose();}}};
  }
  Object.assign(Z,{makeFleet});
})();

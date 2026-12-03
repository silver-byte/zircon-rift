/* Original procedural circuit kit: track bed, painted kerbs, salt terraces and solar works. */
(() => {
  'use strict';
  const T=window.THREE, Z=window.Zircon;
  const mat=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.8,...opts});
  const lit=color=>new T.MeshBasicMaterial({color});
  const cube=new T.BoxGeometry(1,1,1);
  function box(parent, material, x,y,z, w,h,d, heading=0) {
    const mesh=new T.Mesh(cube,material);
    mesh.position.set(x,y,z); mesh.scale.set(w,h,d); mesh.rotation.y=-heading;
    parent.add(mesh); return mesh;
  }
  function fromRoad(group,p) {group.position.set(p.x,p.y,p.z);group.rotation.y=-p.heading;return group;}
  function seeded(seed) {return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}
  function surface(vertices, colors, indices) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    if(colors) geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices); geo.computeVertexNormals();return geo;
  }
  function ribbon(parent,course,a,b,dy,material,shader,start=0,end=course.length,step=1.6) {
    const xyz=[], rgb=shader?[]:null, triangles=[], segs=Math.ceil((end-start)/step);
    for(let i=0;i<=segs;i++) {
      const s=start+(end-start)*i/segs;
      for (const n of [a,b]) {
        const p=course.point(s,n); xyz.push(p.x,p.y+dy,p.z);
        if(shader){const c=shader(s,n,i);rgb.push(c.r,c.g,c.b);}
      }
      if(i<segs){const k=i*2;triangles.push(k,k+1,k+2,k+1,k+3,k+2);}
    }
    parent.add(new T.Mesh(surface(xyz,rgb,triangles),material));
  }
  function repeatBoxes(parent,material,items) {
    const g=new T.InstancedMesh(cube,material,items.length), pose=new T.Object3D();
    items.forEach(([x,y,z,w,h,d,yaw=0],i)=>{pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.y=yaw;pose.updateMatrix();g.setMatrixAt(i,pose.matrix);});
    parent.add(g);return g;
  }
  function batchStaticBoxes(root) {
    const batches=new Map();root.updateMatrixWorld(true);
    root.traverse(o=>{
      if(o.geometry!==cube||o.isInstancedMesh||o.userData.moves||o.parent.userData.moves)return;
      if(!batches.has(o.material))batches.set(o.material,[]);
      batches.get(o.material).push(o);
    });
    for(const [material,objects] of batches){
      if(objects.length<3)continue;
      const batch=new T.InstancedMesh(cube,material,objects.length);
      objects.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.removeFromParent();});root.add(batch);
    }
  }
  function signTexture(title,sub,ground='#152e33',accent='#ffd16e') {
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
    const ctx=canvas.getContext('2d');ctx.fillStyle=ground;ctx.fillRect(0,0,1024,256);
    ctx.fillStyle=accent;ctx.fillRect(0,0,1024,14);ctx.fillRect(0,242,1024,14);
    for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(38+i*28,45);ctx.lineTo(52+i*28,45);ctx.lineTo(29+i*28,120);ctx.lineTo(15+i*28,120);ctx.fill();}
    ctx.textAlign='center';ctx.fillStyle='#fff5da';ctx.font='italic 950 98px system-ui';ctx.fillText(title,544,141,822);
    ctx.fillStyle=accent;ctx.font='700 31px monospace';ctx.fillText(sub,544,202,840);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
  }
  function board(group, texture, x,y,z,w,h, direction=1) {
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,side:T.FrontSide}));
    mesh.rotation.y=-direction*Math.PI/2;mesh.position.set(x,y,z);group.add(mesh);
  }
  function lakeAndSalt(world,course,rand) {
    const C=course.config, tidal=C.theme==='tide';
    const land=new T.PlaneGeometry(1550,1550,115,115);land.rotateX(-Math.PI/2);
    const v=land.attributes.position, colors=[], earth=new T.Color(C.sand), pale=new T.Color(tidal?0xb0c2aa:0xeed19e), rust=new T.Color(C.stone);
    const [lx,lz,rx,rz]=C.lake;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),z=v.getZ(i),r=Math.hypot((x-lx)/rx,(z-lz)/rz);
      const h=Math.min(1,Math.max(0,(r-.62)*2.8));
      v.setY(i,-9+h*(7+Math.sin(x*.05+z*.04)*.85)+2.2*Math.sin(x*.01)*Math.cos(z*.018));
      const c=earth.clone().lerp(h<.9?pale:rust,rand()*(h<.9?.56:.24));colors.push(c.r,c.g,c.b);
    }
    land.setAttribute('color',new T.Float32BufferAttribute(colors,3));land.computeVertexNormals();
    world.add(new T.Mesh(land,mat(0xffffff,{vertexColors:true,flatShading:true})));
    const water=new T.CircleGeometry(1,96);water.rotateX(-Math.PI/2);water.scale(rx*1.025,1,rz*1.025);water.translate(lx,-4.5,lz);
    const lakeMaterial=new T.ShaderMaterial({
      uniforms:{t:{value:0},deep:{value:new T.Color(C.water)},rim:{value:new T.Color(tidal?0xa1e4d6:0x8edccb)},center:{value:new T.Vector2(lx,lz)},radius:{value:new T.Vector2(rx,rz)}},
      vertexShader:'varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform float t;uniform vec3 deep,rim;uniform vec2 center,radius;varying vec2 p;
      void main(){float r=length((p-center)/radius);float a=sin(p.x*.47+p.y*.58+t*1.6)+sin(p.x*.22-p.y*.43-t*.8);
      float gleam=pow(max(0.,a*.5),9.);float rings=sin(r*115.+sin(p.x*.26+p.y*.26)*1.5);
      vec3 color=mix(deep,rim,smoothstep(.40,1.,r)*.84);color+=gleam*.12+smoothstep(.84,.99,r)*smoothstep(.25,1.,rings)*.12;
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
      }`,
    });
    world.add(new T.Mesh(water,lakeMaterial));return lakeMaterial.uniforms.t;
  }
  function mesa(parent,x,z,w,d,h,base,rand) {
    const n=7+Math.floor(rand()*4), xyz=[], colors=[], inds=[];
    const ring=[[-4,1.13],[h*.13,1],[h*.42,.89],[h*.49,.85],[h*.71,.75],[h*.94,.61],[h,.51]];
    const jitter=Array.from({length:n},()=>.82+rand()*.36), rotation=rand()*6;
    for(let i=0;i<ring.length;i++)for(let j=0;j<n;j++){
      const a=j/n*Math.PI*2+rotation,r=ring[i][1]*jitter[j],dy=(rand()-.5)*Math.min(3,h*.21);
      xyz.push(x+Math.cos(a)*w*r+Math.sin(i*.72)*w*.16,ring[i][0]+dy,z+Math.sin(a)*d*r);
      const c=base.clone().multiplyScalar([.55,.79,.97,.67,1.06,1.22,1.32][i]*(.9+rand()*.2));colors.push(c.r,c.g,c.b);
      if(i<ring.length-1){const k=i*n+j,l=i*n+(j+1)%n;inds.push(k,k+n,l,l,k+n,l+n);}
    }
    const k=xyz.length/3;xyz.push(x,h,z); const c=base.clone().multiplyScalar(1.29);colors.push(c.r,c.g,c.b);
    for(let j=0;j<n;j++) inds.push(k,k-n+(j+1)%n,k-n+j);
    parent.add(new T.Mesh(surface(xyz,colors,inds),mat(0xffffff,{vertexColors:true,flatShading:true,side:T.DoubleSide})));
  }
  function mesas(parent,course,rand) {
    const c=course.config, tidal=c.theme==='tide', stone=new T.Color(c.stone);
    const landmarks=tidal?[[-112,-43,18,15,34],[111,-19,18,22,27],[3,-94,25,12,24],[-41,45,9,6,17]]:
      [[-112,8,19,18,30],[-101,-82,26,19,37],[20,-109,25,17,39],[118,-8,20,22,41],[73,-34,10,9,18],[-43,-34,12,6,13]];
    for(const dims of landmarks)mesa(parent,...dims,stone,rand);
    for(let i=0;i<22;i++){
      const a=i/22*Math.PI*2+(rand()-.5)*.15, r=182+rand()*117;
      mesa(parent,Math.cos(a)*r,Math.sin(a)*r,15+rand()*30,12+rand()*23,14+rand()*44,stone,rand);
    }
    const debris=[];
    for(let i=0;i<380;i++){
      const x=(rand()-.5)*264,z=(rand()-.5)*220;
      const [lx,lz,rx,rz]=c.lake;
      if(course.clearance(x,z)<c.width+4 || Math.hypot((x-lx)/rx,(z-lz)/rz)<1.07)continue;
      const w=.45+rand()*2.7,d=w*(.65+rand()*.81),h=.30+rand()*w*.62;
      debris.push([x,-2+h*.46,z,w,h,d,rand()*6]);
    }
    repeatBoxes(parent,mat(tidal?0xadbfaa:0xcc9b70),debris);
  }
  function paintRoad(parent,course) {
    const w=course.config.width, salt=course.config.theme==='salt';
    const asphalt=new T.Color(salt?0x344752:0x344a58), dark=new T.Color(0x172b34);
    const tinted=mat(0xffffff,{vertexColors:true});
    const piers=[], crossbeams=[];
    for(let s=0;s<course.length;s+=10){
      const p=course.point(s);
      if(p.y<5.5)continue;
      const bottom=-7,h=p.y-bottom-.24;
      for(const lane of [-w*.64,w*.64]){
        const q=course.point(s,lane);piers.push([q.x,bottom+h/2,q.z,1.8,h,2.3,-q.heading]);
      }
      crossbeams.push([p.x,p.y-.70,p.z,2.38,.97,w*1.77,-p.heading]);
    }
    repeatBoxes(parent,mat(salt?0x997b66:0x567b7e),piers);repeatBoxes(parent,mat(salt?0xb18870:0x75999b),crossbeams);
    ribbon(parent,course,-w-1.45,w+1.45,-.23,mat(salt?0x8d624f:0x586c70));
    ribbon(parent,course,-w,w,0,tinted,(s,n,i)=>asphalt.clone().multiplyScalar(.94+.07*Math.sin(i*2.23)+.035*Math.cos(i*.16)));
    ribbon(parent,course,-w*.57,w*.57,.012,tinted,(s,n,i)=>dark.clone().lerp(asphalt,.81+.11*Math.sin(i*.16)),0,course.length,1.8);
    const blocks=[[],[]], posts=[], dash=[], skid=[], plates=[];
    for(let side of [-1,1]){
      const outside=side*(w-.89);
      ribbon(parent,course,outside-.105,outside+.105,.041,lit(0xedf3dc));
      const mounted=side*(w+.47);
      ribbon(parent,course,mounted-.125,mounted+.125,.73,mat(0xd7dfcd),null,0,course.length,1.4);
      ribbon(parent,course,mounted-.073,mounted+.073,.39,mat(0x4d6870),null,0,course.length,1.4);
      const count=Math.ceil(course.length/2.65), cell=course.length/count;
      for(let i=0;i<count;i++){
        const s=(i+.5)*cell,p=course.point(s,side*(w-.39));
        blocks[i%2].push([p.x,p.y+.036,p.z,cell*.989,.089,.81,-p.heading]);
        if(i%3===0){const q=course.point(s,mounted);posts.push([q.x,q.y+.36,q.z,.16,.78,.18,-q.heading]);}
        if(i%6===0){const q=course.point(s,mounted);plates.push([q.x,q.y+.78,q.z,.74,.13,.28,-q.heading]);}
      }
    }
    const count=Math.round(course.length/8.5);
    for(let i=0;i<count;i++){
      const s=i/count*course.length,p=course.point(s);
      if(Math.abs(s-course.line)>4)dash.push([p.x,p.y+.032,p.z,2.8,.016,.112,-p.heading]);
      const bend=course.curveAt(s);
      if(Math.abs(bend)>.024)for(const lane of [-2,2]){
        const q=course.point(s,lane-Math.sign(bend)*1.3);skid.push([q.x,q.y+.034,q.z,course.length/count*.99,.013,.19,-q.heading]);
      }
    }
    repeatBoxes(parent,mat(salt?0xd96651:0x3a9c9c),blocks[0]); repeatBoxes(parent,mat(0xffe6b6),blocks[1]);
    repeatBoxes(parent,mat(0x4b5f63),posts);repeatBoxes(parent,lit(0xffcb6a),plates);
    repeatBoxes(parent,lit(0x98aeae),dash);repeatBoxes(parent,lit(0x263944),skid);
    const grid=fromRoad(new T.Group(),course.point(course.line));parent.add(grid);
    const check=[lit(0xfbf0d6),lit(0x162c36)];
    for(let r=0;r<3;r++)for(let j=0;j<18;j++)box(grid,check[(r+j)%2],(r-1)*.70,.066,((j+.5)/18*2-1)*(w-.90),.70,.023,(w-.90)/9);
    for(let row=0;row<3;row++)for(const lane of [-2.6,2.6]){
      const g=fromRoad(new T.Group(),course.point(course.line-6-row*6.5-(lane>0?1.7:0),lane));parent.add(g);
      for(const side of [-1,1]) box(g,check[0],-.2,.051,side*1.48,4.5,.019,.10);
      box(g,check[0],-2.45,.051,0,.10,.019,3.05);
    }
  }
  function constructPit(parent,course) {
    const cfg=course.config,w=cfg.width, yellow=mat(0xf4b951),cream=mat(0xf4d9ab),dark=mat(0x19343b),mint=mat(0x81c5bb),glass=mat(0x4b9aa4,{metalness:.16,roughness:.28});
    const gantry=fromRoad(new T.Group(),course.point(course.line+2));parent.add(gantry);
    for(const side of [-1,1]){
      box(gantry,dark,0,2.5,side*(w+1.15),1.55,5.9,1.18);
      box(gantry,yellow,.0,2.2,side*(w+1.78),.78,5.2,.20);
      box(gantry,cream,0,.25,side*(w+1.15),2.35,1,1.7);
    }
    box(gantry,yellow,0,5.85,0,1.65,1.75,w*2+3.6);
    box(gantry,dark,0,4.95,0,1.2,.38,w*2+1.3);
    const sign=signTexture('ZIRCON RIFT','START  /  FINISH      ·      SOLAR RALLY SERIES');
    for(const side of [-1,1])board(gantry,sign,side*.837,5.89,0,w*2+1.35,1.58,-side);
    const bollards=Array.from({length:5},(_,i)=>box(gantry,new T.MeshBasicMaterial({color:0x58322c}),-.67,4.63,(i-2)*1.07,.24,.34,.53));
    // Upper terrace: pit garage behind the grid, topped by a stepped grandstand.
    const pit=fromRoad(new T.Group(),course.point(course.line-1,w+12));parent.add(pit);
    box(pit,dark,-7,-.8,0,36,2.1,15);box(pit,cream,-7,1.3,1.05,32,3.6,12);
    box(pit,mint,-7,3.27,1,34,.42,13.3);
    for(let i=0;i<7;i++){
      const x=-21+i*4.6;box(pit,dark,x,1.23,-5.1,3.5,2.9,.22);
      box(pit,glass,x,2.20,-5.26,3.48,.65,.10);box(pit,yellow,x,3,-5.31,3.11,.12,.17);
    }
    for(let i=0;i<4;i++){
      box(pit,i%2?cream:mint,-7,3.65+.61*i,1+.98*i,26,.69,6.3-i*.81);
    }
    const pavilion=fromRoad(new T.Group(),course.point(course.line+32,-w-7));parent.add(pavilion);
    box(pavilion,dark,0,1.1,0,9,3.7,6.5);box(pavilion,glass,0,3.4,0,8.4,2.5,6.15);
    box(pavilion,yellow,0,4.8,0,10,.48,7.65);box(pavilion,cream,0,5.8,0,.19,2.2,.19);
    for(const s of [course.length*.35,course.length*.59,course.length*.80]){
      const g=fromRoad(new T.Group(),course.point(s));parent.add(g);
      for(const side of [-1,1]){
        box(g,mint,0,1.2,side*(w+1),.40,2.7,.43);
        box(g,dark,0,2.65,side*(w+1),.57,1.36,3.5);
        board(g,signTexture('› › ›',cfg.id+'  /  SECTOR','#193b42','#c3f3dd'),-.29,2.67,side*(w+1),3.35,1.13);
      }
    }
    return (phase,time)=>bollards.forEach((m,i)=>m.material.color.setHex(phase==='race' && time>0?0x99f6b4:phase==='grid'&&i<Math.min(5,Math.floor((3.2-time)*2.2)+1)?0xff6548:0x58322c));
  }
  function solarField(parent,course) {
    const salt=course.config.theme==='salt', steel=mat(0x39575d), frames=mat(0x9dd4ce), solar=mat(salt?0x256b77:0x2e6376,{metalness:.40,roughness:.31});
    const bank=salt?[[23,36],[-42,-49],[111,54]]:[[47,-31],[-66,13],[-26,-83]];
    for(const [ox,oz] of bank)for(let j=0;j<3;j++)for(let i=0;i<5;i++){
      const x=ox+i*5.9,z=oz+j*7.9;if(course.clearance(x,z)<course.config.width+4)continue;
      const group=new T.Group();group.position.set(x,-1.1,z);group.rotation.y=.31;parent.add(group);
      box(group,steel,0,.7,0,.43,3.4,.45);
      const table=new T.Group();table.position.y=2.4;table.rotation.x=-.38;group.add(table);
      box(table,frames,0,0,0,5.1,.15,4.0);
      for(let col=0;col<4;col++) for(let row=0;row<2;row++)box(table,solar,(col-1.5)*1.22,.088,(row-.5)*1.89,1.16,.057,1.83);
    }
    const turbines=salt?[[109,87],[-135,-36],[60,-106]]:[[-104,52],[17,-88],[122,-29]];
    return turbines.map(([x,z],i)=>{
      const base=new T.Group();base.position.set(x,-2,z);base.rotation.y=.33+i*.54;parent.add(base);
      box(base,steel,0,7.7,0,.73,15.9,.73);box(base,frames,0,15.8,0,2.2,1.25,1.28);
      const rotor=new T.Group();rotor.position.set(-1.22,15.8,0);base.add(rotor);
      for(let j=0;j<3;j++) {const arm=new T.Group();arm.userData.moves=true;arm.rotation.x=j*Math.PI*2/3;rotor.add(arm);box(arm,frames,0,3.4,0,.32,6.4,.72);}
      return rotor;
    });
  }
  function makeLandscape(scene,course) {
    const C=course.config, root=new T.Group(), rand=seeded(C.theme==='salt'?3087:1022);
    scene.add(root);scene.background=new T.Color(C.sky);scene.fog=new T.FogExp2(C.fog,.00235);
    const sky=new T.Mesh(new T.SphereGeometry(580,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
      uniforms:{horizon:{value:new T.Color(C.sky)}, zenith:{value:new T.Color(C.theme==='salt'?0x6dafa9:0x5f9fb9)}},
      vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 p;uniform vec3 horizon,zenith;void main(){vec3 n=normalize(p);vec3 sun=normalize(vec3(-.59,.27,-.76));
      float s=dot(n,sun);vec3 col=mix(horizon,zenith,smoothstep(-.04,.67,n.y));
      col+=vec3(.48,.22,.043)*pow(max(0.,s),22.);col=mix(col,vec3(1.0,.88,.59),smoothstep(.9982,.9990,s));
      float cloud=sin(n.y*248.+sin(n.x*19.+n.z*11.)*1.3)+sin(n.y*141.-n.x*14.+n.z*7.);
      col=mix(col,vec3(1.,.83,.67),clamp(cloud-.7,0.,.23)*smoothstep(.02,.12,n.y)*(1.-smoothstep(.19,.3,n.y)));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
      }`}));
    root.add(sky);
    const water=lakeAndSalt(root,course,rand);mesas(root,course,rand);paintRoad(root,course);
    const lights=constructPit(root,course), rotors=solarField(root,course);batchStaticBoxes(root);
    const ambient=new T.HemisphereLight(0xfff3d1,0x6a8592,2.15), sun=new T.DirectionalLight(C.light,2.65);
    sun.position.set(-72,113,-61);root.add(ambient,sun);
    return {dispose(){scene.remove(root);const geo=new Set(), mats=new Set();root.traverse(o=>{if(o.geometry&&o.geometry!==cube)geo.add(o.geometry);if(o.material)mats.add(o.material);});for(const g of geo)g.dispose();for(const m of mats){m.map?.dispose();m.dispose();}},
      update(t,phase,signal){water.value=t;lights(phase,signal);rotors.forEach((r,i)=>r.rotation.x=t*(.57+i*.12)+i);}};
  }
  Object.assign(Z,{makeLandscape,box,mat,lit,signTexture,seeded,sharedCube:cube});
})();

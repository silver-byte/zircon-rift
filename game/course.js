/* Arc-length road coordinates shared by the simulation, scenery and cameras. */
(() => {
  'use strict';
  const Z = window.Zircon = {};
  const T = window.THREE;
  const basin = {
    id: 'R01', name: 'Sunsplit Basin', tag: 'FLOWING · SOLAR CANYON', width: 8.2, theme: 'salt',
    sky: 0xf3c398, fog: 0xe0af87, sand: 0xd39a68, stone: 0xb16b53, water: 0x35969a, light: 0xffdab0,
    points: [[-84,2,59],[-38,3,72],[41,4,72],[86,7,62],[100,12,30],[89,15,5],[56,16,-1],[22,15,-19],[38,13,-48],[20,8,-76],[-32,4,-81],[-78,3,-63],[-96,2,-29],[-91,2,-5],[-61,2,13],[-71,2,38]],
    lake: [-12,-5,66,52], survey: [87,151,143],
  };
  const tide = {
    id: 'R02', name: 'Glasswater Cut', tag: 'TECHNICAL · TIDAL DEPOT', width: 7.3, theme: 'tide',
    sky: 0xa7cfdd, fog: 0xa0c8d1, sand: 0x83a6a0, stone: 0x597b82, water: 0x31798d, light: 0xffe6c0,
    points: [[-80,3,48],[-45,5,63],[25,7,63],[76,12,45],[77,16,18],[47,18,13],[29,16,32],[-5,12,27],[-12,9,4],[20,6,-12],[62,4,-15],[81,3,-43],[46,3,-68],[-32,4,-64],[-78,6,-46],[-101,6,-4]],
    lake: [0,-8,74,51], survey: [81,162,138],
  };
  const cars = [
    {id:'07', name:'Kestrel', tag:'HIGH GRIP · QUICK TURN', style:0, color:0xffb93c, max:61, accel:17, brake:37, grip:1.19},
    {id:'32', name:'Mako', tag:'HIGH SPEED · LONG SLIDE', style:1, color:0x7df5d9, max:67, accel:15, brake:34, grip:0.94},
  ];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const wrap = (n, span) => ((n % span) + span) % span;
  const mix = (a, b, x) => a + (b - a) * x;
  const angle = n => Math.atan2(Math.sin(n), Math.cos(n));

  function makeCourse(config) {
    const curve = new T.CatmullRomCurve3(config.points.map(p => new T.Vector3(...p)), true, 'centripetal');
    curve.arcLengthDivisions = 1800;
    const length = curve.getLength(), count = Math.ceil(length / 0.85), spacing = length / count;
    const samples = Array.from({length:count}, (_, i) => {
      const p = curve.getPointAt(i / count), t = curve.getTangentAt(i / count);
      return {x:p.x, y:p.y, z:p.z, heading:Math.atan2(t.z, t.x), pitch:Math.asin(t.y)};
    });
    const lookup = i => samples[wrap(i,count)];
    function point(distance, lane = 0) {
      const k = wrap(distance, length) / spacing, i = Math.floor(k), f = k - i;
      const a = lookup(i), b = lookup(i + 1);
      const heading = a.heading + angle(b.heading - a.heading) * f;
      const tx = Math.cos(heading), tz = Math.sin(heading);
      return {x:mix(a.x,b.x,f)-tz*lane, y:mix(a.y,b.y,f), z:mix(a.z,b.z,f)+tx*lane, tx, tz, heading, pitch:mix(a.pitch,b.pitch,f)};
    }
    function curveAt(distance, radius = 4) {
      return angle(point(distance + radius).heading - point(distance - radius).heading) / (2*radius);
    }
    function pace(distance, car, boost = 0) {
      return Math.min(car.max + boost, Math.sqrt(34 * car.grip / Math.max(0.003,Math.abs(curveAt(distance)))));
    }
    function brakePlan(distance, car, horizon = 64) {
      let target = pace(distance,car), bend = 0, gap = 0;
      for (let d = 8; d <= horizon; d += 8) {
        const limit = Math.sqrt(pace(distance + d,car)**2 + 2*car.brake*.76*d);
        if (limit < target) { target = limit; bend = curveAt(distance+d); gap=d; }
      }
      return {target,bend,gap};
    }
    function clearance(x,z) {
      let best = Infinity;
      for (let i=0;i<count;i+=4) { const p=samples[i]; best=Math.min(best,(x-p.x)**2+(z-p.z)**2); }
      return Math.sqrt(best);
    }
    // Distance zero is behind the pits; the timing stripe is halfway down the straight.
    const line = length * (config.theme === 'salt' ? .111 : .113);
    return {config,length,count,point,curveAt,pace,brakePlan,clearance,line};
  }
  Object.assign(Z, {courses:[basin,tide], cars, makeCourse, clamp, wrap, mix});
})();

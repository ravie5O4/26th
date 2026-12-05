import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const { Vector3: V3, MathUtils: { lerp } } = THREE;
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const seg = (t, a, d) => ease((t - a) / d);
let seed = 11;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647; 

function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.repeat.set(rx, ry);
  return t;
}
const std = o => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: .45, ...o });

function petalGeo() {
  const g = new THREE.PlaneGeometry(1, 1, 6, 8), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + .5, x = p.getX(i) * Math.sin(Math.PI * (.12 + .8 * y)) ** .7 * 1.15;
    p.setXYZ(i, x, y, -.9 * x * x + .55 * y * y * (.3 + Math.abs(x) * 1.5));
    const k = .5 + .5 * y; col.push(k, k * .95, k * .95);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function leafGeo(wf, fold) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + .5, x = p.getX(i) * wf(y);
    p.setXYZ(i, x, y, Math.abs(x) * fold - .15 * y * y);
  }
  g.computeVertexNormals();
  return g;
}

export function createBouquet(canvas) {
  const small = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.add(new THREE.HemisphereLight(0xfff1e6, 0xd9b8a8, .5));
  const sun = new THREE.DirectionalLight(0xfff0e0, 2.2);
  sun.position.set(4, 8, 7); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -3, near: 1, far: 25 });
  sun.shadow.radius = 4; sun.shadow.bias = -.0006; scene.add(sun);
  const cam = new THREE.PerspectiveCamera(36, 1, .1, 80);

  const stems = [], leaves = [], flowers = [];
  const stemMat = std({ color: 0x4f7d3e, roughness: .6 });

  function stem(to, r = .035) {
    const a = new V3((R() - .5) * .25, -.9, (R() - .5) * .2);
    const c = new THREE.CatmullRomCurve3([a, new V3((R() - .5) * .1, .5, (R() - .5) * .1),
      new V3(to.x * .3, to.y * .4, to.z * .3), new V3(to.x * .68 + (R() - .5) * .3, to.y * .74 + .12, to.z * .7), to]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 36, r, 5), stemMat);
    m.castShadow = m.receiveShadow = true; root.add(m);
    const o = { m, c, d: .1 + stems.length * .07 }; stems.push(o); return o;
  }
  const up = new V3(0, 1, 0);
  function place(obj, to, c, face, roll = 0) {
    const d = c.getTangent(1).lerp(new V3(to.x * .2, .45, 1).normalize(), face).normalize();
    obj.quaternion.setFromUnitVectors(up, d).multiply(new THREE.Quaternion().setFromAxisAngle(up, roll));
    obj.position.copy(to); root.add(obj);
  }

  const pg = petalGeo();
  const pm = (c, s) => new THREE.MeshPhysicalMaterial({ color: c, vertexColors: true, roughness: .5, sheen: 1, sheenRoughness: .35, sheenColor: new THREE.Color(s), side: THREE.DoubleSide, envMapIntensity: .6 });
  const M = { red: pm(0x8f0f20, 0xff5a6a), peach: pm(0xf2a07f, 0xffd3b8), pink: pm(0xf3b4c0, 0xffe0e6) };
  const F = [[0, 2.5, .9, .6, 'red'], [-1.15, 2.9, .35, .5, 'red'], [1.2, 2.95, .3, .5, 'red'], [-.3, 3.6, .2, .45, 'red'],
    [1, 3.9, -.1, .42, 'red'], [-1.9, 2.1, .2, .42, 'red'], [1.95, 2.15, .15, .42, 'red'], [-.95, 1.85, .7, .38, 'red'],
    [.95, 1.8, .7, .36, 'red'], [-1.15, 3.95, .1, .4, 'peach'], [.45, 1.45, 1, .3, 'pink']];
  F.forEach(([x, y, z, sz, k], i) => {
    const to = new V3(x, y, z), st = stem(to), g = new THREE.Group(), n = k === 'red' ? 17 : 22, ps = [];
    for (let j = 0; j < n; j++) {
      const t = j / n, p = new THREE.Mesh(pg, M[k]);
      p.castShadow = true; p.rotation.order = 'YXZ';
      p.userData = { t, a: j * 2.4, s: sz * (.4 + .75 * t), c: .1 + .22 * t, o: .3 + 1.1 * t ** 1.2 };
      g.add(p); ps.push(p);
    }
    const calyx = new THREE.Mesh(new THREE.SphereGeometry(.16 * sz, 8, 6), stemMat); calyx.position.y = -.05 * sz; g.add(calyx);
    g.userData.p = ps; place(g, to, st.c, .65);
    flowers.push({ g, d: 2.4 + ((i + 10) % 11) * .28 }); 
  });

  const LG = { broad: leafGeo(y => Math.sin(Math.PI * y ** .8) ** .8 * .85, .5), round: leafGeo(y => Math.sin(Math.PI * y ** .9) * .95, .25), needle: leafGeo(y => Math.sin(Math.PI * y) * .1, .15) };
  const LM = { broad: std({ color: 0x2f6a3b, roughness: .45 }), round: std({ color: 0x94b98f, roughness: .5 }), needle: std({ color: 0x5d8c44, roughness: .5 }) };
  const kinds = ['broad', 'round', 'needle', 'round', 'broad', 'needle'], len = { broad: .95, round: .5, needle: 1.5 };
  for (let i = 0; i < 18; i++) {
    const k = kinds[i % 6], phi = lerp(-1.2, 1.2, i / 17), r = 2.7 + R() * .9;
    const to = new V3(Math.sin(phi) * r, .5 + Math.cos(phi) * r * .85, -1 + R() * .6);
    const st = stem(to, .022), m = new THREE.Mesh(LG[k], LM[k]);
    m.castShadow = m.receiveShadow = true; place(m, to, st.c, .2, R() * 6.28);
    leaves.push({ m, s: len[k] * (.85 + R() * .3), d: st.d + 1.6 });
  }

  const kraft = std({ roughness: .95, envMapIntensity: .35, map: tex(256, 256, (g, w, h) => {
    g.fillStyle = '#e2b896'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${R() < .5 ? '120,80,50' : '255,240,220'},${R() * .08})`; g.fillRect(R() * w, R() * h, R() * 14 + 1, 1); }
  }) });
  const paper = [0, 1, 2, 3, 4, 5, 6].map(j => {
    const g = new THREE.PlaneGeometry(1, 1, 8, 8), p = g.attributes.position, H = 5.4 + (j % 2) * .5;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + .5, x = p.getX(i) * (.4 + 2.8 * y);
      p.setXYZ(i, x, y * H, Math.sin(x * 3.5 + j * 2) * .12 * y + Math.sin(y * 9 + j) * .03);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, kraft); m.receiveShadow = true; m.rotation.order = 'YXZ';
    m.rotation.set(-.5 - Math.abs(j - 3) * .08, (j - 3) * .38, 0); m.position.set(0, .1, -.2); root.add(m); return m;
  });

  const gtex = tex(32, 32, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,175,90,.6)'; g.fillRect(0, 0, w, h / 2); g.fillRect(0, 0, w / 2, h); });
  const gm = (rx, ry) => { const t = gtex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return std({ map: t, roughness: .8 }); };
  const rib = new THREE.Group(); rib.position.set(0, .55, .05);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.36, .3, .4, 24, 1, true), gm(9, 2)); rib.add(band);
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(.55, .13, 6, 24), gm(15, 3));
    loop.scale.set(1, .75, .35); loop.position.set(s * .6, .05, .3); loop.rotation.z = s * .22; rib.add(loop);
    const tg = new THREE.PlaneGeometry(.42, 1.5, 1, 6), tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getY(i) * 2.5) * .07);
    const tail = new THREE.Mesh(tg, gm(2, 7)); tail.position.set(s * .3, -.85, .32); tail.rotation.z = -s * .2; rib.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.BoxGeometry(.3, .36, .26), gm(2, 2)); knot.position.z = .36; rib.add(knot);
  rib.traverse(o => { if (o.isMesh) o.castShadow = true; });
  root.add(rib);

  const fall = [...Array(14)].map((_, i) => {
    const m = new THREE.Mesh(pg, i % 3 ? M.red : M.pink); m.scale.setScalar(.2); scene.add(m);
    m.userData = { x: (R() - .5) * 6, z: R() * 2, v: .35 + R() * .3, o: R() * 8, p: R() * 6, r: .5 + R() };
    return m;
  });
  const glow = tex(32, 32, g => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  const N = 70, ppos = new Float32Array(N * 3), pseed = [...Array(N)].map(() => [(R() - .5) * 9, R() * 9, (R() - .5) * 3 - 1, .1 + R() * .15]);
  const geoP = new THREE.BufferGeometry(); geoP.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const pts = new THREE.Points(geoP, new THREE.PointsMaterial({ map: glow, size: .35, transparent: true, opacity: .6, depthWrite: false, color: 0xf4c7ae }));
  pts.frustumCulled = false; scene.add(pts);

  let D = 12, ty = 1.7;
  function resize() {
    const w = innerWidth, h = innerHeight, a = w / h;
    renderer.setSize(w, h, false); cam.aspect = a; cam.updateProjectionMatrix();
    D = Math.max(14, 10.8 / a); ty = a < .8 ? 1 : 1.9;
  }
  addEventListener('resize', resize); resize();

  function update(t) {
    stems.forEach(s => s.m.geometry.setDrawRange(0, Math.floor(seg(t, s.d, 1.8) * 36) * 30));
    leaves.forEach(l => { const e = seg(t, l.d, 1); l.m.visible = e > 0; l.m.scale.setScalar(Math.max(.001, l.s * e)); });
    flowers.forEach(f => {
      const e = seg(t, f.d, .9), b = seg(t, f.d + .7, 3);
      f.g.visible = e > 0; f.g.scale.setScalar(Math.max(.001, e));
      for (const p of f.g.userData.p) { 
        const u = p.userData, k = ease(b * 1.4 - (1 - u.t) * .4);
        p.rotation.set(lerp(u.c, u.o, k), u.a, 0); p.scale.setScalar(u.s * (.55 + .45 * k));
      }
    });
    paper.forEach((m, j) => { const e = seg(t, 5 + j * .25, 1.6); m.visible = e > 0; m.scale.y = Math.max(.001, e); });
    const re = seg(t, 7.4, 1.2); rib.visible = re > 0; rib.scale.setScalar(Math.max(.001, re));
    const sw = seg(t, 8, 2); 
    root.rotation.z = Math.sin(t * .9) * .02 * sw; root.rotation.y = Math.sin(t * .5) * .09 * sw;
    fall.forEach(m => { const u = m.userData, k = ((t - 7) * u.v + u.o) % 8; m.visible = t > 7;
      m.position.set(u.x + Math.sin(t * .8 + u.p) * .7, 6.2 - k, 1 + u.z); m.rotation.set(t * u.r, t * u.r * .7 + u.p, 0); });
    for (let i = 0; i < N; i++) { const s = pseed[i]; ppos.set([s[0] + Math.sin(t * .3 + i) * .3, ((s[1] + t * s[3]) % 9) - 2, s[2]], i * 3); }
    geoP.attributes.position.needsUpdate = true;
    cam.position.set(Math.sin(t * .13), ty + 1.3, D * (1.08 - .08 * seg(t, 0, 9)));
    cam.lookAt(0, ty, 0);
  }

  let t0 = 0, done = false, cb = () => {};
  update(0); renderer.render(scene, cam);
  return {
    play(onDone) {
      t0 = performance.now(); done = false; cb = onDone;
      renderer.setAnimationLoop(now => {
        const t = (now - t0) / 1000; update(t); renderer.render(scene, cam);
        if (!done && t > 9.4) { done = true; cb(); }
      });
    },
  };
}

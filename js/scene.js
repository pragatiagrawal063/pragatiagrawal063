/*
 * 3D layers, built with Three.js:
 *  - background: a field of gold dust and faint wireframe solids; scrolling flies the camera through it.
 *  - foreground: a gold armillary sphere (astronomical rings) that orbits the portrait in the hero.
 * If WebGL is unavailable the page still works; it just shows the static gradient background.
 */
import * as THREE from 'three';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSmall = window.innerWidth < 700;
const DPR = Math.min(window.devicePixelRatio || 1, 1.75);
const GOLD = new THREE.Color('#c9a96e');
const GOLD_LIGHT = new THREE.Color('#e8d3a3');
const IVORY = new THREE.Color('#efe8dc');

function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(DPR);
  r.setSize(window.innerWidth, window.innerHeight, false);
  r.setClearColor(0x000000, 0);
  return r;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,240,210,0.75)');
  grd.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let bgRenderer, fgRenderer;
try {
  bgRenderer = makeRenderer(document.getElementById('bg-canvas'));
  fgRenderer = makeRenderer(document.getElementById('fg-canvas'));
} catch (e) {
  console.warn('WebGL unavailable, 3D scene disabled.', e);
}

if (bgRenderer && fgRenderer) {
  const glow = glowTexture();
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', e => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  /* ================= Background: gold dust ================= */
  const bgScene = new THREE.Scene();
  bgScene.fog = new THREE.FogExp2(0x0a0f1a, 0.018);
  const bgCam = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
  bgCam.position.set(0, 0, 30);

  const COUNT = isSmall ? 900 : 2200;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const palette = [GOLD, GOLD_LIGHT, IVORY, new THREE.Color('#7d8fb3')];
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 90;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 60;
    pos[i * 3 + 2] = -90 + Math.random() * 115;
    const c = palette[Math.random() < 0.55 ? 0 : Math.random() < 0.5 ? 1 : Math.random() < 0.6 ? 2 : 3];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.32, map: glow, vertexColors: true, transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  bgScene.add(dust);

  // Faint wireframe solids drifting in the distance
  const wireMat = new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.09 });
  const solids = [
    { geo: new THREE.IcosahedronGeometry(11, 1), p: [-26, -9, -32] },
    { geo: new THREE.OctahedronGeometry(6, 0), p: [28, 13, -48] },
    { geo: new THREE.DodecahedronGeometry(7, 0), p: [20, -22, -78] },
  ].map(({ geo, p }) => {
    const m = new THREE.LineSegments(new THREE.EdgesGeometry(geo), wireMat);
    m.position.set(...p);
    bgScene.add(m);
    return m;
  });

  /* ================= Foreground: armillary sphere ================= */
  const fgScene = new THREE.Scene();
  const FOV = 30, CAM_Z = 10;
  const fgCam = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 100);
  fgCam.position.set(0, 0, CAM_Z);

  const anchor = new THREE.Group();   // sits on the portrait, scaled so 1 unit = portrait radius
  fgScene.add(anchor);

  // Invisible disc covering the portrait: hides the parts of the rings that cross the photo.
  const occluder = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 64),
    new THREE.MeshBasicMaterial({ colorWrite: false })
  );
  occluder.renderOrder = -1;
  anchor.add(occluder);

  const rig = new THREE.Group();
  anchor.add(rig);

  const ringMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.9 });
  const ringMatSoft = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.6 });
  const beadMat = new THREE.SpriteMaterial({ map: glow, color: GOLD_LIGHT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });

  function makeRing(radius, tube, tilt, beads, mat, ticks = 0) {
    const pivot = new THREE.Group();
    pivot.rotation.set(tilt[0], tilt[1], tilt[2]);
    const spin = new THREE.Group();
    pivot.add(spin);
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 220), mat));

    for (let i = 0; i < beads; i++) {
      const a = (i / beads) * Math.PI * 2;
      const s = new THREE.Sprite(beadMat);
      s.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      s.scale.setScalar(i === 0 ? 0.26 : 0.15);
      spin.add(s);
    }

    if (ticks) {
      const pts = [];
      for (let i = 0; i < ticks; i++) {
        const a = (i / ticks) * Math.PI * 2;
        const long = i % 6 === 0 ? 0.07 : 0.035;
        pts.push(Math.cos(a) * radius, Math.sin(a) * radius, 0,
                 Math.cos(a) * (radius + long), Math.sin(a) * (radius + long), 0);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      spin.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.6 })));
    }
    rig.add(pivot);
    return spin;
  }

  const rings = [
    { spin: makeRing(1.2, 0.009, [Math.PI / 2 - 0.42, 0, 0.18], 3, ringMat, 120), speed: 0.12 },
    { spin: makeRing(1.38, 0.007, [0.1, Math.PI / 2 - 0.5, -0.35], 2, ringMat), speed: -0.09 },
    { spin: makeRing(1.56, 0.005, [Math.PI / 2 + 0.55, 0.35, 0], 4, ringMatSoft), speed: 0.06 },
  ];

  // Outer dotted orbit
  const dotPts = [];
  const DOTS = 180;
  for (let i = 0; i < DOTS; i++) {
    const a = (i / DOTS) * Math.PI * 2;
    dotPts.push(Math.cos(a) * 1.72, Math.sin(a) * 1.72, 0);
  }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPts, 3));
  const dotRing = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: GOLD_LIGHT, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.75 }));
  dotRing.rotation.set(1.25, -0.2, 0);
  rig.add(dotRing);

  // Axis pole through the sphere
  const axisGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1.9, 0), new THREE.Vector3(0, 1.9, 0)]);
  const axis = new THREE.Line(axisGeo, new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.35 }));
  axis.rotation.z = 0.41; // Earth's axial tilt, ~23.5°
  rig.add(axis);

  /* ================= Layout ================= */
  const portrait = document.getElementById('portrait');
  const hero = document.querySelector('.hero');
  let heroVisible = true;
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }, { threshold: 0 }).observe(hero);

  function placeAnchor() {
    const r = portrait.getBoundingClientRect();
    const h = window.innerHeight;
    const worldPerPx = (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z) / h;
    anchor.position.set(
      (r.left + r.width / 2 - window.innerWidth / 2) * worldPerPx,
      -(r.top + r.height / 2 - h / 2) * worldPerPx,
      0
    );
    const sc = (r.width / 2) * worldPerPx;
    anchor.scale.setScalar(sc);
    // Put the occluder in front of every ring, and shrink/shift it so on screen it still
    // exactly covers the portrait: the rings then always pass behind the photo.
    const zW = 2.2 * sc;
    const k = (CAM_Z - zW) / CAM_Z;
    occluder.position.set(anchor.position.x * (k - 1) / sc, anchor.position.y * (k - 1) / sc, 2.2);
    occluder.scale.setScalar(k * 1.04);
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    [bgRenderer, fgRenderer].forEach(r => r.setSize(w, h, false));
    bgCam.aspect = fgCam.aspect = w / h;
    bgCam.updateProjectionMatrix();
    fgCam.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  /* ================= Animate ================= */
  const clock = new THREE.Clock();
  let intro = 0, loadedAt = 0;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = reduceMotion ? 0 : clock.elapsedTime;
    const loaded = document.documentElement.classList.contains('loaded');
    if (loaded && !loadedAt) loadedAt = performance.now();
    if (loadedAt) intro = Math.min(1, (performance.now() - loadedAt) / 1500);
    const ease = 1 - Math.pow(1 - intro, 3);

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;

    // Background: drift + scroll flight + mouse parallax
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const sp = reduceMotion ? 0 : window.scrollY / max;
    bgCam.position.x = mouse.x * 2.2;
    bgCam.position.y = -mouse.y * 1.4 - sp * 6;
    bgCam.position.z = 30 - sp * 55;
    bgCam.lookAt(mouse.x * 0.5, -sp * 6, bgCam.position.z - 30);
    dust.rotation.y = t * 0.012;
    dust.rotation.x = Math.sin(t * 0.05) * 0.04;
    solids.forEach((s, i) => { s.rotation.x = t * (0.03 + i * 0.01); s.rotation.y = t * (0.05 - i * 0.012); });
    bgRenderer.render(bgScene, bgCam);

    // Foreground armillary
    if (heroVisible) {
      placeAnchor();
      rig.scale.setScalar(0.6 + 0.4 * ease);
      rig.rotation.y = t * 0.18 + mouse.x * 0.45 + (1 - ease) * 1.5;
      rig.rotation.x = 0.12 + mouse.y * 0.3;
      rings.forEach(r => { r.spin.rotation.z = t * r.speed * 3; });
      dotRing.rotation.z = -t * 0.05;
      ringMat.opacity = 0.9 * ease;
      ringMatSoft.opacity = 0.6 * ease;
      beadMat.opacity = ease;
      fgRenderer.render(fgScene, fgCam);
    } else {
      fgRenderer.clear();
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

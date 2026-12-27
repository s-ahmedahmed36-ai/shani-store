// SHANI — hero stage. Real WebGL geometry (no fake model of the garment):
// the محارب sword mark, built as geometry, lit gold on the black stage from the ad.
// If the device or connection can't carry it, we keep the still photograph. Never hang the page.

// Always try the stage first. We only fall back to the photograph if WebGL genuinely
// fails to initialise, not because the connection looks slow.
const CAPABLE = () => {
  try {
    const cv = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (cv.getContext('webgl2') || cv.getContext('webgl')));
  } catch { return false; }
};

function bladeShape(){
  // outline of the blade in the XY plane, tip up
  const s = 1;
  const pts = [];
  // right edge from base to tip
  pts.push([0.11*s, -0.95*s], [0.085*s, 0.55*s], [0.055*s, 0.86*s], [0.0, 1.06*s]);
  // left edge back down
  pts.push([-0.055*s, 0.86*s], [-0.085*s, 0.55*s], [-0.11*s, -0.95*s]);
  return pts;
}

export async function mount(host, opts = {}){
  if (!host || !CAPABLE()) return null;
  let THREE;
  try { THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'); }
  catch { return null; }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { host.classList.remove('is-live'); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearAlpha(0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'stage-canvas';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  cam.position.set(0, 0, 6.4);

  // ---- gold materials ----
  const gold = new THREE.MeshStandardMaterial({ color: 0xC8A13A, metalness: 1.0, roughness: 0.26 });
  const goldDark = new THREE.MeshStandardMaterial({ color: 0x8A6C22, metalness: 1.0, roughness: 0.42 });
  const goldBright = new THREE.MeshStandardMaterial({ color: 0xE8CE7A, metalness: 1.0, roughness: 0.16 });

  // ---- lights: warm key, cool rim, soft fill ----
  scene.add(new THREE.HemisphereLight(0xffffff, 0x120f08, 0.55));
  const key = new THREE.DirectionalLight(0xfff1cf, 2.6); key.position.set(3.2, 4.2, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.5); rim.position.set(-4, 1.4, -3.4); scene.add(rim);
  const fill = new THREE.PointLight(0xC8A13A, 8, 12); fill.position.set(-1.6, -2.2, 2.6); scene.add(fill);

  const sword = new THREE.Group();

  // blade (extruded, thin, with bevel for a real edge highlight)
  const shape = new THREE.Shape();
  const pts = bladeShape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.016, bevelSegments: 2 });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, gold);
  blade.position.y = 0.30;
  sword.add(blade);

  // fuller: a thin bright inlay down the blade
  const fullerGeo = new THREE.BoxGeometry(0.028, 1.34, 0.012);
  const fuller = new THREE.Mesh(fullerGeo, goldBright);
  fuller.position.set(0, 0.36, 0.048);
  sword.add(fuller);

  // crossguard
  const guardGeo = new THREE.BoxGeometry(1.02, 0.085, 0.13);
  const guard = new THREE.Mesh(guardGeo, gold);
  guard.position.y = -0.60;
  sword.add(guard);
  // guard tips
  [-0.52, 0.52].forEach(x => {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 14), goldBright);
    t.position.set(x, -0.60, 0);
    sword.add(t);
  });

  // grip
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.62, 20), goldDark);
  grip.position.y = -0.96;
  sword.add(grip);
  // grip rings
  for (let i = 0; i < 4; i++){
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.011, 8, 20), gold);
    r.rotation.x = Math.PI / 2;
    r.position.y = -0.72 - i * 0.15;
    sword.add(r);
  }
  // pommel
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 16), gold);
  pommel.position.y = -1.31;
  sword.add(pommel);

  sword.rotation.z = 0.14;
  scene.add(sword);

  // ---- sizing ----
  function resize(){
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    // frame the whole object with air around it: about 60% of the height, never wider than the frame
    const vh = 2 * Math.tan((cam.fov * Math.PI / 180) / 2) * cam.position.z;
    const vw = vh * cam.aspect;
    const s = Math.min((0.60 * vh) / 2.45, (0.70 * vw) / 1.15);
    sword.scale.setScalar(Math.max(0.35, s));
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(host);

  // ---- motion ----
  let raf = 0, visible = true, px = 0, py = 0, tx = 0, ty = 0;
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !raf) loop(); }, { threshold: 0.05 });
  io.observe(host);
  host.addEventListener('pointermove', e => {
    const r = host.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 0.5;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 0.32;
  });
  host.addEventListener('pointerleave', () => { tx = 0; ty = 0; });

  const t0 = performance.now();
  function loop(){
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    const t = (performance.now() - t0) / 1000;
    // scroll drives the object through space, pointer nudges it
    const sy = window.scrollY || 0;
    const travel = Math.min(1, sy / 900);
    if (!reduce){
      sword.rotation.y = Math.sin(t * 0.34) * 0.72 + 0.1 + travel * 0.9;
      sword.rotation.z = 0.14 - travel * 0.22;
    }
    px += (tx - px) * 0.06; py += (ty - py) * 0.06;
    sword.rotation.x = -0.06 + py - travel * 0.12;
    sword.position.x = px * 0.22;
    sword.position.y = travel * 0.42;
    renderer.render(scene, cam);
  }
  loop();
  host.classList.add('is-live');

  return {
    dispose(){ cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); renderer.dispose(); host.classList.remove('is-live'); }
  };
}

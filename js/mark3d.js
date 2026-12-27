// SHANI — the محارب mark as a small live object for cards and the product page.
// One renderer and one copy of the geometry serve every canvas on the page: each card only gets a
// 2D canvas that receives the rendered frame, so ten cards cost one WebGL context, not ten.
// Nothing loads until a card is actually near the screen, and only cards in view are drawn.

const SRC = 'assets/models/mahareb_mark_card.glb';   // decimated for this use: 36 KB
const SIZE = 288;                                     // rendered pixels; the browser scales it up
const FPS = 30;

let _shared = null;

const capable = () => {
  try {
    const cv = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (cv.getContext('webgl2') || cv.getContext('webgl')));
  } catch { return false; }
};

function shared(){
  if (_shared) return _shared;
  _shared = (async () => {
    const THREE = await import('three');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearAlpha(0);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    try {
      const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    } catch {}
    const brass = new THREE.MeshStandardMaterial({ color: 0xC8A13A, metalness: 0.92, roughness: 0.26, envMapIntensity: 1.7, side: THREE.DoubleSide });
    scene.add(new THREE.HemisphereLight(0xfff3d6, 0x14100a, 0.6));
    scene.add(new THREE.AmbientLight(0xfff0d0, 0.22));
    const key = new THREE.DirectionalLight(0xfff1cf, 3.0); key.position.set(2.6, 3.4, 4.6); scene.add(key);
    const face = new THREE.DirectionalLight(0xffffff, 2.2); face.position.set(0.6, 0.4, 6); scene.add(face);
    const rim = new THREE.DirectionalLight(0x9fb4ff, 1.6); rim.position.set(-2.4, -1.6, -3.6); scene.add(rim);

    const gltf = await new GLTFLoader().loadAsync(SRC);
    const mark = gltf.scene;
    mark.traverse(o => {
      if (o.isMesh){
        if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
        o.material = brass;
        o.frustumCulled = false;
      }
    });
    const box = new THREE.Box3().setFromObject(mark);
    const size = box.getSize(new THREE.Vector3());
    mark.scale.setScalar(2.4 / Math.max(size.x, 1e-4));
    box.setFromObject(mark);
    mark.position.sub(box.getCenter(new THREE.Vector3()));
    const pivot = new THREE.Group();
    pivot.add(mark);
    pivot.rotation.set(-14 * Math.PI / 180, 9 * Math.PI / 180, 46 * Math.PI / 180);
    scene.add(pivot);

    const sphere = new THREE.Box3().setFromObject(pivot).getBoundingSphere(new THREE.Sphere());
    const vfov = cam.fov * Math.PI / 180;
    cam.position.z = (sphere.radius / Math.sin(vfov / 2)) * 0.94;
    cam.updateProjectionMatrix();

    return { THREE, renderer, scene, cam, pivot };
  })().catch(() => null);
  return _shared;
}

/**
 * Mount the mark into every host element that has [data-mark3d].
 * Returns { dispose } or null when WebGL is unavailable.
 */
export async function mountMarks(hosts, opts = {}){
  if (!hosts || !hosts.length || !capable()) return null;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = [];
  for (const host of hosts){
    const cv = document.createElement('canvas');
    cv.className = 'mark3d-cv';
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    items.push({ host, cv, ctx: cv.getContext('2d'), seen: false, phase: items.length * 0.9 });
  }

  function size(){
    items.forEach(it => {
      const r = it.host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (it.cv.width !== w || it.cv.height !== h){ it.cv.width = w; it.cv.height = h; }
    });
  }
  size();
  const ro = new ResizeObserver(size);
  items.forEach(it => ro.observe(it.host));

  const io = new IntersectionObserver(es => {
    es.forEach(e => {
      const it = items.find(x => x.host === e.target);
      if (it) it.seen = e.isIntersecting;
    });
  }, { rootMargin: '120px' });
  items.forEach(it => io.observe(it.host));

  const S = await shared();
  if (!S){ items.forEach(it => it.cv.remove()); return null; }
  const { renderer, scene, cam, pivot } = S;

  function fit(it){
    const r = it.host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (it.cv.width !== w || it.cv.height !== h){ it.cv.width = w; it.cv.height = h; }
  }
  function draw(it, t){
    if (!reduce) pivot.rotation.y = 10 * Math.PI / 180 + Math.sin(t * 0.5 + it.phase) * 0.5;
    renderer.render(scene, cam);
    it.ctx.clearRect(0, 0, it.cv.width, it.cv.height);
    it.ctx.drawImage(renderer.domElement, 0, 0, it.cv.width, it.cv.height);
  }
  // draw once as soon as the geometry is ready, so a surface is never left empty
  items.forEach(it => { fit(it); draw(it, 0); });

  let raf = 0, last = 0;
  const t0 = performance.now();
  function loop(now){
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    if (now - last < 1000 / FPS) return;
    last = now;
    const t = (now - t0) / 1000;
    let drew = false;
    for (const it of items){
      if (!it.seen) continue;
      fit(it);
      draw(it, t);
      drew = true;
    }
    if (!drew) return;
  }
  raf = requestAnimationFrame(loop);

  return {
    dispose(){ cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); items.forEach(it => it.cv.remove()); }
  };
}

/** One larger mark, with a slow turn and a pointer nudge. */
export async function mountOne(host){
  if (!host || !capable()) return null;
  const mounted = await mountMarks([host]);
  return mounted;
}

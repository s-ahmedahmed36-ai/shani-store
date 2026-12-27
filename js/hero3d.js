// SHANI — hero stage. The محارب mark itself, as one extruded solid (assets/models/mahareb_mark.glb),
// lit brass on the black stage from the ad. No garment model is invented: the mark is the object.
// If WebGL or the file fails, the photograph stays. The page never hangs.

const CAPABLE = () => {
  try {
    const cv = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (cv.getContext('webgl2') || cv.getContext('webgl')));
  } catch { return false; }
};

export async function mount(host, opts = {}){
  if (!host || !CAPABLE()) return null;
  let THREE, GLTFLoader;
  try {
    THREE = await import('three');
    ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'));
  } catch { return null; }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearAlpha(0);
  renderer.domElement.className = 'stage-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  cam.position.set(0, 0, 7);

  // metal needs something to reflect: a soft studio environment is what makes brass read as brass
  try {
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  } catch {}

  // brass, with a bright rim so the edges catch the light like struck metal
  const brass = new THREE.MeshStandardMaterial({ color: 0xC8A13A, metalness: 0.92, roughness: 0.26, envMapIntensity: 1.7, side: THREE.DoubleSide });
  scene.add(new THREE.HemisphereLight(0xfff3d6, 0x14100a, 0.6));
  scene.add(new THREE.AmbientLight(0xfff0d0, 0.22));
  const face = new THREE.DirectionalLight(0xffffff, 2.6); face.position.set(0.6, 0.4, 6); scene.add(face);
  const key = new THREE.DirectionalLight(0xfff1cf, 3.0); key.position.set(2.6, 3.4, 4.6); scene.add(key);
  const strip = new THREE.DirectionalLight(0xffffff, 2.2); strip.position.set(-3.4, 0.8, 2.2); scene.add(strip);
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.8); rim.position.set(-2.4, -1.6, -3.6); scene.add(rim);

  let mark = null;
  try {
    const gltf = await new GLTFLoader().loadAsync(opts.url || 'assets/models/mahareb_mark.glb');
    mark = gltf.scene;
  } catch { renderer.dispose(); host.classList.remove('is-live'); return null; }

  mark.traverse(o => {
    if (o.isMesh){
      // the file carries positions only, so the metal has no normals to light until we compute them
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      o.material = brass;
      o.frustumCulled = false;
    }
  });

  // normalise: centre on the origin, 2.4 units wide
  const box = new THREE.Box3().setFromObject(mark);
  const size = box.getSize(new THREE.Vector3());
  const s = 2.4 / Math.max(size.x, 1e-4);
  mark.scale.setScalar(s);
  box.setFromObject(mark);
  mark.position.sub(box.getCenter(new THREE.Vector3()));

  const pivot = new THREE.Group();
  pivot.add(mark);
  // the ad's pose: 56° about Z, 12° about Y, -18° about X
  pivot.rotation.set(-18 * Math.PI / 180, 12 * Math.PI / 180, 56 * Math.PI / 180);
  scene.add(pivot);

  const sphere = new THREE.Box3().setFromObject(pivot).getBoundingSphere(new THREE.Sphere());

  function resize(){
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    // frame the whole mark with air: fit both axes
    const vfov = cam.fov * Math.PI / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect);
    const z = Math.max(sphere.radius / Math.sin(vfov / 2), sphere.radius / Math.sin(hfov / 2)) * 0.92;
    cam.position.z = z;
    cam.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(host);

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
    const travel = Math.min(1, (window.scrollY || 0) / 900);
    if (!reduce){
      pivot.rotation.y = 12 * Math.PI / 180 + Math.sin(t * 0.32) * 0.55 + travel * 0.7;
      pivot.rotation.z = 56 * Math.PI / 180 - travel * 0.18;
    }
    px += (tx - px) * 0.06; py += (ty - py) * 0.06;
    pivot.rotation.x = -18 * Math.PI / 180 + py - travel * 0.1;
    pivot.position.x = px * 0.2;
    pivot.position.y = travel * 0.3;
    renderer.render(scene, cam);
  }
  loop();
  host.classList.add('is-live');

  return {
    dispose(){ cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); renderer.dispose(); host.classList.remove('is-live'); }
  };
}

// SHANI — the single data module. Every page talks to the backend through this file only,
// so moving to another backend later means rewriting this one module.
import { priceFor, freeShipping, byId, UNIT } from './data.js?v=20261227x2';
import { FIREBASE_CONFIG } from './firebase-config.js?v=20261227x2';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.5';
let _app = null, _auth = null, _db = null, _api = null;

export const configured = () => Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);

async function sdk(){
  if (_api) return _api;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`)
  ]);
  _api = { appMod, authMod, fsMod };
  return _api;
}
async function ready(){
  if (!configured()) throw new Error('backend_not_configured');
  if (_app) return { auth: _auth, db: _db, ..._api };
  const { appMod, authMod, fsMod } = await sdk();
  _app = appMod.initializeApp(FIREBASE_CONFIG);
  _auth = authMod.getAuth(_app);
  _db = fsMod.getFirestore(_app);
  return { auth: _auth, db: _db, ..._api };
}

/* ---------- auth ---------- */
export async function signUp(email, password, name){
  const { auth, authMod } = await ready();
  const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
  if (name) { try { await authMod.updateProfile(cred.user, { displayName: name }); } catch {} }
  return cred.user;
}
export async function signIn(email, password){
  const { auth, authMod } = await ready();
  const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}
export async function signOutUser(){
  const { auth, authMod } = await ready();
  await authMod.signOut(auth);
}
export async function currentUser(){
  if (!configured()) return null;
  const { auth } = await ready();
  return new Promise((resolve) => {
    const un = onAuthStateChangedOnce(auth, (u) => { un(); resolve(u); });
  });
}
function onAuthStateChangedOnce(auth, cb){
  // small helper so we do not depend on the callback module shape
  let done = false;
  const un = _api.authMod.onAuthStateChanged(auth, (u) => { if (!done) { done = true; cb(u); } });
  return un;
}
export async function isAdmin(){
  const u = await currentUser();
  if (!u) return false;
  const { db, fsMod } = await ready();
  const snap = await fsMod.getDoc(fsMod.doc(db, 'admins', u.uid));
  return snap.exists();
}

/* ---------- order reference ---------- */
function orderRef(){
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = new Uint8Array(5); crypto.getRandomValues(b);
  const tail = Array.from(b).map(x => A[x % A.length]).join('');
  const d = new Date();
  const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth()+1).padStart(2,'0') + String(d.getDate()).padStart(2,'0');
  return `SH-${ymd}-${tail}`;
}

/* ---------- orders ---------- */
export async function placeOrder({ customer, items, paymentMethod, lang }){
  const { db, fsMod } = await ready();
  const u = await currentUser();
  const clean = items.filter(i => byId(i.id)).map(i => {
    const p = byId(i.id);
    return { id: p.id, title_ar: p.ar, title_en: p.en, size: i.size, qty: Math.max(1, Math.min(30, i.qty|0)) };
  });
  if (!clean.length) throw new Error('empty_order');
  const n = clean.reduce((a,i) => a + i.qty, 0);
  const lines = clean.map(i => ({ ...i, line_total: UNIT * i.qty }));
  const total = priceFor(n);
  const ref = orderRef();
  const doc = {
    ref,
    created_at: fsMod.serverTimestamp(),
    user_id: u ? u.uid : null,
    customer: {
      name: String(customer.name || '').slice(0,120),
      phone: String(customer.phone || '').slice(0,20),
      email: String(customer.email || '').slice(0,160),
      city: String(customer.city || '').slice(0,80),
      address: String(customer.address || '').slice(0,400),
      notes: String(customer.notes || '').slice(0,400)
    },
    items: lines,
    subtotal: lines.reduce((a,i) => a + i.line_total, 0),
    shipping: freeShipping(n) ? 0 : null,
    total,
    payment_method: paymentMethod || 'none',
    status: 'new',
    lang: lang === 'en' ? 'en' : 'ar'
  };
  await fsMod.setDoc(fsMod.doc(db, 'orders', ref), doc);
  return { ref, total };
}

export async function getOrder(ref){
  const { db, fsMod } = await ready();
  const snap = await fsMod.getDoc(fsMod.doc(db, 'orders', String(ref).toUpperCase()));
  if (!snap.exists()) return null;
  const o = snap.data();
  const settings = await getSettings();
  return { order: { ...o, created_at: o.created_at && o.created_at.toDate ? o.created_at.toDate().toISOString() : null }, items: o.items || [], settings };
}
export async function trackOrder(ref, phone){
  const r = await getOrder(ref);
  if (!r) return null;
  const clean = String(phone || '').replace(/[^0-9]/g, '');
  if (String(r.order.customer.phone || '').replace(/[^0-9]/g, '') !== clean) return null;
  return r;
}
export async function myOrders(){
  const { db, fsMod } = await ready();
  const u = await currentUser();
  if (!u) return [];
  const q = fsMod.query(fsMod.collection(db, 'orders'), fsMod.where('user_id','==',u.uid), fsMod.orderBy('created_at','desc'), fsMod.limit(50));
  const snap = await fsMod.getDocs(q);
  return snap.docs.map(d => ({ ...d.data(), created_at: d.data().created_at?.toDate?.().toISOString() || null }));
}
export async function adminOrders(limit = 200){
  const { db, fsMod } = await ready();
  const q = fsMod.query(fsMod.collection(db, 'orders'), fsMod.orderBy('created_at','desc'), fsMod.limit(limit));
  const snap = await fsMod.getDocs(q);
  return snap.docs.map(d => ({ ...d.data(), created_at: d.data().created_at?.toDate?.().toISOString() || null }));
}
export async function updateOrderStatus(ref, status){
  const { db, fsMod } = await ready();
  await fsMod.updateDoc(fsMod.doc(db, 'orders', ref), { status });
}

/* ---------- settings ---------- */
const DEFAULT_SETTINGS = { instapay:'', vodafone:'', fawry:'', phone:'01110961213', note_ar:'', note_en:'' };
export async function getSettings(){
  try {
    const { db, fsMod } = await ready();
    const snap = await fsMod.getDoc(fsMod.doc(db, 'settings', 'app'));
    return { ...DEFAULT_SETTINGS, ...(snap.exists() ? snap.data() : {}) };
  } catch { return { ...DEFAULT_SETTINGS }; }
}
export async function saveSettings(obj){
  const { db, fsMod } = await ready();
  await fsMod.setDoc(fsMod.doc(db, 'settings', 'app'), { ...DEFAULT_SETTINGS, ...obj }, { merge: true });
}

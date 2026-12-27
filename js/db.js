// SHANI — the single data module. Every page talks to the store through this file only.
// The backend is the `shani` schema of the Supabase project: every call is a database function,
// so no table is reachable from the browser and the database decides what each caller may see.
import { byId, UNIT } from './data.js?v=20261227xj';
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SCHEMA, PHONE_DISPLAY } from './config.js?v=20261227xj';

const LS_TOKEN = 'shani.token';
export const configured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const hasBackend = configured;

let _token = null;
try { _token = localStorage.getItem(LS_TOKEN) || null; } catch {}

function setToken(t){
  _token = t || null;
  try { t ? localStorage.setItem(LS_TOKEN, t) : localStorage.removeItem(LS_TOKEN); } catch {}
}
export const token = () => _token;

async function rpc(fn, args = {}){
  if (!configured()) throw new Error('backend_not_configured');
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      'Accept-Profile': SUPABASE_SCHEMA,
      'Content-Profile': SUPABASE_SCHEMA
    },
    body: JSON.stringify(args)
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok){
    const msg = (data && (data.message || data.details || data.hint)) || ('http_' + res.status);
    throw new Error(msg);
  }
  return data;
}

/* ---------- accounts ---------- */
export async function signUp(email, password, name, phone){
  const out = await rpc('signup', { p_email: email, p_password: password, p_name: name || '', p_phone: phone || '' });
  setToken(out && out.token);
  return out && out.profile;
}
export async function signIn(email, password){
  const out = await rpc('signin', { p_email: email, p_password: password });
  setToken(out && out.token);
  return out && out.profile;
}
export async function signOutUser(){
  const t = _token;
  setToken(null);
  if (t && configured()) { try { await rpc('signout', { p_token: t }); } catch {} }
}
export async function currentUser(){
  if (!_token || !configured()) return null;
  try {
    const me = await rpc('me', { p_token: _token });
    if (!me) setToken(null);
    return me;
  } catch { return null; }
}
export async function isAdmin(){
  const u = await currentUser();
  return Boolean(u && u.admin);
}
export const changePassword = (oldPw, newPw) =>
  rpc('change_password', { p_token: _token, p_old: oldPw, p_new: newPw });

/* ---------- orders ---------- */
// The database returns flat rows; the pages expect a nested customer and titled items.
const norm = (o) => ({
  ...o,
  customer: { name: o.customer_name, phone: o.phone, city: o.city, address: o.address, notes: o.notes },
  payment_method: o.method,
  items: (o.items || []).map(i => {
    const p = byId(i.colour);
    return { id: i.colour, ar: p ? p.ar : i.colour, en: p ? p.en : i.colour, size: i.size, qty: i.qty, line_total: UNIT * i.qty };
  })
});

export async function placeOrder({ customer, items, paymentMethod }){
  const clean = (items || []).filter(i => byId(i.id))
    .map(i => ({ colour: i.id, size: i.size, qty: Math.max(1, Math.min(30, i.qty | 0)) }));
  if (!clean.length) throw new Error('empty_order');
  return rpc('place_order', {
    p_token: _token,
    p_name: customer.name || '',
    p_phone: String(customer.phone || '').replace(/[^0-9]/g, ''),
    p_city: customer.city || '',
    p_address: customer.address || '',
    p_notes: customer.notes || '',
    p_items: clean,
    p_method: paymentMethod || 'cod'
  });
}
export async function trackOrder(ref, phone){
  const o = await rpc('track', { p_ref: ref, p_phone: String(phone || '').replace(/[^0-9]/g, '') });
  return o ? norm(o) : null;
}
export async function myOrders(){
  if (!_token) return [];
  const rows = await rpc('my_orders', { p_token: _token });
  return (rows || []).map(norm);
}
export async function adminOrders(){
  const rows = await rpc('admin_orders', { p_token: _token });
  return (rows || []).map(norm);
}
export async function adminCustomers(){
  const rows = await rpc('admin_customers', { p_token: _token });
  return Array.isArray(rows) ? rows : [];
}
export async function updateOrderStatus(ref, status){
  const o = await rpc('admin_set_status', { p_token: _token, p_ref: ref, p_status: status });
  return o ? norm(o) : null;
}
export const setStock = (colour, size, qty) =>
  rpc('admin_set_stock', { p_token: _token, p_colour: colour, p_size: size, p_qty: qty });

/* ---------- stock ---------- */
let _stock = null, _stockAt = 0;
export async function stockMap(force){
  if (!configured()) return null;
  if (_stock && !force && Date.now() - _stockAt < 60000) return _stock;
  try {
    const rows = await rpc('stock_all', {});
    const m = {};
    (rows || []).forEach(r => { m[r.colour + '|' + r.size] = r.qty; });
    _stock = m; _stockAt = Date.now();
    return m;
  } catch { return _stock; }
}
export const leftIn = (m, id, size) => (m && (id + '|' + size) in m) ? m[id + '|' + size] : null;

/* ---------- settings ---------- */
export const getSettings = async () => ({ phone: PHONE_DISPLAY });

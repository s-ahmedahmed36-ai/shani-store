// SHANI — the order that reaches the seller without a database.
// The reference is generated here, the order is kept on the device, and the whole
// thing travels to WhatsApp in one tap. A backend record can be added behind this later.
import { byId, priceFor, freeShipping, cartTotals, getCart, lang } from './core.js?v=20261227xi';
import { PHONE_DISPLAY } from './config.js?v=20261227xi';

const LS_ORDERS = 'shani.orders', LS_ORDER = r => 'shani.order.' + r;
const WA_NUMBER = '201110961213';   // same line as PHONE_DISPLAY, international form

export function newRef(){
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = new Uint8Array(5);
  (crypto.getRandomValues ? crypto.getRandomValues(b) : b.fill(7));
  const tail = Array.from(b).map(x => A[x % A.length]).join('');
  const d = new Date();
  const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth()+1).padStart(2,'0') + String(d.getDate()).padStart(2,'0');
  return `SH-${ymd}-${tail}`;
}

export function buildOrder(customer, method, items){
  const lines = (items || getCart()).map(l => {
    const p = byId(l.id);
    if (!p) return null;
    const qty = Math.max(1, Math.min(30, l.qty | 0));
    return { id: p.id, ar: p.ar, en: p.en, colourAr: p.colourAr, colourEn: p.colourEn, size: l.size, qty, line_total: 650 * qty };
  }).filter(Boolean);
  const n = lines.reduce((a, i) => a + i.qty, 0);
  return {
    ref: newRef(),
    created_at: new Date().toISOString(),
    customer, items: lines, qty: n,
    subtotal: lines.reduce((a, i) => a + i.line_total, 0),
    shipping: freeShipping(n) ? 0 : null,
    total: priceFor(n),
    payment_method: method || 'cod',
    status: 'new'
  };
}

export function saveLocal(o){
  try {
    localStorage.setItem(LS_ORDER(o.ref), JSON.stringify(o));
    const idx = JSON.parse(localStorage.getItem(LS_ORDERS) || '[]');
    idx.unshift(o.ref);
    localStorage.setItem(LS_ORDERS, JSON.stringify(idx.slice(0, 30)));
  } catch {}
}
export function readLocal(ref){
  try { return JSON.parse(localStorage.getItem(LS_ORDER(String(ref).toUpperCase())) || 'null'); }
  catch { return null; }
}

export function payLabel(m){
  return ({
    cod: lang === 'ar' ? 'الدفع عند الاستلام' : 'Cash on delivery',
    vodafone: lang === 'ar' ? 'فودافون كاش على ' + PHONE_DISPLAY : 'Vodafone Cash to ' + PHONE_DISPLAY,
    instapay: 'InstaPay',
    fawry: 'Fawry',
    none: lang === 'ar' ? 'التنسيق على الواتساب' : 'Arrange on WhatsApp'
  })[m] || m;
}

export function summaryLines(o){
  const ar = lang === 'ar';
  const c = o.customer || {};
  const out = [];
  out.push(ar ? 'طلب جديد من SHANI' : 'New SHANI order');
  out.push((ar ? 'المرجع: ' : 'Reference: ') + o.ref);
  out.push('');
  (o.items || []).forEach(i => {
    const nm = ar ? i.ar : i.en, col = ar ? i.colourAr : i.colourEn;
    const label = nm.includes(col) ? nm : `${nm} — ${col}`;   // do not say the colour twice
    out.push(`• ${label} · ${i.size} × ${i.qty} = ${i.line_total} ${ar ? 'ج.م' : 'EGP'}`);
  });
  out.push('');
  out.push((ar ? 'الإجمالي: ' : 'Total: ') + o.total + ' ' + (ar ? 'ج.م' : 'EGP'));
  out.push((ar ? 'الدفع: ' : 'Payment: ') + payLabel(o.payment_method));
  out.push('');
  out.push((ar ? 'الاسم: ' : 'Name: ') + (c.name || ''));
  out.push((ar ? 'الموبايل: ' : 'Phone: ') + (c.phone || ''));
  out.push((ar ? 'المدينة: ' : 'City: ') + (c.city || ''));
  out.push((ar ? 'العنوان: ' : 'Address: ') + (c.address || ''));
  if (c.notes) out.push((ar ? 'ملاحظات: ' : 'Notes: ') + c.notes);
  return out.join('\n');
}
export function waHref(o){ return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(summaryLines(o))}`; }

import { DICT } from './i18n.js?v=20261227x4';
import { PRODUCTS, byId, priceFor, freeShipping, UNIT, WAS, CURRENCY_AR, CURRENCY_EN, SIZES } from './data.js?v=20261227x4';
import { SUPABASE_URL, SUPABASE_ANON_KEY, PHONE_DISPLAY, PHONE_TEL } from './config.js?v=20261227x4';

export { PRODUCTS, byId, priceFor, freeShipping, UNIT, WAS, SIZES, PHONE_DISPLAY, PHONE_TEL };

const LS_LANG = 'shani.lang', LS_CART = 'shani.cart';
export const qs  = (s, r = document) => r.querySelector(s);
export const qsa = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- language ---------- */
export let lang = localStorage.getItem(LS_LANG) === 'en' ? 'en' : 'ar';
export const t = (k) => (DICT[lang] && DICT[lang][k]) ?? (DICT.ar[k] ?? k);
export function money(n){
  const v = Number(n || 0).toLocaleString('en-US');
  return lang === 'ar' ? `${v} ${CURRENCY_AR}` : `${CURRENCY_EN} ${v}`;
}
export function setLang(l){
  lang = l === 'en' ? 'en' : 'ar';
  localStorage.setItem(LS_LANG, lang);
  applyI18n();
  document.dispatchEvent(new CustomEvent('shani:lang', { detail: lang }));
}
export function applyI18n(){
  const d = DICT[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = d.dir;
  qsa('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  qsa('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  const lt = qs('[data-lang-toggle]');
  if (lt) lt.textContent = lang === 'ar' ? 'EN' : 'ع';
  const tt = qs('[data-lang-toggle]');
  if (tt) tt.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل للعربية');
  qsa('[data-lang-href]').forEach(a => {
    const u = new URL(a.href, location.href);
    if (lang === 'en') u.searchParams.set('lang','en'); else u.searchParams.delete('lang');
    a.href = u.pathname + (u.search || '') + u.hash;
  });
}

/* ---------- cart ---------- */
export function getCart(){
  try { const c = JSON.parse(localStorage.getItem(LS_CART) || '[]'); return Array.isArray(c) ? c.filter(l => byId(l.id)) : []; }
  catch { return []; }
}
function saveCart(c){ localStorage.setItem(LS_CART, JSON.stringify(c)); updateCartCount(); document.dispatchEvent(new CustomEvent('shani:cart')); }
export function addToCart(id, size, qty = 1){
  const c = getCart();
  const line = c.find(l => l.id === id && l.size === size);
  if (line) line.qty = Math.min(30, line.qty + qty); else c.push({ id, size, qty: Math.min(30, qty) });
  saveCart(c);
}
export function setQty(i, qty){ const c = getCart(); if (!c[i]) return; if (qty <= 0) c.splice(i,1); else c[i].qty = Math.min(30, qty); saveCart(c); }
export function removeLine(i){ const c = getCart(); c.splice(i,1); saveCart(c); }
export function clearCart(){ saveCart([]); }
export const cartCount = () => getCart().reduce((n,l) => n + l.qty, 0);
export function cartTotals(){
  const c = getCart();
  const n = c.reduce((a,l) => a + l.qty, 0);
  const subtotal = priceFor(n);
  const list = c.reduce((a,l) => a + (byId(l.id) ? UNIT * l.qty : 0), 0);
  return { n, subtotal, list, save: Math.max(0, list - subtotal), free: freeShipping(n) };
}
export function updateCartCount(){
  qsa('[data-cart-count]').forEach(el => {
    const n = cartCount();
    el.textContent = n ? String(n) : '';
    el.classList.toggle('hidden', !n);
  });
}

/* ---------- chrome ---------- */
const ICON_CART = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 7h12l-1.2 12.2a1 1 0 0 1-1 .8H8.2a1 1 0 0 1-1-.8L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>';
const ICON_USER = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="3.4"/><path d="M4.6 20c.8-3.7 3.8-5.6 7.4-5.6s6.6 1.9 7.4 5.6"/></svg>';
const ICON_MENU = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

export function renderChrome(active = ''){
  const hdr = qs('#hdr');
  if (hdr) {
    hdr.className = 'hdr';
    hdr.innerHTML = `<div class="hdr-in">
      <a class="brand" href="index.html" aria-label="SHANI">
        <img class="mark" src="assets/img/logo-mark.png" alt="">
        <span><span class="wm">SHANI</span><span class="sub" data-i18n="tagline"></span></span>
      </a>
      <nav class="nav" id="nav">
        <a href="index.html" ${active==='home'?'aria-current=page':''} data-i18n="nav_home"></a>
        <a href="shop.html" ${active==='shop'?'aria-current=page':''} data-i18n="nav_shop"></a>
        <a href="index.html#line" data-i18n="nav_line"></a>
        <a href="index.html#fabric" data-i18n="nav_story"></a>
        <a href="track.html" ${active==='track'?'aria-current=page':''} data-i18n="nav_track"></a>
      </nav>
      <div class="hdr-act">
        <button class="icon-btn lang" data-lang-toggle type="button">EN</button>
        <a class="icon-btn" href="account.html" aria-label="Account">${ICON_USER}</a>
        <a class="icon-btn" href="cart.html" aria-label="Cart">${ICON_CART}<span class="cart-n hidden" data-cart-count></span></a>
        <button class="icon-btn burger" id="burger" type="button" aria-label="Menu">${ICON_MENU}</button>
      </div>
    </div>`;
  }
  const ftr = qs('#ftr');
  if (ftr) {
    ftr.className = 'ftr';
    ftr.innerHTML = `<div class="wrap">
      <div class="ftr-top">
        <div>
          <div class="wm">SHANI</div>
          <p class="muted small" style="margin-top:10px;max-width:34ch" data-i18n="tagline"></p>
          <p class="small" style="margin-top:18px"><a class="link" href="tel:${PHONE_TEL}"><span class="num">${PHONE_DISPLAY}</span></a></p>
        </div>
        <div>
          <h4 data-i18n="foot_shop"></h4>
          <ul>
            <li><a href="shop.html" data-i18n="nav_shop"></a></li>
            <li><a href="index.html#line" data-i18n="foot_line"></a></li>
            <li><a href="track.html" data-i18n="nav_track"></a></li>
            <li><a href="account.html" data-i18n="nav_account"></a></li>
          </ul>
        </div>
        <div>
          <h4 data-i18n="foot_contact"></h4>
          <ul>
            <li><span data-i18n="foot_order_line"></span>: <a class="num" href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a></li>
            <li><span data-i18n="foot_pay"></span>: <span data-i18n="foot_payv"></span></li>
          </ul>
        </div>
      </div>
      <div class="ftr-bot">
        <span>© ${new Date().getFullYear()} SHANI — <span data-i18n="foot_rights"></span></span>
        <span data-i18n="foot_cur"></span>
      </div>
    </div>`;
  }
  const lt = qs('[data-lang-toggle]');
  if (lt) lt.addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar'));
  const bg = qs('#burger');
  if (bg) bg.addEventListener('click', () => document.body.classList.toggle('nav-open'));
  qsa('#nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('nav-open')));
  updateCartCount();
  applyI18n();
}

/* ---------- misc ---------- */
export function toast(msg, isErr){
  let w = qs('.toast');
  if (!w){ w = document.createElement('div'); w.className = 'toast'; document.body.appendChild(w); }
  w.innerHTML = `<div class="${isErr?'err':''}">${esc(msg)}</div>`;
  requestAnimationFrame(() => w.classList.add('on'));
  clearTimeout(w._t);
  w._t = setTimeout(() => w.classList.remove('on'), 2600);
}
export function reveal(){
  const els = qsa('[data-rv]');
  if (!('IntersectionObserver' in window)){ els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver((ents) => {
    ents.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  els.forEach((e,i) => { e.style.transitionDelay = `${Math.min(i%4,3)*60}ms`; io.observe(e); });
}
export const fmtDate = (iso) => {
  try { return new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle:'medium', timeStyle:'short' }); }
  catch { return iso; }
};

/* ---------- supabase ---------- */
export const hasBackend = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
let _sb = null;
export async function sb(){
  if (!hasBackend()) return null;
  if (_sb) return _sb;
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  _sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  return _sb;
}
export async function currentUser(){
  const c = await sb(); if (!c) return null;
  const { data } = await c.auth.getUser();
  return data.user || null;
}

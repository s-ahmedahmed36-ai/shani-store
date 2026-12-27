// SHANI — catalogue. Everything here comes from the brand's own ad copy.
export const SIZES = ['S','M','L','XL','XXL'];
export const UNIT = 650;      // one hoodie
export const WAS  = 800;      // previous price
export const PACK2 = 1200;    // two
export const PACK3 = 1800;    // three + free shipping
export const CURRENCY_AR = 'ج.م';
export const CURRENCY_EN = 'EGP';

export const PRODUCTS = [
  { id:'black',  ar:'محارب أسود',  en:'Mahareb Black',  line:true,  colourAr:'أسود',  colourEn:'Black',
    hex:'#0C0C0D', img:'assets/img/black.jpg',  imgSm:'assets/img/black-sm.jpg' },
  { id:'beige',  ar:'محارب بيج',   en:'Mahareb Beige',  line:true,  colourAr:'بيج',   colourEn:'Beige',
    hex:'#C9AE8C', img:'assets/img/beige.jpg',  imgSm:'assets/img/beige-sm.jpg' },
  { id:'maroon', ar:'نبيتي',       en:'Maroon',         line:false, colourAr:'نبيتي', colourEn:'Maroon',
    hex:'#5C1B2B', img:'assets/img/maroon.jpg', imgSm:'assets/img/maroon-sm.jpg' },
  { id:'white',  ar:'أبيض',        en:'White',          line:false, colourAr:'أبيض',  colourEn:'White',
    hex:'#F2F1ED', img:'assets/img/white.jpg',  imgSm:'assets/img/white-sm.jpg' },
  { id:'olive',  ar:'زيتوني',      en:'Olive',          line:false, colourAr:'زيتوني',colourEn:'Olive',
    hex:'#5B5C46', img:null, imgSm:null, tile:true }
];

export const byId = id => PRODUCTS.find(p => p.id === id) || null;

// Best possible price for n hoodies using the brand's own tiers.
export function priceFor(n){
  n = Math.max(0, n|0);
  const best = [0];
  for (let i = 1; i <= n; i++){
    let b = best[i-1] + UNIT;
    if (i >= 2) b = Math.min(b, best[i-2] + PACK2);
    if (i >= 3) b = Math.min(b, best[i-3] + PACK3);
    best[i] = b;
  }
  return best[n];
}
export const freeShipping = n => n >= 3;

export const METHODS = ['cod','vodafone'];          // the only two that are true today
export const METHODS_SOON = ['instapay','fawry'];    // shown, not selectable, until Alaa has accounts

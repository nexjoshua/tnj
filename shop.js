// Taste 'n Joy menu and contact details. Edit here; the page updates itself.
window.SHOP = {
  messenger: '',   // Facebook page username, e.g. 'tastenjoyph'. Turns on the "Open Messenger" button.
  ordersUrl: 'https://script.google.com/macros/s/AKfycbyZ16IheAh4shBmziXH6_TQ4cz2cyhI9bJQM8cDgS9urpcw3pvRUtF4IxvFHNhZXQ8/exec',   // Google Apps Script web app address, ending in /exec. Turns on "Send order".
  supabaseUrl: 'https://sufqwmifdllqmuqbgfuv.supabase.co',  // Supabase Project URL, for the owners' Google sign-in on admin.html
  supabaseKey: 'sb_publishable_53vVCllSZD9e0Q_-lOf7Zg_9Qzwy-WK',  // Supabase publishable (anon) key. Never the secret or service_role key.
  customerEmails: true, // true asks customers for an email address and sends them order updates. false: only you get emails.
  // Scroll animations: how many pictures are in media/story-sisig/ and so on (001.webp, 002.webp ...). 0 shows the photo.
  story: { sisig: 48, kare: 48 },
  dishes: {
    sisig: { name: 'Sisig', about: 'Chopped pork topped with chicharon, mayo, siling haba, calamansi and siling labuyo.', note: 'Contains pork and mayo (egg).',
      sizes: [{ id: 'solo', name: 'Solo tub', price: 180, serves: '1 person' }, { id: 'family', name: 'Family size', price: 750, serves: '4 to 5 people' }, { id: 'party', name: 'Party size', price: 1200, serves: '8 to 10 people' }] },
    kare: { name: 'Kare-kare', about: 'Thick peanut sauce with meat, eggplant, string beans and pechay.', note: 'Contains peanuts.',
      sizes: [{ id: 'solo', name: 'Solo tub', price: 180, serves: '1 person' }, { id: 'family', name: 'Family size', price: 750, serves: '4 to 5 people' }, { id: 'party', name: 'Party size', price: 1200, serves: '8 to 10 people' }] },
    dinakdakan: { name: 'Dinakdakan', about: 'Pork in a creamy dressing with red onion and chili.', note: 'Contains pork.',
      sizes: [{ id: 'order', name: 'One order', price: 120, serves: '' }] },
  },
};
{ // shared helpers
  const S = window.SHOP; S.lang = 'en';
  S.t = (en, v = {}) => { let s = S.lang === 'tl' && S.tl?.[en] || en; for (const k in v) s = s.replaceAll(`{${k}}`, v[k]); return s; };
  const T = S.t;
  S.peso = n => '₱' + n.toLocaleString('en-PH');
  S.find = key => { const [d, s] = key.split('.'), dish = S.dishes[d], size = dish?.sizes.find(x => x.id === s); return size && { dish, size, dishId: d }; };
  S.clean = b => Object.fromEntries(Object.entries(b || {}).filter(([k, n]) => S.find(k) && !S.find(k).size.off && n > 0).map(([k, n]) => [k, Math.min(99, n | 0)]));
  S.known = b => Object.fromEntries(Object.entries(b || {}).filter(([k, n]) => S.find(k) && n > 0)); // past orders keep dishes that are sold out today
  S.total = b => Object.entries(b).reduce((t, [k, n]) => t + S.find(k).size.price * n, 0);
  S.isoDay = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  S.sayDay = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(S.lang === 'tl' ? 'fil-PH' : 'en-PH', { weekday: 'long', month: 'long', day: 'numeric' }); };
  S.item = f => `${f.dish.name}, ${T(f.size.name).toLowerCase()}`;
  S.message = o => [T("Hi Taste 'n Joy! I'd like to order:"), ...Object.entries(o.basket).map(([k, n]) => { const f = S.find(k); return `${n} x ${S.item(f)} - ${S.peso(f.size.price * n)}`; }), T('Food total: {price}', { price: S.peso(S.total(o.basket)) }), '', T('Name: {v}', { v: o.name }), T('Mobile: {v}', { v: o.mobile }), T('Preferred date: {v}', { v: S.sayDay(o.date) }), T('Deliver to: {v}', { v: o.address }), ...(o.notes ? [T('Notes: {v}', { v: o.notes })] : [])].join('\n');
  S.check = o => {
    const e = {}, day = d => new Date(2026, 0, 4 + d).toLocaleDateString(S.lang === 'tl' ? 'fil-PH' : 'en-PH', { weekday: 'long' });
    if (!Object.keys(o.basket).length) e.basket = T('Add at least one item first.');
    if (!o.name?.trim()) e.name = T('Enter your name.');
    if (!/^(\+?63|0)9\d{9}$/.test((o.mobile || '').replace(/[\s()-]/g, ''))) e.mobile = T('Enter an 11-digit mobile number, like 0917 555 0123.');
    if (o.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email.trim())) e.email = T('Check the email address.');
    if (!o.date || o.date < S.isoDay(1)) e.date = T('Pick a date from tomorrow onward.');
    else if (S.days?.length && !S.days.includes(new Date(o.date + 'T12:00:00Z').getUTCDay())) e.date = T('We deliver on {days}.', { days: S.days.map(day).join(', ') });
    if (!o.address?.trim()) e.address = T('Enter the delivery address.');
    return e;
  };
  // Suggest tubs and trays for a headcount: party feeds 8 to 10, family 4 to 5, solo 1.
  S.suggest = n => { let party = Math.floor(n / 10), r = n % 10, family = 0, solo = 0; if (r >= 8) party++; else if (r >= 6) { family = 1; solo = r - 5; } else if (r >= 4) family = 1; else solo = r; return { party, family, solo }; };
  S.copy = async (text, field) => { try { await navigator.clipboard.writeText(text); return true; } catch { try { field.focus(); field.select(); return document.execCommand('copy'); } catch { return false; } } };
}

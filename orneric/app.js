// Orneric Bar Restaurant – step 1: logins, tables, orders, kitchen/bar, ready alert, served.
import { firebaseConfig } from './firebase-config.js';
import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, initializeAuth, inMemoryPersistence, signInWithEmailAndPassword, signOut,
  onAuthStateChanged, createUserWithEmailAndPassword, updatePassword, connectAuthEmulator
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  collection, doc, onSnapshot, query, where, writeBatch, setDoc, updateDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const VERSION = '1.0 (étape 1)';

/* ---------------- Words: [French, English, Kirundi] ---------------- */
const W = {
  tables: ['Tables', 'Tables', 'Ameza'],
  kitchen: ['Cuisine', 'Kitchen', 'Igikoni'],
  bar: ['Bar', 'Bar', 'Akabari'],
  kb: ['Cuisine/Bar', 'Kitchen/Bar', 'Igikoni/Akabari'],
  manage: ['Gestion', 'Manage', 'Gucunga'],
  me: ['Moi', 'Me', 'Jewe'],
  free: ['Libre', 'Free', 'Irarekuye'],
  busy: ['Occupée', 'Occupied', 'Irimwo abantu'],
  waitbill: ['Attend l’addition', 'Waiting for bill', 'Barindiriye kwishura'],
  bill: ['Addition', 'Bill', 'Fagitire'],
  send: ['Envoyer', 'Send', 'Rungika'],
  sent: ['Envoyé', 'Sent', 'Vyarungitswe'],
  new: ['Nouveau', 'New', 'Gishasha'],
  ready: ['Prêt', 'Ready', 'Vyateguwe'],
  served: ['Servi', 'Served', 'Vyashikirijwe'],
  cancelled: ['Annulé', 'Cancelled', 'Vyahagaritswe'],
  cancel: ['Annuler', 'Cancel', 'Hagarika'],
  reason: ['Raison', 'Reason', 'Imvo'],
  r1: ['Client a changé d’avis', 'Customer changed mind', 'Umukiriya yahinduye'],
  r2: ['Erreur de saisie', 'Typing mistake', 'Ikosa'],
  r3: ['Plus disponible', 'Not available', 'Ntibikiriho'],
  add: ['Ajouter', 'Add', 'Ongeraho'],
  save: ['Enregistrer', 'Save', 'Bika'],
  close: ['Fermer', 'Close', 'Ugara'],
  back: ['Retour', 'Back', 'Subira'],
  total: ['Total', 'Total', 'Igiteranyo'],
  login: ['Entrer', 'Log in', 'Injira'],
  logout: ['Sortir', 'Log out', 'Sohoka'],
  loginName: ['Nom de connexion', 'Login name', 'Izina ryo kwinjira'],
  pin: ['PIN (6 chiffres)', 'PIN (6 digits)', 'Kode (imibare 6)'],
  pin2: ['Répéter le PIN', 'Repeat PIN', 'Subiramwo kode'],
  name: ['Nom', 'Name', 'Izina'],
  price: ['Prix (BIF)', 'Price (BIF)', 'Igiciro (BIF)'],
  cat: ['Catégorie', 'Category', 'Ubwoko'],
  madeIn: ['Préparé à', 'Made in', 'Bitegurirwa'],
  products: ['Produits', 'Products', 'Ivyo tugurisha'],
  staff: ['Employés', 'Staff', 'Abakozi'],
  roles: ['Rôles', 'Roles', 'Ibikorwa'],
  owner: ['Patron', 'Owner', 'Nyene'],
  waiter: ['Serveur', 'Waiter', 'Umusaravyi'],
  active: ['Actif', 'Active', 'Arakora'],
  shown: ['Visible', 'Visible', 'Biraboneka'],
  offline: ['Pas d’internet', 'No internet', 'Nta internet'],
  online: ['En ligne', 'Online', 'Kuri internet'],
  order: ['Commande', 'Order', 'Komande'],
  showTicket: ['PAS D’INTERNET – montrez ce ticket', 'NO INTERNET – show this ticket', 'NTA INTERNET – erekana iyi tike'],
  savedPhone: ['Enregistré sur ce téléphone. Envoi automatique au retour d’internet.', 'Saved on this phone. Sent automatically when internet comes back.', 'Vyabitswe kuri iyi telefone. Bizorungikwa internet igarutse.'],
  ok: ['OK', 'OK', 'Ego'],
  askBill: ['Demander l’addition', 'Ask for bill', 'Saba fagitire'],
  backOpen: ['Annuler la demande', 'Undo bill request', 'Subiza'],
  payNext: ['Paiement : étape 2', 'Payment: step 2', 'Kwishura: intambwe 2'],
  setup: ['Première configuration (patron)', 'First setup (owner)', 'Gutangura (nyene)'],
  restName: ['Nom du restaurant', 'Restaurant name', 'Izina rya resitora'],
  yourName: ['Votre nom', 'Your name', 'Izina ryawe'],
  newPin: ['Changer mon PIN', 'Change my PIN', 'Hindura kode yanje'],
  language: ['Langue', 'Language', 'Ururimi'],
  area: ['Zone (ex. Terrasse)', 'Area (e.g. Terrace)', 'Ikibanza'],
  addMany: ['Ajouter plusieurs', 'Add several', 'Ongeraho nyinshi'],
  fromN: ['Du numéro', 'From number', 'Kuva'],
  toN: ['Au numéro', 'To number', 'Gushika'],
  errSave: ['NON enregistré', 'NOT saved', 'NTIVYABITSWE'],
  wrongLogin: ['Nom ou PIN incorrect', 'Wrong name or PIN', 'Izina canke kode si vyo'],
  needNet: ['Il faut internet pour ceci', 'Internet needed for this', 'Internet irakenewe'],
  pinRule: ['Le PIN doit avoir 6 chiffres', 'PIN must be 6 digits', 'Kode itegerezwa kugira imibare 6'],
  pinDiff: ['Les deux PIN sont différents', 'The two PINs differ', 'Kode zibiri ntizisa'],
  noAccess: ['Compte désactivé ou inconnu', 'Account disabled or unknown', 'Konte yahagaritswe'],
  fill: ['Remplissez tout', 'Fill everything', 'Uzuza vyose'],
  noProducts: ['Pas encore de produits. Patron : Gestion → Produits.', 'No products yet. Owner: Manage → Products.', 'Nta bicuruzwa. Nyene: Gucunga → Ivyo tugurisha.'],
  noTables: ['Pas encore de tables. Patron : Gestion → Tables.', 'No tables yet. Owner: Manage → Tables.', 'Nta meza. Nyene: Gucunga → Ameza.'],
  noOrders: ['Aucune commande en attente', 'No orders waiting', 'Nta komande'],
  waitingPickup: ['Prêt – le serveur arrive', 'Ready – waiter coming', 'Vyateguwe – umusaravyi araje'],
  isReady: ['est prêt !', 'is ready!', 'vyateguwe!'],
  loginTaken: ['Ce nom de connexion existe déjà', 'This login name already exists', 'Iri zina rirakoreshwa'],
  restaurant: ['Restaurant', 'Restaurant', 'Iresitora'],
  wait: ['en attente d’envoi', 'waiting to send', 'birindiriye kurungikwa'],
  pinForgot: ['PIN oublié : désactivez ce compte et créez un nouveau nom de connexion.', 'Forgotten PIN: disable this account and create a new login name.', 'Kode yibagiye: hagarika iyi konte, ukore izina rishasha.'],
  relogin: ['Sortez puis entrez à nouveau, puis réessayez', 'Log out, log in again, then retry', 'Sohoka, wongere winjire'],
  changed: ['Modifié', 'Changed', 'Vyahinduwe'],
  cancelledBy: ['Annulé', 'Cancelled', 'Vyahagaritswe'],
  notConfigured: ['Firebase n’est pas encore configuré. Voir GUIDE.txt, étape 4.', 'Firebase is not set up yet. See GUIDE.txt, step 4.', 'Firebase ntiratunganywa. Raba GUIDE.txt.'],
  firstNet: ['Première ouverture : internet nécessaire', 'First opening: internet needed', 'Ubwa mbere: internet irakenewe'],
  sound: ['Tester le son', 'Test sound', 'Gerageza ijwi'],
  cart: ['Panier', 'Cart', 'Igitebo'],
  note: ['Note (ex. sans piment)', 'Note (e.g. no chili)', 'Icibutso'],
  all: ['Tout', 'All', 'Vyose'],
  other: ['Autre', 'Other', 'Ibindi'],
};
const LANGS = ['FR', 'EN', 'RN'];
let lang = +(localStorage.getItem('orn_lang') ?? 0) || 0;
const t = k => (W[k] || [k, k, k])[lang] || W[k]?.[1] || k;

/* ---------------- Helpers ---------------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' BIF';
// The business day ends at 05:00 in the morning.
const dayKey = (ms = Date.now()) => { const d = new Date(ms - 5 * 3600e3); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const emailOf = login => norm(login) + '@orneric.app';
const ms = x => x?.toMillis ? x.toMillis() : (typeof x === 'number' ? x : Date.now());
const hhmm = x => { const d = new Date(ms(x)); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const mins = x => Math.max(0, Math.floor((Date.now() - ms(x)) / 60000));
const natural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });
const stIcon = s => s === 'bar' ? '🍺' : '🍳';
const rid = () => Math.random().toString(36).slice(2, 5).toUpperCase();

/* ---------------- Firebase ---------------- */
const CONFIGURED = !String(firebaseConfig.apiKey).startsWith('PASTE');
const EMU = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu');
let app, db, auth;
if (CONFIGURED) {
  app = initializeApp(firebaseConfig);
  // Everything is saved on the phone first, then sent. Nothing is lost when the internet drops.
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  auth = getAuth(app);
  if (EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }
}

/* ---------------- State ---------------- */
const S = {
  user: null, me: null, meLoaded: false, info: null, infoLoaded: false, infoFromCache: true,
  products: [], tables: [], tabs: [], tickets: [], tabTickets: [], staff: [],
  view: '', tableId: null, cart: {}, notes: {}, cat: null, stFilter: 'all', admin: 'products',
  fromCache: true, inflight: 0, hasPending: false, alerts: [], busy: false,
};
let subs = [], tabSub = null, tabSubKey = '', staffSub = null, started = false, ticketsLoaded = false;
const acked = new Set(JSON.parse(localStorage.getItem('orn_acked') || '[]'));
const saveAcked = () => localStorage.setItem('orn_acked', JSON.stringify([...acked].slice(-300)));

const roles = () => S.me?.roles || [];
const isOwner = () => roles().includes('owner');
const canWait = () => isOwner() || roles().includes('waiter');
const myStations = () => isOwner() ? ['kitchen', 'bar'] : ['kitchen', 'bar'].filter(r => roles().includes(r));
const isOffline = () => !navigator.onLine || S.fromCache;
const tableById = id => S.tables.find(x => x.id === id);
const tabsFor = tableId => S.tabs.filter(x => x.tableId === tableId);
const tableState = tableId => { const tb = tabsFor(tableId); if (!tb.length) return 'free'; return tb.every(x => x.status === 'bill') ? 'bill' : 'busy'; };

/* ---------------- Saving (works offline) ---------------- */
function commit(promise, what) {
  S.inflight++; renderBar();
  promise.catch(e => { console.error(what, e); toast(t('errSave') + ' – ' + (what || '') + ' (' + (e.code || e.message) + ')', true); beep(200, 3); })
    .finally(() => { S.inflight--; renderBar(); });
}

/* ---------------- Sound & alerts ---------------- */
let ac = null;
function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { } }
document.addEventListener('pointerdown', unlockAudio, { capture: true });
function beep(freq = 880, times = 3) {
  try {
    unlockAudio(); if (!ac) return;
    for (let i = 0; i < times; i++) {
      const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + i * 0.35;
      o.type = 'square'; o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      o.start(t0); o.stop(t0 + 0.27);
    }
  } catch (e) { }
  try { navigator.vibrate && navigator.vibrate([300, 120, 300, 120, 300]); } catch (e) { }
}
let alertTimer = null;
function showAlert() {
  const el = $('#alert'); const a = S.alerts[0];
  if (!a) { el.classList.remove('show'); clearInterval(alertTimer); alertTimer = null; return; }
  el.innerHTML = `<div class="bell">🔔</div><div class="tn">${esc(a.tableName)}</div>
    <h2>${stIcon(a.station)} ${t('isReady')}</h2>
    <ul class="items">${a.items.map(i => `<li><b>${i.q}×</b>${esc(i.n)}</li>`).join('')}</ul>
    <div class="btns"><button class="ok big" data-a="alertServed">✓ ${t('served')}</button><button class="big" data-a="alertOk">${t('ok')}</button></div>`;
  el.classList.add('show');
  if (!alertTimer) { beep(988, 3); let n = 0; alertTimer = setInterval(() => { if (++n > 20) { clearInterval(alertTimer); return; } beep(988, 3); }, 3000); }
}
function ackAlert(id) { acked.add(id); saveAcked(); S.alerts = S.alerts.filter(a => a.id !== id); clearInterval(alertTimer); alertTimer = null; showAlert(); }

let toastTimer;
function toast(msg, bad) { const el = $('#toast'); el.textContent = msg; el.className = bad ? 'bad' : ''; el.style.display = 'block'; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.style.display = 'none', bad ? 7000 : 2500); }

/* ---------------- Keep kitchen screen awake ---------------- */
let wake = null;
async function keepAwake(on) {
  try { if (on && !wake && 'wakeLock' in navigator) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => wake = null); } if (!on && wake) { wake.release(); wake = null; } } catch (e) { }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.view === 'station') keepAwake(true); });

/* ---------------- Data listeners ---------------- */
// if the server refuses a listener (e.g. account just created), try again a few seconds later
let retryTimer = null;
const onErr = what => e => {
  console.error(what, e);
  if (e.code === 'permission-denied') { if (what !== 'profile' && !retryTimer) retryTimer = setTimeout(() => { retryTimer = null; if (S.me?.active) { stopData(); startData(); } }, 4000); return; }
  toast(what + ': ' + e.code, true);
};
function snapList(s) { return s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); }

function startPublic() {
  onSnapshot(doc(db, 'public', 'info'), s => {
    S.info = s.exists() ? s.data() : null; S.infoFromCache = s.metadata.fromCache;
    // when offline with nothing saved yet we cannot know if setup was done: wait
    S.infoLoaded = s.exists() || !s.metadata.fromCache; render();
  }, onErr('info'));
}

let dataSubs = [];
function stopData() { dataSubs.forEach(u => u()); dataSubs = []; tabSub && tabSub(); tabSub = null; tabSubKey = ''; staffSub && staffSub(); staffSub = null; started = false; ticketsLoaded = false; }
function stopAll() { subs.forEach(u => u()); subs = []; stopData(); clearTimeout(retryTimer); retryTimer = null; }

function startUser(uid) {
  subs.push(onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, s => {
    if (!s.exists() && s.metadata.fromCache) return; // wait for the server
    S.me = s.exists() ? s.data() : null; S.meLoaded = true;
    // start reading only once the server has confirmed the account
    if (S.me && S.me.active && !s.metadata.hasPendingWrites) startData();
    if (S.me && !S.me.active) stopData();
    if (!S.view || !navAllowed(S.view)) S.view = homeView();
    render();
  }, onErr('profile')));
}

function startData() {
  if (started) return; started = true;
  dataSubs.push(onSnapshot(collection(db, 'products'), s => { S.products = snapList(s); render(); }, onErr('products')));
  dataSubs.push(onSnapshot(collection(db, 'tables'), s => { S.tables = snapList(s); render(); }, onErr('tables')));
  dataSubs.push(onSnapshot(query(collection(db, 'tabs'), where('status', 'in', ['open', 'bill'])), s => {
    S.tabs = snapList(s); render();
  }, onErr('tabs')));
  dataSubs.push(onSnapshot(query(collection(db, 'tickets'), where('status', 'in', ['new', 'ready'])), { includeMetadataChanges: true }, s => {
    S.fromCache = s.metadata.fromCache; S.hasPending = s.metadata.hasPendingWrites;
    const first = !ticketsLoaded; ticketsLoaded = true;
    const uid = S.user.uid;
    for (const ch of s.docChanges()) {
      const tk = { id: ch.doc.id, ...ch.doc.data({ serverTimestamps: 'estimate' }) };
      const mineToCollect = canWait() && (tk.by === uid || tk.waiter === uid);
      if (ch.type !== 'removed' && tk.status === 'ready' && mineToCollect && !acked.has(tk.id) && !S.alerts.some(a => a.id === tk.id)) { S.alerts.push(tk); showAlert(); }
      if (ch.type === 'removed' || tk.status !== 'ready') { if (S.alerts.some(a => a.id === tk.id)) { S.alerts = S.alerts.filter(a => a.id !== tk.id); showAlert(); } }
      // an order still to prepare disappeared = it was cancelled: warn the kitchen/bar
      const before = S.tickets.find(x => x.id === tk.id);
      if (ch.type === 'removed' && before?.status === 'new' && myStations().includes(before.station) && S.view === 'station') { toast('❌ ' + before.tableName + ' – ' + t('cancelled') + ': ' + before.items.map(i => i.q + '× ' + i.n).join(', '), true); beep(330, 3); }
      if (!first && ch.type === 'added' && tk.status === 'new' && !ch.doc.metadata.hasPendingWrites && myStations().includes(tk.station) && (!isOwner() || roles().some(r => r === 'kitchen' || r === 'bar'))) beep(660, 2);
    }
    S.tickets = snapList(s); render();
  }, onErr('tickets')));
}

// Tickets of the table being looked at (also served and cancelled ones)
function watchTable() {
  const ids = S.view === 'table' ? tabsFor(S.tableId).map(x => x.id).slice(0, 30) : [];
  const key = ids.join(',');
  if (key === tabSubKey) return;
  tabSub && tabSub(); tabSub = null; tabSubKey = key; S.tabTickets = [];
  if (!ids.length) return;
  tabSub = onSnapshot(query(collection(db, 'tickets'), where('tabId', 'in', ids)), s => {
    S.tabTickets = snapList(s).sort((a, b) => ms(a.ts) - ms(b.ts)); render();
  }, onErr('table'));
}

function watchStaff(on) {
  if (on && !staffSub) staffSub = onSnapshot(collection(db, 'users'), s => { S.staff = snapList(s).sort((a, b) => natural(a.name, b.name)); render(); }, e => { staffSub = null; onErr('staff')(e); });
  if (!on && staffSub) { staffSub(); staffSub = null; }
}

/* ---------------- Navigation ---------------- */
function homeView() { if (canWait()) return 'tables'; if (myStations().length) return 'station'; return 'me'; }
function navItems() {
  const n = [];
  if (canWait()) n.push(['tables', '🍽️', t('tables')]);
  const st = myStations();
  if (st.length) n.push(['station', st.length === 2 ? '👨‍🍳' : stIcon(st[0]), st.length === 2 ? t('kb') : t(st[0])]);
  if (isOwner()) n.push(['admin', '⚙️', t('manage')]);
  n.push(['me', '👤', t('me')]);
  return n;
}
function navAllowed(v) { return ['order', 'table'].includes(v) ? canWait() : navItems().some(n => n[0] === v); }
function go(view, tableId) {
  if (!navAllowed(view)) view = homeView();
  if (tableId !== undefined) S.tableId = tableId;
  if (view === 'order' && S.view !== 'order') { S.cart = {}; S.notes = {}; }
  if (['order', 'table'].includes(view)) history.pushState({ v: view }, '');
  S.view = view; keepAwake(view === 'station'); watchStaff(view === 'admin' && S.admin === 'staff');
  render(); scrollTo(0, 0);
}
window.addEventListener('popstate', () => {
  if ($('#modal').classList.contains('show')) { closeModal(); return; }
  if (S.view === 'order' && tabsFor(S.tableId).length) go('table'); else if (['order', 'table'].includes(S.view)) go('tables');
});

/* ---------------- Rendering ---------------- */
function renderBar() {
  const off = isOffline(), n = S.inflight;
  let pill = '';
  if (S.user && S.me) {
    if (off) pill = `<span class="pill off">📵 ${t('offline')}${n ? ' · ⏳' + n : ''}</span>`;
    else if (n || S.hasPending) pill = `<span class="pill wait">⏳ ${n || ''} ${t('wait')}</span>`;
    else pill = `<span class="pill">● ${t('online')}</span>`;
  }
  $('#bar').innerHTML = `<span class="t">${esc(S.info?.name || 'Orneric')}${S.me ? ' · ' + esc(S.me.name) : ''}</span>${pill}`;
}
function render() {
  renderBar();
  const main = $('#main'), nav = $('#nav');
  // do not redraw while someone is typing in the page
  const ae = document.activeElement;
  if (ae && main.contains(ae) && ae.tagName === 'INPUT') { main.dataset.later = '1'; return; }
  let html;
  if (!CONFIGURED) html = `<div class="empty">⚠️ ${t('notConfigured')}</div>`;
  else if (!S.infoLoaded) html = `<div class="empty">📶 ${t('firstNet')}…</div>`;
  else if (!S.info) html = viewSetup();
  else if (!S.user) html = viewLogin();
  else if (!S.meLoaded || S.busy) html = `<div class="empty">…</div>`;
  else if (!S.me || !S.me.active) html = `<div class="empty">⛔ ${t('noAccess')}<br><br><button class="pri" data-a="logout">${t('logout')}</button></div>`;
  else html = ({ tables: viewTables, order: viewOrder, table: viewTable, station: viewStation, admin: viewAdmin, me: viewMe }[S.view] || viewTables)();
  main.innerHTML = html;
  const logged = S.user && S.me && S.me.active;
  const navView = ['order', 'table'].includes(S.view) ? 'tables' : S.view;
  nav.innerHTML = logged ? navItems().map(([v, ic, lb]) => `<button data-a="nav" data-v="${v}" class="${v === navView ? 'on' : ''}"><b>${ic}</b>${esc(lb)}</button>`).join('') : '';
  nav.style.display = logged ? 'flex' : 'none';
  if (logged) watchTable();
}
document.addEventListener('focusout', () => setTimeout(() => { if ($('#main').dataset.later && !$('#main').contains(document.activeElement)) { delete $('#main').dataset.later; render(); } }, 50));
setInterval(() => { if (['station', 'tables', 'table'].includes(S.view) && !$('#modal').classList.contains('show')) render(); }, 30000);
window.addEventListener('online', renderBar); window.addEventListener('offline', renderBar);

const langRow = () => `<div class="langs">${LANGS.map((l, i) => `<button data-a="lang" data-i="${i}" class="${i === lang ? 'on' : ''}">${l}</button>`).join('')}</div>`;

function viewSetup() {
  return `<div class="center"><div class="logo">🍽️</div><h1>${t('setup')}</h1></div>${langRow()}
  <form data-f="setup">
    <label>${t('restName')}</label><input name="rest" value="Orneric Bar Restaurant" required maxlength="60">
    <label>${t('yourName')}</label><input name="name" required maxlength="40" autocomplete="name">
    <label>${t('loginName')}</label><input name="login" required maxlength="30" autocapitalize="none" autocomplete="username">
    <label>${t('pin')}</label><input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" required autocomplete="new-password">
    <label>${t('pin2')}</label><input name="pin2" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" required autocomplete="new-password">
    <br><br><button class="pri wide big">${t('save')}</button>
  </form>`;
}
function viewLogin() {
  return `<div class="center"><div class="logo">🍽️</div><h1>${esc(S.info?.name || 'Orneric')}</h1></div>${langRow()}
  <form data-f="login">
    <label>${t('loginName')}</label><input name="login" required autocapitalize="none" autocomplete="username" value="${esc(localStorage.getItem('orn_login') || '')}">
    <label>${t('pin')}</label><input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" required autocomplete="current-password">
    <br><br><button class="pri wide big">${t('login')}</button>
  </form>`;
}

function viewTables() {
  const tables = S.tables.filter(x => x.active !== false).sort((a, b) => (a.sort - b.sort) || natural(a.name, b.name));
  if (!tables.length) return `<div class="empty">${t('noTables')}</div>`;
  const areas = [...new Set(tables.map(x => x.area || ''))];
  const readyTables = new Set(S.tickets.filter(x => x.status === 'ready').map(x => x.tableId));
  const legend = `<div class="legend"><span><i style="background:var(--g)"></i>${t('free')}</span><span><i style="background:var(--r)"></i>${t('busy')}</span><span><i style="background:var(--y)"></i>${t('waitbill')}</span></div>`;
  return legend + areas.map(ar => `${areas.length > 1 || ar ? `<div class="area">${esc(ar || '—')}</div>` : ''}<div class="grid">${tables.filter(x => (x.area || '') === ar).map(tb => {
    const st = tableState(tb.id), tab = tabsFor(tb.id)[0];
    return `<button class="tbl ${st}" data-a="tableTap" data-id="${tb.id}">${readyTables.has(tb.id) ? '<span class="bell">🔔</span>' : ''}<span class="n">${esc(tb.name)}</span>
      <small>${st === 'free' ? t('free') : esc(tab.waiterName) + ' · ' + mins(tab.openedAt) + ' min'}</small></button>`;
  }).join('')}</div>`).join('');
}

function cartLines() { return Object.entries(S.cart).filter(([, q]) => q > 0).map(([id, q]) => ({ p: S.products.find(p => p.id === id), q })).filter(l => l.p); }
function viewOrder() {
  const tb = tableById(S.tableId); if (!tb) return viewTables();
  const prods = S.products.filter(p => p.active !== false).sort((a, b) => natural(a.cat, b.cat) || natural(a.name, b.name));
  if (!prods.length) return `<button class="ghost" data-a="back">← ${t('back')}</button><div class="empty">${t('noProducts')}</div>`;
  const cats = [...new Set(prods.map(p => p.cat))];
  if (!cats.includes(S.cat)) S.cat = cats[0];
  const lines = cartLines(), n = lines.reduce((s, l) => s + l.q, 0), sum = lines.reduce((s, l) => s + l.q * l.p.price, 0);
  return `<div class="row" style="margin-bottom:10px"><button class="ghost" data-a="back">←</button><div class="f"><h1 style="margin:0">${esc(tb.name)} · ${t('order')}</h1></div></div>
  <div class="chips">${cats.map(c => `<button data-a="cat" data-c="${esc(c)}" class="${c === S.cat ? 'on' : ''}">${esc(c)}</button>`).join('')}</div>
  <div class="grid">${prods.filter(p => p.cat === S.cat).map(p => {
    const q = S.cart[p.id] || 0;
    return `<button class="prod ${q ? 'in' : ''}" data-a="addItem" data-id="${p.id}">${q ? `<span class="q">${q}</span>` : ''}<span>${stIcon(p.station)} ${esc(p.name)}</span><span class="p">${money(p.price)}</span></button>`;
  }).join('')}</div>
  ${n ? `<div class="cartbar"><button data-a="cartOpen">🛒 ${n} · ${money(sum)}</button><button class="ok big" data-a="sendOrder">${t('send')} ▶</button></div>` : ''}`;
}

function ticketCard(tk, actions) {
  return `<div class="card ${tk.status === 'cancelled' ? 'off-row' : ''}"><div class="row"><div class="f"><b>${stIcon(tk.station)} ${hhmm(tk.ts)}</b> <span class="mut">· ${esc(tk.byName)} · #${esc(tk.no)}${tk.offline ? ' · 📵' : ''}</span></div><span class="st ${tk.status}">${t(tk.status)}</span></div>
    <ul class="items">${tk.items.map(i => `<li><b>${i.q}×</b>${esc(i.n)}${i.note ? `<span class="nt">${esc(i.note)}</span>` : ''}</li>`).join('')}</ul>
    ${tk.status === 'cancelled' ? `<div class="mut">❌ ${esc(tk.cancelName)}: ${esc(tk.reason)}</div>` : ''}
    ${actions && tk.status !== 'cancelled' ? `<div class="btns">${tk.status === 'ready' ? `<button class="ok" data-a="served" data-id="${tk.id}">✓ ${t('served')}</button>` : ''}<button class="ghost" data-a="cancelAsk" data-id="${tk.id}" style="flex:0 0 auto">✕ ${t('cancel')}</button></div>` : ''}</div>`;
}
function viewTable() {
  const tb = tableById(S.tableId); const tabs = tabsFor(S.tableId);
  if (tb && !tabs.length && Date.now() - (S.sentAt || 0) < 5000) return `<div class="empty">…</div>`; // just sent: wait a moment
  if (!tb || !tabs.length) { S.view = 'tables'; return viewTables(); }
  const st = tableState(tb.id), tab = tabs[0];
  const live = S.tabTickets.filter(x => x.status !== 'cancelled');
  const sum = live.reduce((s, x) => s + x.items.reduce((a, i) => a + i.q * i.u, 0), 0);
  return `<div class="row" style="margin-bottom:10px"><button class="ghost" data-a="back">←</button><div class="f"><h1 style="margin:0">${esc(tb.name)}</h1><div class="mut">${esc(tab.waiterName)} · ${hhmm(tab.openedAt)}</div></div>
    <span class="st ${st === 'bill' ? 'ready' : 'new'}">${st === 'bill' ? t('waitbill') : t('busy')}</span></div>
  ${S.tabTickets.map(tk => ticketCard(tk, true)).join('') || '<div class="empty">…</div>'}
  <div class="total">${t('total')}: ${money(sum)}</div>
  <div class="cartbar"><button class="pri big" data-a="addMore">＋ ${t('add')}</button><button class="warn big" data-a="billOpen">🧾 ${t('bill')}</button></div>`;
}

function viewStation() {
  const st = myStations();
  const f = st.length === 2 ? S.stFilter : st[0];
  const mine = S.tickets.filter(x => st.includes(x.station) && (f === 'all' || x.station === f)).sort((a, b) => ms(a.ts) - ms(b.ts));
  const nw = mine.filter(x => x.status === 'new'), rd = mine.filter(x => x.status === 'ready');
  const chips = st.length === 2 ? `<div class="seg">${[['all', t('all')], ['kitchen', '🍳 ' + t('kitchen')], ['bar', '🍺 ' + t('bar')]].map(([k, l]) => `<button data-a="stf" data-k="${k}" class="${k === S.stFilter ? 'on' : ''}">${l}</button>`).join('')}</div>` : '';
  return chips + (nw.length ? nw.map(tk => {
    const late = mins(tk.ts) >= 15;
    return `<div class="card k ${late ? 'late' : ''}"><div class="row"><div class="f"><span class="tn">${esc(tk.tableName)}</span> <span class="mut">${stIcon(tk.station)} #${esc(tk.no)} · ${esc(tk.byName)}${tk.offline ? ' · 📵' : ''}</span></div><span class="age ${late ? 'late' : ''}">${mins(tk.ts)} min</span></div>
      <ul class="items">${tk.items.map(i => `<li><b>${i.q}×</b>${esc(i.n)}${i.note ? `<span class="nt">${esc(i.note)}</span>` : ''}</li>`).join('')}</ul>
      <button class="ok wide big" style="margin-top:10px" data-a="ready" data-id="${tk.id}">✓ ${t('ready')}</button></div>`;
  }).join('') : `<div class="empty">✅ ${t('noOrders')}</div>`)
    + (rd.length ? `<div class="area">${t('waitingPickup')}</div><div class="list">${rd.map(tk => `<div class="it"><div class="f"><b>${esc(tk.tableName)}</b> <span class="mut">${stIcon(tk.station)} ${tk.items.map(i => i.q + '× ' + esc(i.n)).join(', ')}</span></div><span class="st ready">${mins(tk.readyAt)} min</span></div>`).join('')}</div>` : '');
}

function viewAdmin() {
  const seg = `<div class="seg">${[['products', '🍲 ' + t('products')], ['tables', '🍽️ ' + t('tables')], ['staff', '👥 ' + t('staff')], ['resto', '🏠']].map(([k, l]) => `<button data-a="adm" data-k="${k}" class="${k === S.admin ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (S.admin === 'products') {
    const ps = [...S.products].sort((a, b) => natural(a.cat, b.cat) || natural(a.name, b.name));
    const cats = [...new Set(ps.map(p => p.cat))];
    body = `<button class="pri wide big" data-a="prodEdit">＋ ${t('add')}</button>` + cats.map(c => `<div class="area">${esc(c)}</div><div class="list">${ps.filter(p => p.cat === c).map(p => `<button class="it wide ${p.active === false ? 'off-row' : ''}" data-a="prodEdit" data-id="${p.id}" style="text-align:left"><span class="f">${stIcon(p.station)} ${esc(p.name)}</span><b>${money(p.price)}</b></button>`).join('')}</div>`).join('');
  } else if (S.admin === 'tables') {
    const ts = [...S.tables].sort((a, b) => (a.sort - b.sort) || natural(a.name, b.name));
    body = `<div class="two"><button class="pri big" data-a="tableEdit">＋ ${t('add')}</button><button class="big" data-a="tablesMany">＋＋ ${t('addMany')}</button></div><br>
      <div class="list">${ts.map(x => `<button class="it wide ${x.active === false ? 'off-row' : ''}" data-a="tableEdit" data-id="${x.id}" style="text-align:left"><span class="f"><b>${esc(x.name)}</b> <span class="mut">${esc(x.area || '')}</span></span>✏️</button>`).join('')}</div>`;
  } else if (S.admin === 'staff') {
    body = `<button class="pri wide big" data-a="staffEdit">＋ ${t('add')}</button><br><br><div class="list">${S.staff.map(u => `<button class="it wide ${u.active ? '' : 'off-row'}" data-a="staffEdit" data-id="${u.id}" style="text-align:left"><span class="f"><b>${esc(u.name)}</b> <span class="mut">@${esc(u.login)}</span><br><span class="mut">${u.roles.map(r => t(r)).join(' · ')}</span></span>✏️</button>`).join('')}</div>`;
  } else {
    body = `<form data-f="resto"><label>${t('restName')}</label><input name="name" value="${esc(S.info?.name)}" maxlength="60" required><br><br><button class="pri wide big">${t('save')}</button></form>`;
  }
  return seg + body;
}

function viewMe() {
  return `<div class="card"><h2 style="margin:0">${esc(S.me.name)}</h2><div class="mut">@${esc(S.me.login)} · ${roles().map(r => t(r)).join(' · ')}</div></div>
  <div class="card"><b>${t('language')}</b>${langRow()}</div>
  <div class="card"><button class="wide" data-a="testSound">🔔 ${t('sound')}</button></div>
  <div class="card"><b>${t('newPin')}</b><form data-f="mypin"><label>${t('pin')}</label><input name="pin" type="password" inputmode="numeric" maxlength="6" required><label>${t('pin2')}</label><input name="pin2" type="password" inputmode="numeric" maxlength="6" required><br><br><button class="pri wide">${t('save')}</button></form></div>
  <button class="bad wide big" data-a="logout">${t('logout')}</button>
  <p class="mut center">v${VERSION}</p>`;
}

/* ---------------- Sheets (pop-up from bottom) ---------------- */
function openModal(html) { $('#sheet').innerHTML = html; $('#modal').classList.add('show'); }
function closeModal() { $('#modal').classList.remove('show'); $('#sheet').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

function cartSheet() {
  const lines = cartLines(); if (!lines.length) { closeModal(); render(); return; }
  const sum = lines.reduce((s, l) => s + l.q * l.p.price, 0);
  openModal(`<h2>🛒 ${esc(tableById(S.tableId)?.name)}</h2>${lines.map(l => `<div class="card" style="padding:10px;margin-bottom:8px"><div class="row"><div class="f"><b>${stIcon(l.p.station)} ${esc(l.p.name)}</b><div class="mut">${money(l.p.price * l.q)}</div></div>
    <div class="qty"><button data-a="qty" data-id="${l.p.id}" data-d="-1">−</button><span>${l.q}</span><button data-a="qty" data-id="${l.p.id}" data-d="1">+</button></div></div>
    <input data-note="${l.p.id}" placeholder="${t('note')}" maxlength="80" value="${esc(S.notes[l.p.id] || '')}" style="margin-top:8px;min-height:44px;padding:10px"></div>`).join('')}
    <div class="total">${money(sum)}</div><div class="btns"><button data-a="closeModal">${t('back')}</button><button class="ok big" data-a="sendOrder">${t('send')} ▶</button></div>`);
}
$('#sheet').addEventListener('input', e => { if (e.target.dataset.note) S.notes[e.target.dataset.note] = e.target.value; });

function billSheet() {
  const tabs = tabsFor(S.tableId), st = tableState(S.tableId);
  const agg = {};
  S.tabTickets.filter(x => x.status !== 'cancelled').forEach(tk => tk.items.forEach(i => { const k = i.p + '|' + i.u; agg[k] = agg[k] || { n: i.n, u: i.u, q: 0 }; agg[k].q += i.q; }));
  const rows = Object.values(agg), sum = rows.reduce((s, r) => s + r.q * r.u, 0);
  openModal(`<h2>🧾 ${esc(tableById(S.tableId)?.name)}</h2>
    <div class="list">${rows.map(r => `<div class="it"><b>${r.q}×</b><span class="f">${esc(r.n)}</span><span>${money(r.q * r.u)}</span></div>`).join('')}</div>
    <div class="total">${t('total')}: ${money(sum)}</div>
    <div class="btns">${st === 'bill' ? `<button data-a="billState" data-s="open">↩ ${t('backOpen')}</button>` : `<button class="warn big" data-a="billState" data-s="bill">🧾 ${t('askBill')}</button>`}</div>
    <div class="btns"><button disabled class="wide">💵 ${t('payNext')}</button></div>
    <div class="btns"><button data-a="closeModal">${t('close')}</button></div>`);
  void tabs;
}

function showOfflineTicket(tickets) {
  openModal(`<h2 style="color:var(--r)">📵 ${t('showTicket')}</h2>${tickets.map(tk => `<div class="ticket"><div class="row"><span class="tn f">${esc(tk.tableName)}</span><b>${stIcon(tk.station)} ${t(tk.station)}</b></div>
    <div class="mut">#${esc(tk.no)} · ${hhmm(tk.cts)} · ${esc(tk.byName)}</div>
    <ul class="items">${tk.items.map(i => `<li><b>${i.q}×</b>${esc(i.n)}${i.note ? `<span class="nt">${esc(i.note)}</span>` : ''}</li>`).join('')}</ul></div>`).join('')}
    <p class="mut">💾 ${t('savedPhone')}</p><button class="pri wide big" data-a="closeModal">${t('ok')}</button>`);
  beep(440, 2);
}

/* ---------------- Actions ---------------- */
const A = {
  nav: d => go(d.v),
  lang: d => { lang = +d.i; localStorage.setItem('orn_lang', lang); document.documentElement.lang = ['fr', 'en', 'rn'][lang]; render(); },
  logout: async () => { stopAll(); S.me = null; S.meLoaded = false; S.alerts = []; showAlert(); await signOut(auth); },
  back: () => history.back(),
  testSound: () => beep(988, 3),
  closeModal: () => { closeModal(); render(); },
  tableTap: d => { if (tableState(d.id) === 'free') go('order', d.id); else go('table', d.id); },
  cat: d => { S.cat = d.c; render(); },
  addItem: d => { S.cart[d.id] = (S.cart[d.id] || 0) + 1; render(); },
  cartOpen: () => cartSheet(),
  qty: d => { S.cart[d.id] = Math.max(0, (S.cart[d.id] || 0) + +d.d); cartSheet(); render(); },
  addMore: () => go('order'),
  stf: d => { S.stFilter = d.k; render(); },
  adm: d => { S.admin = d.k; watchStaff(d.k === 'staff'); render(); },
  sendOrder: () => sendOrder(),
  ready: d => {
    commit(updateDoc(doc(db, 'tickets', d.id), { status: 'ready', readyAt: serverTimestamp(), readyBy: S.user.uid, readyName: S.me.name }), t('ready'));
    toast('✓ ' + t('ready'));
  },
  served: d => markServed(d.id),
  alertServed: () => { const a = S.alerts[0]; if (a) { markServed(a.id); ackAlert(a.id); } },
  alertOk: () => { const a = S.alerts[0]; if (a) ackAlert(a.id); },
  cancelAsk: d => {
    const tk = S.tabTickets.find(x => x.id === d.id); if (!tk) return;
    openModal(`<h2>✕ ${t('cancel')} – ${esc(tk.tableName)}</h2><ul class="items">${tk.items.map(i => `<li><b>${i.q}×</b>${esc(i.n)}</li>`).join('')}</ul>
      <label>${t('reason')}</label>${['r1', 'r2', 'r3'].map(r => `<button class="wide ghost" style="margin-bottom:8px" data-a="cancelDo" data-id="${tk.id}" data-r="${esc(t(r))}">${t(r)}</button>`).join('')}
      <form data-f="cancel" data-id="${tk.id}"><input name="reason" placeholder="${t('other')}…" maxlength="200" minlength="3"><div class="btns"><button type="button" data-a="closeModal">${t('back')}</button><button class="bad">✕ ${t('cancel')}</button></div></form>`);
  },
  cancelDo: d => cancelTicket(d.id, d.r),
  billOpen: () => billSheet(),
  billState: d => {
    const b = writeBatch(db);
    tabsFor(S.tableId).forEach(x => b.update(doc(db, 'tabs', x.id), d.s === 'bill' ? { status: 'bill', billAt: serverTimestamp(), billBy: S.user.uid } : { status: 'open' }));
    commit(b.commit(), t('bill')); closeModal(); render();
  },
  prodEdit: d => {
    const p = S.products.find(x => x.id === d.id) || { name: '', price: '', cat: '', station: 'kitchen', active: true };
    const cats = [...new Set(S.products.map(x => x.cat))];
    openModal(`<h2>${p.name ? esc(p.name) : '＋ ' + t('products')}</h2><form data-f="prod" data-id="${d.id || ''}">
      <label>${t('name')}</label><input name="name" value="${esc(p.name)}" required maxlength="60">
      <label>${t('price')}</label><input name="price" type="number" inputmode="numeric" min="0" step="1" value="${esc(p.price)}" required>
      <label>${t('cat')}</label><input name="cat" list="cats" value="${esc(p.cat)}" required maxlength="30"><datalist id="cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <label>${t('madeIn')}</label><div class="two radio"><button type="button" data-a="radio" data-v="kitchen" class="${p.station === 'kitchen' ? 'on' : ''}">🍳 ${t('kitchen')}</button><button type="button" data-a="radio" data-v="bar" class="${p.station === 'bar' ? 'on' : ''}">🍺 ${t('bar')}</button></div>
      <input type="hidden" name="station" value="${p.station}">
      <label class="check"><input type="checkbox" name="active" ${p.active !== false ? 'checked' : ''}> ${t('shown')}</label>
      <div class="btns"><button type="button" data-a="closeModal">${t('back')}</button><button class="pri">${t('save')}</button></div></form>`);
  },
  radio: (d, el) => { el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); el.closest('form').station.value = d.v; },
  tableEdit: d => {
    const x = S.tables.find(y => y.id === d.id) || { name: '', area: '', active: true };
    openModal(`<h2>${x.name ? esc(x.name) : '＋ ' + t('tables')}</h2><form data-f="table" data-id="${d.id || ''}">
      <label>${t('name')}</label><input name="name" value="${esc(x.name)}" required maxlength="20">
      <label>${t('area')}</label><input name="area" value="${esc(x.area)}" maxlength="20">
      <label class="check"><input type="checkbox" name="active" ${x.active !== false ? 'checked' : ''}> ${t('shown')}</label>
      <div class="btns"><button type="button" data-a="closeModal">${t('back')}</button><button class="pri">${t('save')}</button></div></form>`);
  },
  tablesMany: () => openModal(`<h2>＋＋ ${t('addMany')}</h2><form data-f="tablesMany">
      <div class="two"><div><label>${t('fromN')}</label><input name="a" type="number" inputmode="numeric" value="1" min="1" max="200" required></div><div><label>${t('toN')}</label><input name="b" type="number" inputmode="numeric" value="10" min="1" max="200" required></div></div>
      <label>${t('area')}</label><input name="area" maxlength="20">
      <div class="btns"><button type="button" data-a="closeModal">${t('back')}</button><button class="pri">${t('save')}</button></div></form>`),
  staffEdit: d => {
    const u = S.staff.find(x => x.id === d.id); const self = u && u.id === S.user.uid;
    const rs = u ? u.roles : ['waiter'];
    openModal(`<h2>${u ? esc(u.name) : '＋ ' + t('staff')}</h2><form data-f="staff" data-id="${d.id || ''}">
      <label>${t('name')}</label><input name="name" value="${esc(u?.name || '')}" required maxlength="40">
      ${u ? `<p class="mut">${t('loginName')}: <b>@${esc(u.login)}</b></p><p class="mut">${t('pinForgot')}</p>` :
        `<label>${t('loginName')}</label><input name="login" required maxlength="30" autocapitalize="none"><label>${t('pin')}</label><input name="pin" inputmode="numeric" maxlength="6" required>`}
      <label>${t('roles')}</label>${['waiter', 'kitchen', 'bar', 'owner'].map(r => `<label class="check"><input type="checkbox" name="r_${r}" ${rs.includes(r) ? 'checked' : ''} ${self && r === 'owner' ? 'disabled' : ''}> ${t(r)}</label>`).join('')}
      ${u ? `<label class="check"><input type="checkbox" name="active" ${u.active ? 'checked' : ''} ${self ? 'disabled' : ''}> ${t('active')}</label>` : ''}
      <div class="btns"><button type="button" data-a="closeModal">${t('back')}</button><button class="pri">${t('save')}</button></div></form>`);
  },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const fn = A[el.dataset.a]; if (fn) { e.preventDefault(); fn(el.dataset, el); }
});

function markServed(id) {
  commit(updateDoc(doc(db, 'tickets', id), { status: 'served', servedAt: serverTimestamp(), servedBy: S.user.uid }), t('served'));
  acked.add(id); saveAcked();
}
function cancelTicket(id, reason) {
  const tk = S.tabTickets.find(x => x.id === id) || S.tickets.find(x => x.id === id);
  reason = String(reason || '').trim();
  if (!tk || reason.length < 3) { toast(t('reason') + '!', true); return; }
  commit(updateDoc(doc(db, 'tickets', id), { status: 'cancelled', cancelAt: serverTimestamp(), cancelBy: S.user.uid, cancelName: S.me.name, reason, prev: tk.status }), t('cancel'));
  closeModal(); render();
}

function sendOrder() {
  const tb = tableById(S.tableId), lines = cartLines();
  if (!tb || !lines.length) return;
  const uid = S.user.uid, now = Date.now(), day = dayKey(now), off = isOffline();
  const b = writeBatch(db);
  const existing = tabsFor(tb.id);
  let tab = existing[0], tabId;
  if (!tab) {
    tabId = doc(collection(db, 'tabs')).id;
    b.set(doc(db, 'tabs', tabId), { tableId: tb.id, tableName: tb.name, status: 'open', by: uid, waiter: uid, waiterName: S.me.name, openedAt: serverTimestamp(), day });
  } else {
    tabId = tab.id;
    if (tab.status === 'bill') b.update(doc(db, 'tabs', tabId), { status: 'open' });
  }
  const sent = [];
  for (const st of ['kitchen', 'bar']) {
    const items = lines.filter(l => l.p.station === st).map(l => ({ p: l.p.id, n: l.p.name, q: l.q, u: l.p.price, note: String(S.notes[l.p.id] || '').trim().slice(0, 80) }));
    if (!items.length) continue;
    const tk = { tabId, tableId: tb.id, tableName: tb.name, station: st, items, status: 'new', by: uid, byName: S.me.name, waiter: tab ? tab.waiter : uid, ts: serverTimestamp(), cts: now, day, offline: off, no: rid() };
    b.set(doc(collection(db, 'tickets')), tk); sent.push(tk);
  }
  commit(b.commit(), t('order') + ' ' + tb.name);
  S.cart = {}; S.notes = {}; closeModal(); S.sentAt = Date.now();
  S.view = 'table'; history.replaceState({ v: 'table' }, '');
  render();
  if (off) showOfflineTicket(sent); else toast('✓ ' + t('sent'));
}

/* ---------------- Forms ---------------- */
const pinOk = p => /^\d{6}$/.test(p);
const F = {
  async setup(f) {
    const v = Object.fromEntries(new FormData(f));
    if (!v.rest.trim() || !v.name.trim() || !norm(v.login)) return toast(t('fill'), true);
    if (!pinOk(v.pin)) return toast(t('pinRule'), true);
    if (v.pin !== v.pin2) return toast(t('pinDiff'), true);
    if (!navigator.onLine) return toast(t('needNet'), true);
    S.busy = true; render();
    try {
      const cred = await createUserWithEmailAndPassword(auth, emailOf(v.login), v.pin);
      const b = writeBatch(db), uid = cred.user.uid;
      b.set(doc(db, 'users', uid), { name: v.name.trim(), login: norm(v.login), roles: ['owner'], active: true, createdAt: serverTimestamp(), by: uid });
      b.set(doc(db, 'public', 'info'), { name: v.rest.trim(), owner: uid, createdAt: serverTimestamp() });
      await b.commit();
      localStorage.setItem('orn_login', norm(v.login));
    } catch (e) { console.error(e); toast(e.code === 'auth/email-already-in-use' ? t('loginTaken') : (e.code || e.message), true); }
    S.busy = false; render();
  },
  async login(f) {
    const v = Object.fromEntries(new FormData(f));
    unlockAudio();
    try { await signInWithEmailAndPassword(auth, emailOf(v.login), v.pin); localStorage.setItem('orn_login', norm(v.login)); }
    catch (e) { console.error(e); toast(e.code === 'auth/network-request-failed' ? t('needNet') : t('wrongLogin'), true); }
  },
  cancel(f) { cancelTicket(f.dataset.id, new FormData(f).get('reason')); },
  prod(f) {
    const v = Object.fromEntries(new FormData(f));
    const price = Math.round(+v.price);
    if (!v.name.trim() || !v.cat.trim() || !(price >= 0)) return toast(t('fill'), true);
    const ref = f.dataset.id ? doc(db, 'products', f.dataset.id) : doc(collection(db, 'products'));
    commit(setDoc(ref, { name: v.name.trim(), price, cat: v.cat.trim(), station: v.station === 'bar' ? 'bar' : 'kitchen', active: !!f.active.checked }), v.name);
    closeModal(); render(); toast('✓ ' + t('save'));
  },
  table(f) {
    const v = Object.fromEntries(new FormData(f)); const name = v.name.trim(); if (!name) return toast(t('fill'), true);
    const old = S.tables.find(x => x.id === f.dataset.id);
    const ref = old ? doc(db, 'tables', old.id) : doc(collection(db, 'tables'));
    const n = parseInt(name, 10);
    commit(setDoc(ref, { name, area: v.area.trim(), sort: old?.sort ?? (isNaN(n) ? 1000 : n), active: !!f.active.checked }), name);
    closeModal(); render();
  },
  tablesMany(f) {
    const v = Object.fromEntries(new FormData(f)); const a = +v.a, z = +v.b;
    if (!(a >= 1 && z >= a && z - a < 100)) return toast(t('fill'), true);
    const have = new Set(S.tables.map(x => x.name)); const b = writeBatch(db);
    for (let i = a; i <= z; i++) if (!have.has(String(i))) b.set(doc(collection(db, 'tables')), { name: String(i), area: v.area.trim(), sort: i, active: true });
    commit(b.commit(), t('tables')); closeModal(); render();
  },
  async staff(f) {
    const v = Object.fromEntries(new FormData(f));
    const old = S.staff.find(x => x.id === f.dataset.id);
    let rs = ['waiter', 'kitchen', 'bar', 'owner'].filter(r => f['r_' + r].checked);
    if (old && old.id === S.user.uid && !rs.includes('owner')) rs.push('owner');
    if (!v.name.trim() || !rs.length) return toast(t('fill'), true);
    if (old) {
      commit(setDoc(doc(db, 'users', old.id), { name: v.name.trim(), login: old.login, roles: rs, active: old.id === S.user.uid ? true : !!f.active.checked, createdAt: old.createdAt || serverTimestamp(), by: old.by || S.user.uid }), v.name);
      closeModal(); render(); return;
    }
    if (!norm(v.login)) return toast(t('fill'), true);
    if (!pinOk(v.pin)) return toast(t('pinRule'), true);
    if (!navigator.onLine) return toast(t('needNet'), true);
    // a second, separate connection creates the account so the owner stays logged in
    const a2 = initializeApp(firebaseConfig, 'mk' + Date.now());
    const au2 = initializeAuth(a2, { persistence: inMemoryPersistence });
    if (EMU) connectAuthEmulator(au2, 'http://127.0.0.1:9099', { disableWarnings: true });
    try {
      const cred = await createUserWithEmailAndPassword(au2, emailOf(v.login), v.pin);
      await setDoc(doc(db, 'users', cred.user.uid), { name: v.name.trim(), login: norm(v.login), roles: rs, active: true, createdAt: serverTimestamp(), by: S.user.uid });
      closeModal(); render(); toast('✓ @' + norm(v.login));
    } catch (e) { console.error(e); toast(e.code === 'auth/email-already-in-use' ? t('loginTaken') : (e.code || e.message), true); }
    finally { signOut(au2).catch(() => { }); deleteApp(a2).catch(() => { }); }
  },
  resto(f) {
    const name = new FormData(f).get('name').trim(); if (!name) return;
    commit(updateDoc(doc(db, 'public', 'info'), { name }), t('restaurant')); toast('✓ ' + t('save'));
  },
  async mypin(f) {
    const v = Object.fromEntries(new FormData(f));
    if (!pinOk(v.pin)) return toast(t('pinRule'), true);
    if (v.pin !== v.pin2) return toast(t('pinDiff'), true);
    try { await updatePassword(auth.currentUser, v.pin); f.reset(); toast('✓ ' + t('changed')); }
    catch (e) { console.error(e); toast(e.code === 'auth/requires-recent-login' ? t('relogin') : e.code === 'auth/network-request-failed' ? t('needNet') : e.code, true); }
  },
};
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-f]'); if (!f) return;
  e.preventDefault(); document.activeElement?.blur?.(); F[f.dataset.f]?.(f);
});

/* ---------------- Start ---------------- */
document.documentElement.lang = ['fr', 'en', 'rn'][lang];
render();
if (CONFIGURED) {
  startPublic();
  onAuthStateChanged(auth, user => {
    stopAll(); S.user = user; S.me = null; S.meLoaded = false;
    if (user) startUser(user.uid); else { S.view = ''; S.alerts = []; showAlert(); }
    render();
  });
}
if ('serviceWorker' in navigator && !EMU) navigator.serviceWorker.register('sw.js').catch(() => { });

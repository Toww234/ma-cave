// Ma Cave — application principale
import { createStore } from './store.js';
import { REGIONS, GRAPES, originOf } from './lists.js';
import { MAP_W, MAP_H, FRANCE, WINE_REGIONS, CENTERS } from './francemap.js';
import { DISH_LABELS, localPairing } from './pairing.js';
import {
  COLORS, TYPES, TEMPLATES, esc, renderPlan, rowCounts, slotLabel, slotsSummary, slotsDetail, occupancy, FORMATS, bottleUnits, zoneCapacity, unitsOf, fillInfo, fillColor, isMulti, describeStorage, capacity,
  slotsIn, storageIdsOf, inStorage, countIn, encodePlaces, placesOf, normalizePlaces, blockedOf,
  bulkSlotMax, planSide, clayetteSideView, bulkMax,
} from './storages.js';

// Numéro de version affiché dans Réglages : à changer à chaque publication.
const VERSION = '1.24.3 (27/12/2026)';
const APP_FILES = ['./', './index.html', './app.js', './store.js', './storages.js', './lists.js', './pairing.js', './francemap.js', './config.js', './styles.css', './sw.js', './manifest.webmanifest'];
const YEAR = new Date().getFullYear();
const norm = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const splitGrapes = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const app = document.getElementById('app');
const modalRoot = document.getElementById('modal');

const S = {
  store: null, user: null, cave: null,
  storages: [], bottles: [], history: [],
  display: (() => { try { return localStorage.getItem('ma-cave-display') || 'list'; } catch { return 'list'; } })(), mapSel: null,
  q: '', color: null, soon: false, stars: null, adv: { regions: [], grapes: [], countries: [], vintages: [], large: false, gift: false }, gifts: false, view: 'cave', tab: 'all', slotFilter: null,
  form: null, sform: null, drink: null, loginMode: 'in',
};

/* ------------------------------------------------------------------ */
/* Icônes                                                               */
/* ------------------------------------------------------------------ */
const I = {
  occ: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 15L15 3M9 21L21 9M3 9l6-6M15 21l6-6"/></svg>',
  swEdit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
  swGlass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l-1 7a3 3 0 01-6 0z"/><path d="M12 13v7M8 21h8"/></svg>',
  swTrash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  map: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B6267" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
  camera: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="#6B4000" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  fork: '<svg viewBox="0 0 24 24" fill="none" stroke="#7A1E33" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v8a2 2 0 004 0V3M9 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"/></svg>',
  temp: '<svg viewBox="0 0 24 24" fill="none" stroke="#24476B" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M14 14.8V5a2 2 0 10-4 0v9.8a4 4 0 104 0z"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#B8E0C2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
};

/* ------------------------------------------------------------------ */
/* Utilitaires                                                          */
/* ------------------------------------------------------------------ */
const storageById = (id) => S.storages.find((s) => s.id === id);
const bottleById = (id) => (S.allBottles || S.bottles).find((b) => b.id === id);
const total = (list) => list.reduce((n, b) => n + (b.quantity || 0), 0);
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };

function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/** Fenêtre de confirmation aux couleurs de l'appli. Renvoie une promesse : true = confirmé. */
function confirmDialog({ title, text = '', ok = 'Confirmer', cancel = 'Annuler', danger = false }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-back dlg-back';
    wrap.innerHTML = `<div class="modal dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlgT" aria-describedby="dlgD">
      <span class="dlg-ico${danger ? ' danger' : ''}" aria-hidden="true">${danger ? '!' : '?'}</span>
      <h2 id="dlgT">${esc(title)}</h2>${text ? `<p id="dlgD">${esc(text)}</p>` : ''}
      <div class="dlg-actions"><button type="button" class="btn ${danger ? 'danger-fill' : 'primary'}" data-r="1">${esc(ok)}</button>
      <button type="button" class="btn" data-r="0">${esc(cancel)}</button></div></div>`;
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    function done(v) { wrap.remove(); document.removeEventListener('keydown', onKey); resolve(v); }
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b) done(b.dataset.r === '1'); else if (e.target === wrap) done(false);
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    wrap.querySelector('[data-r="0"]').focus();
  });
}

/** Liste de choix aux couleurs de l'appli (remplace la liste du téléphone). Renvoie la valeur choisie, ou null. */
function pickDialog({ title, options, current = '' }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-back picker-back';
    const searchable = options.length > 8;
    const rows = (q = '') => options
      .filter((o) => !q || norm(o.label).includes(norm(q)))
      .map((o) => `<button type="button" class="picker-row${String(o.value) === String(current) ? ' on' : ''}" data-v="${esc(o.value)}" role="option" aria-selected="${String(o.value) === String(current)}">
        <span class="picker-label">${o.html || esc(o.label)}</span>
        <svg class="picker-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg></button>`).join('')
      || '<p class="muted" style="margin:8px 4px">Aucun résultat</p>';
    wrap.innerHTML = `<div class="modal picker" role="dialog" aria-modal="true" aria-labelledby="pkT">
      <div class="picker-grab" aria-hidden="true"></div>
      <h2 id="pkT">${esc(title)}</h2>
      ${searchable ? `<label class="search picker-search">${I.search}<span class="sr-only">Rechercher</span><input type="search" placeholder="Rechercher…" autocomplete="off"></label>` : ''}
      <div class="picker-list" role="listbox">${rows()}</div></div>`;
    const onKey = (e) => { if (e.key === 'Escape') done(null); };
    function done(v) { wrap.remove(); document.removeEventListener('keydown', onKey); resolve(v); }
    wrap.addEventListener('click', (e) => {
      e.stopPropagation();
      const r = e.target.closest('.picker-row');
      if (r) done(r.dataset.v); else if (e.target === wrap) done(null);
    });
    const input = wrap.querySelector('.picker-search input');
    if (input) input.addEventListener('input', () => { wrap.querySelector('.picker-list').innerHTML = rows(input.value); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    (wrap.querySelector('.picker-row.on') || wrap.querySelector('.picker-row'))?.focus();
  });
}

function drinkStatus(b) {
  if (b.drink_until && b.drink_until < YEAR) return { key: 'past', label: 'À boire vite' };
  if (b.drink_until && b.drink_until <= YEAR + 1) return { key: 'soon', label: 'À boire bientôt' };
  if (b.drink_from && b.drink_from > YEAR) return { key: 'wait', label: `Attendre ${b.drink_from}` };
  return null;
}

function locationText(b) {
  const sts = storageIdsOf(b).map(storageById).filter(Boolean);
  if (!sts.length) return 'Non rangée';
  const parts = sts.map((st) => { const sum = slotsSummary(st, slotsIn(b, st.id)); return st.name + (sum ? ' · ' + sum : ''); });
  const unplaced = (b.quantity || 0) - (b.slots?.length || 0);
  return parts.join(' / ') + (unplaced > 0 && b.slots?.length ? ` (+${unplaced} non placée${unplaced > 1 ? 's' : ''})` : '');
}

function matchesQuery(b, q) {
  if (!q) return true;
  const hay = [b.name, b.producer, b.appellation, b.region, b.country, b.grapes, b.vintage, b.notes, ...(b.pairings || [])]
    .join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/* ---------- Tris ---------- */
const SORTS = {
  cave: {
    drink: 'À boire en premier', name: 'Appellation (A → Z)', recent: 'Ajout le plus récent', rating: 'Mieux notés',
    vintageNew: 'Millésime récent', vintageOld: 'Millésime ancien', qty: 'Plus grande quantité',
  },
  tastings: { recent: 'Plus récentes', old: 'Plus anciennes', rating: 'Mieux notées', name: 'Nom du vin (A → Z)' },
};
function getSort(view) {
  let v = null;
  try { v = localStorage.getItem('ma-cave-sort-' + view); } catch { /* ignore */ }
  return SORTS[view][v] ? v : Object.keys(SORTS[view])[0];
}
function sortSelect(view) {
  const cur = getSort(view);
  return `<button type="button" class="sort-select" data-action="pick-sort" data-view="${view}" aria-label="Trier : ${SORTS[view][cur]}">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>
    <span>${SORTS[view][cur]}</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`;
}
const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'fr');
// La liste affiche l'appellation en titre (ou le nom s'il n'y en a pas) : c'est elle qui sert à l'ordre alphabétique
const titleOf = (b) => String(b.appellation || '').trim() || String(b.name || '');
const byTitle = (a, b) => titleOf(a).localeCompare(titleOf(b), 'fr', { sensitivity: 'base' }) || byName(a, b) || (a.vintage || 0) - (b.vintage || 0);
function sortBottles(list) {
  const mode = getSort('cave');
  const r = (b) => ratingOf(b)?.avg ?? -1;
  const cmp = {
    drink: (a, b) => (a.drink_until || 9999) - (b.drink_until || 9999) || byTitle(a, b),
    name: byTitle,
    recent: (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')),
    rating: (a, b) => r(b) - r(a) || byTitle(a, b),
    vintageNew: (a, b) => (b.vintage || 0) - (a.vintage || 0) || byTitle(a, b),
    vintageOld: (a, b) => (a.vintage || 9999) - (b.vintage || 9999) || byTitle(a, b),
    qty: (a, b) => (b.quantity || 0) - (a.quantity || 0) || byTitle(a, b),
  }[mode];
  return [...list].sort(cmp);
}
function sortTastings(list) {
  const mode = getSort('tastings');
  const cmp = {
    recent: (a, b) => String(b.drunk_at).localeCompare(String(a.drunk_at)),
    old: (a, b) => String(a.drunk_at).localeCompare(String(b.drunk_at)),
    rating: (a, b) => (b.rating || 0) - (a.rating || 0) || String(b.drunk_at).localeCompare(String(a.drunk_at)),
    name: (a, b) => byName(a, b) || String(b.drunk_at).localeCompare(String(a.drunk_at)),
  }[mode];
  return [...list].sort(cmp);
}

function colorDot(color, lg) { return `<span class="dot${lg ? ' lg' : ''} c-${esc(color || 'rouge')}" aria-hidden="true"></span>`; }

function windowBar(from, until) {
  if (!from && !until) return '';
  const f = from || until - 3, u = until || from + 5;
  const min = Math.min(f, YEAR) - 1, max = Math.max(u, YEAR) + 1, span = max - min;
  const pct = (y) => ((y - min) / span) * 100;
  return `<div class="window" aria-hidden="true"><span class="span" style="left:${pct(f)}%;width:${pct(u) - pct(f)}%"></span><span class="now" style="left:${pct(YEAR + 0.5)}%"></span></div>
  <div class="window-labels"><span>${min}</span><span>aujourd’hui = trait noir</span><span>${max}</span></div>`;
}

function windowText(from, until) {
  if (from && until) return `Idéal entre ${from} et ${until}`;
  if (until) return `Idéal jusqu’en ${until}`;
  if (from) return `À partir de ${from}`;
  return '';
}

async function loadData() {
  const [storages, bottles, members, history] = await Promise.all([
    S.store.listStorages(), S.store.listBottles(), S.store.listMembers().catch(() => null), S.store.listHistory().catch(() => []),
  ]);
  S.storages = storages; S.allBottles = bottles; S.bottles = bottles.filter((b) => (b.quantity || 0) > 0);
  S.history = history || [];
  computeRatings();
  if (members) { S.members = members; S.myRole = members.find((m) => m.user_id === S.user?.id || S.store.mode === 'demo')?.role || 'reader'; }
  else { S.members = []; S.myRole = 'admin'; } // base pas encore mise à jour : comportement d'avant
}

/* ---------- Droits ---------- */
const ROLES = { admin: 'Administrateur', editor: 'Lecture et écriture', reader: 'Lecture seule' };
const isAdmin = () => S.myRole === 'admin';
const canWrite = () => S.myRole === 'admin' || S.myRole === 'editor';
function nameOf(uid) {
  if (!uid) return '';
  const m = (S.members || []).find((x) => x.user_id === uid);
  return m ? (m.user_id === S.user?.id ? 'vous' : m.display_name || m.email) : 'un ancien membre';
}
function byLine(createdBy, createdAt, updatedBy, updatedAt, verbCreate = 'Ajoutée') {
  const d = (x) => new Date(x).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const parts = [];
  if (createdAt) parts.push(`${verbCreate}${createdBy ? ' par ' + esc(nameOf(createdBy)) : ''} le ${d(createdAt)}`);
  if (updatedAt) parts.push(`modifié${verbCreate.endsWith('e') ? 'e' : ''}${updatedBy ? ' par ' + esc(nameOf(updatedBy)) : ''} le ${d(updatedAt)}`);
  return parts.join(' · ');
}
function denied(msg = 'Votre compte est en lecture seule.') { toast(msg); go('#/'); }

/* ---------- Dégustations et notes ---------- */
function tastingBottleId(h) {
  if (h.bottle_id) return h.bottle_id;
  const b = (S.allBottles || []).find((x) => x.name === h.name && (x.vintage ?? null) === (h.vintage ?? null));
  return b?.id || null;
}
function computeRatings() {
  S.ratings = new Map();
  for (const h of S.history) {
    if (!h.rating || h.kind === 'gift') continue;
    const id = tastingBottleId(h);
    if (!id) continue;
    const r = S.ratings.get(id) || { sum: 0, n: 0 };
    r.sum += h.rating; r.n += 1; S.ratings.set(id, r);
  }
}
const ratingOf = (b) => { const r = S.ratings?.get(b.id); return r ? { avg: r.sum / r.n, n: r.n } : null; };
const fmtAvg = (x) => (Math.round(x * 10) / 10).toLocaleString('fr-FR');
const starsText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const canEditTasting = (h) => isAdmin() || (canWrite() && h.by_user === S.user?.id);

/* ------------------------------------------------------------------ */
/* Routeur                                                              */
/* ------------------------------------------------------------------ */
/** Quitter un écran de saisie après enregistrement sans empiler l'historique :
 *  le bouton retour du téléphone ramène alors à la page d'avant la saisie, pas au formulaire. */
function leaveEditTo(target) {
  S.leaveOK = true;
  if (target === S.beforeEdit) history.back();
  else location.replace(location.pathname + location.search + target);
}
const isEditHash = (h) => /^#\/(add|edit|storage)/.test(h || '');
const snapForm = (f) => (f ? JSON.stringify({ ...f, auto: [...f.auto], analyzing: 0, analyzeError: 0, analyzed: 0, editSugg: 0 }) : '');

function unsavedMessage() {
  if (S.form && snapForm(S.form) !== S.formSnap) {
    return S.form.id ? 'Les modifications de cette bouteille seront perdues.' : 'La bouteille en cours de création ne sera pas enregistrée.';
  }
  if (S.sform && JSON.stringify(S.sform) !== S.sformSnap) {
    return S.sform.id ? 'Les modifications de ce rangement seront perdues.' : 'Le rangement en cours de création ne sera pas enregistré.';
  }
  return '';
}

async function route() {
  if (S.restoring) { S.restoring = false; return; } // retour sur la saisie après « Annuler »
  const h = location.hash || '#/';
  if (isEditHash(S.lastHash) && h !== S.lastHash) {
    const msg = unsavedMessage();
    if (msg && !S.leaveOK) {
      // Bouton / geste « retour » du téléphone pendant une saisie : on revient sur la saisie sans créer
      // de nouvel historique (sinon le retour arrière tourne en rond), puis on demande.
      const wentBack = h === (S.beforeEdit || '#/');
      S.restoring = true;
      if (wentBack) history.forward(); else location.replace(location.pathname + location.search + S.lastHash);
      confirmDialog({ title: 'Quitter sans enregistrer ?', text: msg, ok: 'Quitter', cancel: 'Continuer la saisie', danger: true })
        .then((leave) => {
          if (!leave) return;
          S.leaveOK = true;
          if (wentBack) history.back(); else location.hash = h;
        });
      return;
    }
    S.form = null; S.sform = null;
  }
  if (isEditHash(h) && !isEditHash(S.lastHash)) S.beforeEdit = S.lastHash || '#/';
  S.leaveOK = false;
  S.lastHash = h;
  modalRoot.innerHTML = '';
  if (S.store.mode === 'supabase' && !S.user) return renderLogin();
  if (!S.cave) return renderSetup();
  const [, page, id] = h.split('/');
  window.scrollTo(0, 0);
  switch (page) {
    case 'b': return renderBottle(id);
    case 'add': {
      if (!canWrite()) return denied();
      const src = id && bottleById(id);
      S.form = src ? newVintageForm(src) : newForm(); S.formSnap = snapForm(S.form);
      renderForm();
      if (src) document.getElementById('f-vintage')?.focus();
      return;
    }
    case 'edit': { if (!canWrite()) return denied(); const b = bottleById(id); if (!b) return go('#/'); S.form = newForm(b); S.formSnap = snapForm(S.form); return renderForm(); }
    case 'accords': return renderPairing();
    case 'settings': return renderSettings();
    case 'storage': if (!isAdmin()) return denied('Seuls les administrateurs modifient les rangements.'); return renderStorageEditor(id);
    case 'history': [S.history, S.activity] = await Promise.all([S.store.listHistory(), S.store.listActivity().catch(() => [])]); computeRatings(); return renderHistory();
    default: return renderHome();
  }
}

function demoBanner() {
  return S.store.mode === 'demo' ? '<div class="demo-banner">Mode démo : données gardées sur ce téléphone uniquement</div>' : '';
}

/* ------------------------------------------------------------------ */
/* Connexion / création de la cave                                      */
/* ------------------------------------------------------------------ */
function renderLogin(msg = '', isError = false) {
  const signup = S.loginMode === 'up';
  app.innerHTML = `<div class="center-page">
    <p class="brand">Ma Cave</p>
    <p class="muted">${signup ? 'Créez votre compte. Chacun de vous deux crée le sien, puis vous rejoignez la même cave.' : 'Connectez-vous pour retrouver votre cave.'}</p>
    ${msg ? `<div class="notice ${isError ? 'error' : 'info'}">${esc(msg)}</div>` : ''}
    <form id="loginForm" class="list-plain" style="gap:12px">
      ${signup ? '<div class="field"><label for="uname">Prénom</label><input class="input" id="uname" autocomplete="given-name" required></div>' : ''}
      <div class="field"><label for="email">E-mail</label><input class="input" id="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="pw">Mot de passe</label><input class="input" id="pw" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="6" required></div>
      <button class="btn primary block" type="submit">${signup ? 'Créer mon compte' : 'Se connecter'}</button>
    </form>
    <button class="link-btn" data-action="toggle-login">${signup ? 'J’ai déjà un compte' : 'Créer un compte'}</button>
    ${signup ? '' : '<button class="link-btn" data-action="forgot" style="color:var(--muted)">Mot de passe oublié</button>'}
    <p class="muted small" style="text-align:center;margin:0">Version ${VERSION}</p>
  </div>`;
  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const pw = document.getElementById('pw').value;
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = signup ? 'Création du compte…' : 'Connexion…';
    try {
      if (signup) {
        const r = await S.store.signUp(email, pw, document.getElementById('uname')?.value.trim());
        if (r.needsConfirm) { S.loginMode = 'in'; return renderLogin('Compte créé. Ouvrez le lien de confirmation reçu par e-mail, puis connectez-vous.'); }
      } else {
        await S.store.signIn(email, pw);
      }
      // onAuth prend le relais
    } catch (err) { renderLogin(err.message, true); }
  };
}

function renderSetup(msg = '') {
  const shared = S.store.mode === 'supabase';
  app.innerHTML = `<div class="center-page">
    <p class="brand">Bienvenue</p>
    <p class="muted">Créez votre cave, ou rejoignez celle de votre partenaire avec son code d’invitation.</p>
    ${msg ? `<div class="notice error">${esc(msg)}</div>` : ''}
    <form id="createForm" class="card">
      <h2>Créer notre cave</h2>
      <div class="field"><label for="caveName">Nom de la cave</label><input class="input" id="caveName" value="Notre cave" required></div>
      <p class="muted small" style="margin:0">4 rangements de départ seront créés (meuble à cubes, cave à vin, casier bois, portant) : vous pourrez les ajuster.</p>
      <button class="btn primary" type="submit">Créer</button>
    </form>
    ${shared ? `<form id="joinForm" class="card">
      <h2>Rejoindre une cave</h2>
      <div class="field"><label for="code">Code d’invitation</label><input class="input" id="code" autocapitalize="characters" placeholder="ex. 7F3A9C" required></div>
      <button class="btn" type="submit">Rejoindre</button>
    </form>
    <button class="link-btn" data-action="logout" style="color:var(--muted)">Se déconnecter</button>` : ''}
  </div>`;
  document.getElementById('createForm').onsubmit = async (e) => {
    e.preventDefault(); e.target.querySelector('button').disabled = true;
    try { S.cave = await S.store.createCave(document.getElementById('caveName').value.trim() || 'Notre cave'); await start(); }
    catch (err) { renderSetup(err.message); }
  };
  const jf = document.getElementById('joinForm');
  if (jf) jf.onsubmit = async (e) => {
    e.preventDefault(); e.target.querySelector('button').disabled = true;
    try { S.cave = await S.store.joinCave(document.getElementById('code').value.trim()); await start(); }
    catch (err) { renderSetup(err.message); }
  };
}

/* ------------------------------------------------------------------ */
/* Accueil                                                              */
/* ------------------------------------------------------------------ */
/* ---------- Plus de filtres : région, cépage, pays, millésime, format, cadeau ---------- */
const grapesOf = (b) => String(b.grapes || '').split(',').map((x) => x.trim()).filter(Boolean);
const vintageKey = (b) => (b.vintage ? String(b.vintage) : 'NM');
function advCount() { const a = S.adv; return a.regions.length + a.grapes.length + a.countries.length + a.vintages.length + (a.large ? 1 : 0) + (a.gift ? 1 : 0); }
function advMatch(b) {
  const a = S.adv;
  if (a.regions.length && !a.regions.includes(b.region || '')) return false;
  if (a.countries.length && !a.countries.includes(b.country || '')) return false;
  if (a.vintages.length && !a.vintages.includes(vintageKey(b))) return false;
  if (a.grapes.length) { const g = grapesOf(b).map((x) => x.toLowerCase()); if (!a.grapes.some((x) => g.includes(x.toLowerCase()))) return false; }
  if (a.large && b.format !== 'large') return false;
  if (a.gift && !b.gift_from) return false;
  return true;
}
/** Valeurs présentes dans la cave, avec le nombre de bouteilles, triées par fréquence. */
function facet(getValues) {
  const m = new Map();
  for (const b of S.bottles) for (const v of getValues(b)) if (v) m.set(v, (m.get(v) || 0) + (b.quantity || 0));
  return [...m].sort((x, y) => y[1] - x[1] || String(x[0]).localeCompare(String(y[0]), 'fr'));
}
function renderFilterSheet() {
  const a = S.adv;
  const n = total(filteredBottles({ ignoreTab: true }));
  // Une liste déroulante par filtre (valeurs présentes dans la cave)
  // Un champ par filtre : il ouvre une liste de choix aux couleurs de l'appli
  S.advLists = {};
  const select = (title, key, values, all, fmt = (v) => v) => {
    if (!values.length) return '';
    S.advLists[key] = { title, options: [{ value: '', label: all }, ...values.map((v) => ({ value: String(v), label: String(fmt(v)) }))] };
    const cur = a[key][0];
    return `<div class="field"><span class="label">${title}</span>
      <button type="button" class="input picker-field${cur ? ' set' : ''}" data-action="pick-adv" data-k="${key}"><span>${esc(cur ? fmt(cur) : all)}</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>`;
  };
  const names = (getter) => facet(getter).map(([v]) => v).sort((x, y) => String(x).localeCompare(String(y), 'fr'));
  const vintages = facet((b) => [vintageKey(b)]).map(([v]) => v).sort((x, y) => (x === 'NM') - (y === 'NM') || String(y).localeCompare(String(x)));
  modalRoot.innerHTML = `<div class="modal-back" data-action="modal-close"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="fTitle">
    <div class="row-between"><h2 id="fTitle">Plus de filtres</h2>${advCount() ? '<button class="link-btn" data-action="adv-clear">Tout effacer</button>' : ''}</div>
    ${select('Région', 'regions', names((b) => [b.region]), 'Toutes les régions')}
    ${select('Cépage', 'grapes', names(grapesOf), 'Tous les cépages')}
    ${select('Pays', 'countries', names((b) => [b.country]), 'Tous les pays')}
    ${select('Millésime', 'vintages', vintages, 'Tous les millésimes', (v) => (v === 'NM' ? 'Non millésimé' : v))}
    <div class="field"><span class="label">Format</span>
      <button type="button" class="input picker-field${a.large ? ' set' : ''}" data-action="pick-flag" data-k="large"><span>${a.large ? 'Bouteilles larges uniquement' : 'Tous les formats'}</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>
    <div class="field"><span class="label">Provenance</span>
      <button type="button" class="input picker-field${a.gift ? ' set' : ''}" data-action="pick-flag" data-k="gift"><span>${a.gift ? 'Reçues en cadeau' : 'Toutes'}</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>
    <button class="btn primary" data-action="modal-close">Voir ${n} bouteille${n > 1 ? 's' : ''}</button>
  </div></div>`;
}

function advChips() {
  const a = S.adv, out = [];
  for (const [k, label] of [['regions', ''], ['grapes', ''], ['countries', ''], ['vintages', '']]) {
    for (const v of a[k]) out.push(`<button class="chip small-chip active-filter" data-action="adv-toggle" data-k="${k}" data-v="${esc(v)}" aria-label="Retirer le filtre ${esc(v)}">${esc(v === 'NM' ? 'Non millésimé' : v)} ✕</button>`);
  }
  if (a.large) out.push('<button class="chip small-chip active-filter" data-action="adv-flag" data-k="large">Larges ✕</button>');
  if (a.gift) out.push('<button class="chip small-chip active-filter" data-action="adv-flag" data-k="gift">Cadeaux ✕</button>');
  return out.join('');
}

function filteredBottles({ ignoreTab = false } = {}) {
  return S.bottles.filter((b) => {
    if (!matchesQuery(b, S.q)) return false;
    if (S.color && b.color !== S.color) return false;
    if (S.soon) { const st = drinkStatus(b); if (!st || st.key === 'wait') return false; }
    if (S.stars) { const r = ratingOf(b); if (!r || r.avg < S.stars - 0.05) return false; } // « 3 ★ et + » : moyenne ≥ 3
    if (!advMatch(b)) return false;
    if (!ignoreTab) {
      if (S.tab === 'none' && storageIdsOf(b).some(storageById)) return false;
      if (S.tab !== 'all' && S.tab !== 'none' && !inStorage(b, S.tab)) return false;
      if (S.slotFilter && !slotsIn(b, S.tab).includes(S.slotFilter)) return false;
    }
    return true;
  });
}

function renderHome() {
  // On garde la position de défilement des filtres, des onglets et de la page (sinon tout revient au début)
  const keep = {
    chips: document.querySelector('.home-head .scroll-x')?.scrollLeft,
    tabs: document.querySelector('nav.tabs')?.scrollLeft,
    y: document.querySelector('.home-head') ? window.scrollY : null,
  };
  renderHomeInner();
  const chipsEl = document.querySelector('.home-head .scroll-x'), tabsEl = document.querySelector('nav.tabs');
  if (keep.chips != null && chipsEl && !S.resetChips) chipsEl.scrollLeft = keep.chips;
  S.resetChips = false;
  if (keep.tabs != null && tabsEl) tabsEl.scrollLeft = keep.tabs;
  if (keep.y != null) window.scrollTo(0, keep.y);
}

function renderHomeInner() {
  if (S.tab !== 'all' && S.tab !== 'none' && !storageById(S.tab)) S.tab = 'all';
  const unplaced = S.bottles.filter((b) => !storageIdsOf(b).some(storageById));
  const starOptions = [['', 'Toutes les notes'], ['5', '★★★★★ 5'], ['4', '★★★★ 4 et +'], ['3', '★★★ 3 et +'], ['2', '★★ 2 et +'], ['1', '★ 1 et + (notés)']];
  const starSelect = `<button type="button" class="note-select${S.stars ? ' active' : ''}" data-action="pick-stars" aria-label="Filtrer par note">
    <span class="row-label">Note</span><span>${starOptions.find(([v]) => v === String(S.stars || ''))[1]}</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`;
  // 1re ligne : types de vin (ou « Offertes ») ; 2e ligne : les notes
  const chips = S.view === 'tastings'
    ? `<button class="chip" data-action="gifts" aria-pressed="${S.gifts}">Offertes</button>`
    : Object.entries(COLORS).map(([k, label]) =>
      `<button class="chip" data-action="color" data-v="${k}" aria-pressed="${S.color === k}">${colorDot(k)}${label}</button>`).join('')
      + `<button class="chip" data-action="soon" aria-pressed="${S.soon}"><span class="dot" style="background:#E0A030" aria-hidden="true"></span>À boire bientôt</button>`;
  const nTastings = S.history.length;
  const tabs = [{ id: 'all', label: 'Toutes', n: total(S.bottles) },
    ...S.storages.map((s) => ({ id: s.id, label: s.name, n: S.bottles.reduce((n, b) => n + countIn(b, s.id), 0) })),
    ...(unplaced.length ? [{ id: 'none', label: 'Non rangées', n: total(unplaced) }] : [])]
    .map((t) => `<button class="tab" data-action="tab" data-v="${esc(t.id)}" aria-pressed="${S.tab === t.id}">${esc(t.label)}<small>${t.n}</small></button>`).join('');

  app.innerHTML = `${demoBanner()}
  <header class="home-head">
    <div class="home-title">
      <div><p class="sub">${total(S.bottles)} bouteille${total(S.bottles) > 1 ? 's' : ''} · ${S.storages.length} rangement${S.storages.length > 1 ? 's' : ''}</p><h1>${esc(S.cave.name)}</h1></div>
      <a class="icon-btn" href="#/settings" aria-label="Réglages, rangements et historique">${I.gear}</a>
    </div>
    <div class="segmented" role="group" aria-label="Affichage">
      <button data-action="view" data-v="cave" aria-pressed="${S.view === 'cave'}">La cave <small>${total(S.bottles)}</small></button>
      <button data-action="view" data-v="tastings" aria-pressed="${S.view === 'tastings'}">Dégustations <small>${nTastings}</small></button>
    </div>
    <label class="search">${I.search}<span class="sr-only">Rechercher</span>
      <input id="search" type="search" value="${esc(S.q)}" placeholder="${S.view === 'tastings' ? 'Vin, commentaire, personne…' : 'Nom, domaine, appellation, millésime…'}" autocomplete="off"></label>
    ${S.view === 'cave' && S.bottles.length ? `<a class="pairing-link" href="#/accords">${I.fork}<span>Quel vin pour ce plat ?</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : ''}
    <div class="filter-rows">
      <div class="scroll-x" role="group" aria-label="${S.view === 'tastings' ? 'Filtres' : 'Type de vin'}">${chips}</div>
      <div class="filter-line">${starSelect}${S.view === 'cave' ? `<button type="button" class="chip more-filters${advCount() ? ' on' : ''}" data-action="more-filters">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>
        Filtres${advCount() ? ` (${advCount()})` : ''}</button>` : ''}</div>
      ${S.view === 'cave' && advCount() ? `<div class="scroll-x" role="group" aria-label="Filtres actifs">${advChips()}</div>` : ''}
    </div>
  </header>
  ${S.view === 'cave' ? `<nav class="tabs" aria-label="Rangements">${tabs}</nav>` : ''}
  <div class="page" id="homeBody" style="padding-top:16px">${homeBody()}</div>
  ${canWrite() && S.view === 'cave' ? `<a class="fab" href="#/add">${I.plus}Ajouter</a>` : ''}`;
}

function filteredTastings() {
  return S.history.filter((h) => {
    if (S.stars && (!h.rating || h.rating < S.stars)) return false;
    if (S.gifts && h.kind !== 'gift') return false;
    if (S.q) {
      const fake = { name: h.name, producer: h.appellation, notes: [h.comment, h.recipient, nameOf(h.by_user)].join(' '), vintage: h.vintage };
      if (!matchesQuery(fake, S.q)) return false;
    }
    return true;
  });
}

function tastingItem(h) {
  const gift = h.kind === 'gift';
  const when = new Date(h.drunk_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const row = `<button type="button" class="bottle tasting" data-action="tasting-open" data-v="${esc(h.id)}">${colorDot(h.color, true)}
    <span class="bottle-main"><span class="bottle-name">${esc(h.name)}${h.vintage ? ` <span class="muted">${esc(h.vintage)}</span>` : ''}</span>
      ${gift ? `<span class="pills"><span class="pill gift">Offerte${h.recipient ? ' à ' + esc(h.recipient) : ''}</span></span>`
        : h.rating ? `<span class="stars-txt" aria-label="${h.rating} sur 5">${starsText(h.rating)}</span>` : '<span class="muted small">Pas de note</span>'}
      ${h.comment ? `<span class="small comment">${esc(h.comment)}</span>` : ''}
      <span class="muted small">${when}${h.by_user ? ' · ' + esc(nameOf(h.by_user)) : ''}</span></span></button>`;
  if (!canEditTasting(h)) return row;
  return `<div class="swipe" data-left-only="1"><button type="button" class="swipe-act left del" data-action="sw-del-tasting" data-v="${esc(h.id)}" tabindex="-1"><span class="in">${I.swTrash}<span>Supprimer</span></span></button>${row}</div>`;
}

function homeBody() {
  if (S.view === 'tastings') {
    const list = sortTastings(filteredTastings());
    const rated = list.filter((h) => h.rating && h.kind !== 'gift');
    return `<div class="row-between"><h2 style="margin:0;font-size:16px">${list.length} dégustation${list.length > 1 ? 's' : ''}${rated.length ? ` <span class="muted small" style="font-family:Inter;font-weight:500">· moy. ${fmtAvg(rated.reduce((n, h) => n + h.rating, 0) / rated.length)} ★</span>` : ''}</h2>
      ${sortSelect('tastings')}</div>
      ${list.map(tastingItem).join('') || `<p class="empty">${S.history.length ? 'Aucune dégustation ne correspond à ces filtres.' : 'Pas encore de dégustation. Sur la fiche d’une bouteille, touchez « Bue ou offerte ».'}</p>`}`;
  }
  let html = '';
  const st = storageById(S.tab);
  const results = sortBottles(filteredBottles());
  if (st && S.occ?.sid === st.id) return html + renderOccEdit(st);
  if (S.occ) S.occ = null;
  if (st) {
    const active = S.q || S.color || S.soon || S.stars || advCount();
    const hits = new Set(active ? filteredBottles({ ignoreTab: true }).flatMap((b) => slotsIn(b, st.id)) : []);
    if (S.slotFilter) hits.add(S.slotFilter);
    // Cave à clayettes : la vue de côté en haut, pour voir d'un coup d'œil (clayette touchée, sinon la dernière vue)
    let side = '';
    if (st.type === 'clayettes') {
      S.sideRow ||= {};
      const m = /^c(\d+)-/.exec(S.slotFilter || '');
      if (m) S.sideRow[st.id] = +m[1];
      const row = Math.min(st.config?.rows || 1, S.sideRow[st.id] || 1);
      side = clayetteSideView(st, S.bottles, m ? S.slotFilter : `c${row}-ab1`, { nav: true, highlight: !!m });
    }
    html += `<section class="card"><div class="row-between"><h2>${esc(st.name)}</h2><span class="muted small">${describeStorage(st)}</span></div>
      ${side}
      ${renderPlan(st, S.bottles, { hits, interactive: true })}
      <div class="legend">${Object.entries(COLORS).map(([k, l]) => `<span>${colorDot(k)}${l}</span>`).join('')}${blockedOf(st).length ? '<span><span class="dot hatch" aria-hidden="true"></span>Occupé (hors cave)</span>' : ''}</div>
      <p class="muted small" style="margin:0">Touchez un emplacement pour voir ce qu’il contient.${active ? ' En surbrillance : ce qui correspond à votre recherche.' : ''}</p>
      ${isAdmin() ? `<button type="button" class="occ-btn" data-action="occ-start">${I.occ}Occuper des places</button>` : ''}</section>`;
  }
  if (S.slotFilter && st) {
    html += `<div class="filter-note"><span>${esc(slotLabel(st, S.slotFilter))}</span><button data-action="clear-slot" aria-label="Retirer le filtre d’emplacement">Tout voir ✕</button></div>`;
  }
  const title = S.tab === 'all' ? 'Toutes' : S.tab === 'none' ? 'Non rangées' : st?.name || '';
  const mode = S.display === 'map' ? 'map' : 'list';
  html += `<div class="segmented display-toggle" role="group" aria-label="Affichage des vins">
    <button data-action="display" data-v="list" aria-pressed="${mode === 'list'}">${I.list}Liste</button>
    <button data-action="display" data-v="map" aria-pressed="${mode === 'map'}">${I.map}Carte</button></div>`;
  if (mode === 'map' && results.length) return html + renderWineMap(results);
  html += `<div class="row-between"><h2 style="margin:0;font-size:16px">${esc(title)} · ${total(results)}</h2>${sortSelect('cave')}</div>`;
  if (canWrite() && results.length && !swipeKnown()) html += '<p class="swipe-hint">Astuce : glissez un vin vers la gauche pour le modifier, vers la droite pour indiquer qu’il est bu.</p>';
  html += groupBottles(results).map(bottleItem).join('');
  if (!results.length) {
    html += S.bottles.length
      ? '<p class="empty">Aucune bouteille ne correspond. Essayez un autre mot ou retirez un filtre.</p>'
      : '<p class="empty">Votre cave est vide. Touchez « Ajouter » pour photographier une première étiquette.</p>';
  }
  return html;
}

/* ---------- Mode carte ---------- */
function renderWineMap(results) {
  const qty = (b) => (S.tab !== 'all' && S.tab !== 'none' ? countIn(b, S.tab) : (b.quantity || 0));
  const fr = {}, abroad = {}, wines = {}; let unknown = 0;
  const keyOf = (b) => { const o = originOf(b); return o.kind === 'fr' ? 'r:' + o.region : o.kind === 'abroad' ? 'c:' + o.country : 'u:'; };
  for (const b of results) {
    const o = originOf(b), n = qty(b);
    if (o.kind === 'fr') fr[o.region] = (fr[o.region] || 0) + n;
    else if (o.kind === 'abroad') abroad[o.country] = (abroad[o.country] || 0) + n;
    else unknown += n;
    // Appellations différentes par zone (l'appellation, ou le nom à défaut) : c'est le chiffre affiché
    const k = keyOf(b); (wines[k] ||= new Set()).add(norm(titleOf(b)).trim());
  }
  const apps = (k) => wines[k]?.size || 0;
  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const sel = S.mapSel && (S.mapSel.startsWith('r:') ? fr[S.mapSel.slice(2)] : S.mapSel.startsWith('c:') ? abroad[S.mapSel.slice(2)] : unknown) ? S.mapSel : null;
  const label = (r) => r.replace('Vallée du ', '');
  let svg = `<svg viewBox="-4 -4 ${MAP_W + 8} ${MAP_H + 8}" class="fmap" role="img" aria-label="Carte des vins de France"><path d="${FRANCE}" class="land"/>`;
  for (const [r, p] of Object.entries(WINE_REGIONS)) {
    const cls = `wreg${fr[r] ? ' has' : ''}${sel === 'r:' + r ? ' sel' : ''}`;
    svg += `<g class="${cls}"${fr[r] ? ` data-action="map-pick" data-v="r:${esc(r)}" role="button" aria-label="${esc(r)} : ${plural(apps('r:' + r), 'appellation')}, ${plural(fr[r], 'bouteille')}"` : ''}><path d="${p.fill}" class="f"/><path d="${p.border}" class="b"/></g>`;
  }
  const labels = [];
  for (const [r, [x, y]] of Object.entries(CENTERS)) {
    const n = fr[r] ? apps('r:' + r) : 0;
    if (!n) { labels.push(`<text x="${x}" y="${y + 3}" class="lab off">${esc(label(r))}</text>`); continue; }
    const rad = 6.5 + 2.4 * Math.sqrt(n);
    svg += `<g class="bubble${sel === 'r:' + r ? ' sel' : ''}" data-action="map-pick" data-v="r:${esc(r)}"><circle cx="${x}" cy="${y}" r="${rad.toFixed(1)}"/><text x="${x}" y="${y + 3.6}" class="cnt">${n}</text></g>`;
    labels.push(`<text x="${x}" y="${(y + rad + 9).toFixed(1)}" class="lab">${esc(label(r))}</text>`);
  }
  svg += labels.join('') + '</svg>';
  // Pastilles : nombre d'appellations, puis nombre de bouteilles entre parenthèses
  const chip = (key, text, n) => `<button type="button" class="chip" data-action="map-pick" data-v="${esc(key)}" aria-pressed="${sel === key}">${esc(text)}<b>${apps(key)}</b><span class="chip-qty">(${n} bouteille${n > 1 ? 's' : ''})</span></button>`;
  const abroadList = Object.entries(abroad).sort((a, b) => b[1] - a[1]);
  let html = `<section class="mapcard">${svg}
    ${abroadList.length || unknown ? `<div class="abroad">${abroadList.length ? `<span class="muted small">Hors de France</span><div class="pills">${abroadList.map(([c, n]) => chip('c:' + c, c, n)).join('')}</div>` : ''}
      ${unknown ? `<div class="pills">${chip('u:', 'Région non précisée', unknown)}</div>` : ''}</div>` : ''}
  </section>`;
  if (sel) {
    const list = results.filter((b) => keyOf(b) === sel);
    const name = sel === 'u:' ? 'Région non précisée' : sel.slice(2);
    const n = list.reduce((m, b) => m + qty(b), 0);
    html += `<section class="map-sel"><div class="row-between"><h2 style="margin:0;font-size:16px">${esc(name)} · ${plural(apps(sel), 'appellation')} · ${plural(n, 'bouteille')}</h2>
      <button class="icon-btn ghost" data-action="map-pick" data-v="" aria-label="Fermer">${I.close}</button></div>
      ${groupBottles(list).map(bottleItem).join('')}</section>`;
  } else html += '<p class="muted small" style="margin:0">Touchez une région ou un pays pour voir ses vins. Le chiffre = nombre d’appellations.</p>';
  return html;
}

/* ---------- Places occupées hors cave (admins) ---------- */
function renderOccEdit(st) {
  const o = S.occ;
  const sel = new Map(); for (const k of o.slots) sel.set(k, (sel.get(k) || 0) + 1);
  return `<div class="occ-bar"><b>Touchez les places à occuper</b><span>${isMulti(st) ? 'Dans un triangle, chaque toucher ajoute une bouteille. ' : 'Touchez une place libre ; touchez-la à nouveau pour la retirer. '}Les vins déjà rangés ne changent pas.</span></div>
    <div class="field"><label for="occLabel">Ce que c’est (facultatif)</label><input class="input" id="occLabel" value="${esc(o.label)}" placeholder="ex. Jus de pomme, bières…" autocomplete="off"></div>
    <section class="card"><div class="row-between"><h2>${esc(st.name)}</h2><span class="muted small">${o.slots.length} place${o.slots.length > 1 ? 's' : ''}</span></div>
      ${renderPlan(st, S.bottles, { interactive: true, selected: sel, selectedUnits: (k) => (sel.get(k) || 0) * 2, selectedColor: 'blocked', selectedFormat: 'standard' })}
      ${o.slots.length ? `<div class="sel-list">${[...sel].map(([k, n]) => `<span class="sel-chip">${esc(slotLabel(st, k))}${n > 1 ? ' ×' + n : ''}<button type="button" data-action="occ-unslot" data-v="${esc(k)}" aria-label="Retirer ${esc(slotLabel(st, k))}">×</button></span>`).join('')}</div>` : ''}
    </section>
    <div class="occ-actions"><button type="button" class="btn" data-action="occ-cancel">Annuler</button>
      <button type="button" class="btn primary" data-action="occ-save" ${o.slots.length ? '' : 'disabled'}>Enregistrer${o.slots.length ? ` ${o.slots.length} place${o.slots.length > 1 ? 's' : ''}` : ''}</button></div>`;
}

function occSlot(key) {
  const o = S.occ, st = storageById(o.sid);
  if (!st) return;
  const occ = occupancy(st, S.bottles)[key] || [];
  const bulk = bulkSlotMax(st, key);
  if (bulk) {
    if (occ.length + o.slots.filter((k) => k === key).length + 1 > bulk) { toast(`Le vrac est plein (${bulk} bouteilles max)`); return; }
    o.slots.push(key);
  } else if (isMulti(st)) {
    const mine = o.slots.filter((k) => k === key).length;
    if (unitsOf(occ) + (mine + 1) * 2 > zoneCapacity(st)) { toast(`Ce triangle est plein (${zoneCapacity(st) / 2} bouteilles normales max)`); return; }
    o.slots.push(key);
  } else if (o.slots.includes(key)) o.slots = o.slots.filter((k) => k !== key);
  else if (occ.length) { toast(`Place prise par : ${occ[0].name}`); return; }
  else o.slots.push(key);
  document.getElementById('homeBody').innerHTML = homeBody();
}

async function saveBlocked(st, blocked, msg) {
  try {
    await S.store.saveStorage({ ...st, config: { ...st.config, blocked } });
    await loadData();
    S.occ = null; modalRoot.innerHTML = '';
    toast(msg); renderHome();
  } catch (e) { toast('Erreur : ' + e.message, 4500); }
}

/** Toucher une place occupée : ce que c'est, et la libérer. */
function openBlockedSheet(st, key) {
  const groups = blockedOf(st).filter((g) => (g.slots || []).includes(key));
  const wines = S.bottles.filter((b) => slotsIn(b, st.id).includes(key));
  const when = (g) => g.at ? new Date(g.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
  modalRoot.innerHTML = `<div class="modal-back" data-action="modal-close"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="occT">
    <h2 id="occT">${esc(slotLabel(st, key))}</h2>
    ${groups.map((g) => { const here = g.slots.filter((k) => k === key).length; return `<div class="occ-info"><span class="dot hatch lg" aria-hidden="true"></span><span><strong>Occupé${g.label ? ' : ' + esc(g.label) : ''}</strong><br>
      <span class="muted small">${here > 1 ? `${here} ici · ` : ''}${g.slots.length} place${g.slots.length > 1 ? 's' : ''} dans ce rangement${g.by ? ` · ajouté par ${esc(nameOf(g.by))}` : ''}${when(g) ? ` le ${when(g)}` : ''}</span></span></div>
      ${isAdmin() ? `<div class="occ-actions"><button type="button" class="btn" data-action="occ-free-one" data-g="${esc(g.id)}" data-k="${esc(key)}">Libérer cette place</button>
        ${g.slots.length > 1 ? `<button type="button" class="btn danger-text" data-action="occ-free-all" data-g="${esc(g.id)}">Tout libérer (${g.slots.length})</button>` : ''}</div>` : ''}`; }).join('')}
    ${wines.length ? `<button type="button" class="link-btn" data-action="occ-show-wines" data-k="${esc(key)}">Voir aussi le${wines.length > 1 ? 's' : ''} vin${wines.length > 1 ? 's' : ''} de cette place</button>` : ''}
    <button type="button" class="btn" data-action="modal-close">Fermer</button>
  </div></div>`;
}

/** Fiche « Autre » (jus, bières…) → places occupées, puis on supprime la fiche. */
async function convertToBlocked(b) {
  const places = placesOf(b);
  const ids = Object.keys(places).filter((id) => places[id].length && storageById(id));
  if (!ids.length) { toast('Cette fiche n’a pas de place sur un plan : supprimez-la simplement.', 4000); return; }
  const n = ids.reduce((m, id) => m + places[id].length, 0);
  if (!(await confirmDialog({ title: 'En faire des places occupées ?', text: `Les ${n} place${n > 1 ? 's' : ''} de « ${b.name} » resteront marquées comme occupées sur le plan, et la fiche sera supprimée.`, ok: 'Convertir' }))) return;
  try {
    for (const id of ids) {
      const st = storageById(id);
      const blocked = [...blockedOf(st), { id: crypto.randomUUID?.() || String(Date.now()) + id, label: b.name, slots: places[id], by: S.user?.id || null, at: new Date().toISOString() }];
      await S.store.saveStorage({ ...st, config: { ...st.config, blocked } });
    }
    await S.store.deleteBottle(b.id);
    await loadData();
    toast('Places occupées enregistrées, fiche supprimée');
    go('#/');
  } catch (e) { toast('Erreur : ' + e.message, 4500); }
}

/** Plusieurs millésimes sur la ligne : on demande lequel. */
async function pickVintage(idsCsv, title, inStock = false) {
  const list = String(idsCsv || '').split(',').map(bottleById).filter((b) => b && (!inStock || (b.quantity || 0) > 0))
    .sort((a, b) => (a.vintage || 0) - (b.vintage || 0));
  if (list.length <= 1) return list[0]?.id || null;
  return pickDialog({ title, options: list.map((b) => ({ value: b.id, label: `${b.vintage || 'Non millésimé'} · ${b.quantity || 0} bouteille${(b.quantity || 0) > 1 ? 's' : ''}` })) });
}

/* ---------- Glisser une ligne (gestes « swipe ») ---------- */
const swipeKnown = () => { try { return localStorage.getItem('ma-cave-swipe-ok') === '1'; } catch { return true; } };
const SWIPE_W = 96; // largeur du bouton révélé
function closeSwipes(except) {
  for (const w of document.querySelectorAll('.swipe.open')) {
    if (w === except) continue;
    w.classList.remove('open', 'open-left', 'open-right', 'show-left', 'show-right');
    const r = w.lastElementChild; if (r) r.style.transform = '';
  }
}
(function swipeEngine() {
  let st = null, suppressClick = false;
  document.addEventListener('pointerdown', (e) => {
    const w = e.target.closest('.swipe');
    if (!w || e.target.closest('.swipe-act') || e.pointerType === 'mouse' && e.button !== 0) { if (!w) closeSwipes(); return; }
    closeSwipes(w);
    const row = w.lastElementChild;
    const base = w.classList.contains('open-left') ? SWIPE_W : w.classList.contains('open-right') ? -SWIPE_W : 0;
    st = { w, row, x0: e.clientX, y0: e.clientY, base, dx: 0, active: false, id: e.pointerId };
  });
  document.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
    if (!st.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; } // défilement vertical
      if (Math.abs(dx) < 10) return;
      st.active = true; st.w.classList.add('dragging');
    }
    const hasLeft = !!st.w.querySelector('.swipe-act.left'), hasRight = !!st.w.querySelector('.swipe-act.right');
    let x = st.base + dx;
    if (!hasLeft) x = Math.min(0, x);
    if (!hasRight) x = Math.max(0, x);
    const max = st.w.offsetWidth;
    x = Math.max(-max, Math.min(max, x));
    st.dx = x;
    st.w.classList.toggle('show-left', x > 0); st.w.classList.toggle('show-right', x < 0);
    st.row.style.transform = `translateX(${x}px)`;
  });
  const end = (e) => {
    if (!st || e.pointerId !== st.id) return;
    const { w, row, dx, active } = st; st = null;
    w.classList.remove('dragging');
    if (!active) return;
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 350);
    const full = w.offsetWidth * 0.6;
    if (Math.abs(dx) > full) { // glissé jusqu'au bout : action directe
      row.style.transform = '';
      w.classList.remove('open', 'open-left', 'open-right', 'show-left', 'show-right');
      w.querySelector(dx > 0 ? '.swipe-act.left' : '.swipe-act.right')?.click();
      return;
    }
    if (Math.abs(dx) > SWIPE_W * 0.5 && !swipeKnown()) { // geste découvert : on retire l'astuce
      try { localStorage.setItem('ma-cave-swipe-ok', '1'); } catch { /* ignore */ }
      document.querySelector('.swipe-hint')?.remove();
    }
    if (Math.abs(dx) > SWIPE_W * 0.5) {
      const left = dx > 0;
      row.style.transform = `translateX(${left ? SWIPE_W : -SWIPE_W}px)`;
      w.classList.add('open', left ? 'open-left' : 'open-right'); w.classList.remove(left ? 'open-right' : 'open-left');
    } else { row.style.transform = ''; w.classList.remove('open', 'open-left', 'open-right', 'show-left', 'show-right'); }
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('dragstart', (e) => { if (e.target.closest?.('.swipe')) e.preventDefault(); }); // pas de « glisser le lien »
  document.addEventListener('pointercancel', (e) => { if (st && e.pointerId === st.id) { st.row.style.transform = ''; st.w.classList.remove('dragging'); st = null; } });
  // Après un glissement, ou ligne ouverte : le toucher referme au lieu d'ouvrir la fiche
  document.addEventListener('click', (e) => {
    const w = e.target.closest('.swipe');
    if (e.target.closest('.swipe-act')) return; // les boutons d'action passent toujours
    if (suppressClick && w) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (w && w.classList.contains('open') && !e.target.closest('.swipe-act')) { e.preventDefault(); e.stopImmediatePropagation(); closeSwipes(); }
  }, true);
})();

/* ---------- Pas de défilement de la page derrière une fenêtre ---------- */
(function scrollLock() {
  let lockedY = null, lockHash = '';
  const sync = () => {
    const open = !!document.querySelector('.modal-back');
    const b = document.body;
    if (open && lockedY === null) {
      lockedY = window.scrollY; lockHash = location.hash;
      Object.assign(b.style, { position: 'fixed', top: `-${lockedY}px`, left: '0', right: '0', width: '100%' });
    } else if (!open && lockedY !== null) {
      const y = lockedY; lockedY = null;
      Object.assign(b.style, { position: '', top: '', left: '', right: '', width: '' });
      if (location.hash === lockHash) window.scrollTo(0, y); // pas si on a changé de page entre-temps
    }
  };
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });
})();

function vintageBar(b) {
  const list = vintagesOf(b);
  if (list.length < 2 && !canWrite()) return '';
  return `<section class="vintages" aria-label="Millésimes de ce vin">
    ${list.length > 1 ? list.map((x) => `<button type="button" class="chip" data-action="go-vintage" data-id="${esc(x.id)}" aria-pressed="${x.id === b.id}">${esc(x.vintage || 'NM')} <small>×${x.quantity || 0}</small></button>`).join('') : ''}
    ${canWrite() ? `<a class="chip add-vintage" href="#/add/${esc(b.id)}">+ Ajouter un millésime</a>` : ''}
  </section>`;
}

/* ---------- Millésimes d'un même vin (#9) ----------
 * Chaque millésime reste une fiche à part ; on regroupe à l'affichage celles qui ont
 * le même nom, le même domaine et la même couleur. */
const groupKey = (b) => [norm(b.name).trim(), norm(b.producer).trim(), b.color || ''].join('|');
function vintagesOf(b) {
  const k = groupKey(b);
  return S.bottles.filter((x) => (x.id === b.id || (x.quantity || 0) > 0) && groupKey(x) === k)
    .sort((x, y) => (x.vintage || 0) - (y.vintage || 0));
}
/** Une ligne par vin, dans l'ordre du tri (le premier millésime rencontré sert de lien). */
function groupBottles(list) {
  const groups = new Map();
  for (const b of list) { const k = groupKey(b); if (!groups.has(k)) groups.set(k, [b]); else groups.get(k).push(b); }
  return [...groups.values()].map((members) => ({ ...members[0], _members: members }));
}

function bottleItem(b) {
  // Liste simplifiée (#7) : couleur, nom, cépages
  const members = b._members || [b];
  // Appellation en titre, puis le nom (et le domaine s'il n'y figure pas déjà), puis les cépages
  const grapes = [...new Set(members.flatMap((m) => splitGrapes(m.grapes)))].join(', ');
  const app = (b.appellation || '').trim();
  const title = app || b.name;
  const name = app ? [b.name, b.producer && !norm(b.name).includes(norm(b.producer)) ? b.producer : ''].filter(Boolean).join(' · ') : (b.producer || '');
  const row = `<a class="bottle-row" href="#/b/${esc(b.id)}"><span class="bottle-bar c-${esc(b.color || 'rouge')}" aria-label="${esc(COLORS[b.color] || '')}"></span>
    <span class="bottle-main"><span class="bottle-app">${esc(title)}</span>${name && norm(name) !== norm(title) ? `<span class="bottle-sub">${esc(name)}</span>` : ''}${grapes ? `<span class="bottle-grapes">${esc(grapes)}</span>` : ''}</span></a>`;
  if (!canWrite()) return row;
  // Glisser : vers la droite → « Bue ? », vers la gauche → « Modifier »
  const ids = members.map((m) => m.id).join(',');
  return `<div class="swipe" data-ids="${esc(ids)}">
    ${members.some((m) => (m.quantity || 0) > 0) ? `<button type="button" class="swipe-act left drink" data-action="sw-drink" data-ids="${esc(ids)}" tabindex="-1"><span class="in">${I.swGlass}<span>Bue ?</span></span></button>` : ''}
    <button type="button" class="swipe-act right edit" data-action="sw-edit" data-ids="${esc(ids)}" tabindex="-1"><span class="in">${I.swEdit}<span>Modifier</span></span></button>
    ${row}</div>`;
}

/* ------------------------------------------------------------------ */
/* Fiche bouteille                                                      */
/* ------------------------------------------------------------------ */
function renderBottle(id) {
  const b = bottleById(id);
  if (!b) return go('#/');
  const sts = storageIdsOf(b).map(storageById).filter(Boolean);
  const status = drinkStatus(b);
  const facts = [
    ['Appellation', b.appellation], ['Domaine', b.producer], ['Région', [b.region, b.country].filter(Boolean).join(', ')],
    ['Cépages', b.grapes], ['Format', b.format === 'large' ? 'Large' : ''], ['Prix', b.price ? `${Number(b.price).toLocaleString('fr-FR')} €` : ''],
    ['Reçue en cadeau de', b.gift_from],
  ].filter(([, v]) => v);
  const rating = ratingOf(b);
  const tastings = S.history.filter((h) => tastingBottleId(h) === b.id);
  const empty = (b.quantity || 0) <= 0;
  const sugg = b.drink_from || b.drink_until || b.pairings?.length || b.serving_temp;

  app.innerHTML = `${demoBanner()}
  <div class="topbar"><a class="icon-btn ghost" href="#/" aria-label="Retour à la cave">${I.back}</a><span style="flex:1"></span>
    ${canWrite() ? `<a class="icon-btn ghost" href="#/edit/${esc(b.id)}" aria-label="Modifier la fiche">${I.edit}</a>` : ''}<a class="icon-btn home-btn" href="#/" aria-label="Accueil">${I.home}</a></div>
  <div class="page" style="padding-top:4px">
    <div class="hero">
      ${b.photo ? `<img class="hero-photo" src="${esc(b.photo)}" alt="Étiquette" style="box-shadow: 0 0 0 4px var(--${esc(b.color || 'rouge')})">` : '<div class="hero-photo">Pas de photo</div>'}
      <div class="hero-info">
        <span class="color-tag">${colorDot(b.color)}${COLORS[b.color] || ''}</span>
        <h1>${esc(b.name)}</h1>
        <p class="muted" style="margin:0">${esc([b.producer, b.region].filter(Boolean).join(' · '))}</p>
        <p class="display" style="margin:0;font-size:20px;font-weight:600">${esc(b.vintage || 'Non millésimé')} <span class="muted" style="font-family:Inter;font-weight:500">· ${empty ? 'plus en stock' : `${b.quantity} bouteille${b.quantity > 1 ? 's' : ''}`}</span></p>
        ${rating ? `<p style="margin:0"><span class="stars-txt">${starsText(Math.round(rating.avg))}</span> <span class="muted small">${fmtAvg(rating.avg)}/5 · ${rating.n} avis</span></p>` : ''}
      </div>
    </div>
    ${vintageBar(b)}
    ${empty ? '<div class="notice info">Plus en stock : toutes les bouteilles ont été bues ou offertes. Pour en racheter, touchez « Modifier » et indiquez la nouvelle quantité.</div>' : ''}
    ${!empty && status && status.key !== 'wait' ? `<div class="notice">${status.key === 'past' ? 'La période idéale est passée : à ouvrir sans tarder.' : 'C’est le bon moment pour l’ouvrir.'}</div>` : ''}
    ${sugg ? `<section class="card"><div class="row-between"><h2>Suggestions</h2><span class="pill auto">AUTO</span></div>${suggestionRows(b)}</section>` : ''}
    <section class="card">
      <div class="row-between"><h2>Où est-elle ?</h2><span class="muted small">${esc(sts.map((x) => x.name).join(' · ') || 'Non rangée')}</span></div>
      ${sts.length ? sts.map((st) => { const mine = slotsIn(b, st.id); return `${sts.length > 1 ? `<h3 class="loc-store">${esc(st.name)}</h3>` : ''}
        ${slotsDetail(st, mine).map((d) => `<div class="loc-line"><strong>${esc(d.group)}</strong><span class="muted">${esc(d.detail)}</span><span class="loc-n">×${d.count}</span></div>`).join('')
          || '<p style="margin:0;font-weight:500">Pas d’emplacement précis</p>'}
        ${mine.length ? renderPlan(st, [b], { hits: new Set(mine), small: true, hideFull: true }) : ''}`; }).join('') /* seulement cette bouteille */
        + ((b.quantity || 0) > (b.slots?.length || 0) && b.slots?.length ? `<p class="muted small" style="margin:0">${b.quantity - b.slots.length} non placée(s) sur le plan</p>` : '')
        : '<p class="muted" style="margin:0">Modifiez la fiche pour lui choisir une place.</p>'}
    </section>
    ${tastings.length ? `<section class="card"><div class="row-between"><h2>Avis et dégustations</h2><span class="muted small">${tastings.length}</span></div>
      <div class="list-plain">${tastings.map(tastingItem).join('')}</div></section>` : ''}
    ${facts.length ? `<section class="card" style="padding:4px 14px"><dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}
    ${b.notes ? `<section class="card"><h2>Notes</h2><p style="margin:0;white-space:pre-line">${esc(b.notes)}</p></section>` : ''}
    ${b.sources?.length ? `<section class="card sources"><h2>Sources des infos</h2>${b.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>`).join('')}</section>` : ''}
    <p class="muted small" style="margin:0">${byLine(b.added_by, b.created_at, b.updated_by, b.updated_at)}</p>
    ${isAdmin() && b.color === 'autre' && (b.slots || []).length ? `<button class="btn" data-action="to-blocked" data-id="${esc(b.id)}">Ce n’est pas du vin : en faire des places occupées</button>` : ''}
    ${canWrite() ? `<button class="btn danger" data-action="delete-bottle" data-id="${esc(b.id)}">Supprimer cette fiche</button>` : ''}
  </div>
  ${canWrite() ? `<div class="bottom-bar">
    ${empty ? `<a class="btn primary" href="#/edit/${esc(b.id)}">Modifier / racheter</a>`
      : `<a class="btn" href="#/edit/${esc(b.id)}">Déplacer</a>
    <button class="btn primary" data-action="drink-open" data-id="${esc(b.id)}" style="flex:1.3">Bue ou offerte</button>`}
  </div>` : ''}`;
}

function suggestionRows(b) {
  let html = '';
  if (b.drink_from || b.drink_until) {
    html += `<div class="sugg-row"><span class="sugg-ico" style="background:var(--warn-bg)">${I.clock}</span>
      <div style="flex:1;display:flex;flex-direction:column;gap:4px"><span class="muted">Quand la boire</span>
      <strong>${windowText(b.drink_from, b.drink_until)}</strong>${windowBar(b.drink_from, b.drink_until)}</div></div>`;
  }
  if (b.pairings?.length) {
    html += `<div class="sugg-row"><span class="sugg-ico" style="background:var(--accent-soft)">${I.fork}</span>
      <div style="flex:1;display:flex;flex-direction:column;gap:6px"><span class="muted">À servir avec</span>
      <div class="pills">${b.pairings.map((p) => `<span class="pill" style="font-size:12px;padding:4px 10px">${esc(p)}</span>`).join('')}</div></div></div>`;
  }
  if (b.serving_temp) {
    html += `<div class="sugg-row"><span class="sugg-ico" style="background:var(--auto-bg)">${I.temp}</span>
      <div style="flex:1"><span class="muted">Température de service</span><br><strong>${esc(b.serving_temp)}</strong></div></div>`;
  }
  return html;
}

function openDrink(id) {
  const b = bottleById(id);
  const distinct = [...new Set(b.slots || [])];
  const unplaced = (b.quantity || 0) - (b.slots?.length || 0);
  const multi = storageIdsOf(b).length > 1;
  const options = distinct.map((raw) => {
    const i = raw.indexOf('|');
    const st = storageById(i < 0 ? b.storage_id : raw.slice(0, i));
    const label = st ? slotLabel(st, i < 0 ? raw : raw.slice(i + 1)) : raw;
    return { key: raw, label: multi && st ? `${st.name} · ${label}` : label };
  });
  if (unplaced > 0 && options.length) options.push({ key: '', label: 'Non placée' });
  S.drink = { id, slot: options[0]?.key ?? '', rating: 0, comment: '', kind: 'drink', recipient: '', options };
  renderDrink();
}

function renderDrink() {
  const d = S.drink, b = bottleById(d.id);
  modalRoot.innerHTML = `<div class="modal-back" data-action="drink-close"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="drinkTitle" data-stop="1">
    <h2 id="drinkTitle">${d.kind === 'gift' ? 'Offerte' : 'Santé !'} ${esc(b.name)}</h2>
    <div class="segmented" role="group" aria-label="Bue ou offerte">
      <button data-action="drink-kind" data-v="drink" aria-pressed="${d.kind === 'drink'}">On l’a bue</button>
      <button data-action="drink-kind" data-v="gift" aria-pressed="${d.kind === 'gift'}">Offerte</button></div>
    ${d.options.length > 1 ? `<div class="field"><span class="label">Laquelle avez-vous prise ?</span><div class="pills">${d.options.map((o) =>
      `<button class="chip" data-action="drink-slot" data-v="${esc(o.key)}" aria-pressed="${d.slot === o.key}">${esc(o.label)}</button>`).join('')}</div></div>` : ''}
    ${d.kind === 'gift'
      ? `<div class="field"><label for="drinkRecipient">À qui ? (facultatif)</label><input class="input" id="drinkRecipient" value="${esc(d.recipient)}" placeholder="ex. Les voisins, Papa…"></div>`
      : `<div class="field"><span class="label">Votre note</span><div class="stars">${[1, 2, 3, 4, 5].map((n) =>
      `<button data-action="drink-rate" data-v="${n}" aria-pressed="${d.rating >= n}" aria-label="${n} sur 5">★</button>`).join('')}</div></div>`}
    <div class="field"><label for="drinkComment">Commentaire (facultatif)</label><textarea class="input" id="drinkComment" rows="2" placeholder="${d.kind === 'gift' ? 'Pour quelle occasion…' : 'Avec quoi, avec qui, vos impressions…'}">${esc(d.comment)}</textarea></div>
    <p class="muted small" style="margin:0">${b.quantity > 1 ? `Il en restera ${b.quantity - 1}.` : 'C’était la dernière : la fiche restera consultable depuis les dégustations.'}</p>
    <div style="display:flex;gap:10px"><button class="btn" data-action="drink-close" style="flex:1">Annuler</button>
      <button class="btn primary" data-action="drink-confirm" style="flex:1.4">Valider</button></div>
  </div></div>`;
  document.getElementById('drinkComment').oninput = (e) => { S.drink.comment = e.target.value; };
  const rc = document.getElementById('drinkRecipient'); if (rc) rc.oninput = (e) => { S.drink.recipient = e.target.value; };
}

async function confirmDrink() {
  const d = S.drink, b = bottleById(d.id);
  const slots = [...(b.slots || [])];
  if (d.slot) { const i = slots.lastIndexOf(d.slot); if (i >= 0) slots.splice(i, 1); }
  else if (slots.length >= b.quantity) slots.pop();
  const quantity = b.quantity - 1;
  try {
    const gift = d.kind === 'gift';
    await S.store.addHistory({ bottle_id: b.id, kind: gift ? 'gift' : 'drink', recipient: gift ? (d.recipient.trim() || null) : null, name: b.name, vintage: b.vintage || null, color: b.color, appellation: b.appellation || null, rating: gift ? null : (d.rating || null), comment: d.comment || null });
    await S.store.saveBottle(normalizePlaces({ ...b, quantity: Math.max(0, quantity), slots: quantity <= 0 ? [] : slots }));
    await loadData();
    modalRoot.innerHTML = ''; S.drink = null;
    toast((gift ? 'Bouteille offerte. ' : 'Santé ! ') + (quantity <= 0 ? 'C’était la dernière.' : `Plus que ${quantity} en stock.`));
    const h = location.hash || '#/';
    if (h === '#/' || h === '#') renderHome(); else renderBottle(b.id); // ouvert depuis la liste : on y reste
  } catch (e) { toast('Erreur : ' + e.message, 4000); }
}

/* ---------- Voir / modifier une dégustation ---------- */
function openTasting(id) {
  const h = S.history.find((x) => x.id === id);
  if (!h) return;
  S.tasting = { id, kind: h.kind || 'drink', rating: h.rating || 0, comment: h.comment || '', recipient: h.recipient || '', date: String(h.drunk_at).slice(0, 10) };
  renderTasting();
}

function renderTasting() {
  const t = S.tasting, h = S.history.find((x) => x.id === t.id);
  const edit = canEditTasting(h);
  const bid = tastingBottleId(h);
  const gift = t.kind === 'gift';
  modalRoot.innerHTML = `<div class="modal-back" data-action="modal-close"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="tTitle">
    <h2 id="tTitle">${esc(h.name)}${h.vintage ? ` <span class="muted">${esc(h.vintage)}</span>` : ''}</h2>
    <p class="muted small" style="margin:0">${gift ? 'Offerte' : 'Dégustée'}${h.by_user ? ' par ' + esc(nameOf(h.by_user)) : ''} le ${new Date(h.drunk_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
    ${edit ? `
      <div class="segmented" role="group" aria-label="Bue ou offerte">
        <button data-action="t-kind" data-v="drink" aria-pressed="${!gift}">Bue</button>
        <button data-action="t-kind" data-v="gift" aria-pressed="${gift}">Offerte</button></div>
      ${gift ? `<div class="field"><label for="tRecipient">À qui ?</label><input class="input" id="tRecipient" value="${esc(t.recipient)}"></div>`
        : `<div class="field"><span class="label">Note</span><div class="stars">${[1, 2, 3, 4, 5].map((n) =>
        `<button data-action="t-rate" data-v="${n}" aria-pressed="${t.rating >= n}" aria-label="${n} sur 5">★</button>`).join('')}</div></div>`}
      <div class="field"><label for="tComment">Commentaire</label><textarea class="input" id="tComment" rows="3">${esc(t.comment)}</textarea></div>
      <div class="field"><label for="tDate">Date</label><input class="input" id="tDate" type="date" value="${esc(t.date)}" style="max-width:200px"></div>
      <button class="btn primary" data-action="t-save">Enregistrer</button>`
    : `${gift ? `<p style="margin:0">Offerte${h.recipient ? ' à <strong>' + esc(h.recipient) + '</strong>' : ''}</p>`
        : h.rating ? `<p style="margin:0"><span class="stars-txt">${starsText(h.rating)}</span></p>` : '<p class="muted" style="margin:0">Pas de note</p>'}
      ${h.comment ? `<p style="margin:0;white-space:pre-line">${esc(h.comment)}</p>` : ''}`}
    ${bid ? `<a class="btn" href="#/b/${esc(bid)}">Voir la fiche du vin</a>` : ''}
    ${edit ? '<button class="btn danger" data-action="t-delete">Supprimer cette dégustation</button>' : ''}
    <button class="btn" data-action="modal-close">Fermer</button>
  </div></div>`;
  const bind = (idName, key) => { const el = document.getElementById(idName); if (el) el.oninput = (e) => { S.tasting[key] = e.target.value; }; };
  bind('tRecipient', 'recipient'); bind('tComment', 'comment'); bind('tDate', 'date');
}

async function afterTastingChange(msg) {
  S.history = await S.store.listHistory(); computeRatings();
  modalRoot.innerHTML = ''; S.tasting = null; toast(msg);
  const h = location.hash || '#/';
  if (h === '#/' || h === '#') renderHome(); else route();
}

/* ------------------------------------------------------------------ */
/* Quel vin pour ce plat ? (#8)                                          */
/* ------------------------------------------------------------------ */
function renderPairing() {
  const P = S.pairing || (S.pairing = { dish: '', local: [], ai: null });
  const row = (b, why, rank) => `<a class="bottle-row pairing-row" href="#/b/${esc(b.id)}"><span class="bottle-bar c-${esc(b.color || 'rouge')}"></span>
    <span class="bottle-main">${rank ? `<span class="pair-rank">${rank}</span>` : ''}<span class="bottle-name">${esc(b.name)}${b.vintage ? ` <span class="muted" style="font-weight:500">${esc(b.vintage)}</span>` : ''}</span>
      ${why ? `<span class="pair-why">${esc(why)}</span>` : ''}<span class="bottle-grapes">${esc(locationText(b))}</span></span></a>`;
  const ai = P.ai;
  const aiIds = new Set(ai?.picks?.map((p) => p.id) || []);
  const aiBlock = !P.dish ? '' : !ai ? ''
    : ai.status === 'loading' ? '<div class="scan" aria-live="polite"><span class="scan-text"><strong>Le sommelier réfléchit…</strong><span>L’IA compare le plat à vos bouteilles</span></span><span class="spinner" aria-hidden="true"></span></div>'
    : ai.status === 'error' ? `<div class="notice info">${esc(ai.error)}</div>`
    : `<section class="card"><div class="row-between"><h2>L’avis du sommelier</h2><span class="pill auto">IA</span></div>
        ${ai.ideal ? `<p class="muted" style="margin:0">${esc(ai.ideal)}</p>` : ''}
        ${ai.picks.length ? `<div class="list-plain">${ai.picks.map((p, i) => { const b = bottleById(p.id); return b ? row(b, p.reason, i + 1) : ''; }).join('')}</div>`
          : '<p style="margin:0">Aucune bouteille de la cave ne convient vraiment à ce plat.</p>'}</section>`;
  const local = P.local.filter((r) => !aiIds.has(r.bottle.id)).slice(0, 8);
  app.innerHTML = `${demoBanner()}
  <div class="topbar"><a class="icon-btn ghost" href="#/" aria-label="Retour">${I.back}</a><h1>Quel vin pour ce plat ?</h1><a class="icon-btn home-btn" href="#/" aria-label="Accueil">${I.home}</a></div>
  <div class="page" style="padding-top:4px">
    <form class="pair-search" id="pairForm"><input class="input" id="pairDish" type="search" enterkeyhint="search" autocomplete="off" placeholder="ex. gibier, poisson blanc, raclette…" value="${esc(P.dish)}">
      <button class="btn primary" type="submit">Chercher</button></form>
    <div class="pills">${DISH_LABELS.map((l) => `<button type="button" class="chip" data-action="pair-dish" data-v="${esc(l)}" aria-pressed="${P.dish === l}">${esc(l)}</button>`).join('')}</div>
    ${aiBlock}
    ${P.dish && !(ai?.status === 'done' && !local.length) ? `<section class="card"><div class="row-between"><h2>${ai?.status === 'done' ? 'Autres pistes' : 'D’après les accords'}</h2><span class="muted small">${local.length}</span></div>
      ${local.length ? `<div class="list-plain">${local.map((r) => row(r.bottle, r.why)).join('')}</div>`
        : '<p class="muted" style="margin:0">Rien de plus d’après les accords enregistrés et les règles classiques.</p>'}</section>` : ''}
  </div>`;
  document.getElementById('pairForm').onsubmit = (e) => { e.preventDefault(); runPairing(document.getElementById('pairDish').value); };
}

async function runPairing(dish) {
  dish = String(dish || '').trim();
  const P = S.pairing;
  P.dish = dish; P.local = localPairing(dish, S.bottles); P.ai = dish ? { status: 'loading' } : null;
  renderPairing();
  if (!dish) return;
  const wines = S.bottles.filter((b) => (b.quantity || 0) > 0).map((b) => ({
    id: b.id, name: b.name, appellation: b.appellation || undefined, region: b.region || undefined, color: b.color,
    vintage: b.vintage || undefined, grapes: b.grapes || undefined, pairings: b.pairings?.length ? b.pairings : undefined,
  }));
  let ai;
  try { const r = await S.store.suggestPairing(dish, wines); ai = { status: 'done', ideal: r.ideal || '', picks: (r.picks || []).filter((p) => bottleById(p.id)) }; }
  catch (e) { ai = { status: 'error', error: e.message.startsWith('Les suggestions') ? e.message : 'Suggestions de l’IA indisponibles : ' + e.message }; }
  if (S.pairing !== P || P.dish !== dish || !location.hash.startsWith('#/accords')) return; // l'utilisateur est passé à autre chose
  P.ai = ai;
  renderPairing();
}

/* ------------------------------------------------------------------ */
/* Formulaire ajout / modification                                      */
/* ------------------------------------------------------------------ */
function newForm(b) {
  if (b) {
    // f.storage_id / f.slots = rangement affiché dans le formulaire ; f.other = emplacements dans les autres rangements
    const places = placesOf(b), primary = storageIdsOf(b)[0] || null;
    const other = {}; for (const [id, keys] of Object.entries(places)) if (id !== primary) other[id] = [...keys];
    return { ...b, storage_id: primary, slots: [...(places[primary] || [])], other, vintage: b.vintage ?? '', price: b.price ?? '', pairings: [...(b.pairings || [])], sources: [...(b.sources || [])], auto: new Set(), editSugg: false };
  }
  const lastStorage = localStorage.getItem('ma-cave-last-storage');
  return {
    name: '', format: 'standard', producer: '', appellation: '', region: '', country: '', color: 'rouge', vintage: '', grapes: '', quantity: 1,
    storage_id: storageById(lastStorage) ? lastStorage : S.storages[0]?.id || null, slots: [], other: {},
    drink_from: null, drink_until: null, pairings: [], serving_temp: '', price: '', notes: '', photo: '', sources: [],
    auto: new Set(), analyzing: false, analyzeError: '', analyzed: false, editSugg: false,
  };
}

/** En tapant le nom d'un vin déjà en cave : proposer d'en ajouter un nouveau millésime. */
function vintageHint() {
  const f = S.form, q = norm(f?.name).trim();
  if (!f || f.id || f.fromVintage || q.length < 3) return '';
  const seen = new Set(), found = [];
  for (const b of S.bottles) {
    const k = groupKey(b);
    if (seen.has(k)) continue;
    if (norm(b.name).includes(q)) { seen.add(k); found.push(vintagesOf(b).at(-1) || b); }
    if (found.length >= 3) break;
  }
  return found.map((b) => `<button type="button" class="vintage-hint" data-action="use-vintage" data-id="${esc(b.id)}">
    <span class="bottle-bar c-${esc(b.color || 'rouge')}"></span><span><strong>Nouveau millésime de « ${esc(b.name)} » ?</strong>
    <span class="muted small">Déjà en cave : ${esc(vintagesOf(b).map((x) => x.vintage || 'NM').join(', '))}. Touchez pour reprendre ses infos.</span></span></button>`).join('');
}

/** Nouveau millésime d'un vin existant : on recopie les infos du vin, pas celles propres à l'année. */
function newVintageForm(src) {
  const f = newForm();
  for (const k of ['name', 'format', 'producer', 'appellation', 'region', 'country', 'color', 'grapes', 'pairings', 'serving_temp', 'photo']) {
    f[k] = Array.isArray(src[k]) ? [...src[k]] : (src[k] ?? f[k]);
  }
  const home = storageIdsOf(src)[0];
  if (storageById(home)) f.storage_id = home;
  f.fromVintage = src.vintage || 'NM';
  return f;
}

function fieldInput(name, label, opts = {}) {
  const f = S.form;
  const auto = f.auto.has(name);
  return `<div class="field"><label for="f-${name}">${label}${auto ? ' <span class="pill auto">AUTO</span>' : ''}</label>
    <input class="input${auto ? ' auto' : ''}" id="f-${name}" data-f="${name}" value="${esc(f[name] ?? '')}" ${opts.attrs || ''}></div>`;
}

function renderForm() {
  const f = S.form;
  const editing = !!f.id;
  const st = storageById(f.storage_id);
  const scan = f.analyzing
    ? `<div class="scan" aria-live="polite"><span class="scan-ico">${f.photo ? `<img src="${esc(f.photo)}" alt="">` : ''}</span><span class="scan-text"><strong>Recherche du vin…</strong><span>Lecture de l’étiquette (quelques secondes)</span></span><span class="spinner" aria-hidden="true"></span></div>`
    : `<div class="scan-box">
        <div class="scan"><span class="scan-ico">${f.photo ? `<img src="${esc(f.photo)}" alt="">` : I.camera}</span>
        <span class="scan-text">${f.analyzed ? `<span class="ok">${I.check} Vin reconnu</span><strong>${esc(f.name || 'Étiquette lue')}</strong><span>Vérifiez les champs AUTO, puis enregistrez.</span>`
          : `<strong>${f.photo ? 'Reprendre la photo' : 'Photo de l’étiquette'}</strong><span>Les infos et suggestions se remplissent toutes seules</span>`}</span></div>
        <div class="scan-actions">
          <label class="btn primary">${I.camera}Appareil photo<input class="photo-input" type="file" accept="image/*" capture="environment"></label>
          <label class="btn">Galerie<input class="photo-input" type="file" accept="image/*"></label>
        </div></div>`;
  const placedIn = (id) => (id === f.storage_id ? f.slots : f.other[id] || []).length;
  const qtyPlaced = f.slots.length + Object.entries(f.other).reduce((n, [id, k]) => n + (id === f.storage_id ? 0 : k.length), 0);
  const elsewhere = S.storages.filter((s) => s.id !== f.storage_id && placedIn(s.id));
  app.innerHTML = `${demoBanner()}
  <div class="topbar"><a class="icon-btn ghost" href="${editing ? '#/b/' + esc(f.id) : '#/'}" aria-label="Fermer">${I.close}</a><h1>${editing ? 'Modifier la fiche' : 'Ajouter une bouteille'}</h1><a class="icon-btn home-btn" href="#/" aria-label="Accueil">${I.home}</a></div>
  <form class="page" id="bottleForm" style="padding-top:4px" novalidate>
    ${scan}
    ${f.analyzeError ? `<div class="notice error">${esc(f.analyzeError)}</div>` : ''}
    ${f.fromVintage ? `<div class="notice info">Nouveau millésime de « ${esc(f.name)} » : les infos du ${esc(f.fromVintage)} sont reprises. Indiquez l’année, la quantité et l’emplacement.</div>` : ''}
    ${f.auto.size ? '<p class="muted small" style="margin:0"><span class="pill auto">AUTO</span> = rempli automatiquement, modifiable</p>' : ''}
    ${fieldInput('name', 'Nom du vin *', { attrs: 'required autocomplete="off"' })}
    ${!editing && !f.fromVintage ? `<div id="vintageHint">${vintageHint()}</div>` : ''}
    <div class="grid-2">${fieldInput('producer', 'Domaine / château')}${fieldInput('appellation', 'Appellation')}</div>
    <fieldset class="field"><legend>Couleur${f.auto.has('color') ? ' <span class="pill auto">AUTO</span>' : ''}</legend>
      <div class="seg">${Object.entries(COLORS).map(([k, l]) => `<button type="button" data-action="f-color" data-v="${k}" aria-pressed="${f.color === k}">${colorDot(k)}${l}</button>`).join('')}</div></fieldset>
    <div class="grid-2">${fieldInput('vintage', 'Millésime', { attrs: 'inputmode="numeric" placeholder="ex. 2020"' })}
      <div class="field"><span class="label" id="qtyLbl">Quantité</span><div class="stepper" role="group" aria-labelledby="qtyLbl">
        <button type="button" data-action="qty" data-v="-1" aria-label="Une de moins">−</button><span id="qtyVal">${f.quantity}</span>
        <button type="button" data-action="qty" data-v="1" aria-label="Une de plus">+</button></div></div></div>
    <fieldset class="field"><legend>Format de bouteille</legend>
      <div class="pills">${Object.entries(FORMATS).map(([k, l]) => `<button type="button" class="chip" data-action="f-format" data-v="${k}" aria-pressed="${(f.format || 'standard') === k}">${l}</button>`).join('')}</div>
      <span class="muted small">« Large » : bouteille ventrue (type Bourgogne) ou gros flacon. Elle prend plus de place dans les triangles.</span></fieldset>
    <div class="grid-2">${regionField()}${fieldInput('country', 'Pays')}</div>
    ${grapesField()}
    <div class="grid-2">${fieldInput('price', 'Prix (€)', { attrs: 'inputmode="decimal"' })}</div>

    <section class="card">
      <div class="row-between"><h2>Suggestions</h2>${f.drink_from || f.drink_until || f.pairings.length ? '<span class="pill auto">AUTO</span>' : ''}</div>
      ${!f.editSugg && (f.drink_from || f.drink_until || f.pairings.length || f.serving_temp) ? suggestionRows(f)
        : !f.editSugg ? '<p class="muted" style="margin:0">Elles s’affichent après la photo de l’étiquette (période idéale, accords, température).</p>' : ''}
      ${f.editSugg ? `<div class="grid-2">
          <div class="field"><label for="f-df">Idéal à partir de</label><input class="input" id="f-df" data-f="drink_from" inputmode="numeric" value="${esc(f.drink_from ?? '')}"></div>
          <div class="field"><label for="f-du">Idéal jusqu’en</label><input class="input" id="f-du" data-f="drink_until" inputmode="numeric" value="${esc(f.drink_until ?? '')}"></div></div>
        <div class="field"><label for="f-pa">Accords</label>
          <div class="pills">${DISH_LABELS.map((l) => `<button type="button" class="chip" data-action="pa-toggle" data-v="${esc(l)}" aria-pressed="${f.pairings.includes(l)}">${esc(l)}</button>`).join('')}</div>
          <input class="input" id="f-pa" data-f="pairings" value="${esc(f.pairings.join(', '))}" placeholder="Ou précisez, séparés par des virgules"></div>
        <div class="field"><label for="f-st">Température de service</label><input class="input" id="f-st" data-f="serving_temp" value="${esc(f.serving_temp ?? '')}"></div>` : ''}
      <button type="button" class="link-btn" data-action="toggle-sugg" style="align-self:flex-start">${f.editSugg ? 'Terminer' : 'Ajuster les suggestions'}</button>
      ${f.sources.length ? `<div class="sources"><span class="muted small">Sources :</span>${f.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>`).join('')}</div>` : ''}
    </section>

    <section class="card" id="locCard">
      <h2>Où la ranger ?</h2>
      <div class="pills">${S.storages.map((s) => `<button type="button" class="chip" data-action="f-storage" data-v="${esc(s.id)}" aria-pressed="${f.storage_id === s.id}">${esc(s.name)}${placedIn(s.id) ? ` <small class="chip-n">${placedIn(s.id)}</small>` : ''}</button>`).join('')}
        <button type="button" class="chip" data-action="f-storage" data-v="" aria-pressed="${!st}">Pas rangée</button></div>
      ${S.storages.length > 1 ? '<p class="muted small" style="margin:0">Une partie ailleurs ? Choisissez un autre rangement et placez-y les bouteilles restantes : les places déjà choisies sont gardées.</p>' : ''}
      ${st ? `<p class="muted small" style="margin:0">${isMulti(st) ? 'Touchez un triangle autant de fois qu’il y a de bouteilles dedans.' : 'Touchez les places libres (pointillés) où vous posez les bouteilles.'}</p>
        ${renderPlan(st, S.bottles, { interactive: true, selected: countMap(f.slots), ignoreBottleId: f.id, selectedUnits: (k) => f.slots.filter((x) => x === k).length * bottleUnits(f), selectedColor: f.color, selectedFormat: f.format })}
        <div class="sel-list">${[...countMap(f.slots)].map(([k, n]) => `<span class="sel-chip">${esc(slotLabel(st, k))}${n > 1 ? ' ×' + n : ''}<button type="button" data-action="unslot" data-v="${esc(k)}" aria-label="Retirer ${esc(slotLabel(st, k))}">×</button></span>`).join('')}</div>
        <p class="small" style="margin:0;font-weight:500">${qtyPlaced}/${f.quantity} bouteille${f.quantity > 1 ? 's' : ''} placée${qtyPlaced > 1 ? 's' : ''}${elsewhere.length ? ` (dont ${elsewhere.map((s) => `${placedIn(s.id)} dans ${esc(s.name)}`).join(', ')})` : ''}</p>` : ''}
    </section>

    ${fieldInput('gift_from', 'Reçue en cadeau de (facultatif)', { attrs: 'placeholder="ex. Tonton Jacques"' })}
    <div class="field"><label for="f-notes">Notes</label><textarea class="input" id="f-notes" data-f="notes" rows="3" placeholder="Offerte par…, à garder pour…">${esc(f.notes ?? '')}</textarea></div>
  </form>
  <div class="bottom-bar">${editing ? '' : `<button class="btn" data-action="save-bottle-again" ${f.analyzing ? 'disabled' : ''} style="flex:1">Ajouter + une autre</button>`}
    <button class="btn primary" data-action="save-bottle" ${f.analyzing ? 'disabled' : ''} style="flex:1.3">${editing ? 'Enregistrer' : `Ajouter ${f.quantity > 1 ? f.quantity + ' bouteilles' : 'à la cave'}`}</button></div>`;

  for (const pi of document.querySelectorAll('.photo-input')) {
    pi.onchange = (e) => { const file = e.target.files?.[0]; if (file) handlePhoto(file); };
  }
}


/* ---------- Listes avec saisie libre (région, cépages) ---------- */

function regionField() {
  const f = S.form, auto = f.auto.has('region');
  return `<div class="field combo"><label for="f-region">Région${auto ? ' <span class="pill auto">AUTO</span>' : ''}</label>
    <input class="input${auto ? ' auto' : ''}" id="f-region" data-f="region" data-combo="region" value="${esc(f.region ?? '')}" autocomplete="off" placeholder="Choisir ou saisir…" role="combobox" aria-controls="combo-region" aria-expanded="false">
    <div class="combo-list" id="combo-region" role="listbox" hidden></div></div>`;
}

function grapesField() {
  const f = S.form, auto = f.auto.has('grapes'), list = splitGrapes(f.grapes);
  return `<div class="field combo"><label for="f-grape">Cépages${auto ? ' <span class="pill auto">AUTO</span>' : ''}</label>
    ${list.length ? `<div class="sel-list">${list.map((g) => `<span class="sel-chip">${esc(g)}<button type="button" data-action="grape-remove" data-v="${esc(g)}" aria-label="Retirer ${esc(g)}">×</button></span>`).join('')}</div>` : ''}
    <div style="display:flex;gap:8px"><input class="input" id="f-grape" data-combo="grapes" autocomplete="off" placeholder="${list.length ? 'Ajouter un autre cépage…' : 'Choisir ou saisir un cépage…'}" role="combobox" aria-controls="combo-grapes" aria-expanded="false" enterkeyhint="done">
      <button type="button" class="btn" data-action="grape-add" style="flex-shrink:0">Ajouter</button></div>
    <div class="combo-list" id="combo-grapes" role="listbox" hidden></div></div>`;
}

function showCombo(input) {
  const kind = input.dataset.combo;
  const box = document.getElementById('combo-' + kind);
  if (!box) return;
  const q = input.value.trim();
  const taken = kind === 'grapes' ? splitGrapes(S.form.grapes).map(norm) : [];
  const source = (kind === 'region' ? REGIONS : GRAPES).filter((x) => !taken.includes(norm(x)));
  const matches = (q ? source.filter((x) => norm(x).includes(norm(q))) : source).slice(0, q ? 8 : 60);
  const exact = matches.some((x) => norm(x) === norm(q));
  let html = matches.map((x) => `<button type="button" class="combo-item" role="option" data-action="combo-pick" data-kind="${kind}" data-v="${esc(x)}">${esc(x)}</button>`).join('');
  if (q && !exact) html += `<button type="button" class="combo-item free" role="option" data-action="combo-pick" data-kind="${kind}" data-v="${esc(q)}">Utiliser « ${esc(q)} »</button>`;
  if (!html || (kind === 'region' && exact && matches.length === 1)) return hideCombo(kind);
  box.innerHTML = html; box.hidden = false; input.setAttribute('aria-expanded', 'true');
}

function hideCombo(kind) {
  const box = document.getElementById('combo-' + kind);
  if (box) box.hidden = true;
  document.querySelector(`[data-combo="${kind}"]`)?.setAttribute('aria-expanded', 'false');
}

function addGrape(value) {
  const v = String(value || '').trim();
  if (!v) return;
  const list = splitGrapes(S.form.grapes);
  const known = GRAPES.find((g) => norm(g) === norm(v));
  if (!list.some((g) => norm(g) === norm(v))) list.push(known || v);
  S.form.grapes = list.join(', ');
  renderForm();
  document.getElementById('f-grape')?.focus();
}

function countMap(slots) {
  const m = new Map();
  for (const s of slots) m.set(s, (m.get(s) || 0) + 1);
  return m;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image illisible'));
    img.src = URL.createObjectURL(file);
  });
}

function resizeTo(img, max, quality) {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}

async function handlePhoto(file) {
  const f = S.form;
  try {
    const img = await loadImage(file);
    f.photo = resizeTo(img, 400, 0.72);
    const big = resizeTo(img, 1280, 0.82).split(',')[1];
    f.analyzing = true; f.analyzeError = ''; renderForm();
    const r = await S.store.analyzeLabel(big);
    if (S.form !== f) return; // l'utilisateur a quitté l'écran
    applyAnalysis(f, r);
    f.analyzed = true;
  } catch (e) {
    f.analyzeError = e.message;
  }
  f.analyzing = false;
  if (S.form === f) renderForm();
}

function applyAnalysis(f, r) {
  const set = (key, val) => { if (val !== null && val !== undefined && val !== '') { f[key] = val; f.auto.add(key); } };
  set('name', r.name); set('producer', r.producer); set('appellation', r.appellation); set('region', r.region);
  set('country', r.country); set('grapes', r.grapes);
  if (COLORS[r.color]) set('color', r.color);
  if (Number.isInteger(r.vintage)) set('vintage', r.vintage);
  if (Number.isInteger(r.drink_from)) f.drink_from = r.drink_from;
  if (Number.isInteger(r.drink_until)) f.drink_until = r.drink_until;
  if (Array.isArray(r.pairings)) f.pairings = r.pairings.filter(Boolean).slice(0, 6);
  if (r.serving_temp) f.serving_temp = r.serving_temp;
  if (typeof r.price_estimate === 'number' && !f.price) set('price', r.price_estimate);
  if (Array.isArray(r.sources)) f.sources = r.sources.slice(0, 5);
  if (r.confidence === 'faible') f.analyzeError = 'Reconnaissance incertaine : vérifiez bien les informations.';
}

async function saveBottle({ again = false } = {}) {
  const f = S.form;
  if (!f.name.trim()) { toast('Indiquez au moins le nom du vin'); document.getElementById('f-name')?.focus(); return; }
  const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };
  const price = parseFloat(String(f.price).replace(',', '.'));
  const st = storageById(f.storage_id);
  if (st && isMulti(st)) {
    const occ = occupancy(st, S.bottles.filter((b) => b.id !== f.id));
    for (const [k, n] of countMap(f.slots)) {
      if (unitsOf(occ[k]) + n * bottleUnits(f) > zoneCapacity(st)) {
        toast(`Trop de bouteilles dans ${slotLabel(st, k)} (${zoneCapacity(st) / 2} normales max, une large compte pour 1,5)`, 4500);
        return;
      }
    }
  }
  // Emplacements de tous les rangements (le rangement d'origine reste le principal s'il garde des places)
  const all = { ...f.other };
  if (st) all[st.id] = f.slots; else for (const k of Object.keys(all)) delete all[k];
  const order = [...new Set([bottleById(f.id)?.storage_id, ...S.storages.map((x) => x.id)].filter((id) => id && storageById(id)))];
  const places = {}; let left = Math.max(1, f.quantity);
  for (const id of order) if (all[id]?.length && left > 0) { places[id] = all[id].slice(0, left); left -= places[id].length; }
  const enc = encodePlaces(places, st ? st.id : null);
  const data = {
    format: f.format === 'large' ? 'large' : 'standard',
    id: f.id, name: f.name.trim(), producer: f.producer?.trim() || null, appellation: f.appellation?.trim() || null,
    region: f.region?.trim() || null, country: f.country?.trim() || null, color: f.color, vintage: int(f.vintage),
    grapes: f.grapes?.trim() || null, quantity: Math.max(1, f.quantity), storage_id: enc.storage_id,
    slots: enc.slots, drink_from: int(f.drink_from), drink_until: int(f.drink_until),
    pairings: f.pairings, serving_temp: f.serving_temp || null, price: Number.isFinite(price) ? price : null,
    notes: f.notes?.trim() || null, photo: f.photo || null, sources: f.sources, gift_from: f.gift_from?.trim() || null,
  };
  const btn = document.querySelector('[data-action="save-bottle"]'); if (btn) btn.disabled = true;
  try {
    const id = await S.store.saveBottle(data);
    if (st) localStorage.setItem('ma-cave-last-storage', st.id);
    await loadData();
    if (again) {
      // Ajouts successifs : formulaire vierge, même rangement, sans repasser par l'accueil
      S.form = newForm(); S.formSnap = snapForm(S.form);
      renderForm(); window.scrollTo(0, 0);
      toast(`« ${data.name} » ajoutée. Au suivant !`);
      return;
    }
    S.form = null;
    toast(f.id ? 'Fiche enregistrée' : 'Ajoutée à la cave');
    leaveEditTo('#/b/' + id);
  } catch (e) { toast('Erreur : ' + e.message, 4000); if (btn) btn.disabled = false; }
}

function formSlot(key) {
  const f = S.form, st = storageById(f.storage_id);
  if (!st) return;
  const bulk = bulkSlotMax(st, key);
  if (bulk) {
    const others = (occupancy(st, S.bottles.filter((b) => b.id !== f.id))[key] || []).length;
    if (others + f.slots.filter((s) => s === key).length + 1 > bulk) { toast(`Le vrac est plein (${bulk} bouteilles max)`); return; }
    f.slots.push(key);
  } else if (isMulti(st)) {
    const others = occupancy(st, S.bottles.filter((b) => b.id !== f.id))[key] || [];
    const mine = f.slots.filter((s) => s === key).length;
    const used = unitsOf(others) + (mine + 1) * bottleUnits(f);
    if (used > zoneCapacity(st)) { toast(`Ce triangle est plein (${zoneCapacity(st) / 2} bouteilles normales max)`); return; }
    f.slots.push(key);
  }
  else if (f.slots.includes(key)) f.slots = f.slots.filter((s) => s !== key);
  else {
    const occ = occupancy(st, S.bottles.filter((b) => b.id !== f.id));
    if (occ[key]?.length) { toast(`Place prise par : ${occ[key][0].name}`); return; }
    f.slots.push(key);
  }
  const placed = f.slots.length + Object.entries(f.other).reduce((n, [id, k]) => n + (id === f.storage_id ? 0 : k.length), 0);
  if (placed > f.quantity) f.quantity = placed;
  renderForm();
}

/* ------------------------------------------------------------------ */
/* Réglages, rangements, historique                                     */
/* ------------------------------------------------------------------ */
function renderSettings() {
  const byColor = Object.keys(COLORS).map((k) => [k, total(S.bottles.filter((b) => b.color === k))]);
  const soon = total(S.bottles.filter((b) => { const s = drinkStatus(b); return s && s.key !== 'wait'; }));
  app.innerHTML = `${demoBanner()}
  <div class="topbar"><a class="icon-btn ghost" href="#/" aria-label="Retour">${I.back}</a><h1>Réglages</h1><a class="icon-btn home-btn" href="#/" aria-label="Accueil">${I.home}</a></div>
  <div class="page" style="padding-top:4px">
    <section class="card"><h2>En un coup d’œil</h2>
      <div class="stat-grid">
        <div class="stat"><b>${total(S.bottles)}</b><span>bouteilles</span></div>
        <div class="stat"><b>${soon}</b><span>à boire bientôt</span></div>
        <div class="stat"><b>${S.bottles.length}</b><span>références</span></div>
        ${byColor.filter(([, n]) => n).map(([k, n]) => `<div class="stat"><b>${n}</b><span>${colorDot(k)}${COLORS[k]}</span></div>`).join('')}
      </div></section>

    <section class="card"><h2>Notre cave</h2>
      ${isAdmin() ? `<div class="field"><label for="caveNameEdit">Nom</label><div style="display:flex;gap:8px"><input class="input" id="caveNameEdit" value="${esc(S.cave.name)}"><button class="btn" data-action="rename-cave">OK</button></div></div>`
        : `<p style="margin:0"><strong>${esc(S.cave.name)}</strong></p><p class="muted small" style="margin:0">Votre accès : ${ROLES[S.myRole] || ''}</p>`}
    </section>

    <section class="card" id="usersCard"><h2>Utilisateurs</h2><p class="muted" style="margin:0">Chargement…</p></section>

    <section class="card"><div class="row-between"><h2>Rangements</h2>${isAdmin() ? '<a class="link-btn" href="#/storage/new">+ Ajouter</a>' : ''}</div>
      <div class="list-plain">${S.storages.map((s) => {
        const f = fillInfo(s, S.bottles);
        const col = fillColor(f.ratio);
        const pct = Math.round(f.ratio * 100);
        const inner = `<span class="grow"><strong>${esc(s.name)}</strong><br><span class="muted small">${esc(TYPES[s.type]?.label || s.type)} · ${describeStorage(s)}</span>
          <span class="fill-bar" aria-hidden="true"><span style="width:${Math.max(pct, f.used ? 3 : 0)}%;background:${col}"></span></span></span>
        <span class="fill-count"><strong>${String(f.used).replace('.', ',')}/${f.cap}</strong><br><span class="muted small">${pct} %${f.count !== f.used ? ` · ${f.count} bout.` : ''}</span></span>`;
        const style = 'style="text-decoration:none"';
        const label = `aria-label="${esc(s.name)} : ${f.count} bouteilles (${f.used} places occupées) sur ${f.cap} places, rempli à ${pct} %"`;
        return isAdmin() ? `<a class="list-item" href="#/storage/${esc(s.id)}" ${style} ${label}>${inner}</a>` : `<div class="list-item" ${style} ${label}>${inner}</div>`;
      }).join('') || '<p class="muted">Aucun rangement.</p>'}</div>
      ${isAdmin() ? '' : '<p class="muted small" style="margin:0">Seuls les administrateurs peuvent modifier les rangements.</p>'}
    </section>

    <a class="list-item" href="#/history" style="text-decoration:none"><span class="grow"><strong>Historique</strong><br><span class="muted small">Qui a créé, modifié, supprimé, bu ou offert quoi</span></span>›</a>
    <button class="btn" data-action="export">Télécharger une sauvegarde</button>
    <section class="card" style="align-items:center;text-align:center">
      <p style="margin:0"><strong>Version ${VERSION}</strong></p>
      <p class="muted small" style="margin:0">Si une mise à jour publiée n’apparaît pas, touchez le bouton ci-dessous.</p>
      <button class="btn" data-action="force-update">Rechercher une mise à jour</button>
    </section>
    ${S.store.mode === 'demo' ? `<div class="notice info">Mode démo : pour partager la cave à deux et activer la reconnaissance d’étiquette, suivez le guide d’installation (GUIDE.md).</div>
      <button class="btn danger" data-action="reset-demo">Réinitialiser la démo</button>`
      : `<p class="muted small" style="margin:0">Connecté : ${esc(S.user?.email || '')}</p><button class="btn" data-action="logout">Se déconnecter</button>`}
  </div>`;
  loadUsers();
}


/* ---------- Utilisateurs ---------- */
async function loadUsers() {
  const card = document.getElementById('usersCard');
  if (!card) return;
  try {
    S.members = await S.store.listMembers();
    S.myRole = S.members.find((m) => m.user_id === S.user?.id || S.store.mode === 'demo')?.role || 'reader';
  } catch (e) {
    card.innerHTML = `<h2>Utilisateurs</h2><div class="notice error">${esc(/list_members|function/i.test(e.message) ? 'La gestion des utilisateurs n’est pas encore installée : lancez le script migration-utilisateurs.sql dans Supabase (voir le guide).' : e.message)}</div>`;
    return;
  }
  renderUsersCard();
}

function renderUsersCard() {
  const card = document.getElementById('usersCard');
  if (!card) return;
  const admin = S.myRole === 'admin';
  const demo = S.store.mode === 'demo';
  card.innerHTML = `<div class="row-between"><h2>Utilisateurs</h2><span class="muted small">Vous : ${ROLES[S.myRole] || ''}</span></div>
    ${demo ? '<p class="muted small" style="margin:0">Disponible dans la version partagée (Supabase).</p>' : ''}
    <div class="list-plain">${S.members.map((m) => {
      const me = m.user_id === S.user?.id;
      const canOpen = !demo && (admin || me);
      const inner = `<span class="grow"><strong>${esc(m.display_name || m.email)}</strong>${me ? ' <span class="muted small">(vous)</span>' : ''}<br><span class="muted small">${esc(m.email)}</span></span>
        <span class="pill role-${esc(m.role)}">${ROLES[m.role] || m.role}</span>`;
      return canOpen ? `<button type="button" class="list-item" data-action="user-open" data-v="${esc(m.user_id)}" style="text-align:left">${inner}</button>` : `<div class="list-item">${inner}</div>`;
    }).join('')}</div>
    ${admin && !demo ? `<div class="field"><span class="label">Inviter quelqu’un</span>
      <div style="display:flex;gap:8px;align-items:center"><span class="display" style="font-size:26px;font-weight:700;letter-spacing:3px;flex:1">${esc(S.cave.code)}</span>
      <button class="btn" data-action="share-code">Partager</button></div>
      <p class="muted small" style="margin:0">La personne crée son compte dans l’appli, puis choisit « Rejoindre une cave » avec ce code. Elle arrive en « Lecture et écriture » : vous pouvez changer son accès ensuite.</p></div>` : ''}`;
}

function renderUserModal() {
  const m = S.members.find((x) => x.user_id === S.userEdit);
  if (!m) { modalRoot.innerHTML = ''; return; }
  const me = m.user_id === S.user?.id;
  const admin = S.myRole === 'admin';
  modalRoot.innerHTML = `<div class="modal-back" data-action="modal-close"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="userTitle">
    <h2 id="userTitle">${esc(m.display_name || m.email)}${me ? ' (vous)' : ''}</h2>
    <p class="muted small" style="margin:0">Identifiant de connexion : <strong>${esc(m.email)}</strong> (non modifiable)</p>
    <div class="field"><label for="uName">Nom affiché</label>
      <div style="display:flex;gap:8px"><input class="input" id="uName" value="${esc(m.display_name || '')}"><button class="btn" data-action="user-name">OK</button></div></div>
    <div class="field"><label for="uPw">Nouveau mot de passe</label>
      <div style="display:flex;gap:8px"><input class="input" id="uPw" type="password" minlength="6" autocomplete="new-password" placeholder="6 caractères minimum"><button class="btn" data-action="user-pw">Changer</button></div>
      ${!me ? '<span class="muted small">Communiquez-le ensuite à la personne : elle pourra le changer elle-même.</span>' : ''}</div>
    ${admin ? `<fieldset class="field"><legend>Rôle</legend><div class="pills">
      ${Object.entries(ROLES).reverse().map(([k, l]) => `<button type="button" class="chip" data-action="user-role" data-v="${k}" aria-pressed="${m.role === k}">${l}</button>`).join('')}</div>
      <span class="muted small">Lecture seule : consulter les rangements et les bouteilles. Lecture et écriture : en plus, ajouter, modifier, déplacer et boire les bouteilles. Administrateur : tout, y compris les rangements, les utilisateurs et le code d’invitation.</span></fieldset>
      <button class="btn danger" data-action="user-remove">${me ? 'Me retirer de la cave' : 'Retirer de la cave'}</button>` : ''}
    <button class="btn" data-action="modal-close">Fermer</button>
  </div></div>`;
}

async function userAction(fn, okMsg) {
  try {
    await fn();
    S.members = await S.store.listMembers();
    S.myRole = S.members.find((m) => m.user_id === S.user?.id)?.role || 'reader';
    toast(okMsg);
    const wasAdmin = document.querySelector('[data-action="share-code"]') !== null;
    if (wasAdmin !== isAdmin()) { const keep = S.userEdit; renderSettings(); S.userEdit = keep; }
    else renderUsersCard();
    if (isAdmin() || S.userEdit === S.user?.id) renderUserModal(); else modalRoot.innerHTML = '';
  } catch (e) { toast('Erreur : ' + e.message, 4500); }
}

function renderStorageEditor(id) {
  if (!S.sform || (S.sform.id || 'new') !== id) {
    const s = id === 'new' ? null : storageById(id);
    if (id !== 'new' && !s) return go('#/settings');
    S.sform = s ? { id: s.id, name: s.name, type: s.type, config: { ...TYPES[s.type].defaults, ...s.config } }
      : { name: '', type: 'grille', config: { ...TYPES.grille.defaults } };
    S.sformSnap = JSON.stringify(S.sform);
  }
  const f = S.sform;
  const c = f.config;
  const num = (key, label, min, max) => `<div class="field"><label for="sc-${key}">${label}</label><input class="input" type="number" inputmode="numeric" id="sc-${key}" data-sc="${key}" min="${min}" max="${max}" value="${esc(c[key])}"></div>`;
  let dims = '';
  if (f.type === 'cubes') dims = `<div class="grid-2">${num('rows', 'Rangées de cubes', 1, 10)}${num('cols', 'Cubes par rangée', 1, 10)}</div>
    <div class="field"><label for="sc-zoneMax">Bouteilles max par triangle (format normal)</label>
      <input class="input" type="number" inputmode="numeric" id="sc-zoneMax" data-sc="zoneMax" min="1" max="12" value="${esc(c.zoneMax || 3)}" style="max-width:160px">
      <span class="muted small">Une bouteille large compte pour 1,5 : avec 3, un triangle tient 3 normales, 2 larges, ou 1 large + 1 normale.</span></div>`;
  if (f.type === 'grille') dims = `<div class="grid-2">${num('rows', 'Nombre de rangées', 1, 20)}${num('cols', 'Places par rangée', 1, 12)}</div>
    <div class="grid-2"><div class="field"><label for="sc-rowLabel">Nom d’une rangée</label><input class="input" id="sc-rowLabel" data-sc="rowLabel" value="${esc(c.rowLabel)}" placeholder="Clayette, Rang…"></div>
    <div class="field"><label for="sc-last">Nom de la dernière (facultatif)</label><input class="input" id="sc-last" data-sc="lastRowLabel" value="${esc(c.lastRowLabel || '')}" placeholder="Fond"></div></div>
    <fieldset class="field"><legend>Apparence</legend><div class="pills">
      <button type="button" class="chip" data-action="sc-style" data-v="cave" aria-pressed="${c.style !== 'portant'}">Cave sombre</button>
      <button type="button" class="chip" data-action="sc-style" data-v="portant" aria-pressed="${c.style === 'portant'}">Portant / étagère</button></div></fieldset>`;
  if (f.type === 'clayettes') {
    const per = (+c.cols || 1) + (+c.layers === 2 && c.cols > 1 ? c.cols - 1 : 0);
    const perShelf = per * (+c.depth === 2 ? 2 : 1);
    const tg = (k, title, sub) => `<button type="button" class="toggle-row" data-action="sc-flag" data-v="${k}" aria-pressed="${k === 'layers' ? +c.layers === 2 : k === 'depth' ? +c.depth === 2 : !!c[k]}"><span><b>${title}</b><small>${sub}</small></span><span class="switch" aria-hidden="true"></span></button>`;
    dims = `<div class="grid-2">${num('rows', 'Clayettes', 1, 20)}${num('cols', 'Bouteilles en bas', 1, 12)}</div>
    ${tg('layers', '2 couches', `Une 2ᵉ couche posée dans les creux de la première (${Math.max(0, c.cols - 1)} bouteilles)`)}
    ${tg('depth', 'Double profondeur', 'Une rangée devant (culot vers la porte) et une au fond (goulot vers la porte), tête-bêche')}
    ${tg('bulk', 'Bas de la cave en vrac', 'Sans clayette : on compte juste les bouteilles')}
    ${c.bulk ? `<div class="grid-2">${num('bulkCols', 'Vrac : bouteilles en bas', 1, 14)}${num('bulkRows', 'Vrac : rangées en hauteur', 1, 10)}</div>
      <span class="muted small" style="margin-top:-6px">Sans parois, les bouteilles s’empilent en pyramide : ${(() => { const n = Math.max(1, +c.bulkCols || 7), h = Math.min(n, Math.max(1, +c.bulkRows || 5)); return Array.from({ length: h }, (_, r) => n - r).join(', '); })()} (du bas vers le haut). Hauteur maximale : ${Math.max(1, +c.bulkCols || 7)} rangées.</span>` : ''}
    <div class="field"><label for="sc-rowLabel">Nom d’une clayette</label><input class="input" id="sc-rowLabel" data-sc="rowLabel" value="${esc(c.rowLabel || 'Clayette')}"></div>
    <div class="sum-box">Par clayette : ${+c.layers === 2 && c.cols > 1 ? `(${c.cols} en bas + ${c.cols - 1} en haut)` : `${c.cols} bouteilles`}${+c.depth === 2 ? ' × 2 profondeurs' : ''} = <b>${perShelf} bouteilles</b><br>
      Total : ${c.rows} × ${perShelf}${c.bulk ? ` + ${bulkMax(c)} en vrac` : ''} = <b>${c.rows * perShelf + bulkMax(c)} bouteilles</b></div>`;
  }
  if (f.type === 'losanges') dims = `<div class="field"><label for="sc-rowCounts">Alvéoles par rangée, de haut en bas</label>
    <input class="input" id="sc-rowCounts" data-sc="rowCounts" inputmode="numeric" value="${esc(rowCounts(c).join(', '))}" placeholder="ex. 3, 2, 3">
    <span class="muted small">Un nombre par rangée, séparés par des virgules. Ex. « 3, 2, 3 » = 3 en haut, 2 au milieu, 3 en bas.</span></div>
    <button type="button" class="chip" data-action="sc-top" aria-pressed="${!!c.topExtra}" style="align-self:flex-start">Places sur le dessus (dans les creux du haut)</button>`;

  app.innerHTML = `${demoBanner()}
  <div class="topbar"><a class="icon-btn ghost" href="#/settings" aria-label="Retour">${I.back}</a><h1>${f.id ? 'Modifier le rangement' : 'Nouveau rangement'}</h1><a class="icon-btn home-btn" href="#/" aria-label="Accueil">${I.home}</a></div>
  <div class="page" style="padding-top:4px">
    ${!f.id ? `<div class="field"><span class="label">Partir d’un modèle</span><div class="pills">${TEMPLATES.map((t, i) => `<button type="button" class="chip" data-action="sc-template" data-v="${i}">${esc(t.name)}</button>`).join('')}</div></div>` : ''}
    <div class="field"><label for="sf-name">Nom</label><input class="input" id="sf-name" data-sf="name" value="${esc(f.name)}" placeholder="ex. Meuble du salon"></div>
    <fieldset class="field"><legend>Type</legend><div class="list-plain">${Object.entries(TYPES).map(([k, t]) => `<button type="button" class="list-item" data-action="sc-type" data-v="${k}" aria-pressed="${f.type === k}" style="text-align:left;${f.type === k ? 'border:2px solid var(--ink)' : ''}">
      <span class="grow"><strong>${t.label}</strong><br><span class="muted small">${t.desc}</span></span></button>`).join('')}</div></fieldset>
    ${dims}
    <section class="card"><h2>Aperçu</h2><div id="sfPreview">${renderPlan({ ...f, id: f.id || '__new' }, S.bottles)}</div></section>
    ${f.id ? '<p class="muted small" style="margin:0">Si vous réduisez la taille, les bouteilles placées sur des emplacements disparus restent dans la liste mais n’apparaissent plus sur le plan : pensez à les déplacer.</p>' : ''}
    ${f.id ? `<p class="muted small" style="margin:0">${(() => { const st = storageById(f.id); return st ? byLine(st.created_by, st.created_at, st.updated_by, st.updated_at, 'Créé') : ''; })()}</p>
      <button class="btn danger" data-action="delete-storage">Supprimer ce rangement</button>` : ''}
  </div>
  <div class="bottom-bar"><button class="btn primary" data-action="save-storage">Enregistrer</button></div>`;
}

function clampConfig(f) {
  const lim = { rows: [1, 20], cols: [1, 12], perRow: [1, 12], zoneMax: [1, 12], bulkMax: [1, 200], bulkCols: [1, 14], bulkRows: [1, 10] };
  for (const [k, [a, b]] of Object.entries(lim)) {
    if (k in f.config) f.config[k] = Math.min(b, Math.max(a, parseInt(f.config[k], 10) || a));
  }
  if (f.type === 'losanges') {
    const raw = f.config.rowCounts;
    const list = Array.isArray(raw) ? raw : String(raw ?? '').split(/[^0-9]+/).filter(Boolean);
    f.config = { rowCounts: rowCounts({ rowCounts: list }), topExtra: !!f.config.topExtra };
  }
}

function renderHistory() {
  const tab = S.histTab || 'drinks';
  const fmt = (x) => new Date(x).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const drinks = S.history.length ? `<div class="list-plain">${S.history.map(tastingItem).join('')}</div>`
    : '<p class="empty">Rien pour l’instant. Sur la fiche d’une bouteille, touchez « Bue ou offerte ».</p>';
  const VERBS = {
    bottle: { create: 'a ajouté', update: 'a modifié', delete: 'a supprimé', drink: 'a bu', gift: 'a offert' },
    storage: { create: 'a créé le rangement', update: 'a modifié le rangement', delete: 'a supprimé le rangement' },
    tasting: { update: 'a modifié la dégustation de', delete: 'a supprimé la dégustation de' },
    cave: { create: 'a créé la cave' },
  };
  const ICON = { create: '＋', update: '✎', delete: '✕', drink: '🍷', gift: '🎁', join: '👋' };
  const sentence = (a, who) => {
    const me = who === 'Vous';
    const conj = (txt) => (me ? txt.replace(/^a /, 'avez ') : txt); // « Vous avez… » / « Bob a… »
    const label = `<strong>${esc(a.label || '')}</strong>`;
    const selfEvent = a.user_id && a.user_id === a.entity_id;
    if (a.entity === 'user') {
      if (a.action === 'join') return selfEvent && me ? 'Vous avez rejoint la cave' : `${label} a rejoint la cave`;
      if (a.action === 'delete') return a.details === 'a quitté la cave' ? (me ? 'Vous avez quitté la cave' : `${label} a quitté la cave`) : `${who} ${conj('a retiré')} ${label} de la cave`;
      if (a.details === 'mot de passe' && selfEvent) return me ? 'Vous avez changé votre mot de passe' : `${who} a changé son mot de passe`;
      return `${who} ${conj('a modifié')} l’utilisateur ${label}`;
    }
    return `${who} ${conj((VERBS[a.entity] || VERBS.bottle)[a.action] || a.action)} ${label}`;
  };
  const hideDetails = (a) => a.entity === 'user' && (a.action === 'join' ? false : a.details === 'a quitté la cave' || (a.details === 'mot de passe' && a.user_id === a.entity_id));
  const acts = (S.activity || []).length ? S.activity.map((a) => {
    const who = a.user_id === S.user?.id ? 'Vous' : esc(a.actor_name || nameOf(a.user_id) || 'Quelqu’un');
    const details = a.entity === 'user' && a.action === 'join' ? `Accès : ${a.details || ''}` : a.details;
    return `<div class="list-item act-${esc(a.action)}"><span class="act-ico" aria-hidden="true">${ICON[a.action] || '•'}</span><span class="grow">
      <span>${sentence(a, who)}</span>
      ${details && !hideDetails(a) ? `<br><span class="small">${esc(details)}</span>` : ''}
      <br><span class="muted small">${fmt(a.at)}</span></span></div>`;
  }).join('') : `<p class="empty">${S.store.mode === 'demo' ? 'Le journal des modifications est disponible dans la version partagée.' : 'Aucune modification enregistrée pour l’instant.'}</p>`;
  app.innerHTML = `${demoBanner()}
  <div class="topbar"><a class="icon-btn ghost" href="#/settings" aria-label="Retour">${I.back}</a><h1>Historique</h1><a class="icon-btn home-btn" href="#/" aria-label="Accueil">${I.home}</a></div>
  <div class="page" style="padding-top:8px">
    <p class="muted small" style="margin:0">Tout ce qui a été créé, modifié, supprimé, bu ou offert, et les changements d’utilisateurs, du plus récent au plus ancien. Les dégustations et leurs notes sont dans l’onglet « Dégustations » de l’accueil.</p>
    ${acts}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Événements                                                           */
/* ------------------------------------------------------------------ */
const actions = {
  'toggle-login': () => { S.loginMode = S.loginMode === 'in' ? 'up' : 'in'; renderLogin(); },
  forgot: async () => {
    const email = document.getElementById('email')?.value.trim();
    if (!email) return renderLogin('Saisissez d’abord votre e-mail.', true);
    try { await S.store.resetPassword(email); renderLogin('Un e-mail de réinitialisation vous a été envoyé.'); }
    catch (e) { renderLogin(e.message, true); }
  },
  logout: async () => { await S.store.signOut(); S.user = null; S.cave = null; location.hash = '#/'; route(); },
  color: (el) => { S.color = S.color === el.dataset.v ? null : el.dataset.v; S.slotFilter = null; renderHome(); },
  soon: () => { S.soon = !S.soon; S.slotFilter = null; renderHome(); },
  tab: (el) => { S.tab = el.dataset.v; S.slotFilter = null; renderHome(); },
  'clear-slot': () => { S.slotFilter = null; document.getElementById('homeBody').innerHTML = homeBody(); },
  'drink-open': (el) => openDrink(el.dataset.id),
  'drink-close': (el, e) => { if (e.target.closest('[data-stop]') && el.classList.contains('modal-back')) return; modalRoot.innerHTML = ''; S.drink = null; },
  'drink-slot': (el) => { S.drink.slot = el.dataset.v; renderDrink(); },
  'drink-rate': (el) => { const n = +el.dataset.v; S.drink.rating = S.drink.rating === n ? 0 : n; renderDrink(); },
  'drink-confirm': () => confirmDrink(),
  'delete-bottle': async (el) => {
    if (!(await confirmDialog({ title: 'Supprimer cette fiche ?', text: 'Elle sera définitivement effacée. Pour une bouteille que vous avez bue, utilisez plutôt « On l’a bue ».', ok: 'Supprimer', danger: true }))) return;
    await S.store.deleteBottle(el.dataset.id); await loadData(); toast('Fiche supprimée'); go('#/');
  },
  'f-format': (el) => { S.form.format = el.dataset.v; renderForm(); },
  'f-color': (el) => { S.form.color = el.dataset.v; S.form.auto.delete('color'); renderForm(); },
  qty: (el) => {
    const f = S.form; f.quantity = Math.max(1, Math.min(999, f.quantity + Number(el.dataset.v)));
    // Trop de places choisies : on en retire, d'abord dans le rangement affiché
    let extra = f.slots.length + Object.values(f.other).reduce((n, k) => n + k.length, 0) - f.quantity;
    if (extra > 0) { const cut = Math.min(extra, f.slots.length); f.slots = f.slots.slice(0, f.slots.length - cut); extra -= cut; }
    for (const id of Object.keys(f.other)) if (extra > 0) { const cut = Math.min(extra, f.other[id].length); f.other[id] = f.other[id].slice(0, f.other[id].length - cut); extra -= cut; }
    renderForm();
  },
  'f-storage': (el) => {
    const f = S.form, next = el.dataset.v || null;
    if (next === f.storage_id) return;
    if (!next) { f.other = {}; f.slots = []; f.storage_id = null; return renderForm(); } // « Pas rangée » : on retire toutes les places
    if (f.storage_id) f.other[f.storage_id] = f.slots;
    f.storage_id = next; f.slots = [...(f.other[next] || [])]; delete f.other[next];
    renderForm();
  },
  unslot: (el) => { const i = S.form.slots.lastIndexOf(el.dataset.v); if (i >= 0) S.form.slots.splice(i, 1); renderForm(); },
  'force-update': async (el) => {
    el.disabled = true; el.textContent = 'Mise à jour…';
    try {
      // On force le téléchargement de la dernière version de chaque fichier, puis on repart de zéro.
      await Promise.all(APP_FILES.map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
      const regs = (await navigator.serviceWorker?.getRegistrations?.()) || [];
      await Promise.all(regs.map((r) => r.unregister()));
      if (window.caches) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    } catch { /* on recharge quand même */ }
    location.reload();
  },
  'more-filters': () => renderFilterSheet(),
  'pick-adv': async (el) => {
    const k = el.dataset.k, l = S.advLists[k];
    const v = await pickDialog({ title: l.title, options: l.options, current: S.adv[k][0] || '' });
    if (v === null) return;
    S.adv[k] = v ? [v] : []; S.slotFilter = null; renderFilterSheet();
  },
  'pick-flag': async (el) => {
    const k = el.dataset.k;
    const opts = k === 'large' ? [{ value: '', label: 'Tous les formats' }, { value: '1', label: 'Bouteilles larges uniquement' }]
      : [{ value: '', label: 'Toutes' }, { value: '1', label: 'Reçues en cadeau' }];
    const v = await pickDialog({ title: k === 'large' ? 'Format' : 'Provenance', options: opts, current: S.adv[k] ? '1' : '' });
    if (v === null) return;
    S.adv[k] = !!v; renderFilterSheet();
  },
  'pick-stars': async () => {
    const opts = [['', 'Toutes les notes'], ['5', '5 étoiles'], ['4', '4 étoiles et +'], ['3', '3 étoiles et +'], ['2', '2 étoiles et +'], ['1', '1 étoile et + (vins notés)']]
      .map(([value, label]) => ({ value, label, html: value ? `<span class="stars-txt">${starsText(+value)}</span> ${esc(label)}` : esc(label) }));
    const v = await pickDialog({ title: 'Filtrer par note', options: opts, current: String(S.stars || '') });
    if (v === null) return;
    S.stars = +v || null; S.slotFilter = null; renderHome();
  },
  'pick-sort': async (el) => {
    const view = el.dataset.view;
    const v = await pickDialog({ title: 'Trier par', options: Object.entries(SORTS[view]).map(([value, label]) => ({ value, label })), current: getSort(view) });
    if (v === null) return;
    try { localStorage.setItem('ma-cave-sort-' + view, v); } catch { /* ignore */ }
    renderHome();
  },
  'adv-toggle': (el) => {
    const k = el.dataset.k, v = el.dataset.v, list = S.adv[k];
    S.adv[k] = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
    S.slotFilter = null;
    if (modalRoot.innerHTML) renderFilterSheet(); else renderHome();
  },
  'adv-flag': (el) => { S.adv[el.dataset.k] = !S.adv[el.dataset.k]; if (modalRoot.innerHTML) renderFilterSheet(); else renderHome(); },
  'adv-clear': () => { S.adv = { regions: [], grapes: [], countries: [], vintages: [], large: false, gift: false }; renderFilterSheet(); },
  view: (el) => { S.resetChips = true; S.view = el.dataset.v; S.stars = null; S.gifts = false; S.slotFilter = null; renderHome(); },
  stars: (el) => { const n = +el.dataset.v; S.stars = S.stars === n ? null : n; S.slotFilter = null; renderHome(); },
  gifts: () => { S.gifts = !S.gifts; renderHome(); },
  'drink-kind': (el) => { S.drink.kind = el.dataset.v; renderDrink(); },
  'tasting-open': (el) => openTasting(el.dataset.v),
  't-kind': (el) => { S.tasting.kind = el.dataset.v; renderTasting(); },
  't-rate': (el) => { const n = +el.dataset.v; S.tasting.rating = S.tasting.rating === n ? 0 : n; renderTasting(); },
  't-save': async () => {
    const t = S.tasting, gift = t.kind === 'gift';
    const fields = { kind: gift ? 'gift' : 'drink', rating: gift ? null : (t.rating || null), recipient: gift ? (t.recipient.trim() || null) : null, comment: t.comment.trim() || null };
    if (t.date) fields.drunk_at = new Date(t.date + 'T12:00:00').toISOString();
    try { await S.store.updateHistory(t.id, fields); await afterTastingChange('Dégustation enregistrée'); }
    catch (e) { toast('Erreur : ' + e.message, 4500); }
  },
  't-delete': async () => {
    if (!(await confirmDialog({ title: 'Supprimer cette dégustation ?', text: 'La note et le commentaire seront effacés. Le stock de la bouteille ne change pas : modifiez sa quantité si besoin.', ok: 'Supprimer', danger: true }))) return;
    try { await S.store.deleteHistory(S.tasting.id); await afterTastingChange('Dégustation supprimée'); }
    catch (e) { toast('Erreur : ' + e.message, 4500); }
  },
  'hist-tab': (el) => { S.histTab = el.dataset.v; renderHistory(); },
  'user-open': (el) => { S.userEdit = el.dataset.v; renderUserModal(); },
  'modal-close': () => {
    const wasFilters = !!document.getElementById('fTitle');
    modalRoot.innerHTML = ''; S.userEdit = null; S.tasting = null;
    if (wasFilters) renderHome();
  },
  'user-name': () => {
    const name = document.getElementById('uName').value.trim();
    if (!name) return toast('Le nom ne peut pas être vide');
    userAction(() => S.store.setMemberName(S.userEdit, name), 'Nom enregistré');
  },
  'user-pw': () => {
    const pw = document.getElementById('uPw').value;
    if (pw.length < 6) return toast('6 caractères minimum');
    userAction(() => S.store.setMemberPassword(S.userEdit, pw, S.userEdit === S.user?.id), 'Mot de passe changé');
  },
  'user-role': (el) => {
    const m = S.members.find((x) => x.user_id === S.userEdit);
    if (!m || m.role === el.dataset.v) return;
    userAction(() => S.store.setMemberRole(S.userEdit, el.dataset.v), `Accès : ${ROLES[el.dataset.v]}`);
  },
  'user-remove': async () => {
    const m = S.members.find((x) => x.user_id === S.userEdit);
    const me = m.user_id === S.user?.id;
    if (!(await confirmDialog(me
      ? { title: 'Vous retirer de cette cave ?', text: 'Vous n’y aurez plus accès.', ok: 'Me retirer', danger: true }
      : { title: `Retirer ${m.display_name || m.email} ?`, text: 'Son compte sera supprimé et ne pourra plus se connecter.', ok: 'Retirer', danger: true }))) return;
    try {
      await S.store.removeMember(m.user_id);
      modalRoot.innerHTML = ''; S.userEdit = null;
      toast(me ? 'Vous avez quitté la cave' : 'Utilisateur retiré');
      if (me) { S.cave = await S.store.getCave(); if (S.cave) await start(); else route(); return; }
      S.members = await S.store.listMembers(); renderUsersCard();
    } catch (e) { toast('Erreur : ' + e.message, 4500); }
  },
  'combo-pick': (el) => {
    if (el.dataset.kind === 'region') {
      S.form.region = el.dataset.v; S.form.auto.delete('region');
      const input = document.getElementById('f-region'); if (input) input.value = el.dataset.v;
      hideCombo('region');
    } else addGrape(el.dataset.v);
  },
  'grape-add': () => addGrape(document.getElementById('f-grape')?.value),
  'grape-remove': (el) => {
    S.form.grapes = splitGrapes(S.form.grapes).filter((g) => g !== el.dataset.v).join(', ');
    S.form.auto.delete('grapes'); renderForm();
  },
  'toggle-sugg': () => { S.form.editSugg = !S.form.editSugg; renderForm(); },
  'save-bottle': () => saveBottle(),
  'save-bottle-again': () => saveBottle({ again: true }),
  // Changer de millésime sans empiler l'historique (le retour ramène à la liste)
  'pa-toggle': (el) => {
    const f = S.form, v = el.dataset.v;
    f.pairings = f.pairings.includes(v) ? f.pairings.filter((x) => x !== v) : [...f.pairings, v];
    renderForm();
  },
  display: (el) => { S.display = el.dataset.v; try { localStorage.setItem('ma-cave-display', S.display); } catch { /* ignore */ } renderHome(); },
  'map-pick': (el) => {
    S.mapSel = el.dataset.v && S.mapSel !== el.dataset.v ? el.dataset.v : null;
    renderHome();
    if (S.mapSel) document.querySelector('.map-sel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'sw-edit': async (el) => { closeSwipes(); const id = await pickVintage(el.dataset.ids, 'Modifier quel millésime ?'); if (id) go('#/edit/' + id); },
  'sw-drink': async (el) => {
    closeSwipes();
    const id = await pickVintage(el.dataset.ids, 'Quel millésime avez-vous bu ?', true);
    if (id) openDrink(id);
  },
  'sw-del-tasting': async (el) => {
    closeSwipes();
    if (!(await confirmDialog({ title: 'Supprimer cette dégustation ?', text: 'La note et le commentaire seront effacés. Le stock de la bouteille ne change pas : modifiez sa quantité si besoin.', ok: 'Supprimer', danger: true }))) return;
    try { await S.store.deleteHistory(el.dataset.v); await afterTastingChange('Dégustation supprimée'); }
    catch (e) { toast('Erreur : ' + e.message, 4500); }
  },
  'occ-start': () => { S.occ = { sid: S.tab, label: '', slots: [] }; S.slotFilter = null; document.getElementById('homeBody').innerHTML = homeBody(); document.querySelector('.occ-bar')?.scrollIntoView({ block: 'start' }); },
  'occ-cancel': () => { S.occ = null; document.getElementById('homeBody').innerHTML = homeBody(); },
  'occ-unslot': (el) => { const i = S.occ.slots.lastIndexOf(el.dataset.v); if (i >= 0) S.occ.slots.splice(i, 1); document.getElementById('homeBody').innerHTML = homeBody(); },
  'occ-save': () => {
    const o = S.occ, st = storageById(o.sid); if (!st || !o.slots.length) return;
    o.label = document.getElementById('occLabel')?.value.trim() || '';
    const group = { id: crypto.randomUUID?.() || String(Date.now()), label: o.label, slots: [...o.slots], by: S.user?.id || null, at: new Date().toISOString() };
    saveBlocked(st, [...blockedOf(st), group], `${o.slots.length} place${o.slots.length > 1 ? 's' : ''} occupée${o.slots.length > 1 ? 's' : ''}`);
  },
  'occ-free-one': (el) => {
    const st = storageById(S.tab); if (!st) return;
    const blocked = blockedOf(st).map((g) => {
      if (g.id !== el.dataset.g) return g;
      const slots = [...g.slots]; const i = slots.lastIndexOf(el.dataset.k); if (i >= 0) slots.splice(i, 1);
      return { ...g, slots };
    }).filter((g) => g.slots.length);
    saveBlocked(st, blocked, 'Place libérée');
  },
  'occ-free-all': (el) => { const st = storageById(S.tab); if (st) saveBlocked(st, blockedOf(st).filter((g) => g.id !== el.dataset.g), 'Places libérées'); },
  'occ-show-wines': (el) => { modalRoot.innerHTML = ''; S.slotFilter = el.dataset.k; renderHome(); },
  'to-blocked': (el) => { const b = bottleById(el.dataset.id); if (b) convertToBlocked(b); },
  'pair-dish': (el) => runPairing(el.dataset.v),
  'use-vintage': (el) => {
    const src = bottleById(el.dataset.id); if (!src) return;
    const keep = { photo: S.form.photo, quantity: S.form.quantity };
    S.form = newVintageForm(src);
    if (keep.photo) S.form.photo = keep.photo;
    S.form.quantity = keep.quantity;
    renderForm(); document.getElementById('f-vintage')?.focus();
  },
  'go-vintage': (el) => { if (el.getAttribute('aria-pressed') !== 'true') location.replace(location.pathname + location.search + '#/b/' + el.dataset.id); },
  'rename-cave': async () => {
    const name = document.getElementById('caveNameEdit').value.trim();
    if (!name) return;
    await S.store.renameCave(name); S.cave.name = name; toast('Nom enregistré');
  },
  'share-code': async () => {
    const text = `Rejoins notre cave dans l’appli Ma Cave : ${location.origin + location.pathname}\nCode d’invitation : ${S.cave.code}`;
    try { if (navigator.share) await navigator.share({ title: 'Ma Cave', text }); else { await navigator.clipboard.writeText(text); toast('Invitation copiée'); } }
    catch { /* partage annulé */ }
  },
  export: async () => {
    const data = { exported_at: new Date().toISOString(), cave: S.cave, storages: S.storages, bottles: S.bottles, history: await S.store.listHistory() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `ma-cave-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  },
  'reset-demo': async () => { if (!(await confirmDialog({ title: 'Réinitialiser la démo ?', text: 'Les bouteilles et rangements de démonstration seront remis à zéro.', ok: 'Réinitialiser', danger: true }))) return; await S.store.resetDemo(); await loadData(); go('#/'); },
  'sc-template': (el) => { const t = TEMPLATES[+el.dataset.v]; S.sform = { name: t.name, type: t.type, config: { ...t.config } }; renderStorageEditor('new'); },
  'sc-type': (el) => { S.sform.type = el.dataset.v; S.sform.config = { ...TYPES[el.dataset.v].defaults }; renderStorageEditor(S.sform.id || 'new'); },
  'sc-top': () => { S.sform.config.topExtra = !S.sform.config.topExtra; renderStorageEditor(S.sform.id || 'new'); },
  'sc-flag': (el) => {
    const c = S.sform.config, k = el.dataset.v;
    if (k === 'layers' || k === 'depth') c[k] = +c[k] === 2 ? 1 : 2; else c[k] = !c[k];
    renderStorageEditor(S.sform.id || 'new');
  },
  'side-row': (el) => {
    const st = storageById(S.tab); if (!st) return;
    (S.sideRow ||= {})[st.id] = +el.dataset.v;
    if (/^c\d+-/.test(S.slotFilter || '')) S.slotFilter = null; // on change de clayette : on quitte la place touchée
    document.getElementById('homeBody').innerHTML = homeBody();
  },
  'plan-side': (el) => {
    planSide[el.dataset.sid] = el.dataset.v;
    const h = location.hash || '#/';
    if (S.form && (h.startsWith('#/add') || h.startsWith('#/edit'))) return renderForm();
    if (h.startsWith('#/b/')) return renderBottle(h.slice(4));
    if (h.startsWith('#/storage')) return renderStorageEditor(S.sform?.id || 'new');
    document.getElementById('homeBody').innerHTML = homeBody();
  },
  'sc-style': (el) => { S.sform.config.style = el.dataset.v; renderStorageEditor(S.sform.id || 'new'); },
  'save-storage': async () => {
    const f = S.sform; clampConfig(f);
    if (!f.name.trim()) { toast('Donnez un nom au rangement'); return; }
    await S.store.saveStorage({ id: f.id, name: f.name.trim(), type: f.type, config: f.config });
    S.sform = null; await loadData(); toast('Rangement enregistré'); leaveEditTo('#/settings');
  },
  'delete-storage': async () => {
    const f = S.sform, n = S.bottles.reduce((m, b) => m + countIn(b, f.id), 0);
    if (!(await confirmDialog({ title: `Supprimer « ${f.name} » ?`, text: n ? `Ses ${n} bouteilles passeront dans « Non rangées ».` : 'Ce rangement est vide.', ok: 'Supprimer', danger: true }))) return;
    await S.store.deleteStorage(f.id); S.sform = null; await loadData(); toast('Rangement supprimé'); leaveEditTo('#/settings');
  },
};

// Liens internes (maison, croix, flèche…) pendant une saisie : on demande AVANT de changer de page.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || !isEditHash(location.hash) || S.leaveOK) return;
  const target = a.getAttribute('href');
  const msg = unsavedMessage();
  if (!msg || target === location.hash) return;
  e.preventDefault(); e.stopImmediatePropagation();
  confirmDialog({ title: 'Quitter sans enregistrer ?', text: msg, ok: 'Quitter', cancel: 'Continuer la saisie', danger: true })
    .then((leave) => {
      if (!leave) return;
      S.leaveOK = true;
      // Revenir à la page d'avant la saisie = vrai « retour », pour ne pas empiler l'historique
      if (target === (S.beforeEdit || '#/')) history.back(); else location.hash = target;
    });
}, true);

document.addEventListener('click', (e) => {
  const slot = e.target.closest('button[data-slot]');
  if (slot) {
    e.preventDefault();
    if (S.form && (location.hash.startsWith('#/add') || location.hash.startsWith('#/edit'))) return formSlot(slot.dataset.slot);
    if (S.occ) return occSlot(slot.dataset.slot);
    { const st = storageById(S.tab); if (st && blockedOf(st).some((g) => (g.slots || []).includes(slot.dataset.slot))) return openBlockedSheet(st, slot.dataset.slot); }
    S.slotFilter = S.slotFilter === slot.dataset.slot ? null : slot.dataset.slot;
    document.getElementById('homeBody').innerHTML = homeBody();
    return;
  }
  const el = e.target.closest('[data-action]');
  if (!el || !actions[el.dataset.action]) return;
  if (el.classList.contains('modal-back') && e.target !== el) return; // toucher dans la fenêtre ne la ferme pas
  e.preventDefault();
  actions[el.dataset.action](el, e);
});

document.addEventListener('change', (e) => {
  if (e.target.dataset?.adv) { S.adv[e.target.dataset.adv] = e.target.value ? [e.target.value] : []; S.slotFilter = null; renderFilterSheet(); return; }
  if (e.target.dataset?.advFlag) { S.adv[e.target.dataset.advFlag] = !!e.target.value; S.slotFilter = null; renderFilterSheet(); return; }
  if (e.target.id === 'starsFilter') { S.stars = +e.target.value || null; S.slotFilter = null; renderHome(); }
  if (e.target.id === 'sortSelect') {
    try { localStorage.setItem('ma-cave-sort-' + e.target.dataset.view, e.target.value); } catch { /* ignore */ }
    document.getElementById('homeBody').innerHTML = homeBody();
  }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'search') {
    S.q = t.value; S.slotFilter = null;
    document.getElementById('homeBody').innerHTML = homeBody();
    return;
  }
  if (t.dataset.combo && S.form) showCombo(t);
  if (t.id === 'occLabel' && S.occ) { S.occ.label = t.value; return; }
  if (t.dataset.f && S.form) {
    const k = t.dataset.f;
    S.form[k] = k === 'pairings' ? t.value.split(',').map((s) => s.trim()).filter(Boolean) : t.value;
    if (k === 'name') { const h = document.getElementById('vintageHint'); if (h) h.innerHTML = vintageHint(); }
    return;
  }
  if (t.dataset.sf && S.sform) { S.sform[t.dataset.sf] = t.value; return; }
  if (t.dataset.sc && S.sform) {
    const k = t.dataset.sc;
    S.sform.config[k] = t.type === 'number' ? t.value : t.value;
    const preview = { ...S.sform, config: { ...S.sform.config } };
    clampConfig(preview);
    document.getElementById('sfPreview').innerHTML = renderPlan({ ...preview, id: preview.id || '__new' }, S.bottles);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (S.drink || S.userEdit || S.tasting)) { modalRoot.innerHTML = ''; S.drink = null; S.userEdit = null; S.tasting = null; }
  if (e.key === 'Escape' && e.target.dataset?.combo) hideCombo(e.target.dataset.combo);
  if (e.key === 'Enter' && e.target.id === 'f-grape') { e.preventDefault(); addGrape(e.target.value); }
  if (e.key === 'Enter' && e.target.id === 'f-region') { e.preventDefault(); hideCombo('region'); }
});
document.addEventListener('focusin', (e) => { if (e.target.dataset?.combo && S.form) showCombo(e.target); });
document.addEventListener('focusout', (e) => {
  const kind = e.target.dataset?.combo;
  if (kind) setTimeout(() => { if (!document.activeElement?.closest?.('.combo')) hideCombo(kind); }, 200);
});
// Toucher la liste ne doit pas faire perdre le focus (sinon elle se ferme avant le choix)
document.addEventListener('mousedown', (e) => { if (e.target.closest('.combo-list')) e.preventDefault(); });
window.addEventListener('hashchange', route);
window.addEventListener('beforeunload', (e) => { if (isEditHash(location.hash) && unsavedMessage()) { e.preventDefault(); e.returnValue = ''; } });

/* ------------------------------------------------------------------ */
/* Démarrage                                                            */
/* ------------------------------------------------------------------ */
let unsubscribe = () => {};
let refreshTimer = null;

async function start() {
  await loadData();
  unsubscribe();
  unsubscribe = S.store.subscribe(() => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      await loadData();
      const h = location.hash || '#/';
      if (S.drink || h.startsWith('#/add') || h.startsWith('#/edit') || h.startsWith('#/storage')) return; // ne pas perturber une saisie
      if (h === '#/' || h === '#') renderHome(); else route();
    }, 400);
  });
  route();
}

function showFatal(e) {
  const msg = /permission denied/i.test(e?.message || '')
    ? 'La base de données refuse l’accès : il manque des droits. Dans Supabase › SQL Editor, relancez le script schema.sql (dernière version), puis rechargez la page.'
    : 'Erreur : ' + (e?.message || e);
  app.innerHTML = `<div class="center-page"><p class="brand">Ma Cave</p><div class="notice error">${esc(msg)}</div>
    <button class="btn" onclick="location.reload()">Réessayer</button>
    <button class="link-btn" data-action="logout" style="color:var(--muted)">Se déconnecter</button></div>`;
}

async function boot() {
  try {
    S.store = await createStore();
  } catch (e) {
    app.innerHTML = `<div class="center-page"><p class="brand">Ma Cave</p><div class="notice error">Impossible de joindre le serveur. Vérifiez votre connexion internet puis rechargez la page.</div></div>`;
    return;
  }
  const { user } = await S.store.init();
  S.user = user;
  if (S.store.mode === 'supabase') {
    S.store.onAuth(async (u) => {
      const changed = (u?.id || null) !== (S.user?.id || null);
      S.user = u;
      if (!changed) return;
      try {
        S.cave = u ? await S.store.getCave() : null;
        if (S.cave) await start(); else route();
      } catch (e) { showFatal(e); }
    });
  }
  try {
    if (user) S.cave = await S.store.getCave();
    if (S.cave) await start(); else route();
  } catch (e) { showFatal(e); }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

boot();

// Types de rangements, libellés des emplacements et dessin des plans.

export const COLORS = {
  rouge: 'Rouge', blanc: 'Blanc', rose: 'Rosé', bulles: 'Bulles', autre: 'Autre',
};

export const TYPES = {
  cubes: {
    label: 'Meuble à cubes en X',
    desc: 'Cubes avec croisillons : 4 triangles par cube (haut, bas, gauche, droite).',
    defaults: { rows: 2, cols: 3, zoneMax: 3 },
  },
  grille: {
    label: 'Cave à vin / portant / étagère',
    desc: 'Des rangées (clayettes, rangs) avec un nombre de places fixe.',
    defaults: { rows: 6, cols: 3, style: 'cave', rowLabel: 'Clayette', lastRowLabel: 'Fond' },
  },
  clayettes: {
    label: 'Cave à clayettes (empilées, double profondeur)',
    desc: 'Clayettes avec 2 couches de bouteilles (la 2ᵉ dans les creux) et une rangée devant + une au fond.',
    defaults: { rows: 7, cols: 6, layers: 2, depth: 2, bulk: false, bulkCols: 7, bulkRows: 5, rowLabel: 'Clayette' },
  },
  losanges: {
    label: 'Casier en losanges',
    desc: 'Casier accordéon en bois : alvéoles en quinconce, nombre libre par rangée.',
    defaults: { rowCounts: [3, 2, 3] },
  },
};

// Modèles proposés à la création (inspirés des rangements de départ).
export const TEMPLATES = [
  { name: 'Meuble à cubes', type: 'cubes', config: { rows: 2, cols: 3, zoneMax: 3 } },
  { name: 'Cave à vin', type: 'grille', config: { rows: 7, cols: 3, style: 'cave', rowLabel: 'Clayette', lastRowLabel: 'Fond' } },
  { name: 'Cave à clayettes', type: 'clayettes', config: { rows: 7, cols: 6, layers: 2, depth: 2, bulk: true, bulkCols: 7, bulkRows: 5, rowLabel: 'Clayette' } },
  { name: 'Casier bois', type: 'losanges', config: { rowCounts: [3, 2, 3] } },
  { name: 'Portant mural', type: 'grille', config: { rows: 3, cols: 3, style: 'portant', rowLabel: 'Rang', lastRowLabel: '' } },
];

const ZONES = ['t', 'b', 'g', 'd'];
const ZONE_NAMES = { t: 'haut', b: 'bas', g: 'gauche', d: 'droite' };
const letter = (i) => String.fromCharCode(65 + i);

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function cfg(storage) {
  return { ...TYPES[storage.type]?.defaults, ...(storage.config || {}) };
}

/** Alvéoles par rangée d'un casier en losanges (ancien format rows × perRow accepté). */
export function rowCounts(c) {
  if (Array.isArray(c.rowCounts) && c.rowCounts.length) return c.rowCounts.map((n) => Math.max(1, Math.min(12, parseInt(n, 10) || 1))).slice(0, 10);
  if (c.rows && c.perRow) return Array(+c.rows).fill(+c.perRow);
  return [3, 2, 3];
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
/** Places « sur le dessus » : posées dans les creux entre les alvéoles de la rangée du haut. */
export function topSlots(c) {
  return c.topExtra ? Math.max(0, rowCounts(c)[0] - 1) : 0;
}

/* ---------- Cave à clayettes ----------
 * Clé d'une place : « c3-ab2 » = clayette 3, a(vant)/f(ond), b(as)/h(aut), place 2. « vrac » = bas de la cave, en vrac.
 * Bouteilles tête-bêche : devant, culot vers la porte ; au fond, goulot vers la porte (entre celles de devant). */
const SIDE = { a: 'devant', f: 'fond' }, LAYER = { b: 'bas', h: 'haut' };
export function clayetteSides(c) { return +c.depth === 2 ? ['a', 'f'] : ['a']; }
export function clayetteLayers(c) { return +c.layers === 2 && c.cols > 1 ? ['b', 'h'] : ['b']; }
const layerCount = (c, l) => (l === 'h' ? c.cols - 1 : c.cols);
/** Vrac du bas : bouteilles empilées en pyramide (n, n−1, n−2…), sur une hauteur donnée (au plus n rangées). */
export function bulkRowsOf(c) {
  const n = Math.max(1, Math.min(14, parseInt(c.bulkCols, 10) || 7));
  const h = Math.max(1, Math.min(10, parseInt(c.bulkRows, 10) || 5));
  // Pas de parois : chaque rangée a une bouteille de moins que celle du dessous (pyramide), du bas vers le haut
  return Array.from({ length: Math.min(h, n) }, (_, r) => n - r);
}
export function bulkMax(c) {
  if (!c.bulk) return 0;
  if (c.bulkCols == null && c.bulkRows == null && c.bulkMax) return Math.max(1, parseInt(c.bulkMax, 10) || 20); // ancien réglage
  return sum(bulkRowsOf(c));
}
function parseClayette(key) {
  const m = /^c(\d+)-([af])([bh])(\d+)$/.exec(key);
  return m ? { row: +m[1], side: m[2], layer: m[3], i: +m[4] } : null;
}
/** Places d'une clayette par sous-rangée : { 'ab': n, 'ah': n, 'fb': n, 'fh': n } */
export function clayetteParts(c) {
  const out = [];
  for (const sd of clayetteSides(c)) for (const l of clayetteLayers(c)) out.push({ side: sd, layer: l, n: layerCount(c, l) });
  return out;
}
const partName = (c, side, layer) => [clayetteSides(c).length > 1 ? SIDE[side] : '', clayetteLayers(c).length > 1 ? LAYER[layer] : ''].filter(Boolean).join(' ');

function rowName(c, i) {
  const last = i === c.rows - 1 && c.lastRowLabel;
  return last ? c.lastRowLabel : `${c.rowLabel || 'Rang'} ${i + 1}`;
}

function posName(c, j) {
  if (c.cols === 3) return ['gauche', 'centre', 'droite'][j];
  if (c.cols === 2) return ['gauche', 'droite'][j];
  return `place ${j + 1}`;
}

/** Toutes les clés d'emplacement d'un rangement. */
export function slotKeys(storage) {
  const c = cfg(storage);
  const keys = [];
  if (storage.type === 'cubes') {
    for (let r = 0; r < c.rows; r++) for (let k = 0; k < c.cols; k++) for (const z of ZONES) keys.push(`${letter(r)}${k + 1}-${z}`);
  } else if (storage.type === 'grille') {
    for (let r = 0; r < c.rows; r++) for (let k = 0; k < c.cols; k++) keys.push(`r${r + 1}-${k + 1}`);
  } else if (storage.type === 'clayettes') {
    for (let r = 1; r <= c.rows; r++) for (const p of clayetteParts(c)) for (let i = 1; i <= p.n; i++) keys.push(`c${r}-${p.side}${p.layer}${i}`);
    if (c.bulk) keys.push('vrac');
  } else if (storage.type === 'losanges') {
    for (let n = 1; n <= sum(rowCounts(c)); n++) keys.push(`k${n}`);
    for (let n = 1; n <= topSlots(c); n++) keys.push(`kt${n}`);
  }
  return keys;
}

/** Une place = une bouteille (grilles, losanges) ; un triangle de cube en accepte plusieurs. */
/** Encombrement d'une bouteille : normale = 2, large (Bourgogne, gros flacon) = 3 → 2 larges = 3 normales. */
export const FORMATS = { standard: 'Normale', large: 'Large' };
export function bottleUnits(b) { return b?.format === 'large' ? 3 : 2; }
/** Capacité d'un triangle de cube, en unités (bouteilles normales × 2). */
export function zoneCapacity(storage) { return Math.max(1, parseInt(cfg(storage).zoneMax, 10) || 3) * 2; }
/** Unités déjà occupées sur un emplacement par une liste de bouteilles (une entrée par bouteille physique). */
export function unitsOf(list) { return (list || []).reduce((n, b) => n + bottleUnits(b), 0); }

export function isMulti(storage) {
  return storage.type === 'cubes';
}
/** Emplacement qui accepte plusieurs bouteilles sans triangle (le vrac d'une cave à clayettes) : son maximum, sinon 0. */
export function bulkSlotMax(storage, key) {
  return storage?.type === 'clayettes' && key === 'vrac' ? bulkMax(cfg(storage)) : 0;
}

export function capacity(storage) {
  const c = cfg(storage);
  if (storage.type === 'cubes') return c.rows * c.cols * 4 * (parseInt(c.zoneMax, 10) || 3); // en bouteilles normales
  if (storage.type === 'grille') return c.rows * c.cols;
  if (storage.type === 'clayettes') return c.rows * clayetteParts(c).reduce((n, p) => n + p.n, 0) + bulkMax(c);
  return sum(rowCounts(c)) + topSlots(c);
}

/** Libellé lisible d'un emplacement. */
export function slotLabel(storage, key) {
  if (!storage || !key) return '';
  const c = cfg(storage);
  if (storage.type === 'cubes') {
    const [cube, z] = key.split('-');
    return `Cube ${cube} · ${ZONE_NAMES[z] || z}`;
  }
  if (storage.type === 'grille') {
    const m = /^r(\d+)-(\d+)$/.exec(key);
    if (!m) return key;
    return `${rowName(c, +m[1] - 1)} · ${posName(c, +m[2] - 1)}`;
  }
  if (storage.type === 'clayettes') {
    if (key === 'vrac') return 'Bas de la cave (vrac)';
    const k = parseClayette(key); if (!k) return key;
    return `${c.rowLabel || 'Clayette'} ${k.row} · ${[partName(c, k.side, k.layer), `place ${k.i}`].filter(Boolean).join(', ')}`;
  }
  if (storage.type === 'losanges') return key.startsWith('kt') ? `Dessus · place ${key.slice(2)}` : `Alvéole ${key.slice(1)}`;
  return key;
}

/** Découpe un emplacement en { groupe, détail } : « Cube B1 » + « bas », « Clayette 5 » + « gauche »… */
function slotParts(storage, key) {
  const c = cfg(storage);
  if (storage.type === 'cubes') {
    const [cube, z] = key.split('-');
    return { group: `Cube ${cube}`, part: ZONE_NAMES[z] || z };
  }
  if (storage.type === 'grille') {
    const m = /^r(\d+)-(\d+)$/.exec(key);
    if (m) return { group: rowName(c, +m[1] - 1), part: posName(c, +m[2] - 1) };
  }
  if (storage.type === 'clayettes') {
    if (key === 'vrac') return { group: 'Bas de la cave', part: 'vrac' };
    const k = parseClayette(key);
    if (k) return { group: `${c.rowLabel || 'Clayette'} ${k.row}`, part: partName(c, k.side, k.layer) || `place ${k.i}` };
  }
  if (storage.type === 'losanges') {
    return key.startsWith('kt') ? { group: 'Dessus', part: `place ${key.slice(2)}` } : { group: 'Alvéoles', part: key.slice(1) };
  }
  return { group: key, part: '' };
}

function groupSlots(storage, slots) {
  const groups = new Map();
  for (const s of slots || []) {
    const { group, part } = slotParts(storage, s);
    if (!groups.has(group)) groups.set(group, { count: 0, parts: new Map() });
    const g = groups.get(group);
    g.count++;
    g.parts.set(part, (g.parts.get(part) || 0) + 1);
  }
  return groups;
}

/** Résumé court pour la liste, ex. « Cube B1 ×6 » ou « Clayette 5 ×2, Fond ». */
export function slotsSummary(storage, slots) {
  if (!storage || !slots?.length) return '';
  const groups = [...groupSlots(storage, slots)];
  const txt = groups.slice(0, 2).map(([g, { count, parts }]) => {
    if (storage.type === 'losanges' && g === 'Alvéoles') return count === 1 ? `Alvéole ${[...parts.keys()][0]}` : `${count} alvéoles`;
    if (count === 1 && storage.type !== 'cubes') return `${g} · ${[...parts.keys()][0]}`;
    return g + (count > 1 ? ` ×${count}` : '');
  });
  if (groups.length > 2) txt.push(`+${groups.length - 2} autre${groups.length > 3 ? 's' : ''}`);
  return txt.join(', ');
}

/** Détail ligne par ligne pour la fiche, ex. [{ group: 'Cube B1', count: 6, detail: 'bas ×2 · droite ×2 · gauche ×2' }]. */
export function slotsDetail(storage, slots) {
  if (!storage || !slots?.length) return [];
  return [...groupSlots(storage, slots)].map(([group, { count, parts }]) => ({
    group, count,
    detail: [...parts].map(([p, n]) => p + (n > 1 ? ` ×${n}` : '')).join(' · '),
  }));
}


/* ---------- Une fiche peut être rangée dans plusieurs rangements ----------
 * En base : storage_id = rangement principal, slots = ses emplacements (« A1-g »).
 * Les emplacements d'un autre rangement sont notés « <id du rangement>|A1-g ».
 */
export const SLOT_SEP = '|';

/** Emplacements de la fiche dans un rangement donné (clés simples, une par bouteille). */
export function slotsIn(b, sid) {
  const out = [];
  for (const raw of b?.slots || []) {
    const i = raw.indexOf(SLOT_SEP);
    if (i < 0) { if (b.storage_id === sid) out.push(raw); }
    else if (raw.slice(0, i) === sid) out.push(raw.slice(i + 1));
  }
  return out;
}

/** Rangements où se trouve la fiche (le principal d'abord). */
export function storageIdsOf(b) {
  const ids = b?.storage_id ? [b.storage_id] : [];
  for (const raw of b?.slots || []) {
    const i = raw.indexOf(SLOT_SEP);
    if (i > 0 && !ids.includes(raw.slice(0, i))) ids.push(raw.slice(0, i));
  }
  return ids;
}

export function inStorage(b, sid) { return storageIdsOf(b).includes(sid); }

/** Nombre de bouteilles de la fiche dans un rangement (les non placées comptent dans le principal). */
export function countIn(b, sid) {
  const ids = storageIdsOf(b);
  if (!ids.includes(sid)) return 0;
  if (ids.length === 1) return b.quantity || 0;
  const placed = (b.slots || []).length;
  return slotsIn(b, sid).length + (sid === ids[0] ? Math.max(0, (b.quantity || 0) - placed) : 0);
}

/** Construit storage_id + slots à partir de { idRangement: [clés] } (ordre = ordre d'apparition). */
export function encodePlaces(places, fallback = null) {
  const ids = Object.keys(places).filter((id) => places[id]?.length);
  const primary = ids[0] || fallback || null;
  const slots = [];
  for (const id of ids) for (const k of places[id]) slots.push(id === primary ? k : id + SLOT_SEP + k);
  return { storage_id: primary, slots };
}

/** { idRangement: [clés] } pour une fiche. */
export function placesOf(b) {
  const places = {};
  for (const id of storageIdsOf(b)) places[id] = slotsIn(b, id);
  return places;
}

/** storage_id + slots d'une fiche une fois un rangement supprimé (null si elle n'y était pas). */
export function withoutStorage(b, sid) {
  const places = placesOf(b);
  if (!(sid in places)) return null;
  delete places[sid];
  return encodePlaces(places, b.storage_id === sid ? null : b.storage_id);
}

/** Remet la fiche en ordre (ex. après avoir bu la dernière bouteille du rangement principal). */
export function normalizePlaces(b) {
  const ids = storageIdsOf(b);
  if (ids.length < 2) return b;
  const places = placesOf(b);
  if (!places[ids[0]].length && ids.slice(1).some((id) => places[id].length)) delete places[ids[0]];
  const { storage_id, slots } = encodePlaces(places, b.storage_id);
  return { ...b, storage_id, slots };
}

/* ---------- Places occupées hors cave (jus, bières…) : pas de fiche, juste des places bloquées ----------
 * Rangées dans storage.config.blocked = [{ id, label, slots: ['A1-g', …], by, at }]. */
export function blockedOf(storage) { return Array.isArray(storage?.config?.blocked) ? storage.config.blocked : []; }
/** Les groupes de places occupées, sous forme de « fausses bouteilles » pour le plan et le remplissage. */
export function blockedBottles(storage) {
  return blockedOf(storage).map((g) => ({
    id: 'blk:' + g.id, blocked: true, groupId: g.id, color: 'blocked', format: 'standard', storage_id: storage.id,
    name: 'Occupé' + (g.label ? ' : ' + g.label : ''), slots: [...(g.slots || [])], quantity: (g.slots || []).length,
  }));
}

/** occupation : clé -> liste de { bottle } (une entrée par bouteille physique). */
export function occupancy(storage, bottles, { blocked = true } = {}) {
  const occ = {};
  for (const b of blocked ? [...bottles, ...blockedBottles(storage)] : bottles) {
    for (const s of slotsIn(b, storage.id)) (occ[s] ||= []).push(b);
  }
  return occ;
}

/**
 * Dessine les bouteilles d'un triangle, vues de face (des ronds), empilées comme en vrai :
 * une rangée posée contre le bord extérieur de la case, puis les suivantes dans les creux.
 * La taille est calculée pour que la pile tienne entière dans le triangle.
 * Repère local : base du triangle de u = 0 à u = L, hauteur v (0 = bord de la case), sommet en (L/2, L/2).
 */
const SQRT2 = Math.SQRT2, SQRT3 = Math.sqrt(3);
function stackSvg(items, z, cap = 3) {
  if (!items.length) return '';
  const L = 92, MAX_SHOWN = 10;
  // Marges : B = depuis le bord du cube, M = depuis les traits du X (trait + contour de sélection)
  const B = 2.2, M = 3.4, LARGE = 1, NORMAL = 0.76, STROKE = 0.6;
  // Les larges d'abord : elles sont en bas de la pile, comme en vrai
  const shown = [...items].sort((x, y) => (y.large ? 1 : 0) - (x.large ? 1 : 0)).slice(0, MAX_SHOWN);
  // Taille de grille fixée par la capacité du triangle : même taille de bouteille partout,
  // donc une normale seule n'a jamais l'air d'une large.
  const need = Math.min(MAX_SHOWN, Math.max(cap, shown.length));
  let k = 1;
  while ((k * (k + 1)) / 2 < need) k++;
  const room = L / 2 - B - SQRT2 * (STROKE + M);
  const R = Math.min(11,
    room / (1 + (k - 1) * SQRT3 + LARGE * SQRT2),
    room / (k + LARGE * SQRT2));
  const toXY = (u, v) => ({
    t: [4 + u, 4 + v], b: [4 + u, 96 - v], g: [4 + v, 4 + u], d: [96 - v, 4 + u],
  }[z]);
  // Toutes les places possibles (pyramide contre le bord du cube), puis remplissage par le bas
  const spots = [];
  for (let row = 0; row < k; row++) {
    const count = k - row, v = B + R + row * SQRT3 * R;
    for (let j = 0; j < count; j++) {
      const [x, y] = toXY(L / 2 + (j - (count - 1) / 2) * 2 * R, v);
      spots.push({ x, y, row });
    }
  }
  const wallFirst = z === 'g' ? (p, q) => p.x - q.x : z === 'd' ? (p, q) => q.x - p.x : (p, q) => p.x - q.x;
  spots.sort((p, q) => (q.y - p.y) > 0.01 ? 1 : (p.y - q.y) > 0.01 ? -1 : wallFirst(p, q));
  let used = spots.slice(0, shown.length);
  // Triangles de 3 normales (cas courant) : placement validé, posé par le bas
  const fixed = cap === 3 && fixedLayout(z, shown, R, B, STROKE + M);
  if (fixed) {
    let out = '';
    fixed.forEach(({ u, v, r, it }) => {
      const [x, y] = toXY(u, v);
      out += bottleSvg(x, y, r, it);
    });
    return out;
  }
  // Haut / bas : une rangée incomplète est recentrée (une bouteille seule se pose au milieu)
  if (z === 't' || z === 'b') {
    const rows = {};
    used.forEach((p) => (rows[p.row] ||= []).push(p));
    for (const r of Object.values(rows)) {
      r.sort((p, q) => p.x - q.x);
      r.forEach((p, j) => { p.x = 50 + (j - (r.length - 1) / 2) * 2 * R; });
    }
  }
  let out = '';
  shown.forEach((it, i) => {
    const { x, y } = used[i];
    out += bottleSvg(x, y, R * (it.large ? LARGE : NORMAL), it);
  });
  if (items.length > MAX_SHOWN) {
    const [x, y] = toXY(L / 2, L / 2 - 9);
    out += `<text class="bt-more" x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="middle">+${items.length - MAX_SHOWN}</text>`;
  }
  return out;
}

function bottleSvg(x, y, rr, it) {
  return `<g class="bt${it.isNew ? ' new' : ''}${it.large ? ' lg' : ''}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}" style="fill:var(--${it.color})"/>`
    + `<circle class="bt-shine" cx="${(x - rr * 0.3).toFixed(1)}" cy="${(y - rr * 0.3).toFixed(1)}" r="${(rr * 0.35).toFixed(1)}"/></g>`;
}

/**
 * Placement fixe pour un triangle de 3 normales (repère local : u le long du bord du cube, 46 = milieu ;
 * v = distance au bord du cube, la pointe du X est à v = 46). Retourne null si le cas n'est pas prévu.
 *  - 1 bouteille : au point le plus bas (pointe du X en haut, fond au milieu en bas, bas de la paroi sur les côtés)
 *  - 2 normales sur les côtés : en bas contre la paroi, puis à côté vers le milieu du X
 *  - 2 bouteilles sinon : côte à côte en haut et en bas, l'une sur l'autre à gauche et à droite (la plus grosse en bas)
 *  - 3 normales : pyramide contre le bord
 */
function fixedLayout(z, items, R, B, gap) {
  const rn = R * 0.76, rl = R * 0.9;
  const rad = (it) => (it.large ? rl : rn);
  const wall = (r) => B + 0.6 + r;
  const lowT = (u, r) => Math.min(46, 46 - Math.abs(u - 46) - SQRT2 * (r + gap));
  const side = z === 'g' || z === 'd';
  if (items.length === 3) {
    if (items.some((it) => it.large)) return null;
    // en bas d'abord, puis vers le centre, puis le reste
    const spots = [[46 - R, B + R], [46 + R, B + R], [46, B + R + SQRT3 * R]];
    const order = z === 't' ? [2, 0, 1] : side ? [1, 2, 0] : [0, 1, 2];
    return items.map((it, i) => ({ u: spots[order[i]][0], v: spots[order[i]][1], r: rn, it }));
  }
  if (items.length === 1) {
    const it = items[0], r = rad(it);
    if (z === 'b') return [{ u: 46, v: wall(r), r, it }];
    if (z === 't') return [{ u: 46, v: lowT(46, r), r, it }];
    return [{ u: 46 + (it.large ? rl : R), v: wall(r), r, it }];
  }
  if (items.length !== 2) return null;
  if (side && !items.some((it) => it.large)) {
    return [{ u: 46 + R, v: wall(rn), r: rn, it: items[0] }, { u: 46, v: B + R + SQRT3 * R, r: rn, it: items[1] }];
  }
  const pair = [...items].sort((a, b) => (b.large ? 1 : 0) - (a.large ? 1 : 0));
  const [r0, r1] = pair.map(rad);
  const d = (r0 + r1 + 0.4) / 2;
  if (side) return [{ u: 46 + d, v: wall(r0), r: r0, it: pair[0] }, { u: 46 - d, v: wall(r1), r: r1, it: pair[1] }];
  const us = [46 - d, 46 + d];
  return pair.map((it, i) => {
    const r = i ? r1 : r0;
    return { u: us[i], v: z === 'b' ? wall(r) : lowT(us[i], r), r, it };
  });
}

/**
 * Dessine le plan d'un rangement.
 * opts.hits : Set de clés à mettre en évidence (recherche / bouteille affichée)
 * opts.selected : Map clé -> nombre (choix d'emplacement dans le formulaire)
 * opts.small : version miniature
 * opts.interactive : les emplacements sont des boutons (data-slot)
 * opts.ignoreBottleId : bouteille en cours d'édition (ses places comptent comme libres)
 */
/** Profondeur affichée (devant / fond) pour chaque cave à clayettes. */
export const planSide = {};

/** Vue de côté d'une clayette : 2 couches × devant / fond, culots devant vers la porte, goulots du fond vers la porte. */
export function clayetteSideView(storage, bottles, key, opts = {}) {
  const c = cfg(storage), k = parseClayette(key);
  const mark = opts.highlight !== false;
  if (storage.type !== 'clayettes' || !k) return '';
  const occ = occupancy(storage, bottles);
  const parts = clayetteParts(c).map((p) => {
    let used = 0, color = null;
    for (let i = 1; i <= p.n; i++) { const l = occ[`c${k.row}-${p.side}${p.layer}${i}`] || []; used += l.length; if (!color && l[0]) color = l[0].color || 'rouge'; }
    return { ...p, used, color };
  });
  const two = clayetteLayers(c).length > 1, deep = clayetteSides(c).length > 1;
  // Échelle : bouteille de 75 cl ≈ 30 cm de long pour 7,5 cm de diamètre
  const D = 26, L = 112, BODY = 64, SH = 16;           // diamètre, longueur, corps, épaule (le reste = goulot)
  const yBas = 104 - D / 2;
  // La couche du haut se pose dans les creux : décalée de 0,87 diamètre seulement
  const y = (l) => (l === 'h' && two ? yBas - D * 0.87 : yBas);
  // Silhouette de profil. dir +1 : culot à gauche, goulot vers la droite ; -1 : l'inverse.
  const bottle = (x0, yy, dir, p, here, back) => {
    const on = p.used > 0;
    const col = on ? `var(--${p.color})` : 'none';
    const r = D / 2, nk = 5;                          // demi-hauteur du goulot
    const X = (t) => (dir > 0 ? x0 + t : x0 + L - t); // t = distance depuis le culot
    const d = `M${X(0)} ${yy - r + 3}q0 -3 ${dir * 3} -3H${X(BODY)}C${X(BODY + SH * 0.6)} ${yy - r} ${X(BODY + SH * 0.7)} ${yy - nk} ${X(BODY + SH)} ${yy - nk}H${X(L)}v${nk * 2}H${X(BODY + SH)}C${X(BODY + SH * 0.7)} ${yy + nk} ${X(BODY + SH * 0.6)} ${yy + r} ${X(BODY)} ${yy + r}H${X(3)}q${-dir * 3} 0 ${-dir * 3} -3z`;
    const cap = `<rect x="${Math.min(X(L - 14), X(L))}" y="${yy - nk - 0.5}" width="14" height="${nk * 2 + 1}" rx="2" class="cap"/>`;
    return `<g class="cl-b${on ? '' : ' off'}${here ? ' here' : ''}${back ? ' back' : ''}" style="--c:${col}"><path d="${d}"/>${on ? cap : ''}</g>`;
  };
  // Tête-bêche : les goulots du fond s'avancent jusqu'aux épaules de ceux de devant
  const OVER = deep ? 46 : 0;
  const X0 = (320 - (deep ? 2 * L - OVER : L)) / 2;
  const width = deep ? 2 * L - OVER : L;
  let svg = `<svg viewBox="${X0 - 16} ${two ? 46 : 70} ${width + 32} ${two ? 86 : 62}" class="cl-sideview" aria-hidden="true"><rect x="${X0 - 6}" y="104" width="${width + 12}" height="5" rx="2" class="cl-shelf"/>`;
  // Ordre de dessin : le fond derrière, et dans chaque rangée la couche du haut derrière celle du bas
  const rank = (p) => (p.side === 'f' ? 0 : 2) + (p.layer === 'h' ? 0 : 1);
  for (const p of [...parts].sort((u, v) => rank(u) - rank(v))) {
    const here = mark && p.side === k.side && p.layer === k.layer;
    svg += p.side === 'a' ? bottle(X0, y(p.layer), +1, p, here) : bottle(X0 + L - OVER, y(p.layer), -1, p, here, true);
  }
  svg += `<text x="${X0 - 6}" y="126" class="cl-t">◀ Porte</text><text x="${X0 + width + 6}" y="126" class="cl-t" text-anchor="end">Fond ▶</text></svg>`;
  const lines = parts.map((p) => `<div class="cl-count${mark && p.side === k.side && p.layer === k.layer ? ' here' : ''}"><span>${esc((partName(c, p.side, p.layer) || 'places').replace(/^./, (x) => x.toUpperCase()))}</span><b>${p.used} / ${p.n}</b></div>`).join('');
  const name = `${c.rowLabel || 'Clayette'} ${k.row}`;
  const nav = opts.nav ? `<div class="cl-side-head">
      <button type="button" class="icon-btn ghost" data-action="side-row" data-v="${k.row - 1}" ${k.row <= 1 ? 'disabled' : ''} aria-label="Clayette précédente">‹</button>
      <b>${esc(name)} · vue de côté</b>
      <button type="button" class="icon-btn ghost" data-action="side-row" data-v="${k.row + 1}" ${k.row >= c.rows ? 'disabled' : ''} aria-label="Clayette suivante">›</button></div>` : '';
  return `<div class="cl-side-card">${nav}${svg}<div class="cl-counts">${lines}</div></div>`;
}

export function renderPlan(storage, bottles, opts = {}) {
  const c = cfg(storage);
  const occ = occupancy(storage, bottles.filter((b) => b.id !== opts.ignoreBottleId), { blocked: !opts.hideFull });
  const hits = opts.hits || new Set();
  const selected = opts.selected || new Map();
  const small = opts.small ? ' small' : '';
  const tag = opts.interactive ? 'button type="button"' : 'span';
  const endTag = opts.interactive ? 'button' : 'span';

  if (storage.type === 'cubes') {
    // Triangles dans un carré de 100 × 100 (légèrement en retrait pour que le contour se voie)
    const TRI = { t: '6,4 94,4 50,47', b: '6,96 94,96 50,53', g: '4,6 4,94 47,50', d: '96,6 96,94 53,50' };
    let html = `<div class="cubes${small}" style="grid-template-columns: repeat(${c.cols}, minmax(0, 1fr))">`;
    for (let r = 0; r < c.rows; r++) {
      for (let k = 0; k < c.cols; k++) {
        const cube = `${letter(r)}${k + 1}`;
        let shapes = '', bottlesSvg = '', zones = '';
        for (const z of ZONES) {
          const key = `${cube}-${z}`;
          const list = occ[key] || [];
          const n = list.length;
          const sel = selected.get(key) || 0;
          const full = !opts.hideFull && unitsOf(list) + (opts.selectedUnits?.(key) || 0) >= zoneCapacity(storage);
          const st = [hits.has(key) && 'hit', sel && 'sel', full && 'full'].filter(Boolean);
          shapes += `<polygon class="tri ${st.join(' ')}" points="${TRI[z]}"/>`;
          const items = list.map((b) => ({ color: b.color || 'rouge', large: b.format === 'large' }));
          for (let i = 0; i < sel; i++) items.push({ color: opts.selectedColor || 'rouge', large: opts.selectedFormat === 'large', isNew: true });
          bottlesSvg += stackSvg(items, z, zoneCapacity(storage) / 2);
          const aria = `Cube ${cube}, triangle ${ZONE_NAMES[z]} : ${n} bouteille${n > 1 ? 's' : ''}${full ? ' (plein)' : ''}`;
          zones += `<${tag} class="zone z-${z} plan-slot" data-slot="${key}" aria-label="${esc(aria)}"></${endTag}>`;
        }
        html += `<div class="cube"><svg class="x" viewBox="0 0 100 100" aria-hidden="true">${shapes}<path d="M3 3L97 97M97 3L3 97" stroke="#15151A" stroke-width="2.5"/>${bottlesSvg}</svg><span class="cube-label">${cube}</span>${zones}</div>`;
      }
    }
    return html + '</div>';
  }

  const dot = (key) => {
    const list = occ[key] || [];
    const sel = selected.get(key) || 0;
    const cls = ['bslot', 'plan-slot'];
    let style = '';
    if (list.length) style = `background: var(--${list[0].color || 'rouge'})`;
    else cls.push('empty');
    if (hits.has(key)) cls.push('hit');
    if (sel) cls.push('sel');
    const label = slotLabel(storage, key) + (list.length ? ` : ${list[0].name}` : ' : libre');
    const n = list.length > 1 ? `<span class="n">${list.length}</span>` : '';
    return `<${tag} class="${cls.join(' ')}" style="${style}" data-slot="${key}" aria-label="${esc(label)}">${n}</${endTag}>`;
  };

  if (storage.type === 'grille') {
    let html = `<div class="grille ${c.style === 'portant' ? 'portant' : 'cave'}${small}">`;
    for (let r = 0; r < c.rows; r++) {
      html += `<div class="g-row"><span class="g-label">${esc(rowName(c, r))}</span><div class="g-slots">`;
      for (let k = 0; k < c.cols; k++) html += dot(`r${r + 1}-${k + 1}`);
      html += '</div></div>';
    }
    return html + '</div>';
  }

  if (storage.type === 'clayettes') {
    const sides = clayetteSides(c);
    const side = sides.includes(opts.side) ? opts.side : (sides.includes(planSide[storage.id]) ? planSide[storage.id] : 'a');
    let html = '';
    if (sides.length > 1) {
      const n = (sd) => Object.entries(occ).filter(([k]) => parseClayette(k)?.side === sd).reduce((m, [, l]) => m + l.length, 0);
      html += `<div class="segmented cl-side${small}" role="group" aria-label="Profondeur">${sides.map((sd) => `<button type="button" data-action="plan-side" data-sid="${esc(storage.id)}" data-v="${sd}" aria-pressed="${sd === side}">${sd === 'a' ? 'Devant' : 'Fond'} <small>· ${n(sd)}</small></button>`).join('')}</div>`;
    }
    html += `<div class="clayettes${small}">`;
    for (let r = 1; r <= c.rows; r++) {
      html += `<div class="cl-row"><div class="cl-stack">`;
      for (const l of [...clayetteLayers(c)].reverse()) {
        html += `<div class="cl-line${l === 'h' ? ' top' : ''}">`;
        for (let i = 1; i <= layerCount(c, l); i++) html += dot(`c${r}-${side}${l}${i}`);
        html += '</div>';
      }
      html += `</div><span class="g-label">${esc(c.rowLabel || 'Clayette')} ${r}</span></div>`;
    }
    if (c.bulk) {
      const list = occ.vrac || [];
      const sel = selected.get('vrac') || 0;
      const fill = [...list.map((b) => b.color || 'rouge'), ...Array(sel).fill('__new')];
      // Pile en quinconce, remplie par le bas (une bouteille = une place, dans l'ordre)
      const rowsUp = c.bulkCols == null && c.bulkRows == null && c.bulkMax ? [bulkMax(c)] : bulkRowsOf(c);
      let k = 0;
      const lines = rowsUp.map((n) => { let l = ''; for (let i = 0; i < n; i++, k++) { const col = fill[k]; l += col ? `<span class="${col === '__new' ? 'new' : ''}" style="${col === '__new' ? '' : `background:var(--${col})`}"></span>` : '<span class="free"></span>'; } return `<span class="cl-bulk-line">${l}</span>`; });
      const extra = fill.length > k ? `<span class="cl-bulk-more">+${fill.length - k}</span>` : '';
      html += `<${tag} class="cl-bulk plan-slot${hits.has('vrac') ? ' hit' : ''}${sel ? ' sel' : ''}" data-slot="vrac" aria-label="${esc(`Bas de la cave, en vrac : ${list.length} sur ${bulkMax(c)}`)}">
        <span class="cl-bulk-pile">${lines.reverse().join('')}${extra}</span>
        <span class="g-label">Vrac · ${list.length + sel}/${bulkMax(c)}</span></${endTag}>`;
    }
    return html + '</div>';
  }

  if (storage.type === 'losanges') {
    let html = `<div class="losanges${small}">`;
    const counts = rowCounts(c);
    if (topSlots(c)) {
      html += '<div class="l-row l-top">';
      for (let i = 1; i <= topSlots(c); i++) html += `<span class="l-cell open">${dot(`kt${i}`)}</span>`;
      html += '</div>';
    }
    let n = 0;
    counts.forEach((count, r) => {
      // Rangées de même taille qui se suivent : on décale une sur deux (quinconce).
      const offset = r > 0 && count === counts[r - 1] && r % 2 ? ' offset' : '';
      html += `<div class="l-row${offset}">`;
      for (let i = 0; i < count; i++) html += `<span class="l-cell">${dot(`k${++n}`)}</span>`;
      html += '</div>';
    });
    return html + '</div>';
  }
  return '';
}

export function describeStorage(storage) {
  const c = cfg(storage);
  if (storage.type === 'cubes') return `${c.rows * c.cols} cubes · ${c.zoneMax || 3} max par triangle`;
  if (storage.type === 'grille') return `${c.rows} ${c.style === 'portant' ? 'rangs' : 'niveaux'} × ${c.cols} places`;
  if (storage.type === 'clayettes') {
    const per = clayetteParts(c).reduce((n, p) => n + p.n, 0);
    return `${c.rows} clayettes × ${per} places${+c.layers === 2 ? ' · 2 couches' : ''}${+c.depth === 2 ? ' · double profondeur' : ''}${c.bulk ? ` · vrac ${bulkMax(c)} (${bulkRowsOf(c).length} rangs)` : ''}`;
  }
  if (storage.type === 'losanges') { const rc = rowCounts(c); const t = topSlots(c); return `${sum(rc)} alvéoles (${rc.join('-')})${t ? ` + ${t} dessus` : ''}`; }
  return '';
}

/** Remplissage d'un rangement : { used, cap, ratio } (bouteilles placées / places). Une bouteille large compte 1,5 dans un cube. */
export function fillInfo(storage, bottles) {
  const cap = capacity(storage) || 0;
  const valid = new Set(slotKeys(storage));
  const perSlot = {};
  let count = 0;
  for (const b of [...bottles, ...blockedBottles(storage)]) {
    for (const k of slotsIn(b, storage.id)) {
      if (!valid.has(k)) continue;
      if (!b.blocked) count += 1; // les places occupées comptent dans le remplissage, pas dans les bouteilles
      perSlot[k] = (perSlot[k] || 0) + (storage.type === 'cubes' ? bottleUnits(b) : 2);
    }
  }
  // used = places occupées, en bouteilles normales. Dans un cube, chaque triangle est arrondi au-dessus :
  // 1 large dans un triangle de 3 laisse la place d'une seule normale, donc il compte 2.
  const zoneMax = storage.type === 'cubes' ? zoneCapacity(storage) / 2 : Infinity;
  let used = storage.type === 'cubes' ? 0 : count;
  if (storage.type === 'cubes') for (const u of Object.values(perSlot)) used += Math.min(zoneMax, Math.ceil(u / 2));
  // count = nombre réel de bouteilles
  return { used, count, cap, ratio: cap ? Math.min(1, used / cap) : 0 };
}

/** Couleur du vert (vide) au rouge (plein). */
export function fillColor(ratio) {
  return `hsl(${Math.round(120 * (1 - ratio))}, 62%, 42%)`;
}

// Accords mets et vins (#8) : règles classiques + accords enregistrés sur les fiches.
// L'analyse de l'IA (Gemini) vient en complément, via la fonction analyze-label.

const norm = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Familles de plats : mots qui les reconnaissent, couleurs qui vont bien (la 1re est la meilleure), indices de cépages / appellations. */
export const DISHES = [
  { label: 'Viande rouge', words: ['viande rouge', 'boeuf', 'bœuf', 'entrecote', 'cote de boeuf', 'steak', 'agneau', 'gigot', 'burger', 'tartare', 'bavette', 'roti de boeuf'],
    colors: ['rouge'], hints: ['cabernet', 'syrah', 'malbec', 'merlot', 'bordeaux', 'medoc', 'pauillac', 'saint-emilion', 'cahors', 'madiran', 'rhone', 'saint-joseph', 'crozes'], why: 'Un rouge structuré pour la viande rouge' },
  { label: 'Gibier', words: ['gibier', 'chevreuil', 'sanglier', 'biche', 'lievre', 'faisan', 'perdreau', 'civet', 'cerf', 'daube'],
    colors: ['rouge'], hints: ['syrah', 'grenache', 'mourvedre', 'nebbiolo', 'pinot noir', 'bourgogne', 'chateauneuf', 'gigondas', 'madiran', 'cahors', 'bandol', 'cornas', 'hermitage'], why: 'Un rouge puissant et épicé pour le gibier' },
  { label: 'Volaille', words: ['volaille', 'poulet', 'dinde', 'pintade', 'chapon', 'canard', 'magret', 'caille', 'poularde'],
    colors: ['rouge', 'blanc'], hints: ['pinot noir', 'chardonnay', 'bourgogne', 'beaujolais', 'gamay', 'chinon', 'bourgueil'], why: 'Un rouge léger ou un blanc ample pour la volaille' },
  { label: 'Porc, charcuterie', words: ['porc', 'charcuterie', 'saucisse', 'saucisson', 'jambon', 'pate', 'terrine', 'rillettes', 'choucroute', 'filet mignon'],
    colors: ['rouge', 'rose', 'blanc'], hints: ['gamay', 'beaujolais', 'pinot', 'riesling', 'alsace', 'cotes du rhone'], why: 'Un vin fruité et facile pour le porc et la charcuterie' },
  { label: 'Poisson', words: ['poisson', 'cabillaud', 'sole', 'bar', 'dorade', 'saumon', 'truite', 'lieu', 'colin', 'merlu', 'thon', 'turbot', 'loup'],
    colors: ['blanc'], hints: ['sauvignon', 'chardonnay', 'chablis', 'sancerre', 'pouilly', 'muscadet', 'riesling', 'chenin', 'loire', 'entre-deux-mers'], why: 'Un blanc sec et frais pour le poisson' },
  { label: 'Fruits de mer', words: ['fruits de mer', 'huitre', 'moule', 'crevette', 'langoustine', 'homard', 'coquille', 'saint-jacques', 'crustace', 'bulot', 'plateau'],
    colors: ['blanc', 'bulles'], hints: ['muscadet', 'chablis', 'sancerre', 'picpoul', 'champagne', 'cremant', 'sauvignon', 'entre-deux-mers'], why: 'Un blanc vif et iodé, ou des bulles, pour les fruits de mer' },
  { label: 'Fromage', words: ['fromage', 'raclette', 'fondue', 'tartiflette', 'chevre', 'comte', 'brie', 'camembert', 'roquefort', 'reblochon', 'munster'],
    colors: ['blanc', 'rouge'], hints: ['savoie', 'jura', 'chardonnay', 'sauvignon', 'sancerre', 'apremont', 'chignin', 'vin jaune'], why: 'Un blanc de caractère (ou un rouge souple) pour le fromage' },
  { label: 'Pâtes, pizza', words: ['pate', 'pates', 'pizza', 'lasagne', 'bolognaise', 'risotto', 'carbonara', 'gnocchi'],
    colors: ['rouge', 'blanc'], hints: ['sangiovese', 'chianti', 'italie', 'grenache', 'cotes du rhone', 'montepulciano'], why: 'Un rouge fruité et gourmand pour les plats italiens' },
  { label: 'Barbecue', words: ['barbecue', 'bbq', 'grillade', 'plancha', 'merguez', 'brochette', 'chipolata', 'cotelette'],
    colors: ['rouge', 'rose'], hints: ['syrah', 'grenache', 'provence', 'malbec', 'languedoc', 'cotes du rhone'], why: 'Un rouge ou un rosé généreux pour les grillades' },
  { label: 'Épicé, asiatique', words: ['epice', 'curry', 'asiatique', 'thai', 'chinois', 'indien', 'sushi', 'tajine', 'couscous', 'wok', 'japonais'],
    colors: ['blanc', 'rose'], hints: ['riesling', 'gewurztraminer', 'alsace', 'pinot gris', 'provence', 'viognier'], why: 'Un blanc aromatique ou un rosé pour les épices' },
  { label: 'Salade, légumes', words: ['salade', 'legume', 'vegetarien', 'quiche', 'tarte salee', 'crudite'],
    colors: ['blanc', 'rose'], hints: ['sauvignon', 'provence', 'loire', 'picpoul'], why: 'Un blanc ou un rosé léger pour les plats de légumes' },
  { label: 'Dessert', words: ['dessert', 'gateau', 'chocolat', 'tarte', 'fruit', 'creme', 'patisserie', 'buche', 'galette'],
    colors: ['bulles', 'autre', 'blanc'], hints: ['sauternes', 'muscat', 'moelleux', 'liquoreux', 'champagne', 'banyuls', 'maury', 'jurancon', 'coteaux du layon'], why: 'Un vin doux ou des bulles pour le dessert' },
  { label: 'Apéritif', words: ['apero', 'aperitif', 'amuse', 'tapas'],
    colors: ['bulles', 'blanc', 'rose'], hints: ['champagne', 'cremant', 'prosecco', 'cava'], why: 'Des bulles ou un vin frais pour l’apéritif' },
];

export const DISH_LABELS = DISHES.map((d) => d.label);

/** Familles de plats reconnues dans le texte saisi. */
const ALL_WORDS = DISHES.flatMap((d) => d.words.map((w) => ({ w: norm(w), d }))).sort((a, b) => b.w.length - a.w.length);
export function dishFamilies(text) {
  // Les expressions les plus longues d'abord : « fruits de mer » ne doit pas compter aussi comme « fruit » (dessert)
  let t = ' ' + norm(text) + ' ';
  const found = new Set(DISHES.filter((d) => norm(d.label) === t.trim()));
  for (const { w, d } of ALL_WORDS) {
    if (t.includes(w)) { found.add(d); t = t.split(w).join(' '); }
  }
  return [...found];
}

/**
 * Vins en stock qui vont avec le plat, d'après les accords enregistrés sur la fiche et des règles classiques.
 * Retourne [{ bottle, score, why }] du meilleur au moins bon.
 */
export function localPairing(text, bottles) {
  const q = norm(text).trim();
  if (!q) return [];
  const fams = dishFamilies(text);
  const words = q.split(/\s+/).filter((w) => w.length > 2);
  const out = [];
  for (const b of bottles) {
    if ((b.quantity || 0) <= 0) continue;
    let score = 0, why = '';
    const pairs = (b.pairings || []).map(norm);
    // 1. Accord déjà noté sur la fiche (rempli au scan ou à la main)
    const hit = (b.pairings || []).find((p, i) => pairs[i].includes(q) || q.includes(pairs[i])
      || dishFamilies(pairs[i]).some((f) => fams.includes(f))
      || words.some((w) => pairs[i].includes(w)));
    if (hit) { score += 5; why = `Accord noté sur la fiche : ${hit}`; }
    // 2. Règles classiques : couleur, puis cépage / appellation
    const desc = norm([b.grapes, b.appellation, b.region, b.name].join(' '));
    for (const f of fams) {
      const rank = f.colors.indexOf(b.color);
      if (rank < 0) continue;
      let s = rank === 0 ? 2 : 1;
      const hint = f.hints.find((h) => desc.includes(h));
      if (hint) s += 2;
      score += s;
      if (!hit) why = f.why;
      break;
    }
    if (score >= 2) out.push({ bottle: b, score, why });
  }
  return out.sort((x, y) => y.score - x.score);
}

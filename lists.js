// Listes proposées dans le formulaire (on peut toujours saisir autre chose).

export const REGIONS = [
  // France
  'Alsace', 'Beaujolais', 'Bordeaux', 'Bourgogne', 'Champagne', 'Charentes', 'Corse', 'Jura', 'Languedoc',
  'Loire', 'Provence', 'Roussillon', 'Savoie', 'Sud-Ouest', 'Vallée du Rhône',
  // Étranger
  'Toscane', 'Piémont', 'Vénétie', 'Sicile', 'Rioja', 'Ribera del Duero', 'Catalogne', 'Douro', 'Porto',
  'Moselle', 'Rheingau', 'Napa Valley', 'Mendoza', 'Barossa Valley', 'Marlborough', 'Stellenbosch',
];

export const GRAPES = [
  // Rouges
  'Merlot', 'Cabernet Sauvignon', 'Cabernet Franc', 'Malbec', 'Petit Verdot', 'Pinot Noir', 'Gamay', 'Syrah',
  'Grenache', 'Mourvèdre', 'Carignan', 'Cinsault', 'Tannat', 'Négrette', 'Fer Servadou', 'Pinot Meunier',
  'Poulsard', 'Trousseau', 'Mondeuse', 'Nebbiolo', 'Sangiovese', 'Barbera', 'Tempranillo', 'Primitivo',
  'Zinfandel', 'Touriga Nacional', 'Pinotage',
  // Blancs
  'Chardonnay', 'Sauvignon Blanc', 'Sémillon', 'Muscadelle', 'Chenin Blanc', 'Melon de Bourgogne', 'Riesling',
  'Gewurztraminer', 'Pinot Gris', 'Pinot Blanc', 'Muscat', 'Sylvaner', 'Viognier', 'Marsanne', 'Roussanne',
  'Grenache Blanc', 'Vermentino (Rolle)', 'Ugni Blanc', 'Colombard', 'Gros Manseng', 'Petit Manseng',
  'Savagnin', 'Aligoté', 'Clairette', 'Picpoul', 'Mauzac', 'Jacquère', 'Altesse', 'Albariño', 'Grüner Veltliner',
];

/* ---------- Origine d'un vin, pour le mode « Carte » ---------- */
const n = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]+/g, ' ').trim();

/** Régions viticoles de la carte et autres façons courantes de les écrire. */
const MAP_REGIONS = {
  'Alsace': ['alsace'], 'Beaujolais': ['beaujolais'], 'Bordeaux': ['bordeaux', 'bordelais', 'gironde', 'medoc', 'graves', 'saint emilion', 'pomerol', 'sauternes'],
  'Bourgogne': ['bourgogne', 'chablis', 'cote de nuits', 'cote de beaune', 'maconnais', 'cote chalonnaise'], 'Champagne': ['champagne'],
  'Charentes': ['charentes', 'charente', 'cognac'], 'Corse': ['corse'], 'Jura': ['jura'], 'Languedoc': ['languedoc', 'languedoc roussillon'],
  'Loire': ['loire', 'val de loire', 'vallee de la loire', 'touraine', 'anjou', 'saumur', 'muscadet', 'sancerre', 'centre loire', 'nantais'],
  'Provence': ['provence'], 'Roussillon': ['roussillon'], 'Savoie': ['savoie', 'bugey'],
  'Sud-Ouest': ['sud ouest', 'bergerac', 'cahors', 'gaillac', 'madiran', 'jurancon', 'gascogne'],
  'Vallée du Rhône': ['vallee du rhone', 'rhone', 'cotes du rhone', 'rhone nord', 'rhone sud'],
};
/** Régions étrangères de la liste : pays correspondant. */
const ABROAD = {
  'toscane': 'Italie', 'piemont': 'Italie', 'venetie': 'Italie', 'sicile': 'Italie', 'rioja': 'Espagne', 'ribera del duero': 'Espagne',
  'catalogne': 'Espagne', 'douro': 'Portugal', 'porto': 'Portugal', 'rheingau': 'Allemagne', 'napa valley': 'États-Unis',
  'mendoza': 'Argentine', 'barossa valley': 'Australie', 'marlborough': 'Nouvelle-Zélande', 'stellenbosch': 'Afrique du Sud',
};

/** { kind: 'fr', region } | { kind: 'fr-unknown' } | { kind: 'abroad', country } */
export function originOf(b) {
  const reg = n(b.region), country = n(b.country);
  if (country && country !== 'france') return { kind: 'abroad', country: String(b.country).trim().replace(/^./, (c) => c.toUpperCase()) };
  if (reg) {
    for (const [name, alias] of Object.entries(MAP_REGIONS)) if (alias.some((a) => reg === a || reg.startsWith(a + ' '))) return { kind: 'fr', region: name };
    if (!country && ABROAD[reg]) return { kind: 'abroad', country: ABROAD[reg] };
    for (const [name, alias] of Object.entries(MAP_REGIONS)) if (alias.some((a) => reg.includes(a))) return { kind: 'fr', region: name };
  }
  return { kind: 'fr-unknown' };
}

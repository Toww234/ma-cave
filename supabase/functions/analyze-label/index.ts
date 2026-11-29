// Ma Cave — fonction « analyze-label »
// 1) Reçoit la photo d'une étiquette et renvoie une fiche pré-remplie (JSON).
// 2) Mode « pairing » : reçoit un plat + les vins en stock et propose les meilleurs accords.
// Les clés API restent ici, jamais dans l'appli.
//
// Deux moteurs possibles (secrets à définir dans Supabase › Edge Functions › Secrets) :
//
//  • Gemini (Google) — GRATUIT, choisi par défaut
//      GEMINI_API_KEY   clé créée sur aistudio.google.com
//      GEMINI_MODEL     (facultatif) modèle à utiliser, par défaut gemini-3.5-flash
//    Lit l'étiquette et propose garde / accords d'après ses connaissances (pas de recherche web).
//
//  • Claude (Anthropic) — payant (quelques centimes par photo), plus précis
//      ANTHROPIC_API_KEY  clé créée sur console.anthropic.com
//      ANTHROPIC_MODEL    (facultatif) par défaut claude-sonnet-5-5
//    Lit l'étiquette ET cherche le vin sur le web ; les sources sont affichées dans l'appli.
//
//  LABEL_PROVIDER (facultatif) = "gemini" ou "claude" pour forcer un moteur.
//  Sinon : Gemini si GEMINI_API_KEY existe, Claude sinon.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

class UserError extends Error {
  status: number;
  constructor(message: string, status = 502) { super(message); this.status = status; }
}

function prompt(year: number, withSearch: boolean) {
  return `Tu es sommelier. Voici la photo de l'étiquette d'une bouteille (vin, ou parfois une autre boisson).
1. Lis l'étiquette : nom de la cuvée, domaine ou château, appellation, millésime.
2. ${withSearch
    ? "Fais une recherche web sur ce vin précis (domaine + cuvée + millésime) pour compléter : région, pays, cépages, potentiel de garde, accords mets-vins, température de service, prix moyen constaté."
    : "D'après tes connaissances de l'appellation, du domaine et du millésime, complète : région, pays, cépages habituels, potentiel de garde, accords mets-vins, température de service."}
3. Nous sommes en ${year}. Donne la période idéale de dégustation en années (drink_from, drink_until) pour CE millésime.

Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, avec exactement ces clés :
{
  "name": "nom court à afficher, ex. Château X ou Domaine Y – Cuvée Z",
  "producer": "domaine ou château, ou null",
  "appellation": "appellation, ou null",
  "region": "région viticole, ou null",
  "country": "pays, ou null",
  "color": "rouge | blanc | rose | bulles | autre",
  "vintage": année en nombre ou null,
  "grapes": "cépages séparés par des virgules, ou null",
  "drink_from": année en nombre ou null,
  "drink_until": année en nombre ou null,
  "pairings": ["3 à 5 accords courts en français, ex. Agneau rôti"],
  "serving_temp": "ex. 16–18 °C, ou null",
  "price_estimate": ${withSearch ? 'prix moyen en euros (nombre) ou null' : 'null'},
  "confidence": "haute | moyenne | faible"
}
Si une information est illisible ou inconnue, mets null plutôt que d'inventer. Effervescents (champagne, crémant…) : color = "bulles".`;
}

function extractJson(text: string) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new UserError('Étiquette non reconnue. Essayez une photo plus nette et bien cadrée.', 422);
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new UserError('Réponse illisible, réessayez.', 422);
  }
}

/* ---------------- Gemini (gratuit) ---------------- */
// deno-lint-ignore no-explicit-any
async function geminiText(parts: any[]): Promise<string> {
  const key = Deno.env.get('GEMINI_API_KEY')!;
  // On essaie le modèle choisi, puis des modèles de secours si Google l'a retiré.
  const models = [Deno.env.get('GEMINI_MODEL'), 'gemini-3.5-flash', 'gemini-3.1-flash-lite'].filter(Boolean) as string[];
  let lastError = '', busy = false, quota = false;
  const call = (model: string, withThinking: boolean, ms: number) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    const generationConfig: Record<string, unknown> = { responseMimeType: 'application/json', temperature: 0.2 };
    // Lire une étiquette ne demande pas de longue réflexion : réponse bien plus rapide
    if (withThinking) generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
    return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig,
      }),
      signal: ctrl.signal,
    }).finally(() => clearTimeout(timer));
  };
  const start = Date.now(), BUDGET = 45_000;
  const list = [...new Set(models)];
  // Modèle principal, modèle de secours tout de suite s'il est surchargé, puis un dernier essai du principal
  const tries = [...list, list[0]];
  for (let i = 0; i < tries.length; i++) {
    const model = tries[i];
    const left = BUDGET - (Date.now() - start);
    if (left < 5000) break;
    if (i === list.length) await new Promise((r) => setTimeout(r, 1000));
    let res: Response;
    try { res = await call(model, true, Math.min(25_000, left)); } catch { busy = true; continue; }
    let data = await res.json().catch(() => ({}));
    if (res.status === 400 && /thinking/i.test(data?.error?.message || '')) {
      // ce modèle ne connaît pas le réglage de réflexion : on réessaie sans
      try { res = await call(model, false, Math.min(25_000, BUDGET - (Date.now() - start))); } catch { busy = true; continue; }
      data = await res.json().catch(() => ({}));
    }
    if (res.status === 404) { lastError = `Modèle ${model} indisponible`; continue; }
    if (res.status === 429) { quota = true; continue; }
    if (res.status >= 500) { busy = true; continue; }
    if (!res.ok) throw new UserError(data?.error?.message || `Erreur Gemini (${res.status})`);
    // deno-lint-ignore no-explicit-any
    return (data.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('\n');
  }
  if (busy) throw new UserError('Le service de reconnaissance de Google est surchargé en ce moment. Réessayez dans quelques minutes, ou remplissez la fiche à la main.', 503);
  if (quota) throw new UserError('Quota gratuit de reconnaissance atteint pour le moment. Réessayez un peu plus tard, ou remplissez la fiche à la main.', 429);
  throw new UserError(`${lastError}. Indiquez un modèle valide dans le secret GEMINI_MODEL (voir aistudio.google.com).`);
}

async function withGemini(image: string, mediaType: string) {
  const text = await geminiText([{ inline_data: { mime_type: mediaType, data: image } }, { text: prompt(new Date().getFullYear(), false) }]);
  return { wine: extractJson(text), sources: [] as { url: string; title: string }[] };
}

/* ---------------- Accords mets et vins ---------------- */
type CaveWine = { id: string; name?: string; appellation?: string; region?: string; color?: string; vintage?: number; grapes?: string; pairings?: string[] };

function pairingPrompt(dish: string, wines: CaveWine[], year: number) {
  const list = wines.map((w) => [
    `id=${w.id}`, w.name, w.appellation, w.region, w.color, w.vintage, w.grapes, w.pairings?.length ? `accords: ${w.pairings.join(', ')}` : '',
  ].filter(Boolean).join(' | ')).join('\n');
  return `Tu es sommelier. Nous sommes en ${year}. Plat prévu : « ${dish} ».
Voici les vins disponibles dans la cave (un par ligne) :
${list}

Choisis dans CETTE liste uniquement les 1 à 5 vins qui iront le mieux avec ce plat, du meilleur au moins bon.
Écarte ceux qui ne conviennent pas. Si aucun ne convient vraiment, renvoie une liste vide.
Réponds UNIQUEMENT avec un objet JSON valide :
{
  "ideal": "en une phrase courte, le type de vin idéal pour ce plat",
  "picks": [{ "id": "id exact du vin", "reason": "une phrase courte et concrète : pourquoi il va avec ce plat" }]
}`;
}

async function suggestPairing(provider: string, dish: string, wines: CaveWine[]) {
  const text = provider === 'gemini'
    ? await geminiText([{ text: pairingPrompt(dish, wines, new Date().getFullYear()) }])
    : await claudeText(pairingPrompt(dish, wines, new Date().getFullYear()));
  const out = extractJson(text);
  const ids = new Set(wines.map((w) => w.id));
  // deno-lint-ignore no-explicit-any
  const picks = (Array.isArray(out.picks) ? out.picks : []).filter((p: any) => ids.has(String(p?.id))).slice(0, 5)
    // deno-lint-ignore no-explicit-any
    .map((p: any) => ({ id: String(p.id), reason: String(p.reason || '') }));
  return { ideal: typeof out.ideal === 'string' ? out.ideal : '', picks };
}

async function claudeText(text: string) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5', max_tokens: 1200, messages: [{ role: 'user', content: text }] }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new UserError(data?.error?.message || `Erreur Claude (${res.status})`);
  // deno-lint-ignore no-explicit-any
  return (data.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n');
}

/* ---------------- Claude (payant, avec recherche web) ---------------- */
async function withClaude(image: string, mediaType: string) {
  const key = Deno.env.get('ANTHROPIC_API_KEY')!;
  const model = Deno.env.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5';
  // deno-lint-ignore no-explicit-any
  const messages: any[] = [{
    role: 'user',
    content: [
      { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
      { type: 'text', text: prompt(new Date().getFullYear(), true) },
    ],
  }];
  // deno-lint-ignore no-explicit-any
  let content: any[] = [];
  const sources = new Map<string, string>();
  // La recherche web peut « mettre en pause » la réponse (stop_reason = pause_turn) : on relance alors.
  for (let i = 0; i < 4; i++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        max_tokens: 2000,
        tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }],
        messages,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new UserError(data?.error?.message || `Erreur Claude (${res.status})`);
    for (const block of data.content || []) {
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content) if (r.url && sources.size < 5) sources.set(r.url, r.title || r.url);
      }
    }
    content = data.content || [];
    if (data.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content });
  }
  // deno-lint-ignore no-explicit-any
  const text = content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n');
  return { wine: extractJson(text), sources: [...sources].map(([url, title]) => ({ url, title })) };
}

/* ---------------- Point d'entrée ---------------- */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    // On autorise tous les en-têtes demandés par le navigateur (la bibliothèque Supabase en ajoute selon les versions).
    const asked = req.headers.get('Access-Control-Request-Headers');
    return new Response('ok', { headers: { ...CORS, 'Access-Control-Allow-Headers': asked || CORS['Access-Control-Allow-Headers'], 'Access-Control-Max-Age': '86400' } });
  }
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);

  const forced = (Deno.env.get('LABEL_PROVIDER') || '').toLowerCase();
  const hasGemini = !!Deno.env.get('GEMINI_API_KEY');
  const hasClaude = !!Deno.env.get('ANTHROPIC_API_KEY');
  const provider = forced === 'claude' || forced === 'gemini' ? forced : hasGemini ? 'gemini' : hasClaude ? 'claude' : '';
  if (!provider || (provider === 'gemini' && !hasGemini) || (provider === 'claude' && !hasClaude)) {
    return json({ error: 'Aucune clé de reconnaissance configurée : ajoutez le secret GEMINI_API_KEY dans Supabase (voir le guide).' }, 500);
  }

  let image: string, mediaType: string;
  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
    image = String(body.image || '');
    mediaType = body.mediaType || 'image/jpeg';
  } catch {
    return json({ error: 'Requête invalide' }, 400);
  }
  if (body.mode === 'pairing') {
    const dish = String(body.dish || '').trim().slice(0, 200);
    const wines = (Array.isArray(body.wines) ? body.wines : []).slice(0, 300);
    if (!dish || !wines.length) return json({ error: 'Plat ou liste de vins manquant' }, 400);
    try {
      return json(await suggestPairing(provider, dish, wines));
    } catch (e) {
      if (e instanceof UserError) return json({ error: e.message.replace('reconnaissance', 'suggestion').replace(', ou remplissez la fiche à la main', '') }, e.status);
      return json({ error: 'Erreur inattendue : ' + (e as Error).message }, 500);
    }
  }
  if (!image || image.length > 6_000_000) return json({ error: 'Photo manquante ou trop lourde' }, 400);

  try {
    const { wine, sources } = provider === 'gemini' ? await withGemini(image, mediaType) : await withClaude(image, mediaType);
    const toInt = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : (typeof v === 'string' && /^\d{4}$/.test(v) ? parseInt(v, 10) : null));
    return json({
      ...wine,
      vintage: toInt(wine.vintage),
      drink_from: toInt(wine.drink_from),
      drink_until: toInt(wine.drink_until),
      price_estimate: typeof wine.price_estimate === 'number' ? wine.price_estimate : null,
      sources,
      provider,
    });
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status);
    return json({ error: 'Erreur inattendue : ' + (e as Error).message }, 500);
  }
});

// Couche de données : Supabase (partagé) ou stockage local (mode démo).
import { CONFIG } from './config.js';
import { TEMPLATES, withoutStorage } from './storages.js';

const BOTTLE_FIELDS = ['name', 'gift_from', 'format', 'producer', 'appellation', 'region', 'country', 'color', 'vintage', 'grapes', 'quantity',
  'storage_id', 'slots', 'drink_from', 'drink_until', 'pairings', 'serving_temp', 'price', 'notes', 'photo', 'sources'];

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));

/* ------------------------------------------------------------------ */
/* Mode démo : tout est gardé dans le navigateur (localStorage)        */
/* ------------------------------------------------------------------ */
class LocalStore {
  constructor() {
    this.mode = 'demo';
    this.key = 'ma-cave-demo-v1';
    this.listeners = new Set();
    try { this.db = JSON.parse(localStorage.getItem(this.key) || 'null'); } catch { this.db = null; }
    if (!this.db) this.db = seed();
  }
  persist() {
    try { localStorage.setItem(this.key, JSON.stringify(this.db)); } catch (e) { console.warn('Stockage plein', e); }
  }
  async init() { return { user: { id: 'demo', email: 'demo' } }; }
  async getCave() { return this.db.cave; }
  async createCave(name) { this.db.cave = { id: 'demo-cave', name, code: 'DEMO' }; this.persist(); return this.db.cave; }
  async joinCave() { throw new Error('Le partage nécessite la configuration Supabase (voir le guide).'); }
  async renameCave(name) { this.db.cave.name = name; this.persist(); }
  async listStorages() { return [...this.db.storages].sort((a, b) => a.position - b.position); }
  async saveStorage(s) {
    if (s.id) Object.assign(this.db.storages.find((x) => x.id === s.id), s);
    else this.db.storages.push({ ...s, id: uid(), position: this.db.storages.length });
    this.persist();
  }
  async deleteStorage(id) {
    this.db.storages = this.db.storages.filter((s) => s.id !== id);
    for (const b of this.db.bottles) { const r = withoutStorage(b, id); if (r) Object.assign(b, r); }
    this.persist();
  }
  async listBottles() { return this.db.bottles.map((b) => ({ ...b })); }
  async saveBottle(b) {
    const data = pick(b, BOTTLE_FIELDS);
    if (b.id) Object.assign(this.db.bottles.find((x) => x.id === b.id), data, { updated_at: new Date().toISOString() });
    else { const id = uid(); this.db.bottles.push({ ...data, id, created_at: new Date().toISOString() }); this.persist(); return id; }
    this.persist();
    return b.id;
  }
  async deleteBottle(id) { this.db.bottles = this.db.bottles.filter((b) => b.id !== id); this.persist(); }
  async addHistory(h) { this.db.history.unshift({ kind: 'drink', ...h, id: uid(), by_user: 'demo', drunk_at: new Date().toISOString() }); this.persist(); }
  async listHistory() { return this.db.history.map((h) => ({ ...h })); }
  async updateHistory(id, fields) { Object.assign(this.db.history.find((h) => h.id === id) || {}, fields); this.persist(); }
  async deleteHistory(id) { this.db.history = this.db.history.filter((h) => h.id !== id); this.persist(); }
  async analyzeLabel() {
    throw new Error('La reconnaissance d’étiquette fonctionne une fois Supabase et la clé Gemini configurés (voir GUIDE.md). En attendant, remplissez la fiche à la main.');
  }
  async suggestPairing() {
    throw new Error('Les suggestions de l’IA fonctionnent une fois Supabase et la clé Gemini configurés. Voici déjà les vins qui correspondent d’après leurs accords.');
  }
  subscribe() { return () => {}; }
  async signOut() {}
  async listMembers() { return [{ user_id: 'demo', email: 'demo@exemple', display_name: 'Vous', role: 'admin' }]; }
  async listActivity() { return []; }
  async setMemberRole() { throw new Error('La gestion des utilisateurs nécessite la version partagée (Supabase).'); }
  async setMemberName() { throw new Error('La gestion des utilisateurs nécessite la version partagée (Supabase).'); }
  async setMemberPassword() { throw new Error('La gestion des utilisateurs nécessite la version partagée (Supabase).'); }
  async removeMember() { throw new Error('La gestion des utilisateurs nécessite la version partagée (Supabase).'); }
  async resetDemo() { localStorage.removeItem(this.key); this.db = seed(); this.persist(); }
}

function seed() {
  const ids = TEMPLATES.map(() => uid());
  const storages = TEMPLATES.map((t, i) => ({ ...t, id: ids[i], position: i }));
  const y = new Date().getFullYear();
  const b = (o) => ({ id: uid(), quantity: 1, slots: [], pairings: [], sources: [], created_at: new Date().toISOString(), ...o });
  return {
    cave: { id: 'demo-cave', name: 'Notre cave', code: 'DEMO' },
    storages,
    bottles: [
      b({ name: 'Exemple — Saint-Émilion Grand Cru', appellation: 'Saint-Émilion Grand Cru', region: 'Bordeaux', color: 'rouge', vintage: 2018, quantity: 2, storage_id: ids[0], slots: ['A1-g', 'A1-g'], drink_from: y - 3, drink_until: y + 1, pairings: ['Viande rouge', 'Gibier'], serving_temp: '16–18 °C' }),
      b({ name: 'Exemple — Sancerre', appellation: 'Sancerre', region: 'Loire', color: 'blanc', vintage: 2022, quantity: 2, storage_id: ids[1], slots: ['r5-1', 'r5-2'], drink_from: y - 2, drink_until: y + 2, pairings: ['Fromage de chèvre', 'Fruits de mer'], serving_temp: '10–12 °C' }),
      b({ name: 'Exemple — Crémant de Loire', appellation: 'Crémant de Loire', region: 'Loire', color: 'bulles', quantity: 1, storage_id: ids[1], slots: ['r1-1'], pairings: ['Apéritif'], serving_temp: '6–8 °C' }),
      b({ name: 'Exemple — Côtes de Gascogne', appellation: 'Côtes de Gascogne', region: 'Sud-Ouest', color: 'blanc', vintage: 2023, quantity: 1, storage_id: ids[2], slots: ['k7'], drink_from: y - 2, drink_until: y + 1 }),
      b({ name: 'Exemple — Jus de pomme', color: 'autre', quantity: 10, storage_id: ids[0], slots: Array(10).fill('B3-b') }),
    ],
    history: [],
  };
}

/* ------------------------------------------------------------------ */
/* Mode partagé : Supabase                                              */
/* ------------------------------------------------------------------ */
class SupabaseStore {
  constructor(sb) { this.sb = sb; this.mode = 'supabase'; this.cave = null; }
  async init() {
    const { data } = await this.sb.auth.getSession();
    return { user: data.session?.user || null };
  }
  onAuth(cb) {
    // Important : ne jamais appeler Supabase directement dans ce rappel (risque de blocage) → on diffère avec setTimeout.
    this.sb.auth.onAuthStateChange((_e, session) => { setTimeout(() => cb(session?.user || null), 0); });
  }
  async signIn(email, password) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error(frError(error.message));
    return data.user;
  }
  async signUp(email, password, name) {
    const { data, error } = await this.sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname, data: { name: name || '' } } });
    if (error) throw new Error(frError(error.message));
    return { user: data.user, needsConfirm: !data.session };
  }
  async signOut() { await this.sb.auth.signOut(); this.cave = null; }
  async resetPassword(email) {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(frError(error.message));
  }
  async getCave() {
    const { data, error } = await this.sb.from('caves').select('*').order('created_at').limit(1);
    if (error) throw error;
    this.cave = data[0] || null;
    return this.cave;
  }
  async createCave(name) {
    const { data, error } = await this.sb.rpc('create_cave', { p_name: name });
    if (error) throw new Error(error.message);
    this.cave = Array.isArray(data) ? data[0] : data;
    await this.sb.from('storages').insert(TEMPLATES.map((t, i) => ({ cave_id: this.cave.id, name: t.name, type: t.type, config: t.config, position: i })));
    return this.cave;
  }
  async joinCave(code) {
    const { data, error } = await this.sb.rpc('join_cave', { p_code: code });
    if (error) throw new Error(error.message.includes('Code') ? 'Code inconnu. Vérifiez-le auprès de votre partenaire.' : error.message);
    this.cave = Array.isArray(data) ? data[0] : data;
    return this.cave;
  }
  async renameCave(name) { await this.chk(this.sb.from('caves').update({ name }).eq('id', this.cave.id)); this.cave.name = name; }
  async chk(q) { const { data, error } = await q; if (error) throw new Error(error.message); return data; }
  // La base n'accepte que cubes / grille / losanges : une cave à clayettes est enregistrée comme
  // une « grille » marquée kind: 'clayettes' (pas besoin de modifier la base).
  async listStorages() {
    const rows = await this.chk(this.sb.from('storages').select('*').eq('cave_id', this.cave.id).order('position'));
    return (rows || []).map((r) => (r.type === 'grille' && r.config?.kind === 'clayettes' ? { ...r, type: 'clayettes' } : r));
  }
  async saveStorage(s) {
    const row = s.type === 'clayettes'
      ? { name: s.name, type: 'grille', config: { ...s.config, kind: 'clayettes' } }
      : { name: s.name, type: s.type, config: s.config };
    if (s.id) return this.chk(this.sb.from('storages').update(row).eq('id', s.id));
    const pos = (await this.listStorages()).length;
    return this.chk(this.sb.from('storages').insert({ ...row, cave_id: this.cave.id, position: pos }));
  }
  async deleteStorage(id) {
    // Les fiches rangées en partie ailleurs gardent leurs autres emplacements
    const all = await this.chk(this.sb.from('bottles').select('id, storage_id, slots').eq('cave_id', this.cave.id));
    for (const b of all || []) {
      const r = withoutStorage(b, id);
      if (r) await this.chk(this.sb.from('bottles').update(r).eq('id', b.id));
    }
    await this.chk(this.sb.from('storages').delete().eq('id', id));
  }
  async listBottles() { return this.chk(this.sb.from('bottles').select('*').eq('cave_id', this.cave.id).gt('quantity', 0)); }
  async listActivity() { return this.chk(this.sb.from('activity').select('*').eq('cave_id', this.cave.id).order('at', { ascending: false }).limit(300)); }
  async saveBottle(b) {
    const row = pick(b, BOTTLE_FIELDS);
    if (b.id) { await this.chk(this.sb.from('bottles').update(row).eq('id', b.id)); return b.id; }
    const data = await this.chk(this.sb.from('bottles').insert({ ...row, cave_id: this.cave.id }).select('id').single());
    return data.id;
  }
  async deleteBottle(id) { await this.chk(this.sb.from('bottles').delete().eq('id', id)); }
  async addHistory(h) { await this.chk(this.sb.from('history').insert({ ...h, cave_id: this.cave.id })); }
  async listHistory() { return this.chk(this.sb.from('history').select('*').eq('cave_id', this.cave.id).order('drunk_at', { ascending: false }).limit(1000)); }
  async updateHistory(id, fields) {
    const rows = await this.chk(this.sb.from('history').update(fields).eq('id', id).select('id'));
    if (!rows?.length) throw new Error('Vous ne pouvez modifier que vos propres dégustations.');
  }
  async deleteHistory(id) {
    const rows = await this.chk(this.sb.from('history').delete().eq('id', id).select('id'));
    if (!rows?.length) throw new Error('Vous ne pouvez supprimer que vos propres dégustations.');
  }
  /** Message d'erreur lisible pour un appel à la fonction analyze-label. */
  async functionError(error) {
    let msg = error.message;
    const res = error.context;
    if (res && typeof res.text === 'function') {
      const raw = await res.text().catch(() => '');
      let body = null; try { body = JSON.parse(raw); } catch { /* pas du JSON */ }
      if (body?.error) msg = body.error;
      else if (res.status === 546 || /WORKER_LIMIT|wall clock/i.test(raw)) msg = 'la fonction a mis trop de temps à répondre. Réessayez dans un instant.';
      else if (res.status >= 500) msg = `la fonction « analyze-label » a planté (erreur ${res.status}). Regardez Supabase › Edge Functions › analyze-label › Logs.` + (raw ? ` Détail : ${String(body?.msg || body?.message || raw).slice(0, 160)}` : '');
      else msg = `erreur ${res.status}` + (raw ? ` : ${raw.slice(0, 160)}` : '');
    }
    if (/Failed to send|fetch/i.test(msg)) msg = 'la fonction « analyze-label » ne répond pas. Vérifiez dans Supabase › Edge Functions qu’elle est bien déployée sous ce nom exact.';
    return msg;
  }
  async analyzeLabel(imageBase64) {
    const { data, error } = await this.sb.functions.invoke('analyze-label', { body: { image: imageBase64, mediaType: 'image/jpeg' } });
    if (error) throw new Error('Reconnaissance impossible : ' + await this.functionError(error));
    if (data?.error) throw new Error(data.error);
    return data;
  }
  /** Accords mets et vins : l'IA choisit parmi les vins en stock. */
  async suggestPairing(dish, wines) {
    const { data, error } = await this.sb.functions.invoke('analyze-label', { body: { mode: 'pairing', dish, wines } });
    if (error) {
      const msg = await this.functionError(error);
      // Ancienne version de la fonction (sans le mode accords) : elle répond « Photo manquante »
      throw new Error(/Photo manquante/i.test(msg) ? 'mettez à jour la fonction analyze-label dans Supabase pour activer les suggestions de l’IA.' : msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  /* ----- Utilisateurs ----- */
  async listMembers() { return this.chk(this.sb.rpc('list_members', { p_cave: this.cave.id })); }
  async setMemberRole(userId, role) { await this.chk(this.sb.rpc('set_member_role', { p_cave: this.cave.id, p_user: userId, p_role: role })); }
  async setMemberName(userId, name) { await this.chk(this.sb.rpc('set_member_name', { p_cave: this.cave.id, p_user: userId, p_name: name })); }
  async setMemberPassword(userId, password, isMe) {
    if (isMe) {
      const { error } = await this.sb.auth.updateUser({ password });
      if (error) throw new Error(frError(error.message));
      await this.sb.rpc('log_own_password', { p_cave: this.cave.id }); // trace dans l'historique (sans bloquer si absent)
      return;
    }
    await this.manageUsers({ action: 'set_password', user_id: userId, password });
  }
  async removeMember(userId) { return this.manageUsers({ action: 'remove', user_id: userId }); }
  async manageUsers(body) {
    const { data, error } = await this.sb.functions.invoke('manage-users', { body: { ...body, cave_id: this.cave.id } });
    if (error) {
      let msg = error.message;
      try { const b = await error.context?.json?.(); if (b?.error) msg = b.error; } catch { /* ignore */ }
      if (/Failed to send|fetch/i.test(msg)) msg = 'la fonction « manage-users » ne répond pas. Vérifiez dans Supabase › Edge Functions qu’elle est bien déployée sous ce nom exact.';
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }

  subscribe(cb) {
    const ch = this.sb.channel('cave-' + this.cave.id);
    for (const table of ['bottles', 'storages', 'history']) {
      // Pas de filtre : les suppressions ne sont pas filtrables côté Supabase. Les accès restent limités par la sécurité (RLS)
      // et on se contente de recharger les données de notre cave.
      ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => cb(table));
    }
    ch.subscribe();
    return () => this.sb.removeChannel(ch);
  }
}

function frError(msg) {
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(msg)) return 'Adresse e-mail pas encore confirmée : ouvrez le lien reçu par e-mail.';
  if (/already registered/i.test(msg)) return 'Un compte existe déjà avec cet e-mail : connectez-vous.';
  if (/Password should be at least/i.test(msg)) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (/should be different from the old/i.test(msg)) return 'Le nouveau mot de passe doit être différent de l’ancien.';
  return msg;
}

export async function createStore() {
  if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY) return new LocalStore();
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  return new SupabaseStore(sb);
}

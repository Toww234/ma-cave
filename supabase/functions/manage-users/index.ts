// Ma Cave — fonction « manage-users »
// Actions réservées qui demandent les droits d'administration de Supabase :
//   • set_password : changer le mot de passe d'un membre (administrateur, ou soi-même)
//   • remove       : retirer un membre de la cave (administrateur) ; son compte est supprimé
//                    s'il n'appartient à aucune autre cave
// La clé d'administration (service_role) est fournie automatiquement par Supabase aux fonctions.

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    const asked = req.headers.get('Access-Control-Request-Headers');
    return new Response('ok', { headers: { ...CORS, 'Access-Control-Allow-Headers': asked || CORS['Access-Control-Allow-Headers'], 'Access-Control-Max-Age': '86400' } });
  }
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json({ error: 'Clé d’administration introuvable : ajoutez le secret SERVICE_ROLE_KEY (voir le guide).' }, 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // Qui appelle ?
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) return json({ error: 'Session expirée : reconnectez-vous.' }, 401);
  const me = who.user.id;

  let body: { action?: string; cave_id?: string; user_id?: string; password?: string };
  try { body = await req.json(); } catch { return json({ error: 'Requête invalide' }, 400); }
  const { action, cave_id, user_id } = body;
  if (!cave_id || !user_id) return json({ error: 'Requête incomplète' }, 400);

  const { data: members, error: mErr } = await admin.from('cave_members').select('user_id, role, display_name').eq('cave_id', cave_id);
  if (mErr) return json({ error: mErr.message }, 500);
  const myRole = members?.find((m) => m.user_id === me)?.role;
  const target = members?.find((m) => m.user_id === user_id);
  if (!myRole) return json({ error: 'Vous ne faites pas partie de cette cave.' }, 403);
  if (!target) return json({ error: 'Cet utilisateur ne fait pas partie de la cave.' }, 404);
  const isAdmin = myRole === 'admin';
  const myName = members?.find((m) => m.user_id === me)?.display_name || null;
  // Note dans le journal de la cave (« Historique » dans l'appli)
  const log = (action: string, details: string | null) => admin.from('activity').insert({
    cave_id, user_id: me, actor_name: myName, action, entity: 'user', entity_id: user_id, label: target?.display_name || null, details,
  });

  if (action === 'set_password') {
    if (!isAdmin && user_id !== me) return json({ error: 'Réservé aux administrateurs.' }, 403);
    const password = String(body.password || '');
    if (password.length < 6) return json({ error: 'Le mot de passe doit faire au moins 6 caractères.' }, 400);
    const { error } = await admin.auth.admin.updateUserById(user_id, { password });
    if (error) return json({ error: error.message }, 500);
    await log('update', user_id === me ? 'mot de passe' : 'mot de passe réinitialisé');
    return json({ ok: true });
  }

  if (action === 'remove') {
    if (!isAdmin) return json({ error: 'Réservé aux administrateurs.' }, 403);
    const admins = members!.filter((m) => m.role === 'admin').length;
    if (target.role === 'admin' && admins <= 1) return json({ error: 'Il doit rester au moins un administrateur.' }, 400);
    const { error } = await admin.from('cave_members').delete().eq('cave_id', cave_id).eq('user_id', user_id);
    if (error) return json({ error: error.message }, 500);
    await log('delete', user_id === me ? 'a quitté la cave' : null);
    // Plus aucune cave ? On supprime aussi le compte (l'e-mail pourra être réinvité plus tard).
    const { count } = await admin.from('cave_members').select('user_id', { count: 'exact', head: true }).eq('user_id', user_id);
    let deleted = false;
    if (!count) deleted = !(await admin.auth.admin.deleteUser(user_id)).error;
    return json({ ok: true, deleted_account: deleted });
  }

  return json({ error: 'Action inconnue' }, 400);
});

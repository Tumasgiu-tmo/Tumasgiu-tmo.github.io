/* Accès au serveur pour l'application client. La protection est assurée par les règles du serveur. */
(() => {
  const { url, cle } = window.ETS_REGLAGES || {};
  if (!url || !cle) return; // sans serveur : démonstration seulement
  // Clé de session propre : sur le même site que l'application des collaborateurs.
  const sb = supabase.createClient(url, cle, { auth: { storageKey: 'etsclient-session' } });
  const MESSAGES = { invalid_credentials: 'E-mail ou mot de passe incorrect.', weak_password: 'Choisissez un mot de passe plus long.', same_password: 'Choisissez un mot de passe différent de l’ancien.', over_request_rate_limit: 'Trop d’essais. Attendez quelques minutes.' };
  const verifier = ({ data, error }) => {
    if (!error) return data;
    const lisible = /^(Vous|Choisissez|Connectez)/.test(error.message) && error.message;
    const horsLigne = /fetch|network|load failed/i.test(error.message) && 'Pas de connexion. Réessayez quand le réseau revient.';
    throw new Error(lisible || MESSAGES[error.code] || horsLigne || 'Le serveur n’a pas répondu correctement. Réessayez.');
  };
  let moi = null;
  async function chargerMoi() {
    const { session } = verifier(await sb.auth.getSession());
    if (!session) return (moi = null);
    const [fiche] = verifier(await sb.rpc('moi'));
    if (!fiche) {
      await sb.auth.signOut({ scope: 'local' });
      throw new Error('Ce compte n’est pas actif. Contactez ETS Entretien.');
    }
    return (moi = fiche);
  }
  // Table des demandes : null tant qu'elle n'a pas été ajoutée au serveur.
  async function demandes() {
    const r = await sb.from('demandes').select('id, sujet, message, etat, cree_le').eq('client_id', moi.id).order('cree_le', { ascending: false }).limit(50);
    if (r.error && ['PGRST205', '42P01'].includes(r.error.code)) return null;
    return verifier(r);
  }
  window.ETSClient = {
    demarrer: chargerMoi,
    async connexion(email, password) {
      verifier(await sb.auth.signInWithPassword({ email: email.trim(), password }));
      return chargerMoi();
    },
    async deconnexion() { moi = null; await sb.auth.signOut({ scope: 'local' }); },
    async tout() {
      const [passages, annonces, lues, coupons, dem] = await Promise.all([
        sb.rpc('mes_passages').then(verifier),
        // Les règles du serveur ne montrent à un client que les annonces qui lui sont adressées.
        sb.from('annonces').select('id, titre, texte, cree_le').order('cree_le', { ascending: false }).limit(50).then(verifier),
        sb.from('annonce_lectures').select('annonce_id').eq('personne_id', moi.id).then(verifier),
        sb.from('coupons').select('id, titre, detail, code, expire_le, utilise_le').eq('personne_id', moi.id).order('expire_le').then(verifier),
        demandes(),
      ]);
      const vues = new Set(lues.map(l => l.annonce_id));
      return { passages: passages.map(p => ({ ...p, heure: p.heure.slice(0, 5) })), annonces: annonces.map(a => ({ ...a, lu: vues.has(a.id) })), coupons, demandes: dem };
    },
    async lire(id) {
      const r = await sb.from('annonce_lectures').insert({ annonce_id: id, personne_id: moi.id });
      if (r.error?.code !== '23505') verifier(r);
    },
    async demander(sujet, message) { verifier(await sb.from('demandes').insert({ sujet, message })); },
    async changerMotDePasse(password) { verifier(await sb.auth.updateUser({ password })); },
    async supprimerCompte() {
      verifier(await sb.rpc('supprimer_mon_compte'));
      moi = null;
      await sb.auth.signOut({ scope: 'local' });
    },
  };
})();

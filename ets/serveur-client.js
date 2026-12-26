/* Accès au serveur pour l'application client. La protection est assurée par les règles du serveur. */
(() => {
  const { url, cle } = window.ETS_REGLAGES || {};
  if (!url || !cle) return; // sans serveur : démonstration seulement
  // Une seule application : la même connexion que l'espace collaborateur.
  const sb = window.ETS_SB || supabase.createClient(url, cle, { auth: { storageKey: 'etsc-session' } });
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
  // Espace client : chaque partie vaut null tant qu'elle n'est pas sur le serveur.
  const absent = e => e && ['PGRST202', 'PGRST205', '42883', '42P01'].includes(e.code);
  const facultatif = async q => { const r = await q; return absent(r.error) ? null : verifier(r); };
  window.ETSClient = {
    demarrer: chargerMoi,
    async connexion(email, password) {
      verifier(await sb.auth.signInWithPassword({ email: email.trim(), password }));
      return chargerMoi();
    },
    async deconnexion() { moi = null; await sb.auth.signOut({ scope: 'local' }); },
    async tout() {
      const [passages, annonces, lues, coupons, dem, devis, factures, contrats, documents, avis, coords] = await Promise.all([
        sb.rpc('mes_passages').then(verifier),
        // Les règles du serveur ne montrent à un client que les annonces qui lui sont adressées.
        sb.from('annonces').select('id, titre, texte, cree_le').order('cree_le', { ascending: false }).limit(50).then(verifier),
        sb.from('annonce_lectures').select('annonce_id').eq('personne_id', moi.id).then(verifier),
        sb.from('coupons').select('*').eq('personne_id', moi.id).order('expire_le').then(verifier),
        demandes(),
        facultatif(sb.rpc('mes_devis')), facultatif(sb.rpc('mes_factures')), facultatif(sb.rpc('mes_contrats')), facultatif(sb.rpc('mes_documents')),
        facultatif(sb.from('avis').select('passage_id, note').eq('client_id', moi.id)),
        facultatif(sb.from('coordonnees').select('telephone, adresse').eq('personne_id', moi.id)),
      ]);
      const vues = new Set(lues.map(l => l.annonce_id));
      return { passages: passages.map(p => ({ ...p, heure: p.heure.slice(0, 5) })), annonces: annonces.map(a => ({ ...a, lu: vues.has(a.id) })), coupons, demandes: dem,
        devis, factures, contrats, documents, avis, coords: coords && (coords[0] || { telephone: '', adresse: '' }) };
    },
    async lire(id) {
      const r = await sb.from('annonce_lectures').insert({ annonce_id: id, personne_id: moi.id });
      if (r.error?.code !== '23505') verifier(r);
    },
    async photos(id) {
      const [f] = verifier(await sb.rpc('mes_photos', { passage: id }));
      if (!f) return { av: [], ap: [] };
      const refs = [...f.av, ...f.ap];
      const liens = refs.length ? verifier(await sb.storage.from('photos').createSignedUrls(refs, 3600)) : [];
      const url = Object.fromEntries(liens.filter(l => l.signedUrl).map(l => [l.path, l.signedUrl]));
      return { av: f.av.map(r => url[r]).filter(Boolean), ap: f.ap.map(r => url[r]).filter(Boolean) };
    },
    async noter(passage, note, commentaire) { verifier(await sb.rpc('noter_passage', { passage, note, commentaire })); },
    async enregistrerCoordonnees(telephone, adresse) { verifier(await sb.from('coordonnees').upsert({ personne_id: moi.id, telephone, adresse })); },
    async demander(sujet, message) { verifier(await sb.from('demandes').insert({ sujet, message })); },
    async changerMotDePasse(password) { verifier(await sb.auth.updateUser({ password })); },
    async supprimerCompte() {
      verifier(await sb.rpc('supprimer_mon_compte'));
      moi = null;
      await sb.auth.signOut({ scope: 'local' });
    },
  };
})();

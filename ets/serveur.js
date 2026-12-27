// Accès au serveur ETS Command. À charger après supabase.js et reglages.js, avant l'interface.
// reglages.js ne contient que l'adresse du serveur et sa clé publique : la protection est
// assurée par les règles du serveur, pas par ce fichier.
(() => {
  const { url, cle } = window.ETS_REGLAGES || {};
  if (!url || !cle) return; // sans serveur, l'interface reste en mode démonstration
  const sb = supabase.createClient(url, cle, { auth: { storageKey: 'etsc-session' } });

  const MESSAGES = {
    invalid_credentials: 'E-mail ou mot de passe incorrect.',
    weak_password: 'Choisissez un mot de passe plus long.',
    same_password: 'Choisissez un mot de passe différent de l’ancien.',
    over_request_rate_limit: 'Trop d’essais. Attendez quelques minutes.',
    signup_disabled: 'L’inscription n’est pas encore ouverte. ETS Entretien peut créer votre compte.',
    email_address_not_authorized: 'L’envoi d’e-mails n’est pas encore en service. Contactez ETS Entretien.',
    over_email_send_rate_limit: 'Trop d’e-mails envoyés. Réessayez plus tard.',
    user_already_exists: 'Cet e-mail a déjà un compte. Connectez-vous.',
    42501: 'Votre compte n’a pas le droit de faire cela.',
  };
  const verifier = ({ data, error }) => {
    if (!error) return data;
    const lisible = /^(Vous|Choisissez|Connectez)/.test(error.message) && error.message;
    const horsLigne = /fetch|network|load failed/i.test(error.message) && 'Pas de connexion. Réessayez quand le réseau revient.';
    throw new Error(lisible || MESSAGES[error.code] || horsLigne || 'Le serveur n’a pas répondu correctement. Réessayez.', { cause: error });
  };

  let moi = null;
  function collaborateurConnu() {
    try {
      const u = JSON.parse(localStorage.getItem('etsapp-copie'))?.u;
      return u && u.id === JSON.parse(localStorage.getItem('etsc-session'))?.user?.id ? u : null;
    } catch (e) { return null; }
  }
  async function chargerMoi() {
    let fiche;
    try {
      if (!navigator.onLine) throw new Error('Pas de connexion. Réessayez quand le réseau revient.');
      const { session } = verifier(await sb.auth.getSession());
      if (!session) return (moi = null);
      [fiche] = verifier(await sb.rpc('moi'));
    } catch (e) {
      // Sans réseau au démarrage : le collaborateur déjà connecté sur ce téléphone retrouve sa dernière copie.
      const copie = /^Pas de connexion/.test(e.message) && collaborateurConnu();
      if (!copie) throw e;
      return (moi = copie);
    }
    if (!fiche) {
      await sb.auth.signOut({ scope: 'local' });
      moi = null;
      throw new Error('Ce compte n’est pas actif. Contactez ETS Entretien.');
    }
    return (moi = fiche);
  }

  const PLANNING = ['personne_id', 'date', 'heure', 'duree', 'type', 'titre', 'client', 'client_id'];
  const SAISIE = ['c', 'n', 'av', 'ap', 'done', 'run', 'sec', 'at'];
  const FICHE = ['nom', 'zone', 'statut', 'telephone', 'adresse', 'prochaine'];
  const garder = (objet, champs) => Object.fromEntries(champs.filter(k => k in objet).map(k => [k, objet[k]]));

  window.ETS_SB = sb;
  window.ETS = {
    demarrer: chargerMoi,
    async connexion(email, password) {
      verifier(await sb.auth.signInWithPassword({ email: email.trim(), password }));
      return chargerMoi();
    },
    async deconnexion() { moi = null; await sb.auth.signOut({ scope: 'local' }); },
    /* Inscription : le serveur en fait toujours un compte client. Sans session, l'e-mail reste à confirmer. */
    async inscription({ nom, email, motDePasse }) {
      const d = verifier(await sb.auth.signUp({ email: email.trim(), password: motDePasse, options: { data: { nom }, emailRedirectTo: location.origin + location.pathname } }));
      return d.session ? chargerMoi() : null;
    },
    async oubli(email) { verifier(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname })); },
    surRecuperation(fn) { sb.auth.onAuthStateChange(e => { if (e === 'PASSWORD_RECOVERY') fn(); }); },

    async passages() {
      return verifier(await sb.from('passages').select('*').order('date').order('heure'))
        .map(p => ({ ...p, heure: p.heure.slice(0, 5) }));
    },
    async enregistrer(id, saisie) {
      const lignes = verifier(await sb.from('passages').update(garder(saisie, SAISIE)).eq('id', id).select('id'));
      if (!lignes.length) throw new Error('Ce passage n’est plus dans votre planning.');
    },
    async creerPassage(p) { return verifier(await sb.from('passages').insert(garder(p, PLANNING)).select('id').single()).id; },
    async modifierPassage(id, p) {
      const lignes = verifier(await sb.from('passages').update(garder(p, PLANNING)).eq('id', id).select('id'));
      if (!lignes.length) throw new Error('Vous ne pouvez pas modifier ce passage.');
    },
    async creerClient(c) { return verifier(await sb.from('clients').insert(garder(c, FICHE)).select('id').single()).id; },
    async modifierClient(id, c) {
      const lignes = verifier(await sb.from('clients').update(garder(c, FICHE)).eq('id', id).select('id'));
      if (!lignes.length) throw new Error('Vous ne pouvez pas modifier cette fiche.');
    },
    // Tables de gestion. Renvoie null tant qu'elles n'ont pas été ajoutées au serveur.
    async lignes(table) {
      const r = await sb.from(table).select('*').limit(1000);
      if (r.error && ['PGRST205', '42P01'].includes(r.error.code)) return null;
      return verifier(r);
    },
    async ajouterLigne(table, valeurs) { verifier(await sb.from(table).insert(valeurs).select('id').single()); },
    async modifierLigne(table, id, valeurs) {
      const lignes = verifier(await sb.from(table).update(valeurs).eq('id', id).select('id'));
      if (!lignes.length) throw new Error('Vous ne pouvez pas modifier cette ligne.');
    },
    async supprimerLigne(table, id) {
      const lignes = verifier(await sb.from(table).delete().eq('id', id).select('id'));
      if (!lignes.length) throw new Error('Vous ne pouvez pas supprimer cette ligne.');
    },
    async supprimerPassage(id) { verifier(await sb.from('passages').delete().eq('id', id)); },

    async envoyerPhoto(idPassage, blob, nom = crypto.randomUUID()) {
      const ref = `${idPassage}/${nom}.jpg`;
      const r = await sb.storage.from('photos').upload(ref, blob, { contentType: 'image/jpeg' });
      // 409 : déjà reçue lors d'un essai dont la réponse s'est perdue.
      if (![r.error?.statusCode, r.error?.status].map(String).includes('409')) verifier(r);
      return ref;
    },
    async adressesPhotos(refs) {
      if (!refs.length) return {};
      const liens = verifier(await sb.storage.from('photos').createSignedUrls(refs, 3600));
      return Object.fromEntries(liens.filter(l => l.signedUrl).map(l => [l.path, l.signedUrl]));
    },

    async annonces() {
      const [annonces, lues] = await Promise.all([
        sb.from('annonces').select('id, titre, texte, cree_le').order('cree_le', { ascending: false }).limit(100),
        sb.from('annonce_lectures').select('annonce_id').eq('personne_id', moi.id),
      ]).then(r => r.map(verifier));
      const vues = new Set(lues.map(l => l.annonce_id));
      return annonces.map(a => ({ ...a, lu: vues.has(a.id) }));
    },
    async lire(id) {
      const r = await sb.from('annonce_lectures').insert({ annonce_id: id, personne_id: moi.id });
      if (r.error?.code !== '23505') verifier(r); // 23505 : déjà lue
    },
    async publier(titre, texte, destinataires = null) {
      return verifier(await sb.rpc('publier_annonce', { titre, texte, destinataires }));
    },
    async retirerAnnonce(id) { verifier(await sb.from('annonces').delete().eq('id', id)); },

    async clients() { return verifier(await sb.from('clients').select('*').order('nom')); },
    async personnes() { return verifier(await sb.from('personnes').select('id, nom, actif').order('nom')); },
    async activer(id, actif) {
      const lignes = verifier(await sb.from('personnes').update({ actif }).eq('id', id).select('id'));
      if (!lignes.length) throw new Error('Vous ne pouvez pas modifier ce compte.');
    },
    async creerPersonne({ nom, email, statut }) {
      const { data, error } = await sb.functions.invoke('creer-personne', { body: { nom, email: email.trim(), statut } });
      if (!error) return data;
      const corps = await error.context?.json?.().catch(() => null);
      throw new Error(corps?.erreur || 'Le compte n’a pas été créé. Réessayez.', { cause: error });
    },

    async statuts() { return verifier(await sb.rpc('statuts_attribuables')); },
    async equipe() { return verifier(await sb.rpc('equipe')); },
    async attribuer(id, code) { verifier(await sb.rpc('attribuer_statut', { personne: id, nouveau: code })); },
    async journal() {
      return verifier(await sb.rpc('journal_statuts'))
        .map(j => ({ ...j, le: new Date(j.le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) }));
    },

    async mesPassages() {
      return verifier(await sb.rpc('mes_passages')).map(p => ({ ...p, heure: p.heure.slice(0, 5) }));
    },
    async coupons() { return verifier(await sb.from('coupons').select('*').order('expire_le')); },
    async creerCoupon({ personne_id, titre, detail = '', code = '', expire_le = null }) {
      return verifier(await sb.from('coupons').insert({ personne_id, titre, detail, code, expire_le }).select('id').single()).id;
    },

    async changerMotDePasse(password) { verifier(await sb.auth.updateUser({ password })); },
    async supprimerCompte() {
      verifier(await sb.rpc('supprimer_mon_compte'));
      moi = null;
      await sb.auth.signOut({ scope: 'local' });
    },

    surChangement(fn) {
      let attente;
      const prevenir = () => { clearTimeout(attente); attente = setTimeout(fn, 150); };
      // La liaison suit le compte connecté : elle est refaite à chaque connexion.
      let canal, compte;
      const { data: { subscription } } = sb.auth.onAuthStateChange((_, session) => {
        const id = session?.user.id;
        if (id === compte) return;
        compte = id;
        if (canal) sb.removeChannel(canal);
        canal = id && sb.channel('changements')
          .on('postgres_changes', { event: '*', schema: 'public' }, prevenir)
          // Relire quand l'écoute devient active (aussi après une coupure) : un changement a pu passer avant.
          .on('system', {}, m => { if (m.status === 'ok') prevenir(); })
          .subscribe();
      });
      // Au retour dans l'application, on relit : le téléphone a pu couper la liaison.
      const retour = () => { if (document.visibilityState === 'visible') prevenir(); };
      document.addEventListener('visibilitychange', retour);
      window.addEventListener('online', prevenir);
      return () => {
        clearTimeout(attente);
        document.removeEventListener('visibilitychange', retour);
        window.removeEventListener('online', prevenir);
        subscription.unsubscribe();
        if (canal) sb.removeChannel(canal);
      };
    },
  };
})();

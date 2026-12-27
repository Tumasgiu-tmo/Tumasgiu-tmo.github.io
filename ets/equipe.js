/* Espace collaborateur. Ce qui s'affiche suit les droits envoyés par le serveur, qui les vérifie de son côté. */
window.ETSEquipe = A => {
  'use strict';
  const { esc: h, iso, jour, ic, tete } = A;
  const CONTROLES = ['Protections portées', 'Zone dégagée, voisins protégés', 'Travail réalisé', 'Déchets évacués', 'Contrôle final avec le client'];
  const CACHE = 'etsapp-copie', FILE = window.ETSAttente, PAUSE = 5 * 60000;
  let moi = null, demo = false, cache = null, tables = {}, demandes = null, avis = null, coords = null, horsLigne = false;
  let jourChoisi = iso(new Date()), semaine = 0, filtrePassages = 'avenir', recherche = '', segment = {}, chrono = null;
  /* La file du compte ouvert. Un envoi en cours garde la sienne : il ne touche jamais celle d'un autre compte. */
  const nouvelleFile = u => ({ u, saisies: {}, photos: [], envois: {}, pauses: {}, refus: '' });
  let file = nouvelleFile(null);

  const ETS = () => A.api();
  const droit = d => !!moi && (moi.droits || []).indexOf(d) >= 0;
  const auj = () => iso(new Date());
  function dans(n) { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }
  const euros = v => (+v || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: (+v || 0) % 1 ? 2 : 0 });
  const num = v => (+v || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const date = v => v ? jour(v, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const court = v => v ? jour(v, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  const ttc = d => (+d.montant_ht || 0) * (1 + (+d.tva || 0) / 100);
  const gens = () => { const m = {}; cache.personnes.concat(cache.equipe).forEach(p => { m[p.id] = Object.assign({}, m[p.id], p); }); return Object.values(m); };
  const nomDe = id => gens().find(p => p.id === id)?.nom || (id === moi?.id ? moi.nom : id ? 'Autre personne' : 'Non attribué');
  const intervenants = () => gens().filter(p => p.actif !== false && p.code !== 'client' && p.code !== 'invite');
  const comptesClients = () => gens().filter(p => !p.code || p.code === 'client');
  const staff = () => droit('passages.tous') || droit('passages.saisir') || droit('planifier');
  const svc = t => /terrasse/i.test(t) ? ' terrasse' : /all[ée]e/i.test(t) ? ' allee' : /jardin/i.test(t) ? ' jardin' : '';

  var T = {
    coupons: { un: 'coupon', droit: 'coupons', champs: [['titre', 'Titre', 'texte', null, 1], ['personne_id', 'Compte client', 'compte', null, 1], ['code', 'Code promo', 'texte'], ['service', 'Prestation', 'choix', ['', 'Jardin', 'Terrasse', 'Allée']], ['expire_le', 'Valable jusqu’au', 'date'], ['detail', 'Détail', 'long', null, 1]], colonnes: ['titre', 'personne_id', 'code', 'service', 'expire_le'] },
    devis: { un: 'devis', droit: 'devis', champs: [['numero', 'Numéro', 'texte'], ['client', 'Client', 'client'], ['objet', 'Objet', 'texte', null, 1], ['montant_ht', 'Montant HT (€)', 'montant'], ['tva', 'TVA (%)', 'nombre'], ['etat', 'État', 'choix', ['Brouillon', 'Envoyé', 'Signé', 'Refusé']], ['envoye_le', 'Envoyé le', 'date'], ['notes', 'Notes', 'long', null, 1]], colonnes: ['numero', 'client', 'objet', 'montant_ht', 'etat', 'envoye_le'] },
    contrats: { un: 'contrat', droit: 'devis', champs: [['client', 'Client', 'client'], ['formule', 'Formule', 'texte'], ['debut', 'Début', 'date'], ['fin', 'Fin', 'date'], ['periodicite', 'Fréquence', 'texte'], ['montant_ht', 'Montant HT (€)', 'montant'], ['etat', 'État', 'choix', ['Actif', 'Suspendu', 'Terminé']]], colonnes: ['client', 'formule', 'debut', 'fin', 'periodicite', 'montant_ht', 'etat'] },
    materiel: { un: 'matériel', droit: 'parc', champs: [['nom', 'Nom', 'texte', null, 1], ['categorie', 'Catégorie', 'texte'], ['serie', 'Numéro de série', 'texte'], ['etat', 'État', 'choix', ['Disponible', 'Affecté', 'Entretien', 'Panne']], ['affecte', 'Affecté à', 'texte'], ['prochain_entretien', 'Prochain entretien', 'date']], colonnes: ['nom', 'categorie', 'etat', 'affecte', 'prochain_entretien'] },
    vehicules: { un: 'véhicule', droit: 'parc', champs: [['nom', 'Nom', 'texte', null, 1], ['immatriculation', 'Immatriculation', 'texte'], ['km', 'Kilométrage', 'nombre'], ['controle', 'Contrôle technique', 'date'], ['assurance', 'Fin d’assurance', 'date'], ['revision', 'Prochaine révision', 'date']], colonnes: ['nom', 'immatriculation', 'km', 'controle', 'assurance', 'revision'] },
    maintenances: { un: 'maintenance', droit: 'parc', champs: [['cible', 'Matériel ou véhicule', 'texte', null, 1], ['nature', 'Nature', 'choix', ['Entretien', 'Panne', 'Contrôle']], ['date', 'Date', 'date'], ['prestataire', 'Prestataire', 'texte'], ['cout', 'Coût (€)', 'montant'], ['etat', 'État', 'choix', ['À faire', 'Fait']], ['notes', 'Notes', 'long', null, 1]], colonnes: ['date', 'cible', 'nature', 'prestataire', 'cout', 'etat'] },
    articles: { un: 'article', droit: 'parc', champs: [['nom', 'Nom', 'texte', null, 1], ['categorie', 'Catégorie', 'texte'], ['unite', 'Unité', 'texte'], ['quantite', 'Quantité', 'nombre'], ['seuil', 'Seuil d’alerte', 'nombre'], ['fournisseur', 'Fournisseur', 'texte', null, 1]], colonnes: ['nom', 'categorie', 'quantite', 'unite', 'seuil', 'fournisseur'] },
    factures: { un: 'facture', droit: 'finance', champs: [['numero', 'Numéro du logiciel de facturation', 'texte'], ['client', 'Client', 'client'], ['date', 'Date', 'date'], ['echeance', 'Échéance', 'date'], ['montant_ht', 'Montant HT (€)', 'montant'], ['tva', 'TVA (€)', 'montant'], ['etat', 'État', 'choix', ['Émise', 'Payée', 'Annulée']]], colonnes: ['numero', 'client', 'date', 'echeance', 'montant_ht', 'tva', 'etat'] },
    depenses: { un: 'dépense', droit: 'finance', champs: [['date', 'Date', 'date'], ['categorie', 'Catégorie', 'texte'], ['fournisseur', 'Fournisseur', 'texte'], ['montant_ht', 'Montant HT (€)', 'montant'], ['tva', 'TVA (€)', 'montant']], colonnes: ['date', 'categorie', 'fournisseur', 'montant_ht', 'tva'] },
    documents: { un: 'document', droit: 'documents', champs: [['titre', 'Titre', 'texte', null, 1], ['categorie', 'Catégorie', 'texte'], ['maj', 'Mis à jour le', 'date'], ['lien', 'Lien (https://…)', 'lien', null, 1], ['reserve', 'Réservé à la direction', 'oui']], colonnes: ['titre', 'categorie', 'maj', 'lien', 'reserve'] }
  };
  const PLURIEL = { coupons: 'Coupons', devis: 'Devis', contrats: 'Contrats', materiel: 'Parc matériel', vehicules: 'Véhicules', maintenances: 'Maintenance', articles: 'Stocks', factures: 'Factures', depenses: 'Dépenses', documents: 'Documents' };
  const peutLire = t => T[t].droit === 'documents' ? droit('equipe') : droit(T[t].droit === 'coupons' ? 'coupons.gerer' : T[t].droit + '.lire');
  const direction = () => moi?.espace === 'direction';
  const voitTable = t => tables[t] == null ? direction() : peutLire(t);
  const peutEcrire = t => droit(T[t].droit === 'coupons' ? 'coupons.gerer' : T[t].droit + '.gerer');

  function alertes() {
    var a = [], t = auj(), ajoute = function (regle, texte, aller) { a.push({ regle: regle, texte: texte, aller: aller }); };
    cache.passages.forEach(function (p) { if (!p.done && p.date < t) ajoute('Passages non terminés', date(p.date) + ' · ' + p.titre + ' (' + p.client + ')', 'passage/' + p.id); });
    (tables.devis || []).forEach(function (d) { if (d.etat === 'Envoyé' && d.envoye_le && d.envoye_le <= dans(-7)) ajoute('Devis à relancer', d.client + ' · ' + d.objet + ', envoyé le ' + date(d.envoye_le), 'devis'); });
    (tables.contrats || []).forEach(function (c) { if (c.etat === 'Actif' && c.fin && c.fin <= dans(60)) ajoute('Contrats à renouveler', c.client + ' · ' + c.formule + ', fin le ' + date(c.fin), 'devis'); });
    (tables.vehicules || []).forEach(function (v) { [['controle', 'contrôle technique'], ['assurance', 'assurance'], ['revision', 'révision']].forEach(function (x) { if (v[x[0]] && v[x[0]] <= dans(30)) ajoute('Échéances des véhicules', v.nom + ' · ' + x[1] + ' le ' + date(v[x[0]]), 'liste/vehicules'); }); });
    (tables.materiel || []).forEach(function (m) { if (m.etat === 'Panne') ajoute('Matériel en panne', m.nom, 'liste/materiel'); else if (m.prochain_entretien && m.prochain_entretien <= dans(14)) ajoute('Entretiens à prévoir', m.nom + ', le ' + date(m.prochain_entretien), 'liste/materiel'); });
    (tables.maintenances || []).forEach(function (m) { if (m.etat === 'À faire' && m.date <= t) ajoute('Maintenances en retard', m.cible + ', prévue le ' + date(m.date), 'liste/maintenances'); });
    (tables.articles || []).forEach(function (s) { if (+s.seuil > 0 && +s.quantite <= +s.seuil) ajoute('Stock bas', s.nom + ' : ' + num(s.quantite) + ' ' + s.unite, 'liste/articles'); });
    (tables.factures || []).forEach(function (f) { if (f.etat === 'Émise' && f.echeance && f.echeance < t) ajoute('Factures échues', f.numero + ' · ' + f.client + ', échéance le ' + date(f.echeance), 'finance'); });
    (demandes || []).forEach(function (d) { if (d.etat !== 'Traitée') ajoute('Demandes des clients', nomDe(d.client_id) + ' · ' + d.sujet, 'demandes'); });
    return a;
  }
  var REGLES = ['Demandes des clients', 'Passages non terminés', 'Devis à relancer', 'Contrats à renouveler', 'Échéances des véhicules', 'Matériel en panne', 'Entretiens à prévoir', 'Maintenances en retard', 'Stock bas', 'Factures échues'];

  /* ------------------------------------------------ données */
  const lu = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const coupure = e => !navigator.onLine || /^Pas de connexion/.test(e?.message || '');
  async function lireTout() {
    const vide = async () => [];
    const [passages, personnes, equipe, clients, annonces] = await Promise.all([
      staff() ? ETS().passages() : vide(), droit('personnes.lire') ? ETS().personnes() : vide(),
      droit('statuts.attribuer') || droit('journal.lire') ? ETS().equipe() : vide(), droit('clients.lire') ? ETS().clients() : vide(), ETS().annonces()]);
    const noms = Object.keys(T);
    const lignes = await Promise.all(noms.map(n => peutLire(n) || direction() ? ETS().lignes(n) : null));
    const t = {}; noms.forEach((n, i) => { t[n] = lignes[i]; });
    const d = droit('clients.lire') ? await ETS().lignes('demandes') : null;
    const [av, co] = await Promise.all([ETS().lignes('avis'), ETS().lignes('coordonnees')]);
    return { cache: { passages, personnes, equipe, clients, annonces }, tables: t, demandes: d, avis: av, coords: co };
  }
  function poser(d) {
    ({ cache, tables, demandes, avis, coords } = d);
    cache.passages.sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
    cache.passages.forEach(p => Object.assign(p, file.saisies[p.id]));
    if (tables.coupons) tables.coupons = tables.coupons.map(lireCoupon);
  }
  async function charger() {
    try {
      if (!demo && !navigator.onLine) throw new Error('Pas de connexion.');
      const d = await lireTout(); horsLigne = false; poser(d);
      if (!demo) garder(CACHE, { u: moi, d });
    } catch (e) {
      const copie = !demo && lu(CACHE);
      if (!coupure(e) || copie?.u?.id !== moi.id) throw e;
      horsLigne = true; poser(copie.d);
    }
  }
  /* Reprise des anciennes versions : leurs saisies en attente sont gardées, l'ancienne copie des données est effacée. */
  FILE.reprendre();
  try { localStorage.removeItem('etsc-cache'); } catch (e) {}

  /* Saisie de terrain : gardée sur le téléphone tant que le serveur ne l'a pas reçue. */
  function retenir(p, v) {
    v.at = Date.now(); Object.assign(p, v); file.saisies[p.id] = Object.assign({}, file.saisies[p.id], v); delete file.pauses[p.id];
    if (!demo && !FILE.noter(file.u, p.id, file.saisies[p.id])) A.dire('Téléphone plein : la saisie n’est pas gardée. Libère de la place avant de fermer l’application.');
  }
  function saisir(p, v) { retenir(p, v); return envoyerSaisie(p.id); }
  /* Un refus du serveur n'est pas retenté toutes les 20 s, mais après une pause, une nouvelle saisie ou une ouverture. */
  function echec(f, cle, e) {
    f.refus = coupure(e) ? '' : e.message;
    if (f.refus) f.pauses[cle] = Date.now() + PAUSE;
  }
  async function envoyerSaisie(id) {
    const f = file;
    if (f.envois[id]) return f.envois[id];
    if (!f.saisies[id]) return;
    const v = f.saisies[id];
    const parti = await (f.envois[id] = (async () => {
      try {
        if (!demo && !navigator.onLine) throw new Error('Pas de connexion.');
        await ETS().enregistrer(id, v);
        if (f.saisies[id] === v) { delete f.saisies[id]; if (!demo) FILE.noter(f.u, id, null); }
        return true;
      } catch (e) { echec(f, id, e); if (f === file) A.dire(coupure(e) ? 'Pas de réseau. La saisie est gardée et partira toute seule.' : e.message); return false; }
    })());
    delete f.envois[id];
    if (f === file && f.saisies[id] && f.saisies[id] !== v) return envoyerSaisie(id);
    return parti;
  }

  /* Photo de terrain : gardée sur le téléphone d'abord, envoyée ensuite, retirée une fois rattachée au passage. */
  async function ajouterPhoto(p, k, fichier) {
    const f = file, photo = { id: crypto.randomUUID(), u: f.u, passage: p.id, k, at: Date.now() };
    try {
      const blob = await reduire(fichier);
      photo.octets = await blob.arrayBuffer();
      if (!demo) await FILE.garderPhoto(photo);
    } catch (e) {
      if (!photo.octets) return A.dire('Cette photo n’a pas pu être lue. Reprends-la.');
      A.dire('Téléphone plein : garde l’application ouverte jusqu’à l’envoi de la photo.');
    }
    f.photos.push(photo); if (f !== file) return;
    montrer(); await envoyerPhotos();
    if (f === file) A.dire(!f.photos.includes(photo) ? 'Photo ajoutée.' : f.refus || 'Pas de réseau. La photo est gardée et partira toute seule.');
  }
  const image = f => new Blob([f.octets], { type: 'image/jpeg' });
  const adresse = f => f.adresse = f.adresse || URL.createObjectURL(image(f));
  function envoyerPhotos() {
    const f = file;
    return f.enCours = f.enCours || (async () => {
      for (const photo of f.photos.slice()) {
        if (f !== file || (!demo && !navigator.onLine)) break;
        if (Date.now() < (f.pauses[photo.id] || 0)) continue;
        try {
          const ref = await ETS().envoyerPhoto(photo.passage, image(photo), photo.id);
          if (f !== file) break;
          const p = cache?.passages.find(x => x.id === photo.passage);
          if (!p) throw new Error('Ce passage n’est plus dans votre planning.');
          if (!(p[photo.k] || []).includes(ref)) retenir(p, { [photo.k]: (p[photo.k] || []).concat(ref) });
          f.photos.splice(f.photos.indexOf(photo), 1);
          if (!demo) await FILE.retirerPhoto(photo.id).catch(() => {});
          envoyerSaisie(p.id); montrer();
        } catch (e) { echec(f, photo.id, e); if (coupure(e)) break; }
      }
    })().finally(() => { f.enCours = null; });
  }
  /* Redessine le passage affiché, sans couper une saisie en cours. */
  const enSaisie = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'file';
  const montrer = () => { if (cache && A.ici() === 'passage' && !enSaisie()) A.rendre(); };

  const relancer = () => {
    Object.keys(file.saisies).filter(id => !(Date.now() < file.pauses[id])).forEach(envoyerSaisie);
    if (file.photos.length) envoyerPhotos();
  };
  setInterval(() => { if (moi && !demo && navigator.onLine) relancer(); }, 20000);
  addEventListener('online', () => { if (moi && !demo) { file.pauses = {}; relancer(); if (!enSaisie()) A.faire(async () => {}); } });

  /* Avant une déconnexion : dernier essai d'envoi, puis ce qui reste. Huit secondes au plus, le réseau de chantier peut traîner. */
  async function resteAEnvoyer() {
    const f = file; f.pauses = {};
    const compte = () => ({ saisies: Object.keys(f.saisies).length, photos: f.photos.length });
    const reste = () => compte().saisies + compte().photos;
    if (reste() && navigator.onLine) {
      const tout = (async () => { await envoyerPhotos(); await Promise.all(Object.keys(f.saisies).map(envoyerSaisie)); })();
      await Promise.race([tout, new Promise(ok => setTimeout(ok, 8000))]);
    }
    if (!reste()) return null;
    const noms = [...new Set(Object.keys(f.saisies).concat(f.photos.map(x => x.passage)))].map(id => {
      const p = cache?.passages.find(x => x.id === id);
      return p ? `${p.client}, ${court(p.date)}` : 'Passage retiré du planning';
    });
    return { ...compte(), noms, raison: navigator.onLine ? f.refus || 'Le serveur ne répond pas.' : 'Pas de réseau pour le moment.' };
  }

  /* ------------------------------------------------ briques */
  const ligne = (titre, sous, fin = '', aller = '', cls = '', icone = '') => `<${aller ? `button data-aller="${h(aller)}"` : 'div'} class="l ${cls}">${icone ? `<span class="ico">${ic(icone)}</span>` : ''}<span class="m"><b>${h(titre)}</b><span>${h(sous)}</span></span>${fin ? `<span class="f">${fin}</span>` : aller ? '<span class="ch">›</span>' : ''}</${aller ? 'button' : 'div'}>`;
  const bloc = (contenu, titre = '', em = '') => `<section class="g n">${titre ? `<h3>${h(titre)}<em>${em}</em></h3>` : ''}${contenu}</section>`;
  const vide = t => `<section class="g"><p class="mute">${h(t)}</p></section>`;
  const pastille = (t, c = '') => `<span class="p ${c}">${h(t)}</span>`;
  const kpi = (a, b, aller) => `<button class="g k" data-aller="${aller}"><span>${h(a)}</span><b>${h(b)}</b></button>`;
  const seg = (nom, choix, actif) => `<div class="seg g" role="tablist">${choix.map(c => `<button role="tab" data-a="seg" data-v="${nom}|${c[0]}" aria-selected="${c[0] === actif}" class="${c[0] === actif ? 'on' : ''}">${h(c[1])}</button>`).join('')}</div>`;
  const plus = (a, v, libelle) => `<button class="cta" data-a="${a}" data-v="${v || ''}">${ic('plus')}${h(libelle)}</button>`;
  const passageLigne = p => ligne(p.client, `${p.heure} · ${p.titre} · ${nomDe(p.personne_id)}`, p.done ? pastille('Terminé', 'ok') : p.run ? pastille('En cours', 'att') : '', 'passage/' + p.id, 'sv' + svc(p.type));

  /* ------------------------------------------------ formulaires */
  const champ = (n, t, v, attr = '') => `<label><span>${h(t)}</span><input class="champ" name="${n}" value="${h(v ?? '')}" ${attr}></label>`;
  const zone = (n, t, v) => `<label><span>${h(t)}</span><textarea class="champ" name="${n}" rows="3" maxlength="2000">${h(v ?? '')}</textarea></label>`;
  const choix = (n, t, options, v) => `<label><span>${h(t)}</span><select class="champ" name="${n}">${options.map(o => `<option value="${h(o[0])}"${o[0] === (v ?? '') ? ' selected' : ''}>${h(o[1])}</option>`).join('')}</select></label>`;
  const formulaire = (titre, corps, libelle, valider, bas = '') => A.feuille(`<h2>${h(titre)}</h2><form class="pile">${corps}<button class="cta">${h(libelle)}</button></form>${bas}`, valider);
  const listeClients = () => `<datalist id="d-clients">${cache.clients.map(c => `<option value="${h(c.nom)}">`).join('')}</datalist>`;
  const envoyer = (promesse, dit) => A.faire(() => promesse, dit);

  function fichePassage(p, pre) {
    p = p || Object.assign({ date: jourChoisi, heure: '08:00', duree: '2 h', type: 'Jardin' }, pre);
    const qui = intervenants().length ? intervenants() : [{ id: moi.id, nom: moi.nom }];
    const comptes = comptesClients();
    formulaire(p.id ? 'Modifier le passage' : 'Nouveau passage',
      choix('personne_id', 'Qui intervient', qui.map(x => [x.id, x.nom || 'Sans nom']), p.personne_id) + champ('date', 'Jour', p.date, 'type="date" required') + champ('heure', 'Heure', p.heure, 'type="time" required') +
      champ('duree', 'Durée prévue', p.duree) + choix('type', 'Prestation', [['Jardin', 'Jardin'], ['Terrasse', 'Terrasse'], ['Allée', 'Allée']], p.type) + champ('titre', 'Titre', p.titre, 'required maxlength="200"') +
      champ('client', 'Client', p.client, 'required list="d-clients"') + listeClients() + (comptes.length ? choix('client_id', 'Compte client qui suit ce passage', [['', 'Aucun'], ...comptes.map(x => [x.id, x.nom || 'Sans nom'])], p.client_id) : ''),
      p.id ? 'Enregistrer' : 'Planifier', v => { if ('client_id' in v) v.client_id = v.client_id || null; envoyer(p.id ? ETS().modifierPassage(p.id, v) : ETS().creerPassage(v), p.id ? 'Passage modifié.' : 'Passage planifié.'); });
  }
  function ficheClient(c) {
    c = c || { statut: 'Prospect' };
    formulaire(c.id ? 'Modifier la fiche' : 'Nouveau client', champ('nom', 'Nom', c.nom, 'required maxlength="120"') + champ('telephone', 'Téléphone', c.telephone, 'type="tel"') + champ('zone', 'Secteur', c.zone) +
      champ('adresse', 'Adresse', c.adresse) + choix('statut', 'Statut', [['Prospect', 'Prospect'], ['Actif', 'Actif'], ['Ancien', 'Ancien']], c.statut) + champ('prochaine', 'Prochaine action', c.prochaine),
      'Enregistrer', v => envoyer(c.id ? ETS().modifierClient(c.id, v) : ETS().creerClient(v), 'Fiche enregistrée.'));
  }
  /* La table des coupons n'a pas de colonne pour la prestation : elle est écrite en tête du détail. */
  function lireCoupon(c) {
    const m = /^Valable pour : (Jardin|Terrasse|Allée|Toutes prestations)\. ?/.exec(c.detail || '');
    return Object.assign({}, c, { service: m && m[1] !== 'Toutes prestations' ? m[1] : '', detail: m ? c.detail.slice(m[0].length) : c.detail });
  }
  function ficheTable(t, l) {
    const d = T[t], lie = avis !== null && ['devis', 'contrats', 'factures', 'documents'].includes(t);
    const corps = (lie ? choix('client_id', 'Compte client qui le voit', [['', 'Aucun'], ...comptesClients().map(x => [x.id, x.nom || 'Sans nom'])], l?.client_id) : '') + d.champs.map(c => {
      const n = c[0], g = c[2]; let v = l ? l[n] : undefined;
      if (g === 'choix') return choix(n, c[1], c[3].map(x => [x, x || 'Toutes les prestations']), v ?? c[3][0]);
      if (g === 'compte') return choix(n, c[1], comptesClients().map(x => [x.id, x.nom || 'Sans nom']), v);
      if (g === 'oui') return choix(n, c[1], [['', 'Non'], ['1', 'Oui']], v ? '1' : '');
      if (g === 'client') return champ(n, c[1], v, 'required list="d-clients"');
      if (g === 'long') return zone(n, c[1], v);
      const requis = ['nom', 'titre', 'objet', 'formule', 'cible', 'date'].includes(n) || (n === 'numero' && t === 'factures');
      const attr = g === 'date' ? 'type="date"' : g === 'montant' || g === 'nombre' ? `type="number" inputmode="decimal" step="${n === 'km' ? 1 : 0.01}" min="0"` : g === 'lien' ? 'type="url" pattern="https://.*"' : 'maxlength="200"';
      if (v == null) v = n === 'date' || n === 'maj' ? auj() : n === 'tva' && t === 'devis' ? '20' : g === 'montant' || g === 'nombre' ? '0' : '';
      return champ(n, c[1], v, attr + (requis ? ' required' : ''));
    }).join('') + listeClients();
    const x = formulaire((l ? 'Modifier : ' : 'Ajouter : ') + d.un, corps, 'Enregistrer', v => {
      d.champs.forEach(c => {
        const n = c[0];
        if (c[2] === 'date') v[n] = v[n] || (n === 'date' || n === 'maj' ? auj() : null);
        else if (c[2] === 'montant' || c[2] === 'nombre') v[n] = +v[n] || 0;
        else if (c[2] === 'oui') v[n] = !!v[n];
      });
      if (lie) v.client_id = v.client_id || null;
      if (t === 'coupons') { v.detail = `Valable pour : ${v.service || 'Toutes prestations'}. ${v.detail}`; delete v.service; }
      envoyer(l ? ETS().modifierLigne(t, l.id, v) : ETS().ajouterLigne(t, v), 'Enregistré.');
    }, l ? '<button type="button" class="lien rouge" data-suppr>Supprimer</button>' : '');
    x.el.querySelector('[data-suppr]')?.addEventListener('click', () => { x.fermer(); setTimeout(() => A.confirmer('Supprimer définitivement cette ligne ?', 'Supprimer', () => envoyer(ETS().supprimerLigne(t, l.id), 'Supprimé.')), 80); });
  }

  /* Ce qu'une ligne d'une table montre sur téléphone : titre, détail, et à droite le chiffre ou l'état. */
  const bonEtat = e => ['Disponible', 'Signé', 'Actif', 'Payée', 'Fait'].includes(e) ? 'ok' : ['Panne', 'Refusé'].includes(e) ? 'al' : 'att';
  const RESUME = {
    devis: d => [d.client, `${d.numero ? d.numero + ' · ' : ''}${d.objet}`, `${h(euros(ttc(d)))}<br>${pastille(d.etat, bonEtat(d.etat))}`],
    contrats: c => [c.client, c.formule + (c.fin ? ' · fin le ' + date(c.fin) : ''), pastille(c.etat, bonEtat(c.etat))],
    coupons: c => [c.titre, `${nomDe(c.personne_id)}${c.code ? ' · ' + c.code : ''}`, pastille(c.service || 'Toutes')],
    materiel: m => [m.nom, m.affecte || m.categorie, pastille(m.etat, bonEtat(m.etat))],
    vehicules: v => [v.nom, `${v.immatriculation} · ${num(v.km)} km`, v.controle && v.controle <= dans(30) ? pastille('Contrôle ' + court(v.controle), 'al') : ''],
    maintenances: m => [m.cible, `${m.nature} · ${court(m.date)}`, pastille(m.etat, bonEtat(m.etat))],
    articles: s => [s.nom, `Reste ${num(s.quantite)} ${s.unite} · seuil ${num(s.seuil)}`, +s.seuil > 0 && +s.quantite <= +s.seuil ? pastille('Commander', 'al') : pastille('Correct', 'ok')],
    factures: f => [f.client, `${f.numero} · ${date(f.date)}`, `${h(euros(+f.montant_ht + +f.tva))}<br>${pastille(f.etat, bonEtat(f.etat))}`],
    depenses: d => [d.fournisseur || d.categorie, `${d.categorie} · ${date(d.date)}`, h(euros(+d.montant_ht + +d.tva))],
    documents: d => [d.titre, `${d.categorie} · ${date(d.maj)}`, /^https:\/\//.test(d.lien) ? `<a class="lien" href="${h(d.lien)}" target="_blank" rel="noopener noreferrer">Ouvrir</a>` : '']
  };
  function contenuTable(t) {
    if (tables[t] == null) return vide('Cet écran sera actif quand les tables auront été ajoutées au serveur.');
    const q = recherche.toLowerCase();
    const l = tables[t].filter(x => !q || T[t].champs.some(c => String(x[c[0]] ?? '').toLowerCase().includes(q)));
    l.sort((a, b) => t === 'factures' || t === 'depenses' || t === 'maintenances' ? String(b.date).localeCompare(String(a.date)) : String(a.nom || a.client || a.titre || '').localeCompare(String(b.nom || b.client || b.titre || ''), 'fr'));
    const ecrit = peutEcrire(t);
    return (tables[t].length > 5 ? `<input class="champ g" id="q" placeholder="Rechercher" value="${h(recherche)}" aria-label="Rechercher">` : '') +
      (l.length ? bloc(l.map(x => { const [a, b, c] = RESUME[t](x); return `<div class="l${x.service ? ' sv' + svc(x.service) : ''}"${ecrit ? ` data-a="ligne" data-v="${t}|${h(x.id)}" role="button" tabindex="0"` : ''}><span class="m"><b>${h(a)}</b><span>${h(b)}</span></span><span class="f">${c}</span></div>`; }).join('')) : vide('Rien pour le moment.')) +
      (ecrit ? plus('nouveau', t, 'Ajouter : ' + T[t].un) : '');
  }

  /* Ce que le mode télé montre : les mêmes droits que les écrans du téléphone. */
  function resumeTele() {
    const t = auj(), fin = dans(6);
    return {
      prenom: String(moi.nom).split(' ')[0], horsLigne, euros,
      passages: staff() ? cache.passages.filter(p => p.date >= t && p.date <= fin).map(p => ({ date: p.date, heure: p.heure, titre: p.titre, client: p.client, type: svc(p.type), qui: nomDe(p.personne_id), etat: p.done ? 'Terminé' : p.run ? 'En cours' : '' })) : null,
      demandes: demandes ? demandes.filter(d => d.etat !== 'Traitée').map(d => ({ qui: nomDe(d.client_id), sujet: d.sujet, message: d.message, etat: d.etat })) : null,
      alertes: droit('passages.tous') ? alertes().filter(a => a.regle !== 'Demandes des clients') : null,
      devis: voitTable('devis') && tables.devis ? tables.devis.filter(d => d.etat === 'Envoyé').map(d => ({ client: d.client, objet: d.objet, brut: ttc(d), montant: euros(ttc(d)), envoye: court(d.envoye_le) })) : null
    };
  }

  /* ------------------------------------------------ écrans */
  const MODULES = [
    ['passages', 'tool', 'Interventions', staff], ['liste/materiel', 'mower', 'Parc matériel', () => voitTable('materiel')], ['liste/vehicules', 'truck', 'Véhicules', () => voitTable('vehicules')],
    ['liste/articles', 'box', 'Stocks', () => voitTable('articles')], ['liste/maintenances', 'gear', 'Maintenance', () => voitTable('maintenances')], ['equipe', 'team', 'Équipe', () => droit('personnes.lire')],
    ['finance', 'bank', 'Finance', () => voitTable('factures')], ['liste/documents', 'folder', 'Documents', () => voitTable('documents')], ['demandes', 'chat', 'Demandes', () => droit('clients.lire')],
    ['annonces', 'bell', 'Annonces', () => true], ['eden', 'eden', 'Eden', () => droit('passages.tous')], ['automatisations', 'auto', 'Automatisations', () => droit('passages.tous')], ['tele', 'tele', 'Mode télé', () => true], ['reglages', 'user', 'Réglages', () => true]
  ];
  const vues = {
    home() {
      const aujourdhui = cache.passages.filter(p => p.date === auj()), al = alertes(), nonLues = cache.annonces.filter(a => !a.lu);
      const kpis = [];
      if (voitTable('factures') && tables.factures) kpis.push(kpi('Facturé ce mois (HT)', euros(tables.factures.filter(f => f.etat !== 'Annulée' && f.date.slice(0, 7) === auj().slice(0, 7)).reduce((s, f) => s + +f.montant_ht, 0)), 'finance'));
      if (voitTable('devis') && tables.devis) kpis.push(kpi('Devis en attente', String(tables.devis.filter(d => d.etat === 'Envoyé').length), 'devis'));
      if (staff()) kpis.push(kpi('Passages du jour', String(aujourdhui.length), 'planning'));
      if (droit('passages.tous')) kpis.push(kpi('Alertes', String(al.length), 'eden'));
      return tete('Bonjour ' + String(moi.nom).split(' ')[0], jour(auj()), true) + (horsLigne ? '<p class="bandeau g">Hors ligne : dernières données lues.</p>' : '') +
        (kpis.length ? `<div class="duo">${kpis.join('')}</div>` : '') +
        (staff() ? bloc(aujourdhui.length ? aujourdhui.map(passageLigne).join('') : '<p class="mute vide">Aucun passage aujourd’hui.</p>', 'Aujourd’hui') : '') +
        (al.length && droit('passages.tous') ? bloc(al.slice(0, 3).map(a => ligne(a.regle, a.texte, '', a.aller)).join(''), 'À traiter', `<button class="lien" data-aller="eden">Tout voir</button>`) : '') +
        (nonLues.length ? bloc(nonLues.slice(0, 3).map(a => ligne(a.titre, a.texte, '', 'annonces')).join(''), 'Messages') : '') +
        (!staff() && !nonLues.length ? vide('Aucun message pour le moment.') : '');
    },
    clients() {
      const q = recherche.toLowerCase(), f = segment.clients || 'tous';
      const l = cache.clients.filter(c => (f === 'tous' || c.statut === f) && (!q || (c.nom + ' ' + c.zone).toLowerCase().includes(q)));
      return tete('Clients', cache.clients.length + ' fiches') + `<input class="champ g" id="q" placeholder="Rechercher un client" value="${h(recherche)}" aria-label="Rechercher un client">` +
        seg('clients', [['tous', 'Tous'], ['Actif', 'Actifs'], ['Prospect', 'Prospects']], f) +
        (l.length ? bloc(l.map(c => ligne(c.nom, [c.zone, c.telephone].filter(Boolean).join(' · '), pastille(c.statut || '', c.statut === 'Actif' ? 'ok' : ''), 'client/' + c.id)).join('')) : vide('Aucune fiche.')) +
        (droit('clients.gerer') ? plus('client-nouveau', '', 'Nouveau client') : '');
    },
    client(id) {
      const c = cache.clients.find(x => x.id === id);
      if (!c) return tete('Client') + vide('Cette fiche n’existe plus.');
      const p = cache.passages.filter(x => x.client === c.nom).slice(-4).reverse(), tel = String(c.telephone || '').replace(/[^+\d]/g, '');
      return tete(c.nom, [c.statut, c.zone].filter(Boolean).join(' · ')) +
        `<div class="duo">${tel ? `<a class="cta" href="tel:${tel}">Appeler</a>` : ''}${c.adresse ? `<a class="cta clair" href="https://maps.apple.com/?q=${encodeURIComponent(c.adresse)}" target="_blank" rel="noopener noreferrer">Itinéraire</a>` : ''}</div>` +
        bloc(ligne('Téléphone', c.telephone || 'Non renseigné') + ligne('Adresse', c.adresse || 'Non renseignée') + ligne('Prochaine action', c.prochaine || 'Aucune')) +
        (p.length ? bloc(p.map(passageLigne).join(''), 'Passages') : '') + (droit('clients.gerer') ? `<button class="cta clair" data-a="client-modifier" data-v="${h(c.id)}">Modifier la fiche</button>` : '');
    },
    planning() {
      const lundi = new Date(); lundi.setHours(12, 0, 0, 0); lundi.setDate(lundi.getDate() - (lundi.getDay() + 6) % 7 + 7 * semaine);
      const jours = Array.from({ length: 7 }, (_, i) => { const d = new Date(lundi); d.setDate(d.getDate() + i); return iso(d); });
      if (!jours.includes(jourChoisi)) jourChoisi = jours.includes(auj()) ? auj() : jours[0];
      const l = cache.passages.filter(p => p.date === jourChoisi);
      return tete('Planning', jour(jours[0], { month: 'long', year: 'numeric' })) +
        `<div class="semaine">${jours.map(j => `<button class="g${j === jourChoisi ? ' on' : ''}" data-a="jour" data-v="${j}" aria-pressed="${j === jourChoisi}"><span>${jour(j, { weekday: 'narrow' })}</span><b>${+j.slice(8)}</b><i${cache.passages.some(p => p.date === j) ? '' : ' hidden'}></i></button>`).join('')}</div>` +
        `<div class="duo"><button class="cta clair" data-a="semaine" data-v="-1">Semaine d’avant</button><button class="cta clair" data-a="semaine" data-v="1">Semaine d’après</button></div>` +
        (l.length ? bloc(l.map(passageLigne).join(''), jour(jourChoisi)) : vide('Aucun passage ce jour-là.')) + (droit('planifier') ? plus('passage-nouveau', '', 'Nouveau passage') : '');
    },
    passages() {
      const t = auj(), F = filtrePassages;
      const l = cache.passages.filter(p => F === 'avenir' ? !p.done && p.date >= t : F === 'retard' ? !p.done && p.date < t : p.done);
      if (F === 'fait') l.reverse();
      return tete('Interventions') + seg('passages', [['avenir', 'À venir'], ['retard', 'En retard'], ['fait', 'Terminées']], F) +
        (l.length ? bloc(l.map(p => ligne(p.titre, `${court(p.date)} ${p.heure} · ${p.client}`, '', 'passage/' + p.id, 'sv' + svc(p.type))).join('')) : vide('Aucune intervention.'));
    },
    passage(id) {
      const p = cache.passages.find(x => x.id === id);
      if (!p) return tete('Intervention') + vide('Ce passage n’est plus dans le planning.');
      const c = Array.from({ length: 5 }, (_, k) => !!p.c?.[k]), ecrit = droit('planifier') || (p.personne_id === moi.id && droit('passages.saisir'));
      const sec = (p.sec || 0) + (p.run ? Math.max(0, Math.round((Date.now() - p.run) / 1000)) : 0);
      return tete(p.client, `${p.titre} · ${court(p.date)} ${p.heure}`) +
        `<section class="g centre"><div class="chrono" data-run="${p.run || 0}" data-sec="${p.sec || 0}">${duree(sec)}</div><p class="mute">Temps sur le chantier · prévu ${h(p.duree || '?')}</p>${ecrit && !p.done ? `<button class="cta${p.run ? ' clair' : ''}" data-a="chrono" data-v="${h(p.id)}">${p.run ? 'Mettre en pause' : 'Démarrer'}</button>` : ''}</section>` +
        bloc(CONTROLES.map((x, k) => `<label class="l coche"><span class="m"><b>${x}</b></span><input type="checkbox" data-k="${k}"${c[k] ? ' checked' : ''}${ecrit ? '' : ' disabled'}></label>`).join(''), 'Liste de contrôle') +
        [['av', 'Photos avant'], ['ap', 'Photos après']].map(g => `<section class="g"><h3>${g[1]}<em>${(p[g[0]] || []).length}${enAttente(p.id, g[0]).length ? ' · ' + enAttente(p.id, g[0]).length + ' en attente d’envoi' : ''}</em></h3><div class="photos">${(p[g[0]] || []).map(r => `<img data-ref="${h(r)}" alt="${g[1]}">`).join('')}${enAttente(p.id, g[0]).map(f => `<img class="garde" src="${adresse(f)}" alt="${g[1]}, en attente d’envoi">`).join('')}${ecrit ? `<label class="ajout">${ic('plus')}<input type="file" accept="image/*" capture="environment" data-photo="${g[0]}" aria-label="Ajouter : ${g[1].toLowerCase()}"></label>` : ''}</div></section>`).join('') +
        `<section class="g"><h3>Compte rendu</h3><textarea class="champ" id="note" rows="4" maxlength="1500"${ecrit ? '' : ' readonly'} aria-label="Compte rendu">${h(p.n || '')}</textarea></section>` +
        (ecrit ? `<button class="cta" data-a="fini" data-v="${h(p.id)}">${p.done ? 'Rouvrir l’intervention' : 'Marquer terminée'}</button>` : '') +
        (droit('planifier') ? `<div class="duo"><button class="cta clair" data-a="passage-modifier" data-v="${h(p.id)}">Modifier</button><button class="cta clair rouge" data-a="passage-supprimer" data-v="${h(p.id)}">Supprimer</button></div>` : '');
    },
    devis() {
      const choixSeg = [['devis', 'Devis'], ['contrats', 'Contrats'], ['coupons', 'Coupons']].filter(x => voitTable(x[0]));
      const t = choixSeg.some(x => x[0] === segment.devis) ? segment.devis : choixSeg[0]?.[0];
      if (!t) return tete('Devis') + vide('Votre compte n’a pas accès aux devis.');
      const attente_ = (tables.devis || []).filter(d => d.etat === 'Envoyé');
      return tete('Devis', t === 'devis' && attente_.length ? euros(attente_.reduce((s, d) => s + ttc(d), 0)) + ' TTC en attente' : 'Devis, contrats et coupons') + (choixSeg.length > 1 ? seg('devis', choixSeg, t) : '') + contenuTable(t);
    },
    liste(t) { return T[t] && voitTable(t) ? tete(PLURIEL[t]) + contenuTable(t) : tete('Accès') + vide('Votre compte n’a pas accès à cet écran.'); },
    plus() {
      return tete('Plus', 'Tous les modules') + `<div class="grille">${MODULES.filter(m => m[3]()).map(m => `<button class="g tu" data-aller="${m[0]}">${ic(m[1])}<span>${m[2]}</span></button>`).join('')}</div>`;
    },
    equipe() {
      const l = gens().filter(p => p.code !== 'client').sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
      return tete('Équipe', l.length + ' comptes') + bloc(l.map(p => `<div class="l"${p.id !== moi.id && (droit('statuts.attribuer') || droit('personnes.gerer')) ? ` data-a="personne" data-v="${h(p.id)}" role="button" tabindex="0"` : ''}><span class="m"><b>${h(p.nom || 'Sans nom')}</b><span>${h(p.statut || '')}</span></span><span class="f">${pastille(p.actif === false ? 'Désactivé' : 'Actif', p.actif === false ? 'al' : 'ok')}</span></div>`).join('')) +
        (droit('personnes.gerer') && droit('statuts.attribuer') ? plus('personne-nouvelle', '', 'Créer un compte') : '');
    },
    finance() {
      if (tables.factures == null) return tete('Finance') + vide('Cet écran sera actif quand les tables auront été ajoutées au serveur.');
      const mois = auj().slice(0, 7), somme = l => l.reduce((s, x) => s + +x.montant_ht, 0), valides = tables.factures.filter(f => f.etat !== 'Annulée');
      const six = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return iso(d).slice(0, 7); });
      const v = six.map(m => somme(valides.filter(f => f.date.slice(0, 7) === m))), max = Math.max(1, ...v);
      const s = segment.finance || 'factures';
      return tete('Finance', 'Montants hors taxes') + `<div class="duo">${kpi('Facturé ce mois', euros(somme(valides.filter(f => f.date.slice(0, 7) === mois))), 'finance')}${kpi('À encaisser', euros(somme(valides.filter(f => f.etat === 'Émise'))), 'finance')}</div>` +
        `<section class="g"><div class="barres">${six.map((m, i) => `<div><i style="height:${Math.round(v[i] / max * 110) + 4}px" title="${h(euros(v[i]))}"></i><span>${jour(m + '-01', { month: 'short' })}</span></div>`).join('')}</div></section>` +
        seg('finance', [['factures', 'Factures'], ['depenses', 'Dépenses']], s) + contenuTable(s);
    },
    demandes() {
      if (!demandes) return tete('Demandes') + vide('Les demandes des clients ne sont pas encore activées sur le serveur.');
      const ouvertes = demandes.filter(d => d.etat !== 'Traitée'), faites = demandes.filter(d => d.etat === 'Traitée'), s = segment.demandes || 'ouvertes';
      const onglets = seg('demandes', [['ouvertes', 'À traiter'], ['faites', 'Suivi des traitées']], s);
      if (s === 'faites') return tete('Demandes', faites.length + ' traitées') + onglets + (faites.length ? bloc(faites.map(d => `<div class="l"><span class="m"><b>${h(nomDe(d.client_id) + ' · ' + d.sujet)}</b><span>${h(d.message)}</span></span>${droit('clients.gerer') ? `<span class="f"><button class="lien" data-a="suivre" data-v="${h(d.id)}|En cours">Rouvrir</button></span>` : ''}</div>`).join('')) : vide('Aucune demande traitée.'));
      const tel = id => coords?.find(x => x.personne_id === id)?.telephone;
      return tete('Demandes', ouvertes.length + ' en attente') + onglets + (ouvertes.length ? ouvertes.map(d => `<section class="g"><h3>${h(nomDe(d.client_id))}<em>${h(d.etat)}</em></h3><p><b>${h(d.sujet)}</b><br>${h(d.message)}</p>${tel(d.client_id) ? `<p class="mute s">${h(tel(d.client_id))}</p>` : ''}
        <div class="duo">${droit('planifier') ? `<button class="cta" data-a="planifier" data-v="${h(d.id)}">Planifier</button>` : ''}${droit('clients.gerer') ? `<button class="cta clair" data-a="suivre" data-v="${h(d.id)}|${d.etat === 'Reçue' ? 'En cours' : 'Traitée'}">${d.etat === 'Reçue' ? 'Prendre en charge' : 'Traitée'}</button>` : ''}</div></section>`).join('') : vide('Aucune demande en attente.')) +
        (avis?.length ? bloc(avis.slice(-5).reverse().map(a => ligne(nomDe(a.client_id), a.commentaire || '', '★'.repeat(a.note))).join(''), 'Avis des clients') : '');
    },
    annonces() {
      return tete('Annonces') + (cache.annonces.length ? cache.annonces.map(a => `<section class="g"><h3>${h(a.titre)}<em>${h(date(String(a.cree_le).slice(0, 10)))}</em></h3><p>${h(a.texte)}</p>${a.lu ? '' : `<button class="lien" data-a="lire" data-v="${h(a.id)}">Marquer comme lu</button>`}${droit('annoncer') ? `<button class="lien rouge" data-a="retirer" data-v="${h(a.id)}">Retirer</button>` : ''}</section>`).join('') : vide('Aucune annonce.')) +
        (droit('annoncer') ? plus('annoncer', '', 'Nouvelle annonce') : '');
    },
    eden() {
      const al = alertes();
      return tete('Eden', 'Ce qui demande ton attention') + (al.length ? bloc(al.map(a => ligne(a.regle, a.texte, '', a.aller)).join('')) : vide('Tout est à jour.')) + '<p class="s note centre">Liste calculée par des règles simples. Aucune IA n’est branchée.</p>';
    },
    automatisations() {
      const al = alertes();
      return tete('Automatisations', 'Règles de surveillance') + bloc(REGLES.map(r => { const n = al.filter(a => a.regle === r).length; return ligne(r, 'Vérifié à chaque ouverture', n ? pastille(String(n), 'att') : pastille('0', 'ok')); }).join(''));
    }
  };
  const enAttente = (id, k) => file.photos.filter(f => f.passage === id && f.k === k);
  const duree = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');

  function apres(vue, id) {
    clearInterval(chrono);
    const q = document.getElementById('q');
    if (q) q.oninput = () => { recherche = q.value; const fin = q.selectionStart; A.rendre(); const n = document.getElementById('q'); if (n) { n.focus(); n.setSelectionRange(fin, fin); } };
    if (vue !== 'passage') return;
    const p = cache.passages.find(x => x.id === id); if (!p) return;
    const el = document.querySelector('.chrono');
    if (p.run) chrono = setInterval(() => { el.textContent = duree((p.sec || 0) + Math.round((Date.now() - p.run) / 1000)); }, 1000);
    const refs = (p.av || []).concat(p.ap || []);
    if (refs.length) ETS().adressesPhotos(refs).then(l => document.querySelectorAll('img[data-ref]').forEach(i => { if (l[i.dataset.ref]) i.src = l[i.dataset.ref]; })).catch(() => {});
    const note = () => document.getElementById('note')?.value ?? p.n;
    document.querySelectorAll('[data-k]').forEach(e => { e.onchange = () => { const c = Array.from({ length: 5 }, (_, k) => !!p.c?.[k]); c[+e.dataset.k] = e.checked; saisir(p, { c, n: note() }); }; });
    const n = document.getElementById('note'); if (n) n.oninput = () => retenir(p, { n: n.value });
    if (n) n.onchange = () => saisir(p, { n: n.value }).then(ok => { if (ok) A.dire('Compte rendu enregistré.'); });
    document.querySelectorAll('[data-photo]').forEach(e => {
      e.onchange = () => {
        if (!e.files[0]) return;
        ajouterPhoto(p, e.dataset.photo, e.files[0]);
      };
    });
  }
  async function reduire(fichier) {
    const img = await createImageBitmap(fichier), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.8));
  }

  /* ------------------------------------------------ actions */
  function clic(a, v) {
    const p = () => cache.passages.find(x => x.id === v);
    if (a === 'seg') { const [n, x] = v.split('|'); if (n === 'passages') filtrePassages = x; else segment[n] = x; return A.rendre(); }
    if (a === 'jour') { jourChoisi = v; return A.rendre(); }
    if (a === 'semaine') { semaine += +v; const d = new Date(jourChoisi + 'T12:00'); d.setDate(d.getDate() + 7 * +v); jourChoisi = iso(d); return A.rendre(); }
    if (a === 'passage-nouveau') return fichePassage();
    if (a === 'passage-modifier') return fichePassage(p());
    if (a === 'passage-supprimer') return A.confirmer('Supprimer ce passage, avec son compte rendu ?', 'Supprimer', () => envoyer(ETS().supprimerPassage(v), 'Passage supprimé.').then(ok => { if (ok) history.back(); }));
    if (a === 'chrono') { const x = p(); saisir(x, x.run ? { run: 0, sec: (x.sec || 0) + Math.max(0, Math.round((Date.now() - x.run) / 1000)) } : { run: Date.now() }); return A.rendre(); }
    if (a === 'fini') {
      const x = p(), s = { done: !x.done, n: document.getElementById('note')?.value ?? x.n };
      if (x.run) Object.assign(s, { run: 0, sec: (x.sec || 0) + Math.max(0, Math.round((Date.now() - x.run) / 1000)) });
      saisir(x, s).then(ok => { A.rendre(); if (ok) A.dire(s.done ? 'Intervention terminée.' : 'Intervention rouverte.'); }); return A.rendre();
    }
    if (a === 'client-nouveau') return ficheClient();
    if (a === 'client-modifier') return ficheClient(cache.clients.find(c => c.id === v));
    if (a === 'nouveau') return ficheTable(v);
    if (a === 'ligne') { const [t, id] = v.split('|'); return ficheTable(t, tables[t].find(x => x.id === id)); }
    if (a === 'planifier') {
      const d = demandes.find(x => x.id === v), j = /(\d\d)\/(\d\d)\/(\d{4})/.exec(d.message), s = d.sujet.replace('Réservation ', '');
      return fichePassage(null, { client_id: d.client_id, client: nomDe(d.client_id), type: ['Jardin', 'Terrasse', 'Allée'].includes(s) ? s : 'Jardin', titre: d.sujet, date: j ? `${j[3]}-${j[2]}-${j[1]}` : auj(), personne_id: moi.id });
    }
    if (a === 'suivre') { const [id, etat] = v.split('|'); return envoyer(ETS().modifierLigne('demandes', id, { etat }), 'Demande mise à jour.'); }
    if (a === 'lire') return envoyer(ETS().lire(v));
    if (a === 'retirer') return A.confirmer('Retirer cette annonce ?', 'Retirer', () => envoyer(ETS().retirerAnnonce(v), 'Annonce retirée.'));
    if (a === 'annoncer') {
      const qui = comptesClients();
      return formulaire('Nouvelle annonce', champ('titre', 'Titre', '', 'required maxlength="120"') + zone('texte', 'Message', '') + (qui.length ? choix('pour', 'Destinataire', [['', 'Toute l’équipe'], ...gens().map(x => [x.id, x.nom || 'Sans nom'])], '') : ''),
        'Publier', x => envoyer(ETS().publier(x.titre, x.texte, x.pour ? [x.pour] : null), 'Annonce publiée.'));
    }
    if (a === 'personne') {
      const x = gens().find(g => g.id === v);
      const bas = droit('personnes.gerer') ? `<button type="button" class="lien" data-actif>${x.actif === false ? 'Réactiver ce compte' : 'Désactiver ce compte'}</button>` : '';
      const actif = f => f.el.querySelector('[data-actif]')?.addEventListener('click', () => { f.fermer(); setTimeout(() => A.confirmer(`${x.actif === false ? 'Réactiver' : 'Désactiver'} le compte de ${x.nom} ?`, 'Confirmer', () => envoyer(ETS().activer(x.id, x.actif === false), 'Compte mis à jour.')), 80); });
      if (!droit('statuts.attribuer')) return actif(A.feuille(`<h2>${h(x.nom)}</h2>${bas}`));
      return ETS().statuts().then(l => actif(formulaire(x.nom, choix('code', 'Statut', l.map(s => [s.code, s.libelle]), x.code), 'Attribuer le statut', r => envoyer(ETS().attribuer(x.id, r.code), 'Statut attribué.'), bas))).catch(e => A.dire(e.message));
    }
    if (a === 'personne-nouvelle') return ETS().statuts().then(l => formulaire('Créer un compte', champ('nom', 'Prénom et nom', '', 'required maxlength="80"') + champ('email', 'E-mail', '', 'type="email" required') + choix('statut', 'Statut', l.map(s => [s.code, s.libelle]), 'client'), 'Créer', async r => {
      let cree; const ok = await A.faire(async () => { cree = await ETS().creerPersonne(r); });
      if (ok && cree?.motDePasse) A.feuille(`<h2>Compte créé</h2><p>Mot de passe provisoire de ${h(r.nom)}, affiché une seule fois :</p><p class="code">${h(cree.motDePasse)}</p>`);
    })).catch(e => A.dire(e.message));
  }

  const ONGLETS = [['home', 'home', 'Accueil', () => true], ['clients', 'users', 'Clients', () => droit('clients.lire')], ['planning', 'cal', 'Planning', staff], ['devis', 'doc', 'Devis', () => voitTable('devis')], ['plus', 'more', 'Plus', () => true]];
  return {
    vues, clic, apres, charger, tele: resumeTele,
    pret: () => !!cache,
    empreinte: () => JSON.stringify([cache, tables, demandes, avis, coords]),
    onglets: () => ONGLETS.filter(o => o[3]()),
    onglet: v => v === 'client' ? 'clients' : v === 'passage' ? 'planning' : ['home', 'clients', 'planning', 'devis'].includes(v) ? v : 'plus',
    envoi() {},
    async ouvrir(qui, estDemo) {
      moi = qui; demo = estDemo; cache = null; recherche = ''; segment = {}; semaine = 0; jourChoisi = auj(); file = nouvelleFile(qui.id);
      if (!demo) { file.saisies = FILE.saisies(qui.id); file.photos = await FILE.photos(qui.id).catch(() => []); }
      await charger(); relancer();
      if (!demo && ETS().surChangement) { this.arreter?.(); this.arreter = ETS().surChangement(() => { if (!document.querySelector('.voile') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) A.faire(async () => {}); }); }
    },
    resteAEnvoyer,
    effacerAttente: () => demo ? null : FILE.effacer(file.u),
    /* La copie de lecture part avec la session ; ce que le serveur n'a pas reçu reste, rangé sous son compte. */
    oublier() { this.arreter?.(); this.arreter = null; try { localStorage.removeItem(CACHE); } catch (e) {} moi = cache = null; file = nouvelleFile(null); }
  };
};

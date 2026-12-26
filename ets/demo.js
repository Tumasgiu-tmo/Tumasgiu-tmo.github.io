/* Démonstration : tout reste sur l'appareil, rien n'est envoyé. Données fictives. */
(() => {
  'use strict';
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dans = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  function exemple() {
    const d = { passages: [{ id: 'p1', date: dans(3), heure: '09:00', duree: '2 h', titre: 'Entretien du jardin', type: 'Jardin', termine: false }, { id: 'p2', date: dans(-27), heure: '14:00', duree: '2 h', titre: 'Terrasse et allée', type: 'Terrasse', termine: true }],
      annonces: [{ id: 'a1', titre: 'Vos passages d’hiver', texte: 'Exemple : les horaires peuvent changer en cas de pluie.', cree_le: dans(-2), lu: false }],
      coupons: [{ id: 'c1', titre: 'Offre de bienvenue (exemple)', detail: 'Valable pour : Jardin. Donnée fictive.', code: 'EXEMPLE', expire_le: dans(60), utilise_le: null }],
      demandes: [{ id: 'd1', sujet: 'Jardin', message: 'Tailler la haie côté rue', etat: 'En cours', cree_le: dans(-8) }],
      devis: [{ id: 'v1', numero: 'EXEMPLE-014', objet: 'Taille de haie', montant_ttc: 180, etat: 'Envoyé', envoye_le: dans(-4) }],
      factures: [{ id: 'f1', numero: 'EXEMPLE-031', date: dans(-25), echeance: dans(5), montant_ttc: 96, etat: 'Émise' }],
      contrats: [{ id: 'k1', formule: 'Entretien 12 mois (exemple)', debut: dans(-90), fin: dans(275), periodicite: 'Un passage par mois', etat: 'Actif' }],
      documents: [], avis: [], coords: { telephone: '', adresse: 'Maison fictive, Costa Verde' } };
    return { tout: async () => d, lire: async id => { d.annonces.find(a => a.id === id).lu = true; }, demander: async (sujet, message) => { d.demandes.unshift({ id: String(Date.now()), sujet, message, etat: 'Reçue', cree_le: dans(0) }); },
      photos: async () => ({ av: [], ap: [] }), noter: async (p, note) => { d.avis = d.avis.filter(a => a.passage_id !== p).concat({ passage_id: p, note }); }, enregistrerCoordonnees: async (telephone, adresse) => { d.coords = { telephone, adresse }; }, changerMotDePasse: async () => {}, deconnexion: async () => {}, supprimerCompte: async () => {} };
  }

  const DROITS = ['passages.tous', 'planifier', 'clients.lire', 'clients.gerer', 'annoncer', 'coupons.gerer', 'personnes.lire', 'personnes.gerer', 'statuts.attribuer', 'journal.lire', 'equipe',
    'devis.lire', 'devis.gerer', 'parc.lire', 'parc.gerer', 'finance.lire', 'finance.gerer', 'documents.gerer'];
  const compte = v => v === 'client' ? { id: 'cl', nom: 'Camille', espace: 'client', statut: 'Client', droits: [] } : { id: 'dir', nom: 'Ange M.', espace: 'direction', statut: 'Directeur', droits: DROITS };
  let commun = null;
  const equipe = () => commun || (commun = creer());
  function creer() {
    let n = 0; const id = () => 'd' + (++n) + '-' + Date.now();
    const P = (o) => Object.assign({ id: id(), duree: '2 h', c: [], n: '', av: [], ap: [], done: false, run: 0, sec: 0 }, o);
    const gens = [['dir', 'Ange M.', 'directeur', 'Directeur'], ['op1', 'Lisa P.', 'operateur', 'Opérateur terrain'], ['op2', 'Marc L.', 'operateur', 'Opérateur terrain'], ['adm', 'Julie S.', 'administratif', 'Administratif'], ['cl', 'Camille', 'client', 'Client']]
      .map(([i, nom, code, statut]) => ({ id: i, nom, code, statut, actif: true }));
    const passages = [P({ personne_id: 'op1', client_id: 'cl', date: dans(0), heure: '08:00', titre: 'Élagage et entretien', type: 'Jardin', client: 'Domaine Exemple' }),
      P({ personne_id: 'op2', date: dans(0), heure: '14:00', titre: 'Nettoyage terrasse', type: 'Terrasse', client: 'Résidence Exemple' }),
      P({ personne_id: 'op1', date: dans(2), heure: '09:30', titre: 'Désherbage allée', type: 'Allée', client: 'Villa Exemple' }),
      P({ personne_id: 'op2', date: dans(-5), heure: '10:00', titre: 'Haie côté rue', type: 'Jardin', client: 'Villa Exemple', done: true, sec: 7200 })];
    const clients = [{ id: 'c1', nom: 'Domaine Exemple', zone: 'San-Nicolao', statut: 'Actif', telephone: '00 00 00 00 00', adresse: 'Adresse fictive', prochaine: 'Devis à confirmer' },
      { id: 'c2', nom: 'Résidence Exemple', zone: 'Cervione', statut: 'Actif', telephone: '', adresse: '', prochaine: '' }, { id: 'c3', nom: 'Villa Exemple', zone: 'Moriani', statut: 'Prospect', telephone: '', adresse: '', prochaine: 'Rappeler' }];
    const T = {
      devis: [{ id: 'v1', numero: 'EXEMPLE-091', client: 'Domaine Exemple', objet: 'Remise au net', montant_ht: 408.33, tva: 20, etat: 'Envoyé', envoye_le: dans(-9), notes: '' }, { id: 'v2', numero: 'EXEMPLE-092', client: 'Résidence Exemple', objet: 'Terrasses', montant_ht: 429.17, tva: 20, etat: 'Signé', envoye_le: dans(-20), notes: '' }],
      contrats: [{ id: 'k1', client: 'Domaine Exemple', formule: 'Entretien 12 mois', debut: dans(-300), fin: dans(40), periodicite: 'Mensuel', montant_ht: 150, etat: 'Actif' }],
      coupons: [{ id: 'o1', titre: 'Bienvenue', personne_id: 'cl', code: 'EXEMPLE10', detail: 'Valable pour : Jardin. Exemple.', expire_le: dans(60) }],
      materiel: [{ id: 'm1', nom: 'Tondeuse T1', categorie: 'Atelier', etat: 'Disponible', affecte: '' }, { id: 'm2', nom: 'Débroussailleuse D2', categorie: 'Atelier', etat: 'Entretien', affecte: '', prochain_entretien: dans(4) }],
      vehicules: [{ id: 'h1', nom: 'Utilitaire 1', immatriculation: 'AB-123-CD', km: 68400, controle: dans(21) }, { id: 'h2', nom: 'Remorque', immatriculation: 'IJ-789-KL', km: 0 }],
      maintenances: [{ id: 'a1', cible: 'Utilitaire 1', nature: 'Entretien', date: dans(13), etat: 'À faire', cout: 0 }],
      articles: [{ id: 's1', nom: 'Fil de débroussailleuse', unite: 'bobine', quantite: 1, seuil: 3 }, { id: 's2', nom: 'Sacs à déchets verts', unite: 'sacs', quantite: 8, seuil: 20 }],
      factures: [-150, -120, -90, -60, -30, -12, -2].map((j, i) => ({ id: 'f' + i, numero: 'EXEMPLE-0' + (20 + i), client: 'Domaine Exemple', date: dans(j), echeance: dans(j + 30), montant_ht: [900, 1400, 1100, 1800, 2100, 1600, 450][i], tva: [180, 280, 220, 360, 420, 320, 90][i], etat: i < 5 ? 'Payée' : 'Émise' })),
      depenses: [{ id: 'e1', date: dans(-6), categorie: 'Carburant', fournisseur: 'Station exemple', montant_ht: 120, tva: 24 }],
      documents: [{ id: 'z1', titre: 'Fiche sécurité élagage', categorie: 'Interne', maj: dans(-30), lien: '' }],
      demandes: [{ id: 'q1', client_id: 'cl', sujet: 'Réservation Terrasse', message: 'Jour souhaité : ' + new Date(dans(12) + 'T12:00').toLocaleDateString('fr-FR') + ', matin.', etat: 'Reçue', cree_le: dans(-1) }],
      avis: [], coordonnees: []
    };
    const annonces = [{ id: 'n1', titre: 'Réunion lundi', texte: 'Exemple : point à 7 h 30 au dépôt.', cree_le: dans(-1), lu: false }];
    const remplace = (l, i, v) => Object.assign(l.find(x => x.id === i), v);
    const retire = (l, i) => l.splice(l.findIndex(x => x.id === i), 1);
    const photos = {};
    const STATUTS = [['directeur', 'Directeur'], ['responsable', 'Responsable'], ['administratif', 'Administratif'], ['operateur', 'Opérateur terrain'], ['invite', 'Invité'], ['client', 'Client']];
    return {
      async passages() { return passages.map(p => ({ ...p })); }, async enregistrer(i, v) { remplace(passages, i, v); }, async creerPassage(p) { passages.push(P(p)); }, async modifierPassage(i, v) { remplace(passages, i, v); }, async supprimerPassage(i) { retire(passages, i); },
      async clients() { return clients.map(c => ({ ...c })); }, async creerClient(c) { clients.push({ id: id(), ...c }); }, async modifierClient(i, v) { remplace(clients, i, v); },
      async lignes(t) { return T[t].map(x => ({ ...x })); }, async ajouterLigne(t, v) { T[t].push({ id: id(), ...v }); }, async modifierLigne(t, i, v) { remplace(T[t], i, v); }, async supprimerLigne(t, i) { retire(T[t], i); },
      async personnes() { return gens.map(g => ({ id: g.id, nom: g.nom, actif: g.actif })); }, async equipe() { return gens.map(g => ({ ...g })); }, async activer(i, actif) { remplace(gens, i, { actif }); },
      async statuts() { return STATUTS.map(([code, libelle]) => ({ code, libelle })); }, async attribuer(i, code) { remplace(gens, i, { code, statut: STATUTS.find(s => s[0] === code)[1] }); },
      async creerPersonne({ nom, statut }) { gens.push({ id: id(), nom, code: statut, statut: STATUTS.find(s => s[0] === statut)[1], actif: true }); return { motDePasse: 'EXEMPLE-mot-de-passe' }; },
      async annonces() { return annonces.map(a => ({ ...a })); }, async lire(i) { remplace(annonces, i, { lu: true }); }, async publier(titre, texte) { annonces.unshift({ id: id(), titre, texte, cree_le: dans(0), lu: true }); }, async retirerAnnonce(i) { retire(annonces, i); },
      async envoyerPhoto(p, blob) { const r = id(); photos[r] = URL.createObjectURL(blob); return r; }, async adressesPhotos(refs) { return Object.fromEntries(refs.map(r => [r, photos[r]])); },
      async changerMotDePasse() {}, async deconnexion() {}, async supprimerCompte() {}
    };
  }
  function client() {
    const api = exemple(), base = equipe();
    const tout = api.tout;
    api.tout = async () => {
      const d = await tout(), passages = await base.passages(), demandes = await base.lignes('demandes');
      d.passages = passages.filter(p => p.client_id === 'cl').map(p => ({ id: p.id, date: p.date, heure: p.heure, duree: p.duree, type: p.type, titre: p.titre, termine: p.done }))
        .concat(d.passages.filter(p => p.id === 'p1' || p.id === 'p2'));
      d.demandes = demandes.filter(x => x.client_id === 'cl').map(x => Object.assign({ cree_le: dans(0) }, x)).reverse();
      return d;
    };
    api.demander = async (sujet, message) => { await base.ajouterLigne('demandes', { client_id: 'cl', sujet, message, etat: 'Reçue', cree_le: dans(0) }); };
    return api;
  }
  window.ETSDemo = { compte, equipe, client };
})();

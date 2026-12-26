/* ETS Entretien, module « commande » : panier, rendez-vous de rappel, paiement SIMULÉ, félicitations.
   Préfixe de classes : .cm-   Racine créée dans <body> : <div data-commande>.

   API (seule variable globale) :
     window.EtsCommande = {
       ajouter({type:'forfait'|'pack', code, duree, surface}, {silencieux})  -> true si l'offre est dans le panier.
           duree ('12' ou '6') et surface ('s','m','l') pour un forfait seulement. Ouvre le panier, sauf {silencieux:true}.
           Un seul forfait à la fois : le nouveau remplace l'ancien. Un même pack n'est pas ajouté deux fois.
       ouvrir(),      // ouvre la feuille (au temps 1 si elle était fermée)
       nombre()       // nombre d'offres dans le panier
     }
   Dans la page : tout élément [data-panier] ouvre le panier au clic ; son <b data-panier-nb> reçoit le nombre (vide = pas de pastille).
   Événement : document « ets-panier », detail {nombre}, à chaque changement.

   POINTS D'ACCROCHE (du mode démonstration vers le vrai serveur) :
   1. Mémoire du navigateur : clé « ets_panier », même format que /espace/assets/boutique/vitrine.js :
        { v:1, code:'', lignes:[ {type:'forfait', code, duree:12|6, surface:'s'|'m'|'l', debut} | {type:'pack', code} ], maj }
      (30 jours). Le vrai tunnel du serveur peut donc reprendre le panier tel quel, sur le même domaine.
   2. ETS.serveur.panier (adresse) : s'il est renseigné, le bouton final du temps 1 devient un lien vers cette adresse
      (le vrai tunnel) ; les temps 2 à 4 d'ici ne servent plus.
   3. ETS.serveur.commande (adresse) : vide = démonstration, AUCUN envoi réseau. Renseigné : au clic final, POST JSON
        { panier, coordonnees:{nom,tel,mail,commune,creneau}, cgv_acceptees:true, accepte_le:ISO, total_ttc, par_mois_ttc, une_fois_ttc }
      Réponse attendue : { ok:true, numero?, url? }. Avec « url », le navigateur y est envoyé (page de paiement du prestataire) ;
      sinon le temps 4 s'affiche avec « numero ». { ok:false, erreur } affiche le message.
   4. Bloc de paiement : fonction blocPaiement() plus bas. C'est là que se montera le formulaire du prestataire. Aucun champ de carte ici.
   5. ETS.options.prixSurDevisAffiche : affiche ou non le second tarif. ETS.remise.taux : écart du prix en ligne.
      ETS.options.moyensPaiement (texte, facultatif) : remplace « Carte bancaire » dans la mention du temps 1.
   6. Communes desservies : lues dans <datalist id="communes"> s'il existe dans la page.
   Non proposé, volontairement : paiement en plusieurs fois (crédit réglementé), démarrage avant la fin des 14 jours, inscription aux e-mails. */
(() => {
  'use strict';
  if (window.EtsCommande) return;

  const CLE = 'ets_panier', JOUR = 864e5, NB = '\u00a0', FIN = '\u202f';
  const ets = () => window.ETS || {};
  const srv = cle => String((ets().serveur || {})[cle] || '').trim();
  const page = cle => (ets().pages || {})[cle] || '#';
  const taux = () => Math.min(Math.max(Number((ets().remise || {}).taux) || 0, 0), .9);
  const deuxTarifs = () => !!(ets().options || {}).prixSurDevisAffiche && taux() > 0;
  const euros = n => Math.round(n).toLocaleString('fr-FR') + NB + '€';

  /* ---------- Petits outils ---------- */
  const el = (nom, attrs, ...enfants) => {
    const e = document.createElement(nom);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...enfants.flat().filter(x => x != null && x !== false));
    return e;
  };
  const ICONES = {
    croix: 'M6 6l12 12M18 6L6 18',
    fleche: 'M5 12h14M13 6l6 6-6 6',
    retour: 'M19 12H5M11 6l-6 6 6 6',
    sortie: 'M7 17L17 7M8 7h9v9',
    coche: 'M5 12.5l4.5 4.5L19 7.5',
  };
  const ic = nom => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'fl'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICONES[nom]); s.append(p);
    return s;
  };
  const lienDehors = (href, texte) => el('a', { href, target: '_blank', rel: 'noopener' }, texte, el('span', { class: 'vh' }, ' (nouvel onglet)'));

  /* ---------- Panier (même format que le serveur) ---------- */
  let secours = null;
  const vide = () => ({ v: 1, code: '', lignes: [] });
  function lire() {
    try {
      const o = JSON.parse(localStorage.getItem(CLE) || 'null');
      if (o && Array.isArray(o.lignes)) {
        if (Date.now() - (o.maj || 0) <= 30 * JOUR) return o;
        localStorage.removeItem(CLE);
      }
    } catch (e) { /* mémoire interdite : repli ci-dessous */ }
    return secours || vide();
  }
  function garder(p) {
    secours = p;
    try { p.maj = Date.now(); localStorage.setItem(CLE, JSON.stringify(p)); } catch (e) { /* le panier vit le temps de la page */ }
    pastilles();
  }
  function vider() {
    secours = null;
    try { localStorage.removeItem(CLE); } catch (e) { /* rien */ }
    pastilles();
  }
  const forfait = code => (ets().forfaits || []).find(f => f.code === code);
  const pack = code => (ets().packs || []).find(p => p.code === code);
  const surface = code => (ets().surfaces || []).find(s => s.code === code);

  /** Une ligne du panier, avec ses noms et ses prix. null si l'offre n'existe pas (ou plus). */
  function detail(l) {
    if (!l) return null;
    const t = 1 - taux();
    if (l.type === 'forfait') {
      const f = forfait(l.code); if (!f || !f.prix_mois_ttc) return null;
      const duree = f.prix_mois_ttc[String(l.duree)] ? String(l.duree) : Object.keys(f.prix_mois_ttc).sort((a, b) => b - a)[0];
      const grille = f.prix_mois_ttc[duree] || {};
      const surf = l.surface in grille ? l.surface : Object.keys(grille)[0];
      const base = Number(grille[surf]); if (!(base > 0)) return null;
      const enLigne = Math.round(base * t), mois = Number(duree);
      return { type: 'forfait', code: f.code, nom: 'Forfait ' + f.nom, court: f.nom, duree, mois, surface: surf,
        sous: mois + NB + 'mois, ' + ((surface(surf) || {}).nom || '').replace(/^J/, 'j'),
        base, enLigne, total: enLigne * mois, totalDevis: base * mois, passages: f.passages_par_an };
    }
    if (l.type === 'pack') {
      const p = pack(l.code); if (!p || !(p.prix_ttc > 0)) return null;
      return { type: 'pack', code: p.code, famille: p.famille, nom: p.nom, court: p.nom, sous: p.resume || '', base: Number(p.prix_ttc),
        enLigne: Math.round(p.prix_ttc * t), total: Math.round(p.prix_ttc * t), totalDevis: Number(p.prix_ttc) };
    }
    return null;
  }
  const lignes = () => lire().lignes.map((l, i) => { const d = detail(l); if (d) d.i = i; return d; }).filter(Boolean);
  const nombre = () => lignes().length;
  function sommes(ls) {
    const f = ls.find(d => d.type === 'forfait'), packs = ls.filter(d => d.type === 'pack');
    const uneFois = packs.reduce((s, d) => s + d.enLigne, 0);
    return { f, packs, uneFois, parMois: f ? f.enLigne : 0, total: uneFois + (f ? f.total : 0) };
  }

  function pastilles() {
    const n = nombre();
    document.querySelectorAll('[data-panier]').forEach(a => {
      if (n) a.dataset.n = n; else delete a.dataset.n;
      a.setAttribute('aria-label', n ? 'Panier, ' + n + (n > 1 ? ' offres' : ' offre') : 'Panier, vide');
      a.setAttribute('aria-haspopup', 'dialog');
      a.querySelectorAll('[data-panier-nb]').forEach(b => { b.textContent = n ? String(n) : ''; });
    });
    document.dispatchEvent(new CustomEvent('ets-panier', { detail: { nombre: n } }));
  }

  /* ---------- État du parcours ---------- */
  const TEMPS = ['Panier', 'Coordonnées', 'Paiement', 'Merci'];
  const CRENEAUX = [['matin', 'Le matin'], ['apres-midi', 'L’après-midi'], ['peu-importe', 'Peu importe']];
  const coord = { nom: '', tel: '', mail: '', commune: '', creneau: 'peu-importe' };
  let temps = 1, avis = '', faite = null, origine = null, ouvert = false, envoi = false;
  let racine, feuille, corps;

  function monter() {
    if (racine) return;
    corps = el('div', { class: 'cm-corps' });
    feuille = el('aside', { class: 'cm-feuille ka', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cm-titre', tabindex: '-1' },
      el('div', { class: 'cm-haut' },
        el('p', { class: 'a-sur' }, 'Votre commande'),
        el('button', { type: 'button', class: 'cm-x', 'aria-label': 'Fermer le panier', onclick: fermer }, ic('croix'))),
      corps);
    racine = el('div', { 'data-commande': true, class: 'cm' }, el('div', { class: 'cm-voile', onclick: fermer }), feuille);
    racine.addEventListener('keydown', clavier);
    document.body.append(racine);
  }
  const visibles = () => [...feuille.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]')]
    .filter(e => e.offsetParent !== null || e === document.activeElement);
  function clavier(e) {
    if (!ouvert) return;
    if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
    if (e.key !== 'Tab') return;
    const v = visibles(); if (!v.length) { e.preventDefault(); return; }
    const a = document.activeElement, premier = v[0], dernier = v[v.length - 1];
    if (e.shiftKey && (a === premier || !feuille.contains(a) || a === feuille || a.id === 'cm-titre')) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && a === dernier) { e.preventDefault(); premier.focus(); }
  }
  function ouvrir(depuis) {
    monter();
    if (!ouvert) {
      origine = depuis && depuis.focus ? depuis : document.activeElement;
      if (temps === 4 || (temps > 1 && !nombre())) { temps = 1; faite = null; }
      ouvert = true;
      racine.classList.add('on');
      document.documentElement.classList.add('cm-fige');
    }
    rendre(true);
  }
  function fermer() {
    if (!ouvert) return;
    ouvert = false;
    racine.classList.remove('on');
    document.documentElement.classList.remove('cm-fige');
    if (temps === 4) { temps = 1; faite = null; }
    avis = '';
    const o = origine; origine = null;
    if (o && o.focus && document.contains(o)) o.focus({ preventScroll: true });
  }
  function aller(n) { temps = n; avis = ''; rendre(true); }

  /* ---------- Briques d'affichage ---------- */
  function fil() {
    return el('ol', { class: 'cm-fil', 'aria-label': 'Étapes de la commande' }, TEMPS.map((nom, i) =>
      el('li', { class: i + 1 === temps ? 'ici' : i + 1 < temps ? 'fait' : null, 'aria-current': i + 1 === temps ? 'step' : null },
        el('i', { 'aria-hidden': 'true' }, String(i + 1)), el('span', { class: 'vh' }, 'Étape ' + (i + 1) + ' sur 4 : '), el('b', null, nom))));
  }
  const titre = (...morceaux) => el('h2', { id: 'cm-titre', class: 'cm-titre', tabindex: '-1' }, morceaux);
  const em = t => el('em', null, t);
  const prov = () => el('span', { class: 'a-prov' }, 'TTC, provisoire');

  function colonne(etiquette, montant, unite, sous, classe) {
    return el('div', { class: 'a-prix' + (classe ? ' ' + classe : '') },
      el('span', { class: 'et' }, etiquette),
      el('span', { class: 'gr' }, euros(montant), ' ', el('small', null, unite)),
      sous && el('span', { class: 'sd' }, sous));
  }
  function tarifs(d) {
    const f = d.type === 'forfait', unite = f ? 'par mois' : 'en une fois';
    const sur = n => f ? 'soit ' + euros(n) + ' sur ' + d.mois + NB + 'mois' : null;
    return el('div', { class: 'cm-tarifs' + (deuxTarifs() ? ' deux' : '') },
      colonne('Prix en ligne', d.enLigne, unite, sur(d.total)),
      deuxTarifs() && colonne('Sur devis, après visite', d.base, unite, sur(d.totalDevis), 'bis'),
      el('p', { class: 'cm-ttc' }, prov()));
  }
  function totaux(s) {
    const r = (dt, dd, fort) => el('div', { class: fort ? 'fort' : null }, el('dt', null, dt), el('dd', null, dd));
    return el('div', { class: 'cm-total' },
      el('dl', null,
        s.packs.length ? r('À payer en une fois', euros(s.uneFois)) : null,
        s.f ? r('Par mois, pendant ' + s.f.mois + NB + 'mois', euros(s.parMois)) : null,
        r(s.f ? 'Prix total sur la durée' : 'Prix total', euros(s.total), true)),
      el('p', { class: 'cm-ttc' }, prov(), el('span', { class: 'a-note' }, 'Prix en ligne, TVA comprise.')));
  }
  function communes() {
    const d = document.getElementById('communes');
    const noms = d ? [...d.querySelectorAll('option')].map(o => o.value || o.textContent).filter(Boolean) : [];
    return noms;
  }
  const norme = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

  /* Point d'accroche 4 : le formulaire du prestataire de paiement se montera ici. Aucun champ de carte dans ce module. */
  function blocPaiement() {
    return el('div', { class: 'cm-demo', role: 'note' },
      el('span', { class: 'a-prov' }, 'Démonstration'),
      el('p', null, 'Démonstration : ici s’affichera le formulaire sécurisé du prestataire de paiement. Aucun paiement réel, rien n’est envoyé.'),
      el('p', { class: 'a-note' }, 'Le montant et les dates de chaque prélèvement y seront indiqués avant tout paiement.'));
  }

  /* ---------- Temps 1 : le panier ---------- */
  function vuePanier() {
    const ls = lignes(), s = sommes(ls);
    const bloc = [fil(), titre('Votre ', em('panier'))];
    if (avis) bloc.push(el('p', { class: 'cm-avis', role: 'status' }, avis));
    if (!ls.length) {
      bloc.push(el('div', { class: 'cm-vide' },
        el('p', { class: 'cm-vide-t' }, 'Rien ici pour l’instant. Même les mauvaises herbes n’ont pas encore poussé.'),
        el('p', { class: 'a-note' }, 'Choisissez un forfait ou une offre ponctuelle : ils viendront se ranger ici, sans engagement tant que vous n’avez pas commandé.'),
        el('button', { type: 'button', class: 'a-bt cl', onclick: fermer }, 'Continuer la visite')));
      return bloc;
    }
    bloc.push(el('ul', { class: 'cm-lignes' }, ls.map((d, n) => {
      const reglages = d.type === 'forfait' && el('div', { class: 'cm-regl' },
        el('label', { class: 'a-champ' }, 'Durée',
          el('select', { onchange: e => modifier(d.i, { duree: Number(e.target.value) }) },
            Object.keys(forfait(d.code).prix_mois_ttc).sort((a, b) => b - a).map(k => el('option', { value: k, selected: k === d.duree }, k + ' mois')))),
        el('label', { class: 'a-champ' }, 'Surface du jardin',
          el('select', { onchange: e => modifier(d.i, { surface: e.target.value }) },
            Object.keys(forfait(d.code).prix_mois_ttc[d.duree]).map(k => el('option', { value: k, selected: k === d.surface }, (surface(k) || {}).nom || k)))));
      return el('li', { class: 'cm-ligne' },
        el('span', { class: 'a-num', 'aria-hidden': 'true' }, String(n + 1).padStart(2, '0')),
        el('div', { class: 'cm-ligne-c' },
          el('div', { class: 'cm-ligne-t' },
            el('h3', { 'data-sv': d.type === 'forfait' ? 'tout' : ETSservice(d.famille || d.sous) }, d.nom),
            el('button', { type: 'button', class: 'a-lien cm-retirer', 'aria-label': 'Retirer ' + d.nom + ' du panier', onclick: () => retirer(d.i, d.nom) }, 'Retirer')),
          el('p', { class: 'cm-sous' }, d.type === 'forfait' ? d.passages + ' passages par an, sans renouvellement automatique.' : d.sous),
          reglages,
          tarifs(d)));
    })));
    bloc.push(totaux(s));
    const noms = communes();
    bloc.push(el('p', { class: 'a-note cm-infos' },
      'Paiement : ' + ((ets().options || {}).moyensPaiement || 'carte bancaire') + ', sur la page sécurisée du prestataire de paiement. ',
      noms.length ? 'Communes desservies : ' + noms.join(', ') + '.' : 'Secteur desservi : de Furiani à Aléria.'));
    const suite = srv('panier');   /* Point d'accroche 2 : le vrai tunnel du serveur. */
    bloc.push(el('div', { class: 'cm-actions' },
      el('button', { type: 'button', class: 'a-lien', onclick: fermer }, 'Continuer la visite'),
      suite ? el('a', { class: 'a-bt', href: suite }, 'Continuer', ic('fleche'))
        : el('button', { type: 'button', class: 'a-bt', onclick: () => aller(2) }, 'Continuer', ic('fleche'))));
    return bloc;
  }
  function modifier(i, champs) {
    const p = lire(); if (!p.lignes[i]) return;
    Object.assign(p.lignes[i], champs);
    const d = detail(p.lignes[i]);
    if (d && d.type === 'forfait') { p.lignes[i].duree = d.mois; p.lignes[i].surface = d.surface; }
    garder(p); avis = ''; rendre(false);
    const s = corps.querySelectorAll('.cm-regl select')['duree' in champs ? 0 : 1]; if (s) s.focus();
  }
  function retirer(i, nom) {
    const p = lire(); p.lignes.splice(i, 1); garder(p);
    avis = nom + ' a quitté le panier.';
    rendre(true);
  }

  /* ---------- Temps 2 : coordonnées et rappel ---------- */
  const CHAMPS = [
    { cle: 'nom', nom: 'Nom et prénom', type: 'text', auto: 'name', faux: v => v.length < 2 && 'Indiquez votre nom, pour savoir qui demander au téléphone.' },
    { cle: 'tel', nom: 'Téléphone', type: 'tel', auto: 'tel', mode: 'tel',
      faux: v => { const c = v.replace(/[^\d+]/g, ''); return !/^(?:(?:\+33|0033|0)[1-9]\d{8}|\+\d{8,15})$/.test(c) && 'Indiquez un numéro de téléphone complet, par exemple 06 12 34 56 78.'; } },
    { cle: 'mail', nom: 'E-mail', type: 'email', auto: 'email', mode: 'email',
      faux: v => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && 'Indiquez une adresse e-mail valide, par exemple prenom@exemple.fr.' },
    { cle: 'commune', nom: 'Commune du jardin', type: 'text', auto: 'address-level2', liste: 'communes',
      faux: v => v.length < 2 && 'Indiquez la commune où se trouve le jardin.' },
  ];
  function vueCoord() {
    const champs = CHAMPS.map(c => el('div', { class: 'cm-champ' }, el('label', { class: 'a-champ', for: 'cm-' + c.cle }, c.nom,
      el('input', { id: 'cm-' + c.cle, name: c.cle, type: c.type, autocomplete: c.auto, inputmode: c.mode, list: c.liste, required: true, value: coord[c.cle],
        'aria-describedby': 'cm-e-' + c.cle,
        oninput: e => { coord[c.cle] = e.target.value.trim(); if (e.target.getAttribute('aria-invalid')) controler(c, e.target); if (c.cle === 'commune') horsZone(); } })),
      el('p', { class: 'cm-err', id: 'cm-e-' + c.cle })));
    const form = el('form', { class: 'cm-form', novalidate: true, onsubmit: e => {
      e.preventDefault();
      const faux = CHAMPS.filter(c => !controler(c, form.querySelector('#cm-' + c.cle)));
      const al = form.querySelector('.cm-alerte');
      if (faux.length) {
        al.textContent = faux.length > 1 ? faux.length + ' champs sont à compléter.' : 'Un champ est à compléter.';
        form.querySelector('#cm-' + faux[0].cle).focus();
        return;
      }
      aller(3);
    } },
      el('p', { class: 'cm-lead' }, 'Nous vous rappelons sous 24' + NB + 'h ouvrées pour fixer la visite de repérage. Elle est gratuite et sert à vérifier que la formule convient au terrain.'),
      el('div', { class: 'cm-grille' }, champs),
      el('p', { class: 'a-note cm-hors', id: 'cm-hors', hidden: true }),
      el('fieldset', { class: 'a-choix cm-creneau' }, el('legend', null, 'Créneau de rappel préféré'),
        CRENEAUX.map(([v, t]) => el('label', null, el('input', { type: 'radio', name: 'creneau', value: v, checked: coord.creneau === v, onchange: () => { coord.creneau = v; } }), t))),
      el('p', { class: 'a-note' }, 'Ces informations servent à vous rappeler et à préparer la visite. Détail et droits sur la page ', lienDehors(page('confidentialite'), 'Confidentialité'), '. Pas de compte à créer.'),
      el('p', { class: 'cm-alerte', role: 'alert' }),
      el('div', { class: 'cm-actions' },
        el('button', { type: 'button', class: 'a-lien', onclick: () => aller(1) }, ic('retour'), 'Retour au panier'),
        el('button', { type: 'submit', class: 'a-bt' }, 'Voir le récapitulatif', ic('fleche'))));
    setTimeout(horsZone);
    return [fil(), titre('Vos coordonnées, et le ', em('rappel')), form];
  }
  function controler(c, champ) {
    const msg = c.faux(coord[c.cle]) || '';
    const e = corps.querySelector('#cm-e-' + c.cle);
    e.textContent = msg;
    if (msg) champ.setAttribute('aria-invalid', 'true'); else champ.removeAttribute('aria-invalid');
    return !msg;
  }
  function horsZone() {
    const p = corps.querySelector('#cm-hors'); if (!p) return;
    const noms = communes().map(norme), v = norme(coord.commune);
    const hors = noms.length && v.length > 2 && !noms.some(n => n.includes(v) || v.includes(n));
    p.hidden = !hors;
    p.textContent = hors ? 'Cette commune n’est pas dans notre liste habituelle. Vous pouvez continuer : nous vous dirons au rappel si nous pouvons venir, et sinon la commande est annulée et remboursée.' : '';
  }

  /* ---------- Temps 3 : récapitulatif et paiement ---------- */
  const creneauTexte = () => (CRENEAUX.find(c => c[0] === coord.creneau) || CRENEAUX[2])[1].toLowerCase();
  function recap(ls, s) {
    return [
      el('ul', { class: 'cm-recap' }, ls.map(d => el('li', null,
        el('div', null, el('b', null, d.nom), el('small', null, d.type === 'forfait' ? d.sous : 'Offre ponctuelle, une visite')),
        el('div', { class: 'cm-recap-p' },
          el('b', null, euros(d.enLigne), d.type === 'forfait' ? NB + 'par mois' : ''),
          el('small', null, d.type === 'forfait' ? 'soit ' + euros(d.total) + ' sur ' + d.mois + NB + 'mois' : 'en une fois'))))),
      totaux(s),
    ];
  }
  function conditions(s) {
    const li = (dt, dd) => el('div', null, el('dt', null, dt), el('dd', null, dd));
    return el('dl', { class: 'cm-cond' },
      s.f ? li('Engagement', s.f.mois + ' mois. Le contrat s’arrête à son terme, sans renouvellement automatique.') : li('Engagement', 'Une prestation, payée en une fois. Aucun abonnement.'),
      li('Début', 'Premier passage à la date fixée avec vous, au plus tôt le 15e jour après la commande. La visite de repérage, gratuite, peut avoir lieu avant.'),
      li('Si le terrain ne correspond pas', 'Nous proposons un devis adapté, ou nous annulons et remboursons tout. Le montant ne change jamais sans votre accord écrit.'),
      li('Rétractation', ['Vous avez 14 jours pour changer d’avis, sans donner de raison. ', lienDehors(page('retractation'), 'Formulaire de rétractation'), '.']));
  }
  function phraseEngagement(s) {
    const fin = [' Vous avez 14 jours pour changer d’avis, par la fonction «' + NB, lienDehors(page('retractation'), 'Renoncer au contrat ici'), NB + '» du site, par e-mail ou par courrier.'];
    if (!s.f) return ['En cliquant, vous commandez pour un prix total de ' + euros(s.total) + ' TTC, payé en une fois.', ...fin];
    const debut = 'En cliquant, vous vous engagez pour ' + s.f.mois + NB + 'mois et un prix total de ' + euros(s.total) + ' TTC, ';
    const detailPrix = s.packs.length
      ? 'soit ' + euros(s.parMois) + ' par mois pour le forfait et ' + euros(s.uneFois) + ' en une fois pour ' + s.packs.map(p => '«' + NB + p.nom + NB + '»').join(' et ') + '.'
      : 'soit ' + euros(s.parMois) + ' par mois.';
    return [debut + detailPrix + ' Le contrat s’arrête à son terme, sans renouvellement automatique.', ...fin];
  }
  function vuePaiement() {
    const ls = lignes(), s = sommes(ls);
    if (!ls.length) { temps = 1; return vuePanier(); }
    const modif = (n, quoi) => el('button', { type: 'button', class: 'a-lien cm-modif', 'aria-label': 'Modifier ' + quoi, onclick: () => aller(n) }, 'Modifier');
    const cgv = el('input', { type: 'checkbox', id: 'cm-cgv', name: 'cgv', required: true, 'aria-describedby': 'cm-e-cgv',
      onchange: e => { if (e.target.checked) { e.target.removeAttribute('aria-invalid'); form.querySelector('.cm-alerte').textContent = ''; } } });
    const form = el('form', { class: 'cm-form', novalidate: true, onsubmit: e => { e.preventDefault(); commander(cgv, form); } },
      el('section', { class: 'cm-bloc' },
        el('div', { class: 'cm-bloc-t' }, el('h3', null, 'Votre commande'), modif(1, 'le panier')),
        recap(ls, s)),
      el('section', { class: 'cm-bloc' },
        el('div', { class: 'cm-bloc-t' }, el('h3', null, 'Ce à quoi vous vous engagez')),
        conditions(s)),
      el('section', { class: 'cm-bloc' },
        el('div', { class: 'cm-bloc-t' }, el('h3', null, 'Vous, et le rappel'), modif(2, 'les coordonnées')),
        el('dl', { class: 'cm-cond' },
          el('div', null, el('dt', null, 'Contact'), el('dd', null, coord.nom, el('br'), coord.tel, el('br'), coord.mail)),
          el('div', null, el('dt', null, 'Jardin'), el('dd', null, coord.commune)),
          el('div', null, el('dt', null, 'Rappel'), el('dd', null, 'Sous 24' + NB + 'h ouvrées, créneau préféré : ' + creneauTexte() + '.')))),
      el('section', { class: 'cm-bloc' },
        el('div', { class: 'cm-bloc-t' }, el('h3', null, 'Paiement')),
        blocPaiement()),
      el('div', { class: 'cm-case' }, cgv,
        el('label', { for: 'cm-cgv' }, 'J’ai lu et j’accepte les ', lienDehors(page('cgv'), 'conditions générales de vente et de prestation'),
          '. J’ai pris connaissance de mon droit de rétractation de 14 jours et du ', lienDehors(page('retractation'), 'formulaire'), '.')),
      el('p', { class: 'cm-err', id: 'cm-e-cgv' }),
      el('p', { class: 'cm-engage' }, phraseEngagement(s)),
      el('p', { class: 'cm-alerte', role: 'alert' }),
      el('div', { class: 'cm-actions fin' },
        el('button', { type: 'submit', class: 'a-bt cm-commander' }, 'Commander avec obligation de paiement'),
        el('button', { type: 'button', class: 'a-lien', onclick: () => aller(2) }, ic('retour'), 'Retour aux coordonnées')));
    return [fil(), titre('Récapitulatif et ', em('paiement')), form];
  }
  async function commander(cgv, form) {
    if (envoi) return;
    const al = form.querySelector('.cm-alerte'), err = form.querySelector('#cm-e-cgv');
    if (!cgv.checked) {
      cgv.setAttribute('aria-invalid', 'true');
      err.textContent = 'Cochez cette case pour commander : sans elle, rien ne peut partir.';
      al.textContent = 'La case des conditions générales n’est pas cochée.';
      cgv.focus();
      return;
    }
    err.textContent = ''; al.textContent = '';
    const ls = lignes(), s = sommes(ls), adresse = srv('commande');   /* Point d'accroche 3. */
    let numero = '';
    if (adresse) {
      const bouton = form.querySelector('.cm-commander');
      envoi = true; bouton.disabled = true;
      try {
        const r = await fetch(adresse, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ panier: lire(), coordonnees: { ...coord }, cgv_acceptees: true, accepte_le: new Date().toISOString(),
            total_ttc: s.total, par_mois_ttc: s.parMois, une_fois_ttc: s.uneFois }) });
        const j = await r.json().catch(() => null);
        if (!r.ok || !j || j.ok === false) throw new Error((j && j.erreur) || '');
        if (j.url) { location.href = j.url; return; }
        numero = j.numero || '';
      } catch (x) {
        al.textContent = (x && x.message) || 'La commande n’a pas pu partir. Rien n’a été débité. Réessayez dans un instant.';
        return;
      } finally { envoi = false; bouton.disabled = false; }
    }
    const j = new Date(), deux = n => String(n).padStart(2, '0');
    faite = { demo: !adresse, lignes: ls, sommes: s, coord: { ...coord }, creneau: creneauTexte(),
      numero: numero || 'DÉMO-' + String(j.getFullYear()).slice(2) + deux(j.getMonth() + 1) + deux(j.getDate()) + '-' + String(Math.floor(1000 + Math.random() * 9000)) };
    vider();
    aller(4);
  }

  /* ---------- Temps 4 : félicitations ---------- */
  function vueMerci() {
    const c = faite; if (!c) { temps = 1; return vuePanier(); }
    const quoi = c.sommes.f ? 'votre forfait est commandé.' : 'votre commande est passée.';
    const etape = (n, t, p) => el('li', null, el('span', { class: 'a-num', 'aria-hidden': 'true' }, n), el('div', null, el('h3', null, t), el('p', null, p)));
    return [fil(), titre(em('Félicitations'), ', ' + quoi),
      el('p', { class: 'cm-lead' }, 'Nous vous rappelons sous 24' + NB + 'heures ouvrées, ' + (c.creneau === 'peu importe' ? '' : c.creneau + ', ') + 'au ' + c.coord.tel + '.'),
      el('p', { class: 'cm-numero' }, el('span', null, c.demo ? 'Numéro de démonstration' : 'Numéro de commande'), el('b', null, c.numero)),
      c.demo && el('div', { class: 'cm-demo', role: 'note' }, el('span', { class: 'a-prov' }, 'Démonstration'),
        el('p', null, 'Ceci est une démonstration : aucun contrat n’est conclu, aucun paiement n’a eu lieu, rien n’a été envoyé.')),
      el('section', { class: 'cm-bloc' }, el('div', { class: 'cm-bloc-t' }, el('h3', null, 'La suite, en trois temps')),
        el('ol', { class: 'cm-suite' },
          etape('01', 'Le rappel', 'Sous 24' + NB + 'h ouvrées, une personne vous appelle pour fixer la visite de repérage.'),
          etape('02', 'La visite de repérage', 'Gratuite. Nous regardons le terrain, l’accès, le point d’eau. Si la formule ne convient pas : devis adapté, ou annulation et remboursement.'),
          etape('03', 'Le premier passage', 'À la date convenue ensemble, au plus tôt le 15e jour après la commande.'))),
      el('section', { class: 'cm-bloc' }, el('div', { class: 'cm-bloc-t' }, el('h3', null, 'Votre commande')), recap(c.lignes, c.sommes)),
      el('p', { class: 'a-note cm-apres' }, 'Vous avez 14 jours pour changer d’avis, sans donner de raison : ', lienDehors(page('retractation'), 'Renoncer au contrat ici'), '. ',
        c.demo ? 'En conditions réelles, un e-mail part sans attendre avec ce récapitulatif, les conditions générales et le formulaire de rétractation.'
          : 'Un e-mail vous est envoyé avec ce récapitulatif, les conditions générales et le formulaire de rétractation.'),
      el('div', { class: 'cm-actions' }, el('button', { type: 'button', class: 'a-bt', onclick: fermer }, 'Revenir au site'))];
  }

  function rendre(focus) {
    if (!racine) return;
    const vues = [vuePanier, vueCoord, vuePaiement, vueMerci];
    const contenu = vues[temps - 1]();
    racine.dataset.temps = temps;
    corps.replaceChildren(...contenu.flat().filter(Boolean));
    if (focus && ouvert) { corps.scrollTop = 0; const t = corps.querySelector('#cm-titre'); if (t) t.focus({ preventScroll: true }); }
  }

  /* ---------- API ---------- */
  function ajouter(l, options) {
    l = l || {};
    let ligne;
    if (l.type === 'forfait') {
      const f = forfait(l.code), d = String(l.duree || '');
      if (!f || !f.prix_mois_ttc || !f.prix_mois_ttc[d] || !(f.prix_mois_ttc[d][l.surface] > 0)) return refus(l);
      ligne = { type: 'forfait', code: f.code, duree: Number(d), surface: l.surface, debut: (new Date().getMonth() + 1) % 12 };
    } else if (l.type === 'pack') {
      const p = pack(l.code); if (!p || !(p.prix_ttc > 0)) return refus(l);
      ligne = { type: 'pack', code: p.code };
    } else return refus(l);
    const p = lire(), nouveau = detail(ligne);
    const ancien = p.lignes.map(detail).find(d => d && d.type === ligne.type && (ligne.type === 'forfait' || d.code === ligne.code));
    p.lignes = p.lignes.filter(x => detail(x) && !(x.type === ligne.type && (ligne.type === 'forfait' || x.code === ligne.code)));
    p.lignes.push(ligne);
    garder(p);
    if (!ancien) avis = nouveau.nom + ' est dans le panier.';
    else if (ligne.type === 'pack') avis = '«' + NB + nouveau.nom + ' » était déjà dans le panier. Une fois suffit.';
    else if (ancien.code === nouveau.code && ancien.duree === nouveau.duree && ancien.surface === nouveau.surface) avis = nouveau.nom + ' était déjà dans le panier.';
    else if (ancien.code === nouveau.code) avis = nouveau.nom + ' mis à jour : ' + nouveau.sous + '.';
    else avis = 'Un seul forfait à la fois : ' + nouveau.court + ' remplace ' + ancien.court + '. Un jardin n’a pas deux jardiniers.';
    temps = 1; faite = null;
    if (!(options && options.silencieux)) ouvrir(); else if (ouvert) rendre(false);
    return true;
  }
  function refus(l) { if (window.console) console.warn('EtsCommande.ajouter : offre inconnue', l); return false; }

  window.EtsCommande = { ajouter, ouvrir: () => ouvrir(), nombre };

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-panier]');
    if (!b || (racine && racine.contains(b))) return;
    e.preventDefault(); ouvrir(b);
  });
  window.addEventListener('storage', e => { if (e.key === CLE || e.key === null) { secours = null; pastilles(); if (ouvert && temps < 4) rendre(false); } });
  const pret = () => { monter(); pastilles(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pret); else pret();
})();

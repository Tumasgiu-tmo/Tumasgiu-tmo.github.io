/* ETS Client : passages, demandes, offres et compte. */
(() => {
  'use strict';
  const P = { cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', doc: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', chat: '<path d="M4 5h16v12H9l-5 4z"/>', gift: '<path d="M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C9 9 7 4 10 4c2 0 2 5 2 5s0-5 2-5c3 0 1 5-2 5"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-8 16-8 16 0"/>' };
  const NAV = [['home', 'home', 'Accueil'], ['pass', 'cal', 'Passages'], ['docs', 'doc', 'Documents'], ['req', 'chat', 'Demandes'], ['moi', 'user', 'Compte']];
  const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const jour = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dans = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const $ = document.getElementById('app');
  let api = window.ETSClient, moi = null, data = null, tab = 'home', demo = false, erreur = '', info = '', occupe = false, brouillon = { sujet: 'Jardin', message: '' };
  let filtre = 'devis', photos = {}, resa = 'Jardin';
  const SERVICES = { Jardin: 'jardin', Terrasse: 'terrasse', 'Allée': 'allee' };
  // La touche de couleur d'un service ; anthracite quand l'offre vaut pour tout.
  const teinte = nom => SERVICES[nom] || Object.values(SERVICES).find(k => String(nom || '').toLowerCase().includes(k === 'allee' ? 'allée' : k)) || 'tout';
  const marquer = (html, s) => html.replace('class="card pad"', `class="card pad service ${s}"`);

  /* Démonstration : tout reste sur l'appareil, rien n'est envoyé. */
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

  const card = (titre, sous, tag, extra = '') => `<article class="card pad"><p class="title">${titre}</p>${sous ? `<p class="mute" style="margin-top:6px">${sous}</p>` : ''}${tag ? `<div class="tags"><span class="tag">${tag}</span></div>` : ''}${extra}</article>`;
  const tete = t => `<header class="head"><h1>${t}</h1></header>`;
  const vide = t => `<div class="card pad mute">${t}</div>`;
  const euros = v => Number(v).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const date = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR') : '';
  const prochains = () => data.passages.filter(p => !p.termine && p.date >= dans(0)).sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
  const bouton = (a, v, t, style = 'lien') => `<button class="${style}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
  const passage = p => marquer(card(esc(jour(p.date)) + ' à ' + esc(p.heure), esc(p.titre) + (p.duree ? ' · ' + esc(p.duree) : ''), p.termine ? 'Réalisé' : 'Prévu'), teinte(p.type || p.titre));
  const boutonsResa = () => `<div class="services">${Object.keys(SERVICES).map(n => `<button class="card service ${SERVICES[n]}" data-a="resa" data-v="${n}">${n}</button>`).join('')}</div>`;
  // La prestation d'un coupon est écrite en tête de son détail ; sans cette mention, pas de couleur.
  const carteCoupon = c => {
    const m = /^Valable pour : (Jardin|Terrasse|Allée|Toutes prestations)\. ?/.exec(c.detail || '');
    const html = card(esc(c.titre), esc(m ? c.detail.slice(m[0].length) : c.detail) + (c.expire_le ? `<br><span class="s">Valable jusqu’au ${date(c.expire_le)}</span>` : ''), [m && esc(m[1]), c.code && 'Code : ' + esc(c.code)].filter(Boolean).join(' · '));
    return m ? marquer(html, teinte(m[1])) : html;
  };
  function detail(p) {
    if (!p.termine) return `<div class="actions">${bouton('agenda', p.id, 'Ajouter à mon agenda')}${data.demandes ? bouton('creneau', p.id, 'Changer le créneau') : ''}</div>`;
    if (!data.avis) return '';
    const ph = photos[p.id], note = data.avis.find(a => a.passage_id === p.id)?.note || 0;
    const images = (titre, l) => l.length ? `<p class="s mute">${titre}</p><div class="photos">${l.map(u => `<img src="${esc(u)}" alt="Photo ${titre.toLowerCase()}">`).join('')}</div>` : '';
    return `<div class="actions">${ph ? (ph.av.length + ph.ap.length ? images('Avant', ph.av) + images('Après', ph.ap) : '<p class="s mute">Pas de photo pour ce passage.</p>') : bouton('photos', p.id, 'Voir les photos')}
      <p class="s mute">${note ? 'Votre note' : 'Notez ce passage'}</p><div class="etoiles">${[1, 2, 3, 4, 5].map(n => `<button data-a="noter" data-v="${esc(p.id)}" data-n="${n}" aria-label="${n} sur 5" aria-pressed="${n <= note}">${n <= note ? '★' : '☆'}</button>`).join('')}</div></div>`;
  }
  const avecDetail = p => passage(p).replace('</article>', detail(p) + '</article>');
  const saison = () => { const t = theme(); return t ? `<div class="season" style="--tint:${t.tint}"><svg viewBox="0 0 24 24" aria-hidden="true">${t.i}</svg><span><b>${t.t}</b>${t.m}</span></div>` : ''; };
  const coupons = () => data.coupons.filter(c => !c.utilise_le && (!c.expire_le || c.expire_le >= dans(0)));
  const aFaire = () => [...(data.devis || []).filter(d => d.etat === 'Envoyé').map(d => ['devis', 'Un devis attend votre réponse', d.objet]),
    ...(data.factures || []).filter(f => f.etat === 'Émise').map(f => ['factures', 'Facture à régler', f.numero + ' · ' + euros(f.montant_ttc)])];
  const DOCS = {
    devis: ['Devis', d => card(esc(d.objet), `${esc(d.numero)} · ${euros(d.montant_ttc)} TTC`, esc(d.etat === 'Envoyé' ? 'En attente de votre réponse' : d.etat),
      d.etat === 'Envoyé' && data.demandes ? `<div class="actions">${bouton('devis', d.id + '|oui', 'Je suis d’accord', 'cta')}${bouton('devis', d.id + '|non', 'Je ne donne pas suite')}</div>` : '')],
    factures: ['Factures', f => card('Facture ' + esc(f.numero), `${euros(f.montant_ttc)} TTC · du ${date(f.date)}${f.etat === 'Émise' && f.echeance ? ' · à régler avant le ' + date(f.echeance) : ''}`, esc(f.etat === 'Émise' ? 'À régler' : f.etat))],
    contrats: ['Contrat', c => card(esc(c.formule), `${esc(c.periodicite)}${c.debut ? '<br>Du ' + date(c.debut) : ''}${c.fin ? ' au ' + date(c.fin) : ''}`, esc(c.etat))],
    documents: ['Autres', d => card(esc(d.titre), esc(d.categorie), '', /^https:\/\//.test(d.lien) ? `<a class="lien" href="${esc(d.lien)}" target="_blank" rel="noopener noreferrer">Ouvrir</a>` : '')],
  };

  const VUES = {
    home() {
      const p = prochains()[0], neuves = data.annonces.filter(a => !a.lu).length;
      return tete('Mon jardin') + `<div class="who"><img src="icon-192.png" alt="" style="width:46px;height:46px;border-radius:12px"><span><b style="display:block">Bonjour ${esc(moi.nom)}</b><span class="s mute">ETS Entretien</span></span></div>${saison()}
        <h2>Prochain passage</h2>${p ? avecDetail(p) : vide('Aucun passage prévu pour le moment.')}
        ${aFaire().length ? `<h2>À faire</h2><div class="stack">${aFaire().map(x => `<button class="card todo" data-a="docs" data-v="${x[0]}"><span><span style="display:block">${x[1]}</span><span class="s mute">${esc(x[2])}</span></span>›</button>`).join('')}</div>` : ''}
        ${data.demandes ? `<h2>Réserver</h2>${boutonsResa()}${bouton('tab', 'req', 'Une autre question ?')}` : ''}
        ${coupons().length ? `<h2>Mes coupons</h2><div class="stack">${coupons().map(carteCoupon).join('')}</div>` : ''}
        ${data.annonces.length ? `<h2>Messages d’ETS${neuves ? ' · ' + neuves + ' à lire' : ''}</h2><div class="stack">${data.annonces.map(a => card(esc(a.titre), esc(a.texte), '', a.lu ? '' : `<button class="cta" data-a="lire" data-v="${esc(a.id)}" style="margin-top:12px">Marquer comme lu</button>`)).join('')}</div>` : ''}`;
    },
    pass() {
      const faits = data.passages.filter(p => p.termine);
      return tete('Mes passages') + `<h2>À venir</h2><div class="stack">${prochains().length ? prochains().map(avecDetail).join('') : vide('Aucun passage prévu.')}</div>
        <h2>Réalisés</h2><div class="stack">${faits.length ? faits.map(avecDetail).join('') : vide('Aucun passage réalisé pour l’instant.')}</div>`;
    },
    docs() {
      if (!data.devis) return tete('Mes documents') + vide('Vos devis et factures seront bientôt disponibles ici.');
      const liste = data[filtre] || [];
      return tete('Mes documents') + `<div class="filters" style="margin-bottom:12px">${Object.keys(DOCS).map(k => `<button data-a="docs" data-v="${k}" class="${filtre === k ? 'on' : ''}" aria-pressed="${filtre === k}">${DOCS[k][0]}</button>`).join('')}</div><div class="stack">${liste.length ? liste.map(DOCS[filtre][1]).join('') : vide('Rien pour le moment.')}</div>`;
    },
    req() {
      if (!data.demandes) return tete('Mes demandes') + vide('Les demandes en ligne seront bientôt disponibles. En attendant, contactez ETS Entretien comme d’habitude.');
      return tete('Mes demandes') + `<form class="card pad service ${teinte(resa)}" data-f="resa"><p class="title" style="margin-bottom:10px">Réserver un passage</p><label class="f">Prestation<select name="service">${Object.keys(SERVICES).map(n => `<option${n === resa ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Jour souhaité<input type="date" name="jour" min="${dans(1)}" required></label><label class="f">Moment<select name="moment"><option>Matin</option><option>Après-midi</option><option>Peu importe</option></select></label><label class="f">Précision (facultatif)<input name="precision" maxlength="500"></label><button class="cta plein"${occupe ? ' disabled' : ''}>Demander ce créneau</button><p class="s mute" style="margin-top:8px">ETS confirme avant que le passage soit prévu.</p></form>
        <h2>Autre demande</h2><form class="card pad" data-f="demande"><label class="f">De quoi s’agit-il ?<select name="sujet">${['Jardin', 'Terrasse', 'Allée', 'Changer un créneau', 'Devis', 'Facture', 'Autre'].map(s => `<option${s === brouillon.sujet ? ' selected' : ''}>${s}</option>`).join('')}</select></label><label class="f">En quelques mots<textarea name="message" rows="3" maxlength="1000" required>${esc(brouillon.message)}</textarea></label><button class="cta plein"${occupe ? ' disabled' : ''}>Envoyer la demande</button></form>
        <h2>Suivi</h2><div class="stack">${data.demandes.length ? data.demandes.map(d => card(esc(d.sujet), esc(d.message) + '<br><span class="s">' + esc(jour(d.cree_le)) + '</span>', esc(d.etat))).map((h, i) => marquer(h, teinte(data.demandes[i].sujet))).join('') : vide('Aucune demande pour l’instant.')}</div>`;
    },
    moi() {
      const c = data.coords;
      return tete('Mon compte') + `<div class="stack">${card(esc(moi.nom), demo ? 'Compte d’exemple' : 'Client ETS Entretien')}
        ${c ? `<form class="card pad" data-f="coords"><label class="f">Téléphone<input type="tel" name="telephone" maxlength="30" value="${esc(c.telephone)}" autocomplete="tel"></label><label class="f">Adresse d’intervention<input name="adresse" maxlength="200" value="${esc(c.adresse)}" autocomplete="street-address"></label><button class="cta plein">Enregistrer mes coordonnées</button></form>` : ''}
        ${card('Comment déplacer un passage ?', 'Dans Passages, « Changer le créneau ». ETS confirme avant tout changement.')}
        ${card('Que préparer avant notre venue ?', 'Un accès au jardin et un point d’eau. Le café reste facultatif.')}
        <form class="card pad" data-f="mdp"><label class="f">Nouveau mot de passe<input type="password" name="mdp" minlength="8" autocomplete="new-password" required></label><button class="cta plein">Changer le mot de passe</button></form>
        <button class="cta dark plein" data-a="sortir">Se déconnecter</button>${demo ? '' : '<button class="lien" data-a="supprimer">Supprimer mon compte</button>'}</div>`;
    },
  };

  function porte() {
    $.innerHTML = `<main class="flat"><div class="porte"><img src="icon-192.png" alt=""><h1>ETS Client</h1>
      ${api ? `<form data-f="connexion"><label class="f">E-mail<input type="email" name="email" autocomplete="username" required></label><label class="f">Mot de passe<input type="password" name="mdp" autocomplete="current-password" required></label><p class="erreur" role="alert">${esc(erreur)}</p><button class="cta plein"${occupe ? ' disabled' : ''}>Se connecter</button></form>
      <p class="s mute" style="margin-top:12px;text-align:center">Votre compte est créé par ETS Entretien.</p>` : ''}
      <button class="lien" data-a="demo">Voir la démonstration</button></div></main>`;
  }
  function rendre() {
    if (!moi || !data) return porte();
    const y = $.querySelector('main')?.scrollTop || 0;
    $.innerHTML = `${demo ? '<div class="demo">Démonstration · données d’exemple, rien n’est envoyé</div>' : ''}<main><div class="wrap" style="max-width:640px;margin:0 auto">${erreur ? `<p class="erreur" role="alert">${esc(erreur)}</p>` : ''}${VUES[tab]()}</div></main>
      <nav class="nav" aria-label="Navigation">${NAV.map(n => `<button data-a="tab" data-v="${n[0]}" class="${tab === n[0] ? 'on' : ''}"${tab === n[0] ? ' aria-current="page"' : ''}>${ic(n[1])}<span>${n[2]}</span></button>`).join('')}</nav>${info ? `<div class="toast" role="status">${esc(info)}</div>` : ''}`;
    $.querySelector('main').scrollTop = y;
  }
  let minuteur;
  function dire(t) { info = t; clearTimeout(minuteur); minuteur = setTimeout(() => { info = ''; const el = $.querySelector('.toast'); if (el) el.remove(); }, 2800); }
  async function charger() { data = await api.tout(); }
  async function faire(action, message) {
    if (occupe) return;
    occupe = true; erreur = '';
    try { await action(); if (moi) await charger(); if (message) dire(message); }
    catch (e) { erreur = e.message; }
    occupe = false; rendre();
  }
  function quitter() { photos = {}; moi = data = null; tab = 'home'; if (demo) { demo = false; api = window.ETSClient; } }

  /* Fichier d'agenda lu par les téléphones et les ordinateurs, fabriqué sur place. */
  function agenda(p) {
    const net = t => String(t).replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ');
    const quand = p.date.replace(/-/g, '') + 'T' + p.heure.replace(':', '') + '00';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ETS//Client//FR', 'BEGIN:VEVENT', 'UID:' + p.id + '@ets', 'DTSTAMP:' + quand, 'DTSTART:' + quand, 'DURATION:PT1H', 'SUMMARY:' + net('ETS : ' + p.titre), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); l.download = 'passage-ets.ics'; l.click();
  }

  $.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, v = Object.fromEntries(new FormData(f));
    if (f.dataset.f === 'connexion') return faire(async () => { moi = await api.connexion(v.email, v.mdp); });
    if (f.dataset.f === 'mdp') return faire(() => api.changerMotDePasse(v.mdp), 'Mot de passe changé.');
    if (f.dataset.f === 'coords') return faire(() => api.enregistrerCoordonnees(v.telephone.trim(), v.adresse.trim()), 'Coordonnées enregistrées.');
    if (f.dataset.f === 'resa') return faire(() => api.demander('Réservation ' + v.service, `Jour souhaité : ${new Date(v.jour + 'T12:00').toLocaleDateString('fr-FR')}, ${v.moment.toLowerCase()}. ${v.precision.trim()}`.trim()), 'Réservation demandée. ETS vous confirme le créneau.');
    // La saisie est gardée si l'envoi échoue.
    brouillon = v;
    faire(async () => { await api.demander(v.sujet, v.message.trim()); brouillon = { sujet: 'Jardin', message: '' }; }, 'Demande envoyée.');
  });
  /* Retour sans bouton : glisser depuis le bord gauche (ou le geste du téléphone) revient à l'écran d'avant. */
  let dernierRetour = 0;
  const ecran = () => ({ tab, filtre: tab === 'docs' ? filtre : undefined });
  history.replaceState(ecran(), '');
  const noter_ecran = () => { const s = history.state || {}, n = ecran(); if (s.tab !== n.tab || s.filtre !== n.filtre) history.pushState(n, ''); };
  window.addEventListener('popstate', e => {
    dernierRetour = Date.now();
    if (!moi || !data) return;
    tab = e.state?.tab || 'home'; if (e.state?.filtre !== undefined) filtre = e.state.filtre; erreur = ''; rendre();
    const m = $.querySelector('main'); m.scrollTop = 0; m.classList.add('retour-arrive');
  });
  let geste = null;
  const lacher = () => { const m = $.querySelector('main'); if (m) { m.style.transition = 'transform .2s'; m.style.transform = ''; } geste = null; };
  document.addEventListener('touchstart', e => { const c = e.touches[0]; geste = c.clientX <= 28 && e.touches.length === 1 && history.state?.tab !== 'home' ? { x: c.clientX, y: c.clientY, d: 0 } : null; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!geste) return;
    const c = e.touches[0], dx = c.clientX - geste.x, dy = Math.abs(c.clientY - geste.y);
    if (dy > 40 && dy > dx) return lacher();
    geste.d = dx; const m = $.querySelector('main'); if (m && dx > 0) { m.style.transition = 'none'; m.style.transform = `translateX(${Math.min(dx, 140)}px)`; }
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (!geste) return;
    const assez = geste.d > 70, depuis = Date.now(); lacher();
    // Si le téléphone a déjà fait le retour lui-même, on ne revient pas deux fois.
    if (assez) setTimeout(() => { if (dernierRetour < depuis - 300) history.back(); }, 250);
  });
  document.addEventListener('touchcancel', lacher);

  $.addEventListener('click', e => {
    queueMicrotask(noter_ecran);
    const b = e.target.closest('[data-a]'); if (!b) return;
    const { a, v } = b.dataset;
    if (a === 'demo') { demo = true; api = exemple(); moi = { nom: 'Camille' }; return faire(async () => {}); }
    if (a === 'tab') { tab = v; erreur = ''; rendre(); $.querySelector('main').scrollTop = 0; return; }
    if (a === 'resa') { resa = v; tab = 'req'; rendre(); $.querySelector('main').scrollTop = 0; return; }
    const trouve = id => data.passages.find(p => p.id === id);
    if (a === 'creneau') { const p = trouve(v); tab = 'req'; brouillon = { sujet: 'Changer un créneau', message: `Passage du ${jour(p.date)} à ${p.heure} : ` }; return rendre(); }
    if (a === 'agenda') return agenda(trouve(v));
    if (a === 'docs') { filtre = v; tab = 'docs'; return rendre(); }
    if (a === 'photos') return faire(async () => { photos[v] = await api.photos(v); });
    if (a === 'noter') return faire(() => api.noter(v, +b.dataset.n, ''), 'Merci pour votre note.');
    if (a === 'devis') {
      const [id, choix] = v.split('|'), d = data.devis.find(x => x.id === id);
      if (!confirm(choix === 'oui' ? 'Prévenir ETS que vous êtes d’accord avec ce devis ? La signature se fera ensuite.' : 'Prévenir ETS que vous ne donnez pas suite ?')) return;
      return faire(() => api.demander('Devis', `${choix === 'oui' ? 'Je suis d’accord avec' : 'Je ne donne pas suite à'} : ${d.objet} (${d.numero})`), 'ETS est prévenu.');
    }
    if (a === 'lire') return faire(() => api.lire(v));
    if (a === 'sortir') return faire(async () => { await api.deconnexion(); quitter(); });
    if (a === 'supprimer' && confirm('Supprimer définitivement votre compte ? Cette action ne peut pas être annulée.')) return faire(async () => { await api.supprimerCompte(); quitter(); });
  });
  // Au retour dans l'application, on relit (sauf pendant une saisie).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && moi && !demo && !$.contains(document.activeElement?.closest('form'))) faire(async () => {});
  });

  rendre();
  const lancer = () => api ? faire(async () => { moi = await api.demarrer(); }) : undefined;
  if (window.ETSOuverture) window.addEventListener('load', () => ETSOuverture.jouer({ nom: 'CLIENT', charger: () => Promise.resolve(lancer()) })); else lancer();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();

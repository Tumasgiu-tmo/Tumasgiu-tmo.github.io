/* ETS Client : passages, demandes, offres et compte. */
(() => {
  'use strict';
  const P = { home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', chat: '<path d="M4 5h16v12H9l-5 4z"/>', gift: '<path d="M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C9 9 7 4 10 4c2 0 2 5 2 5s0-5 2-5c3 0 1 5-2 5"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-8 16-8 16 0"/>' };
  const NAV = [['home', 'home', 'Accueil'], ['req', 'chat', 'Demandes'], ['offres', 'gift', 'Offres'], ['moi', 'user', 'Compte']];
  const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const jour = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dans = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const $ = document.getElementById('app');
  let api = window.ETSClient, moi = null, data = null, tab = 'home', demo = false, erreur = '', info = '', occupe = false, brouillon = { sujet: 'Jardin', message: '' };

  /* Démonstration : tout reste sur l'appareil, rien n'est envoyé. */
  function exemple() {
    const d = { passages: [{ id: 'p1', date: dans(3), heure: '09:00', duree: '2 h', titre: 'Entretien du jardin', termine: false }, { id: 'p2', date: dans(-27), heure: '14:00', duree: '2 h', titre: 'Terrasse et allée', termine: true }],
      annonces: [{ id: 'a1', titre: 'Vos passages d’hiver', texte: 'Exemple : les horaires peuvent changer en cas de pluie.', cree_le: dans(-2), lu: false }],
      coupons: [{ id: 'c1', titre: 'Offre de bienvenue (exemple)', detail: 'Donnée fictive.', code: 'EXEMPLE', expire_le: dans(60), utilise_le: null }],
      demandes: [{ id: 'd1', sujet: 'Jardin', message: 'Tailler la haie côté rue', etat: 'En cours', cree_le: dans(-8) }] };
    return { tout: async () => d, lire: async id => { d.annonces.find(a => a.id === id).lu = true; }, demander: async (sujet, message) => { d.demandes.unshift({ id: String(Date.now()), sujet, message, etat: 'Reçue', cree_le: dans(0) }); },
      changerMotDePasse: async () => {}, deconnexion: async () => {}, supprimerCompte: async () => {} };
  }

  const card = (titre, sous, tag, extra = '') => `<article class="card pad"><p class="title">${titre}</p>${sous ? `<p class="mute" style="margin-top:6px">${sous}</p>` : ''}${tag ? `<div class="tags"><span class="tag">${tag}</span></div>` : ''}${extra}</article>`;
  const tete = t => `<header class="head"><h1>${t}</h1></header>`;
  const vide = t => `<div class="card pad mute">${t}</div>`;
  const passage = p => card(esc(jour(p.date)) + ' à ' + esc(p.heure), esc(p.titre) + (p.duree ? ' · ' + esc(p.duree) : ''), p.termine ? 'Réalisé' : 'Prévu');
  const saison = () => { const t = theme(); return t ? `<div class="season" style="--tint:${t.tint}"><svg viewBox="0 0 24 24" aria-hidden="true">${t.i}</svg><span><b>${t.t}</b>${t.m}</span></div>` : ''; };
  const coupons = () => data.coupons.filter(c => !c.utilise_le && (!c.expire_le || c.expire_le >= dans(0)));

  const VUES = {
    home() {
      const a_venir = data.passages.filter(p => !p.termine && p.date >= dans(0)).sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
      const faits = data.passages.filter(p => p.termine).slice(0, 5), neuves = data.annonces.filter(a => !a.lu).length;
      return tete('Mon jardin') + `<div class="who"><img src="icon-192.png" alt="" style="width:46px;height:46px;border-radius:12px"><span><b style="display:block">Bonjour ${esc(moi.nom)}</b><span class="s mute">ETS Entretien</span></span></div>${saison()}
        <h2>Prochain passage</h2>${a_venir.length ? passage(a_venir[0]) + (data.demandes ? '<button class="lien" data-a="creneau">Demander un autre créneau</button>' : '') : vide('Aucun passage prévu pour le moment.')}
        ${neuves ? `<h2>Nouveau</h2><button class="card todo" data-a="tab" data-v="offres"><span>${neuves} message${neuves > 1 ? 's' : ''} d’ETS à lire</span>›</button>` : ''}
        ${faits.length ? `<h2>Passages réalisés</h2><div class="stack">${faits.map(passage).join('')}</div>` : ''}`;
    },
    req() {
      if (!data.demandes) return tete('Mes demandes') + vide('Les demandes en ligne seront bientôt disponibles. En attendant, contactez ETS Entretien comme d’habitude.');
      return tete('Mes demandes') + `<form class="card pad" data-f="demande"><label class="f">De quoi s’agit-il ?<select name="sujet">${['Jardin', 'Terrasse', 'Allée', 'Changer un créneau', 'Autre'].map(s => `<option${s === brouillon.sujet ? ' selected' : ''}>${s}</option>`).join('')}</select></label><label class="f">En quelques mots<textarea name="message" rows="3" maxlength="1000" required>${esc(brouillon.message)}</textarea></label><button class="cta plein"${occupe ? ' disabled' : ''}>Envoyer la demande</button></form>
        <h2>Suivi</h2><div class="stack">${data.demandes.length ? data.demandes.map(d => card(esc(d.sujet), esc(d.message) + '<br><span class="s">' + esc(jour(d.cree_le)) + '</span>', esc(d.etat))).join('') : vide('Aucune demande pour l’instant.')}</div>`;
    },
    offres() {
      return tete('Offres et messages') + `<h2>Mes coupons</h2><div class="stack">${coupons().length ? coupons().map(c => card(esc(c.titre), esc(c.detail) + (c.expire_le ? `<br><span class="s">Valable jusqu’au ${esc(jour(c.expire_le))}</span>` : ''), c.code ? 'Code : ' + esc(c.code) : '')).join('') : vide('Aucun coupon pour le moment.')}</div>
        <h2>Messages d’ETS</h2><div class="stack">${data.annonces.length ? data.annonces.map(a => card(esc(a.titre), esc(a.texte), '', a.lu ? '' : `<button class="cta" data-a="lire" data-v="${esc(a.id)}" style="margin-top:12px">Marquer comme lu</button>`)).join('') : vide('Aucun message.')}</div>`;
    },
    moi() {
      return tete('Mon compte') + `<div class="stack">${card(esc(moi.nom), demo ? 'Compte d’exemple' : 'Client ETS Entretien')}
        <form class="card pad" data-f="mdp"><label class="f">Nouveau mot de passe<input type="password" name="mdp" minlength="8" autocomplete="new-password" required></label><button class="cta plein">Changer le mot de passe</button></form>
        ${card('Que préparer avant notre venue ?', 'Un accès au jardin et un point d’eau. Le café reste facultatif.')}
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
  function quitter() { moi = data = null; tab = 'home'; if (demo) { demo = false; api = window.ETSClient; } }

  $.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, v = Object.fromEntries(new FormData(f));
    if (f.dataset.f === 'connexion') return faire(async () => { moi = await api.connexion(v.email, v.mdp); });
    if (f.dataset.f === 'mdp') return faire(() => api.changerMotDePasse(v.mdp), 'Mot de passe changé.');
    // La saisie est gardée si l'envoi échoue.
    brouillon = v;
    faire(async () => { await api.demander(v.sujet, v.message.trim()); brouillon = { sujet: 'Jardin', message: '' }; }, 'Demande envoyée.');
  });
  $.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const { a, v } = b.dataset;
    if (a === 'demo') { demo = true; api = exemple(); moi = { nom: 'Camille' }; return faire(async () => {}); }
    if (a === 'tab') { tab = v; erreur = ''; rendre(); $.querySelector('main').scrollTop = 0; return; }
    if (a === 'creneau') { tab = 'req'; brouillon.sujet = 'Changer un créneau'; return rendre(); }
    if (a === 'lire') return faire(() => api.lire(v));
    if (a === 'sortir') return faire(async () => { await api.deconnexion(); quitter(); });
    if (a === 'supprimer' && confirm('Supprimer définitivement votre compte ? Cette action ne peut pas être annulée.')) return faire(async () => { await api.supprimerCompte(); quitter(); });
  });
  // Au retour dans l'application, on relit (sauf pendant une saisie).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && moi && !demo && !$.contains(document.activeElement?.closest('form'))) faire(async () => {});
  });

  rendre();
  if (api) faire(async () => { moi = await api.demarrer(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();

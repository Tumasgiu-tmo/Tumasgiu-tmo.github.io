/* Application ETS : une seule connexion, puis l'espace collaborateur ou l'espace client selon le compte. */
(() => {
  'use strict';
  const $ = document.getElementById('app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const jour = (d, o) => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('fr-FR', o || { weekday: 'long', day: 'numeric', month: 'long' });
  const dans = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const lire = (k, v) => { try { return localStorage.getItem(k) ?? v; } catch (e) { return v; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  const P = {
    home: '<path d="M3 11l9-7 9 7v9H3z"/>', users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 8M19 15c2 1 3 3 3 6"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', chat: '<path d="M4 5h16v12H9l-5 4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-8 16-8 16 0"/>', tool: '<path d="M14 6a4 4 0 005 5l-9 9-4-4 9-9z"/>',
    mower: '<circle cx="7" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M4 15l2-6h9l3 6M10 9L6 3H3"/>', truck: '<path d="M2 7h12v10H2zM14 10h4l4 4v3h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    bank: '<path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18"/>', folder: '<path d="M3 6h6l2 3h10v10H3z"/>', bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4"/>',
    eden: '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>', auto: '<path d="M13 2L4 14h7l-1 8 10-13h-7z"/>',
    lune: '<path d="M20 14.5A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.5z"/>', image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M4 18l6-5 4 3 3-2 4 4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', team: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-8 16-8 16 0"/>',
    tele: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'
  };
  const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
  const initiales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(m => m[0]).join('').toUpperCase();

  let moi = null, demo = false, espace = null, equipe = null, client = null, api = window.ETS;
  let erreur = '', occupe = false, chargement = true, connecte = 'connexion', brouillonCo = { email: '', nom: '' }, info = '';
  let vue = 'home', params = null, profondeur = 0, feuilleOuverte = null;

  /* ------------------------------------------------ jour, nuit, repos des yeux */
  const systeme = matchMedia('(prefers-color-scheme: dark)');
  let yeux = lire('etsapp-yeux', '0') === '1', fondPret = false;
  function theme() {
    const n = yeux || systeme.matches || window.ETSFonds?.moment?.() !== 'reel';
    document.documentElement.dataset.theme = n ? 'sombre' : 'clair';
    document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = n ? '#141A26' : '#E9EDF4'; });
  }
  function reposDesYeux(v) {
    yeux = v; ecrire('etsapp-yeux', v ? '1' : '0'); theme(); document.documentElement.classList.toggle('ets-nuit', v);
    if (fondPret && window.ETSFonds?.nuit) ETSFonds.nuit(v);
    $.querySelector('.rond.lune')?.setAttribute('aria-pressed', String(v));
  }
  systeme.addEventListener?.('change', theme);
  theme();

  /* Un peu plus d'opacité seulement derrière les titres posés sur une partie du paysage qui les gênerait. */
  let attente = 0;
  function voiler() {
    if (attente) return;
    attente = setTimeout(() => {
      attente = 0;
      const F = window.ETSFonds, nuit = document.documentElement.dataset.theme === 'sombre';
      if (!fondPret || !F?.voile) return;
      $.querySelectorAll('.tt>div:first-child,.col>h2,.note,.porte>h1,.porte>p').forEach(el => {
        const v = F.voile(el, { texte: nuit ? 'blanc' : 'anthracite', fond: nuit ? [24, 34, 56] : [226, 234, 248], mini: 0, maxi: 0.8, contraste: 4.5 });
        el.style.setProperty('--voile', v && v.opacite > 0.06 ? v.opacite.toFixed(2) : '0');
      });
    }, 120);
  }
  document.addEventListener('ets-clarte', voiler);
  document.addEventListener('ets-fond', () => { theme(); voiler(); });

  /* ------------------------------------------------ outils communs */
  const tete = (t, s = '', avatar = false) => `<header class="tt"><div>${s ? `<small>${avatar ? '<img class="marque nuit" src="logo-blanc.png" alt="ETS"><img class="marque jour" src="logo-noir.png" alt="ETS">' : ''}${esc(s)}</small>` : ''}<h1>${esc(t)}</h1></div>${avatar ? `<button class="av" data-aller="reglages" aria-label="Mon compte">${esc(initiales(moi?.nom))}</button>` : ''}</header>`;
  function dire(t) {
    info = t;
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = t; el.classList.add('vu'); clearTimeout(dire.m); dire.m = setTimeout(() => el.classList.remove('vu'), 3200);
  }
  async function faire(action, message) {
    if (occupe) return false;
    occupe = true; erreur = ''; let ok = false;
    try { await action(); if (moi && espace) await espace.charger(); if (message) dire(message); ok = true; }
    catch (e) { erreur = e.message; if (moi) dire(e.message); }
    occupe = false; rendre(); return ok;
  }

  /* ------------------------------------------------ navigation */
  const NAV_CLIENT = [['home', 'home', 'Accueil'], ['pass', 'cal', 'Passages'], ['docs', 'doc', 'Documents'], ['req', 'chat', 'Demandes'], ['moi', 'user', 'Compte']];
  const onglets = () => moi.espace === 'client' ? NAV_CLIENT : equipe.onglets();
  function aller(v, p = null, remplacer = false) {
    if (v === vue && String(p) === String(params)) { const m = $.querySelector('main'); if (m) m.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    vue = v; params = p; erreur = '';
    if (!remplacer) profondeur++;
    history[remplacer ? 'replaceState' : 'pushState']({ v, p, i: profondeur }, '');
    rendre(); const m = $.querySelector('main'); if (m) m.scrollTop = 0;
  }
  addEventListener('popstate', e => {
    if (feuilleOuverte) { feuilleOuverte(); if (e.state?.i === profondeur && !e.state?.feuille) return; }
    if (!moi) return;
    const s = e.state || { v: 'home', p: null, i: 0 };
    vue = s.v; params = s.p; profondeur = s.i; erreur = ''; rendre();
    const m = $.querySelector('main'); if (m) { m.scrollTop = 0; m.classList.add('arrive'); }
  });

  /* Feuille du bas : se ferme en touchant à côté, en la tirant vers le bas ou avec le geste de retour. */
  function feuille(contenu, valider) {
    feuilleOuverte?.();
    const d = document.createElement('div'); d.className = 'voile';
    d.innerHTML = `<div class="feuille g" role="dialog" aria-modal="true"><div class="poignee"></div>${contenu}</div>`;
    document.body.append(d);
    const f = d.firstChild;
    history.pushState({ feuille: true, v: vue, p: params, i: profondeur }, '');
    feuilleOuverte = () => { feuilleOuverte = null; d.remove(); };
    const fermer = () => { if (feuilleOuverte) { feuilleOuverte(); history.back(); } };
    d.addEventListener('click', e => { if (e.target === d) fermer(); });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });
    let y = null;
    f.addEventListener('touchstart', e => { y = f.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    f.addEventListener('touchmove', e => { if (y !== null) { const dy = e.touches[0].clientY - y; f.style.transform = dy > 0 ? `translateY(${dy}px)` : ''; } }, { passive: true });
    f.addEventListener('touchend', e => { if (y !== null && e.changedTouches[0].clientY - y > 90) fermer(); else f.style.transform = ''; y = null; });
    d.querySelector('form')?.addEventListener('submit', e => {
      e.preventDefault();
      const v = {}; new FormData(e.target).forEach((x, k) => { v[k] = String(x).trim(); });
      fermer(); setTimeout(() => valider(v), 80);
    });
    return { el: d, fermer };
  }
  const confirmer = (question, oui, suite) => { const x = feuille(`<h2>${esc(question)}</h2><form><button class="cta rouge">${esc(oui)}</button></form>`, suite); return x; };

  /* ------------------------------------------------ connexion et création de compte */
  function porte() {
    const e = `<p class="erreur" role="alert">${esc(erreur)}</p>`, pas = occupe ? ' disabled' : '';
    const email = `<input class="champ" type="email" name="email" placeholder="E-mail" autocomplete="username" value="${esc(brouillonCo.email)}" required aria-label="E-mail">`;
    const corps = !window.ETS ? '<p class="centre mute">Version d’essai sans serveur.</p>'
      : chargement ? '<p class="centre mute">Chargement…</p>'
      : connecte === 'creer' ? `<form data-f="creer" class="pile"><input class="champ" name="nom" placeholder="Prénom et nom" autocomplete="name" value="${esc(brouillonCo.nom)}" maxlength="80" required aria-label="Prénom et nom">${email}
          <input class="champ" type="password" name="mdp" placeholder="Mot de passe, 8 caractères au moins" minlength="8" autocomplete="new-password" required aria-label="Mot de passe">${e}<button class="cta"${pas}>Créer mon compte</button></form>
          <button class="lien" data-a="vers" data-v="connexion">J’ai déjà un compte</button>`
      : connecte === 'oubli' ? `<form data-f="oubli" class="pile">${email}${e}<button class="cta"${pas}>Recevoir un lien</button></form><button class="lien" data-a="vers" data-v="connexion">Revenir à la connexion</button>`
      : connecte === 'confirmer' ? `<p class="centre">Un e-mail vient de partir vers <b>${esc(brouillonCo.email)}</b>. Ouvre le lien reçu, puis connecte-toi.</p><button class="cta" data-a="vers" data-v="connexion">Se connecter</button>`
      : `<form data-f="connexion" class="pile">${email}<input class="champ" type="password" name="mdp" placeholder="Mot de passe" autocomplete="current-password" required aria-label="Mot de passe">${e}
          ${erreur.startsWith('E-mail ou mot de passe') ? '<button type="button" class="cta clair" data-a="vers" data-v="creer">Pas encore de compte ? Créer mon compte</button>' : ''}
          <button class="cta"${pas}>Se connecter</button></form>
          <button class="lien" data-a="vers" data-v="oubli">Mot de passe oublié</button><button class="lien" data-a="vers" data-v="creer">Créer un compte</button>`;
    $.innerHTML = `<main class="porte"><img src="icon-192.png" alt=""><h1>ETS</h1><p class="mute centre">Le même compte que sur le site</p><div class="g bloc">${corps}</div>
      <div class="essais"><span class="mute">Démonstration :</span><button class="lien" data-a="demo" data-v="client">client</button><button class="lien" data-a="demo" data-v="equipe">collaborateur</button></div></main>`;
  }

  /* ------------------------------------------------ rendu */
  function rendre() {
    const tele = vue === 'tele' && !!moi && espace === equipe && !!equipe?.pret() && !!window.ETSTele;
    if (!tele) window.ETSTele?.arreter();
    if (!moi || !espace?.pret()) { porte(); return voiler(); }
    if (tele) { $.innerHTML = ETSTele.html(equipe.tele(), { demo, rendre, quitter: () => history.back() }); return ETSTele.apres($); }
    const y = $.querySelector('main')?.scrollTop || 0;
    const reglage = vue === 'reglages' || vue === 'moi';
    let corps = reglage ? reglages() : (espace.vues[vue] || espace.vues.home)(params);
    const nav = onglets(), actif = espace.onglet ? espace.onglet(vue) : vue === 'reglages' ? 'moi' : vue;
    $.innerHTML = `${demo ? '<div class="demo">Démonstration · données d’exemple, rien n’est envoyé</div>' : ''}<main class="${espace === equipe ? '' : 'client'}${vue === 'home' ? ' accueil' : ''}"><div class="col">${erreur ? `<p class="erreur" role="alert">${esc(erreur)}</p>` : ''}${corps}</div></main>
      ${vue === 'home' ? `<button class="rond lune" aria-label="Repos des yeux" aria-pressed="${yeux}">${ic('lune')}</button>${espace === client ? '' : `<button class="rond paysage" aria-label="Fond d’écran">${ic('image')}</button><button class="rond tele-bouton" data-aller="tele" aria-label="Mode télé">${ic('tele')}</button>`}` : ''}
      <nav class="barre g" aria-label="Navigation">${nav.map(n => `<button data-aller="${n[0]}" class="${actif === n[0] ? 'on' : ''}"${actif === n[0] ? ' aria-current="page"' : ''}>${ic(n[1])}<span>${n[2]}</span></button>`).join('')}</nav>`;
    $.querySelector('main').scrollTop = y;
    const lune = $.querySelector('.rond.lune'), paysage = $.querySelector('.rond.paysage');
    if (lune) ETSGestes.appui(lune, { fort: () => reposDesYeux(!yeux), touche: () => dire('Appuie plus fort ou plus longtemps.') });
    if (paysage) ETSGestes.appui(paysage, {
      relache: () => window.ETSFonds?.contempler?.(true),
      touche: () => document.querySelector('.ets-fond-bouton')?.click()
    });
    espace.apres?.(vue, params);
    voiler();
  }

  /* ------------------------------------------------ réglages communs */
  const ICONES = [['Nuit', '#16171C', '#F3F0E8'], ['Ivoire', '#F3F0E8', '#16171C'], ['Bleu', '#46597A', '#FFFFFF'], ['Bleu nuit', '#2F3F5A', '#A9B9D1'], ['Jardin', '#7C8599', '#FFFFFF'], ['Craie', '#FFFFFF', '#46597A']];
  const CUBE = ['M0 143Q0 111 28 95L175 13Q198 0 221 13L379 100Q396 110 379 120L198 222 18 120Q0 110 0 143Z', 'M0 200L198 310 396 200V245L198 356 0 245Z', 'M0 290L198 400 396 290V298Q396 330 368 346L221 428Q198 441 175 428L28 346Q0 330 0 298Z'];
  const cube = c => `<svg viewBox="-122 -100 640 640" aria-hidden="true">${CUBE.map((d, i) => `<path d="${d}" fill="${c}"${i === 1 ? ' opacity=".75"' : ''}/>`).join('')}</svg>`;
  function appliquerIcone() {
    const n = lire('etsapp-icone', ''), c = ICONES.find(x => x[0] === n);
    if (!c) return;
    const t = document.createElement('canvas'); t.width = t.height = 180;
    const g = t.getContext('2d'); g.fillStyle = c[1]; g.fillRect(0, 0, 180, 180);
    g.translate(90, 90); g.scale(0.25, 0.25); g.translate(-198, -220); g.fillStyle = c[2];
    CUBE.forEach((d, i) => { g.globalAlpha = i === 1 ? 0.75 : 1; g.fill(new Path2D(d)); });
    const u = t.toDataURL('image/png');
    document.querySelectorAll('link[rel=apple-touch-icon],link[rel=icon]').forEach(l => { l.href = u; });
  }
  function reglages() {
    const choisi = lire('etsapp-icone', 'Nuit');
    const haut = moi.espace === 'client' ? client.vues.moi() : tete('Compte', moi.statut) + `<div class="g n ligne-compte"><b>${esc(moi.nom)}</b><span class="mute">${esc(moi.statut)}</span></div>
      <form class="g pile" data-f="mdp-equipe"><input class="champ" type="password" name="mdp" placeholder="Nouveau mot de passe" minlength="10" autocomplete="new-password" required aria-label="Nouveau mot de passe"><button class="cta">Changer le mot de passe</button></form>`;
    return haut + `<h2 class="titre-section">Icône de l’application</h2><div class="g"><div class="logos">${ICONES.map(c => `<button data-a="icone" data-v="${c[0]}" aria-pressed="${c[0] === choisi}"><i style="background:${c[1]}">${cube(c[2])}</i>${c[0]}</button>`).join('')}</div>
      <p class="s mute">Choisis la couleur avant d’ajouter ETS à l’écran d’accueil : le téléphone garde l’icône du moment de l’ajout.</p></div>
      <h2 class="titre-section">Affichage</h2><div class="g"><p>Le mode jour ou nuit suit le téléphone.</p><p class="s mute">Repos des yeux : appuie fort, ou longtemps, sur la lune de l’accueil. Le fond passe en nuit étoilée.</p></div>
      <p class="s mute centre">Logiciel entièrement étudié et développé par Cintu Communication.</p>
      ${moi.espace === 'client' ? '' : `<button class="cta sombre" data-a="deconnexion">Se déconnecter</button>${moi.statut === 'CEO' ? '<p class="s note centre">Le compte CEO ne se supprime pas ici : sans lui, plus personne ne gère les accès.</p>' : '<button class="lien rouge" data-a="supprimer-compte">Supprimer mon compte</button>'}`}`;
  }

  /* ------------------------------------------------ session */
  async function entrer(qui, estDemo) {
    demo = estDemo; moi = qui;
    client = client || window.ETSEspaceClient(A);
    equipe = equipe || window.ETSEquipe(A);
    api = estDemo ? window.ETSDemo.equipe(qui) : window.ETS;
    espace = qui.espace === 'client' ? client : equipe;
    // L'espace client est une application simple : pas de paysage animé derrière.
    document.documentElement.classList.toggle('sans-fond', espace === client);
    try { await espace.ouvrir(qui, estDemo); }
    catch (e) { moi = espace = null; throw e; }
    vue = 'home'; params = null; profondeur = 0; erreur = '';
    history.replaceState({ v: vue, p: null, i: 0 }, '');
  }
  async function sortir() {
    if (!demo) { equipe?.oublier(); await window.ETS.deconnexion(); }
    moi = espace = null; demo = false; api = window.ETS; connecte = 'connexion'; history.replaceState(null, '');
  }

  /* Déconnexion de l'équipe : on envoie d'abord ce qui attend, et on prévient s'il en reste. Rien n'est effacé sans un oui. */
  async function quitter() {
    if (occupe) return;
    let reste = null;
    if (!demo) {
      occupe = true;
      try { reste = await equipe.resteAEnvoyer(); } finally { occupe = false; }
    }
    if (!reste) return faire(sortir);
    const mots = [reste.saisies && `${reste.saisies} compte${reste.saisies > 1 ? 's rendus' : ' rendu'}`, reste.photos && `${reste.photos} photo${reste.photos > 1 ? 's' : ''}`].filter(Boolean).join(' et ');
    const x = feuille(`<h2>Pas encore envoyé : ${mots}</h2><p>${esc(reste.raison)} ${esc(reste.noms.join(' · '))}.</p>
      <p>Si tu te déconnectes, tout reste gardé sur ce téléphone et partira à ta prochaine connexion avec ce compte.</p>
      <form class="pile"><button class="cta" data-garder>Garder et se déconnecter</button></form><button type="button" class="cta clair" data-rester>Rester connecté</button><button type="button" class="lien rouge" data-effacer>Effacer et se déconnecter</button>`, () => faire(sortir));
    x.el.querySelector('[data-rester]').addEventListener('click', x.fermer);
    x.el.querySelector('[data-effacer]').addEventListener('click', () => { x.fermer(); setTimeout(() => confirmer(`Effacer définitivement ${mots} ? Le serveur ne les a pas reçus.`, 'Effacer et se déconnecter', () => faire(async () => { await equipe.effacerAttente(); await sortir(); })), 80); });
  }

  const A = {
    esc, iso, jour, dans, ic, tete, dire, faire, aller, rendre, feuille, confirmer, sortir, lire, ecrire, cube,
    ici: () => vue, api: () => api, demo: () => demo, moi: () => moi,
    demoClient: () => window.ETSDemo.client()
  };

  /* ------------------------------------------------ événements */
  document.addEventListener('submit', e => {
    const f = e.target, type = f.dataset.f;
    if (!type) return;
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    if (v.email !== undefined) brouillonCo.email = v.email.trim();
    if (v.nom !== undefined && type === 'creer') brouillonCo.nom = v.nom.trim();
    if (type === 'connexion') return faire(async () => entrer(await window.ETS.connexion(v.email, v.mdp), false));
    if (type === 'creer') return faire(async () => {
      const u = await window.ETS.inscription({ nom: v.nom.trim(), email: v.email, motDePasse: v.mdp });
      if (u) await entrer(u, false); else connecte = 'confirmer';
    });
    if (type === 'oubli') return faire(async () => { await window.ETS.oubli(v.email); connecte = 'connexion'; dire('Si ce compte existe, un lien vient de partir.'); });
    if (type === 'mdp-equipe') return faire(() => api.changerMotDePasse(v.mdp), 'Mot de passe changé.');
    if (espace === client) return client.envoi(f, v);
    espace?.envoi?.(f, v);
  });
  $.addEventListener('click', e => {
    const go = e.target.closest('[data-aller]');
    if (go && moi) { const [v, ...p] = go.dataset.aller.split('/'); return aller(v, p.join('/') || null); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const { a, v } = b.dataset;
    if (a === 'tele') return window.ETSTele?.clic(v);
    if (a === 'vers') { const f = $.querySelector('input[type=email]'); if (f) brouillonCo.email = f.value.trim(); connecte = v; erreur = ''; return rendre(); }
    if (a === 'demo') return faire(async () => entrer(window.ETSDemo.compte(v), true));
    if (a === 'icone') { ecrire('etsapp-icone', v); appliquerIcone(); return rendre(); }
    if (a === 'deconnexion') return quitter();
    if (a === 'supprimer-compte') return confirmer('Supprimer définitivement ton compte ? Cette action ne peut pas être annulée.', 'Supprimer mon compte', () => faire(async () => { await api.supprimerCompte(); await equipe.effacerAttente(); await sortir(); }));
    espace?.clic(a, v, b, e);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && moi && !demo && !feuilleOuverte && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) faire(async () => {});
  });
  /* Les demandes arrivent sans rien toucher : relecture toutes les 20 s, écran redessiné seulement si quelque chose a changé. */
  const occupeAilleurs = () => occupe || feuilleOuverte || document.visibilityState !== 'visible' || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || $.querySelector('.appui.presse');
  setInterval(async () => {
    if (!moi || demo || occupeAilleurs()) return;
    const avant = espace.empreinte();
    try { await espace.charger(); } catch (e) { return; }
    if (moi && espace.empreinte() !== avant && !occupeAilleurs()) rendre();
  }, 20000);
  ETSGestes.bord(() => moi && profondeur > 0 || !!feuilleOuverte, () => history.back(), () => feuilleOuverte ? null : $.querySelector('main'));

  /* ------------------------------------------------ départ */
  appliquerIcone();
  rendre();
  async function fonds() {
    if (!window.ETSFonds) return;
    const ok = await ETSFonds.demarrer({ dossier: 'fonds/' });
    if (!ok) return;
    fondPret = true;
    ETSFonds.bouton({ dossier: 'fonds/', racines: '#app', pieces: '.g, .barre, .rond:not(.paysage)' });
    if (yeux) ETSFonds.nuit(true);
    voiler();
  }
  async function demarrer() {
    try {
      const u = window.ETS ? await window.ETS.demarrer() : null;
      if (u) await entrer(u, false);
    } catch (e) { erreur = e.message; }
    chargement = false; rendre();
  }
  window.ETS?.surRecuperation?.(() => feuille('<h2>Nouveau mot de passe</h2><form class="pile"><input class="champ" type="password" name="mdp" minlength="10" required autocomplete="new-password" aria-label="Nouveau mot de passe"><button class="cta">Enregistrer</button></form>', v => faire(() => window.ETS.changerMotDePasse(v.mdp), 'Mot de passe changé.')));
  addEventListener('load', () => {
    const tout = () => Promise.all([demarrer(), fonds().catch(() => {})]);
    if (window.ETSOuverture) ETSOuverture.jouer({ nom: 'APP', charger: tout }); else tout();
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();

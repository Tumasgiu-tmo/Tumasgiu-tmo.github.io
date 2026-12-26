/* Râteau, l’assistant du site. Réponses préparées par mots-clés ; un serveur prend le relais si ETS.serveur.assistant est renseigné.
   Rien n’est gardé entre deux visites : ni localStorage, ni cookie. API : window.EtsRateau = { ouvrir(question?), fermer(), cacher(bool) }. */
(function () {
  'use strict';
  if (window.EtsRateau || !document.body) return;

  var ETS = window.ETS || {}, R = ETS.rateau || {};
  var val = function (x) { return typeof x === 'string' ? x.trim() : ''; };
  var SERVEUR = val((ETS.serveur || {}).assistant);
  var NOM = val(R.nom) || 'Râteau';
  var DELAI_SERVEUR = 8000, DELAI_ECRIT = 650;
  var MENTION_IA = 'Réponses rédigées par une IA, à vérifier avec nous.';
  var calme = function () { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };

  // Comparaison sans accents ni casse ; apostrophes et tirets valent une espace.
  var simple = function (t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'\-\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim(); };
  var typo = function (t) { return String(t).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); };
  var AIDE = (Array.isArray(R.aide) ? R.aide : []).map(function (a) {
    var mots = simple(val(a && a.mots)).split('|').map(function (m) { return m.trim().replace(/[.*+?^${}()[\]\\]/g, '\\$&'); }).filter(Boolean);
    return { bouton: val(a && a.bouton), reponse: val(a && a.reponse), re: mots.length ? new RegExp('\\b(?:' + mots.join('|') + ')', 'g') : null };
  }).filter(function (a) { return a.reponse; });
  var BLAGUES = (Array.isArray(R.blagues) ? R.blagues : []).map(val).filter(Boolean);
  var RAPIDES = AIDE.filter(function (a) { return a.bouton; });

  // La réponse qui a le plus de mots en commun avec la question l’emporte ; une question rapide trouve toujours la sienne.
  function chercher(q) {
    var t = simple(q), mieux = null, score = 0;
    AIDE.forEach(function (a) {
      var n = simple(a.bouton) === t && t ? 99 : (a.re ? (t.match(a.re) || []).length : 0);
      if (n > score) { score = n; mieux = a; }
    });
    return mieux;
  }

  // ───── HTML du module ─────
  var racine = document.createElement('div');
  racine.className = 'rt';
  racine.setAttribute('data-rateau', '');
  racine.innerHTML =
    '<button type="button" class="a-rond rt-b" aria-haspopup="dialog" aria-label="Poser une question à ' + NOM + '">' +
      '<svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v9.5M4 12h16M4 12v6M8 12v6M12 12v6M16 12v6M20 12v6"/></svg></button>' +
    '<div class="rt-voile" hidden></div>' +
    '<aside class="rt-p" role="dialog" aria-modal="true" aria-labelledby="rt-titre" aria-describedby="rt-mention" tabindex="-1" hidden>' +
      '<header class="rt-tete">' +
        '<p class="a-sur">Une question</p>' +
        '<h2 id="rt-titre"></h2>' +
        '<p class="a-note" id="rt-mention"></p>' +
        '<button type="button" class="rt-x" aria-label="Fermer l’aide"><svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '</header>' +
      '<div class="rt-corps">' +
        '<div class="rt-fil" role="log" aria-live="polite" aria-label="Conversation avec ' + NOM + '"></div>' +
        '<nav class="rt-rap" aria-label="Questions fréquentes"><p class="rt-qui">Questions fréquentes</p><ul></ul></nav>' +
      '</div>' +
      '<footer class="rt-pied">' +
        '<form class="rt-form" novalidate>' +
          '<label class="a-champ">Votre question<input type="text" name="question" maxlength="600" autocomplete="off" enterkeyhint="send" placeholder="Écrivez ici"></label>' +
          '<button type="submit" class="a-rond" aria-label="Envoyer la question"><svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' +
        '</form>' +
        '<p class="rt-liens">' +
          '<button type="button" class="a-lien rt-bg" hidden><span>Une blague de jardinier\u00a0?</span></button>' +
          '<a class="a-lien rt-vis" href="#visite"><span>Demander une visite</span><svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg></a>' +
        '</p>' +
      '</footer>' +
    '</aside>';
  var $ = function (s) { return racine.querySelector(s); };
  var bouton = $('.rt-b'), voile = $('.rt-voile'), feuille = $('.rt-p'), corps = $('.rt-corps'), fil = $('.rt-fil'),
    form = $('.rt-form'), champ = form.elements.question, envoi = form.querySelector('button'), lienBlague = $('.rt-bg');

  var titre = $('#rt-titre'), em = document.createElement('em');
  em.textContent = 'aide automatique';
  titre.append(NOM + ', ', em);
  $('#rt-mention').textContent = SERVEUR ? MENTION_IA : (val(R.mention) || 'Réponses préparées, sans IA. Rien n’est envoyé ni gardé.');

  if (RAPIDES.length) {
    var liste = $('.rt-rap ul');
    RAPIDES.forEach(function (a) {
      var li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span');
      b.type = 'button'; b.className = 'rt-q'; s.textContent = typo(a.bouton); b.append(s); li.append(b); liste.append(li);
      b.addEventListener('click', function () { demander(a.bouton); });
    });
  } else $('.rt-rap').hidden = true;
  lienBlague.hidden = !BLAGUES.length;

  // ───── Fil de conversation ─────
  function visiteur(t) {
    var p = document.createElement('p'), v = document.createElement('span');
    p.className = 'rt-moi rt-neuf'; v.className = 'vh'; v.textContent = 'Vous\u00a0: ';
    p.append(v, typo(t)); fil.append(p); return p;
  }
  function reponse(t, sorte, surtitre) {
    var d = document.createElement('div'), q = document.createElement('span'), p = document.createElement('p');
    d.className = 'rt-r rt-neuf' + (sorte ? ' ' + sorte : ''); q.className = 'rt-qui'; q.textContent = surtitre || NOM;
    p.textContent = typo(t); d.append(q, p); fil.append(d); return d;
  }
  function lienVisite(bloc, texte, demande) {
    var a = document.createElement('a'), s = document.createElement('span');
    a.className = 'a-lien'; a.href = '#visite'; s.textContent = texte; a.append(s); bloc.append(a);
    // Le formulaire de visite, s’il écoute, peut se préremplir avec ce que le visiteur a dit.
    a.addEventListener('click', function () { document.dispatchEvent(new CustomEvent('ets:rateau-demande', { detail: { demande: demande } })); });
  }
  function montrer(el) {
    var haut = Math.max(0, el.offsetTop - 8);
    if (corps.scrollTo && !calme()) corps.scrollTo({ top: haut, behavior: 'smooth' }); else corps.scrollTop = haut;
  }
  function occuper(oui) { occupe = oui; envoi.setAttribute('aria-disabled', oui ? 'true' : 'false'); }

  var occupe = false, echanges = [], accueilli = false;

  function preparee(q, attente) {
    var a = chercher(q);
    attente.remove();
    var bloc = reponse(a ? a.reponse : (val(R.inconnu) || 'Là, je sèche. Posez la question dans la demande de visite : une personne vous répondra.'));
    if (!a) lienVisite(bloc, 'Demander une visite', { message: q });
    occuper(false);
  }

  function demander(question) {
    var q = val(question).replace(/\s+/g, ' ').slice(0, 600);
    if (!q || occupe) return;
    occuper(true);
    var moi = visiteur(q);
    var attente = document.createElement('div');
    attente.className = 'rt-r rt-ecrit'; attente.setAttribute('aria-hidden', 'true');
    attente.innerHTML = '<span class="rt-qui"></span><p>cherche</p>';
    attente.firstChild.textContent = NOM;
    fil.append(attente);
    montrer(moi);

    if (!SERVEUR) { setTimeout(function () { preparee(q, attente); }, calme() ? 0 : DELAI_ECRIT); return; }

    // Serveur : forme lue dans espace-ets/prive/assistant.php. Au moindre souci, les réponses préparées prennent le relais.
    echanges.push({ role: 'user', content: q });
    var arret = typeof AbortController === 'function' ? new AbortController() : null;
    var minuterie = setTimeout(function () { if (arret) arret.abort(); }, DELAI_SERVEUR);
    var perdu = new Promise(function (_, non) { setTimeout(function () { non(new Error('delai')); }, DELAI_SERVEUR); });
    Promise.race([perdu, fetch(SERVEUR, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      // 11 messages au plus : le serveur en accepte 12, et la suite doit commencer et finir par le visiteur.
      body: JSON.stringify({ messages: echanges.slice(-11) }),
      signal: arret ? arret.signal : undefined
    }).then(function (x) { return x.ok ? x.json() : Promise.reject(new Error('etat ' + x.status)); })])
      .then(function (x) {
        var texte = x && x.ok === true ? val(x.reponse).slice(0, 1500) : '';
        if (!texte) throw new Error('forme');
        attente.remove();
        var bloc = reponse(texte);
        echanges.push({ role: 'assistant', content: texte });
        if (x.proposer_visite === true) lienVisite(bloc, 'Préparer ma demande de visite', x.demande && typeof x.demande === 'object' ? x.demande : {});
        occuper(false);
      })
      .catch(function () { echanges.pop(); preparee(q, attente); })
      .then(function () { clearTimeout(minuterie); });
  }

  var derniere = -1;
  function blague() {
    if (!BLAGUES.length || occupe) return;
    var i = Math.floor(Math.random() * BLAGUES.length);
    if (BLAGUES.length > 1 && i === derniere) i = (i + 1 + Math.floor(Math.random() * (BLAGUES.length - 1))) % BLAGUES.length;
    derniere = i;
    montrer(reponse(BLAGUES[i], 'rt-bl', NOM + ', la blague'));
  }

  // ───── Ouverture, fermeture, clavier ─────
  var ouvert = false, origine = null, fin = 0;
  var fige = function (oui) {
    var h = document.documentElement;
    if (oui) h.style.setProperty('--rt-barre', Math.max(0, window.innerWidth - h.clientWidth) + 'px'); else h.style.removeProperty('--rt-barre');
    h.classList.toggle('rt-fige', oui);
  };
  function ouvrir(question) {
    if (!ouvert) {
      ouvert = true; clearTimeout(fin);
      var actif = document.activeElement;
      origine = actif && actif !== document.body && !racine.contains(actif) ? actif : bouton;
      feuille.hidden = voile.hidden = false;
      void feuille.offsetWidth;
      racine.classList.add('on'); fige(true);
      bouton.setAttribute('aria-expanded', 'true');
      if (!accueilli) { accueilli = true; reponse(val(R.accueil) || 'Bonjour, moi c’est ' + NOM + '. Que cherchez-vous ?').classList.remove('rt-neuf'); }
      // Au doigt, on ne fait pas surgir le clavier : le focus va à la feuille.
      (window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches ? champ : feuille).focus({ preventScroll: true });
    }
    if (val(question)) demander(question);
  }
  function fermer(sansFocus) {
    if (!ouvert) return;
    ouvert = false;
    racine.classList.remove('on'); fige(false);
    bouton.setAttribute('aria-expanded', 'false');
    fin = setTimeout(function () { feuille.hidden = voile.hidden = true; }, calme() ? 0 : 560);
    if (sansFocus !== true && origine && origine.isConnected && origine.focus) {
      veiller();
      (origine === bouton && bouton.classList.contains('rt-cache') ? document.body : origine).focus({ preventScroll: true });
    }
    origine = null;
  }
  bouton.setAttribute('aria-expanded', 'false');
  bouton.addEventListener('click', function () { ouvrir(); });
  voile.addEventListener('click', function () { fermer(); });
  $('.rt-x').addEventListener('click', function () { fermer(); });
  lienBlague.addEventListener('click', blague);
  form.addEventListener('submit', function (e) { e.preventDefault(); if (occupe || !val(champ.value)) return; var q = champ.value; champ.value = ''; demander(q); });
  // Tout lien vers la demande de visite ferme la feuille et laisse la page y descendre.
  feuille.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) fermer(true); });
  feuille.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(feuille.querySelectorAll('a[href],button,input'), function (x) { return !x.disabled && !x.hidden && x.getClientRects().length; });
    if (!f.length) return;
    var premier = f[0], dernier = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === premier || a === feuille)) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && a === dernier) { e.preventDefault(); premier.focus(); }
  });
  // Si le focus s’échappe quand même (clic dans la barre d’adresse puis Tab), il revient dans la feuille.
  document.addEventListener('focusin', function (e) { if (ouvert && !feuille.contains(e.target)) feuille.focus({ preventScroll: true }); });
  document.addEventListener('click', function (e) {
    var d = e.target.closest && e.target.closest('[data-ouvre-rateau]');
    if (!d || racine.contains(d)) return;
    e.preventDefault();
    ouvrir(d.getAttribute('data-ouvre-rateau'));
  });

  // ───── Discrétion : le bouton s’efface quand un panneau ou le menu est ouvert, ou près d’une zone [data-rateau-discret]. ─────
  var force = false, pres = 0, prevu = 0;
  function visible(el) {
    if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true });
    var s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getClientRects().length > 0;
  }
  function veiller() {
    prevu = 0;
    var autre = Array.prototype.some.call(document.querySelectorAll('[aria-modal="true"],.a-menu.on,dialog[open]'), function (el) { return !racine.contains(el) && visible(el); });
    bouton.classList.toggle('rt-cache', force || autre || pres > 0);
  }
  function prevoir() { if (!prevu) prevu = requestAnimationFrame(veiller); }
  new MutationObserver(function (l) {
    if (l.some(function (m) { return !racine.contains(m.target); })) { prevoir(); setTimeout(prevoir, 650); }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'aria-modal', 'aria-hidden', 'style'] });
  document.addEventListener('transitionend', function (e) { if (!racine.contains(e.target)) prevoir(); }, true);
  if ('IntersectionObserver' in window) {
    var vus = new Set(), io = new IntersectionObserver(function (l) {
      l.forEach(function (x) { if (x.isIntersecting) vus.add(x.target); else vus.delete(x.target); });
      pres = vus.size; prevoir();
    }, { rootMargin: '0px 0px -8px 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('[data-rateau-discret]'), function (el) { io.observe(el); });
  }

  document.body.append(racine);
  veiller();

  window.EtsRateau = {
    ouvrir: function (question) { ouvrir(typeof question === 'string' ? question : ''); },
    fermer: function () { fermer(); },
    cacher: function (oui) { force = oui !== false; veiller(); }
  };
})();

/* Réglages des fonds dynamiques : choix du paysage, animation, aperçu d'une heure.
   ETSFonds.panneau(element) les dessine où l'on veut ; ETSFonds.bouton() pose un bouton flottant en bas à gauche. */
(function (F) {
  'use strict';
  var MODES = [['vivant', 'Animé', 'Vagues, vent, nuages, étoiles qui scintillent, avion et oiseaux de temps en temps. S’allège tout seul si l’ordinateur peine.'], ['calme', 'Calme', 'Le ciel avance avec l’heure, sans mouvement. Pour économiser la batterie.'], ['fixe', 'Sans étoile filante', 'Seule l’heure change le fond.']];
  var MOMENTS = [['couchant', 'Coucher de soleil', 'Le même coucher de soleil toute la journée.'], ['reel', 'Heure réelle', 'Le soleil, la lune et les étoiles suivent l’heure ; clair ou nuit selon l’appareil.']];
  function deux(n) { return (n < 10 ? '0' : '') + n; }
  F.panneau = function (zone, o) {
    o = o || {}; var img = o.fichier || function (n) { return (o.dossier || 'fonds/') + n; }, liste = F.fonds;
    function vig(id) { return 'data-v="' + id + '"'; }  /* image posée par script : aucune règle de style en ligne (CSP) */
    zone.innerHTML = '<div class="efr"><h3>Fond d’écran</h3><div class="efr-choix">' +
      liste.map(function (f) { return '<button type="button" data-f="' + f.id + '"><i ' + vig(f.id) + '></i>' + f.nom + '</button>'; }).join('') +
      '<button type="button" class="auto" data-f="auto"><i>' + liste.map(function (f) { return '<span ' + vig(f.id) + '></span>'; }).join('') + '</i>Un autre chaque jour</button></div>' +
      '<h4>Lumière</h4><div class="efr-modes">' + MOMENTS.map(function (m) { return '<button type="button" data-l="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div><small data-aide-l></small>' +
      '<h4>Animation</h4><div class="efr-modes">' + MODES.map(function (m) { return '<button type="button" data-m="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div><small data-aide></small>' + (window.ETSEnergie ? '<h4>Économie d’énergie</h4><div data-energie-zone></div>' : '') +
      '<h4>Voir une autre heure</h4><div class="efr-heure"><input type="range" min="0" max="1439" step="1" aria-label="Heure de l’aperçu"><output></output></div>' +
      '<div class="efr-actions"><button type="button" data-a="reel">Revenir</button><button type="button" data-a="nuit" aria-pressed="false">Nuit étoilée</button><button type="button" data-a="jour">Dérouler la journée</button><button type="button" data-a="filante">Étoile filante</button><button type="button" data-a="avion">Avion</button><button type="button" data-a="oiseaux">Oiseaux</button>' + '<button type="button" data-a="masquer">Voir le fond seul</button>' + '</div></div>';
    zone.querySelectorAll('[data-v]').forEach(function (e) { e.style.backgroundImage = 'url("' + img(e.dataset.v + '-v.webp') + '")'; });
    if (window.ETSEnergie) window.ETSEnergie.panneau(zone.querySelector('[data-energie-zone]'));
    var cur = zone.querySelector('input'), sor = zone.querySelector('output'), film = 0, manuel = false;
    function afficher() { var h = cur.valueAsNumber; sor.textContent = deux(Math.floor(h / 60)) + ':' + deux(h % 60); }
    function reel() { manuel = false; var d = F.present(); cur.value = d.getHours() * 60 + d.getMinutes(); afficher(); }
    function poser() { var d = new Date(), h = cur.valueAsNumber; d.setHours(Math.floor(h / 60), h % 60, 0, 0); manuel = true; afficher(); F.heure(d); }
    function stop() { cancelAnimationFrame(film); film = 0; }
    function maj() {
      var e = F.etat(); if (!e) return;
      zone.querySelectorAll('[data-f]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.f === e.choix); });
      zone.querySelectorAll('[data-m]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.m === e.mode); });
      zone.querySelectorAll('[data-l]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.l === e.moment); });
      zone.querySelector('[data-aide-l]').textContent = MOMENTS.filter(function (m) { return m[0] === e.moment; })[0][2];
      zone.querySelector('[data-a=nuit]').setAttribute('aria-pressed', String(!!e.nuit));
      ['filante', 'avion', 'oiseaux', 'jour'].forEach(function (a) { zone.querySelector('[data-a=' + a + ']').disabled = !!e.eco; });
      zone.querySelector('[data-aide]').textContent = MODES.filter(function (m) { return m[0] === e.mode; })[0][2];
    }
    cur.addEventListener('input', function () { stop(); poser(); });
    zone.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.f) F.choisir(b.dataset.f).then(maj);
      if (b.dataset.m) { F.mode(b.dataset.m); maj(); }
      if (b.dataset.l) { stop(); F.moment(b.dataset.l); reel(); maj(); }
      var a = b.dataset.a;
      if (a === 'reel') { stop(); F.nuit(false); F.heure(null); reel(); }
      if (a === 'nuit') { stop(); F.heure(null); reel(); F.nuit(!F.nuit()); }
      if (a === 'jour') {
        stop(); var dep = performance.now(), h0 = cur.valueAsNumber, vu = 0;
        film = requestAnimationFrame(function pas(t) {
          var p = Math.max(0, (t - dep) / 30000); if (p >= 1) { stop(); cur.value = h0; poser(); return; }
          if (t - vu > 40) { vu = t; cur.value = Math.floor(h0 + p * 1440) % 1440; poser(); }
          film = requestAnimationFrame(pas);
        });
      }
      if (a === 'filante') { stop(); if (F.etat() && F.etat().soleil > -9) { cur.value = 22 * 60; poser(); } setTimeout(F.etoileFilante, 350); }
      if (a === 'avion' || a === 'oiseaux') {
        stop(); if (F.etat() && F.etat().mode !== 'vivant') { F.mode('vivant'); maj(); }
        if (a === 'oiseaux' && F.etat() && F.etat().soleil < 4) { cur.value = 11 * 60; poser(); }
        F[a]();
      }
      if (a === 'masquer') { document.dispatchEvent(new Event('ets-fond-fermer')); F.contempler(true); }
    });
    document.addEventListener('ets-fond', maj); reel(); maj();
    setInterval(function () { if (!manuel) reel(); }, 30000);
  };
  /* ---------- contempler le fond : tout l'écran s'écarte, puis revient ----------
     Trois entrées : survol du bouton pendant 2 secondes, molette (ou doigt) qui continue une fois en bas, « Voir le fond seul ». */
  var RACINES = '#etsc,#etsc-eden-bouton', PIECES = '.etsc-haut>*,.etsc-nav,.etsc-bandeau,.panneau,.b-porte form,#etsc-eden-bouton', DUREE = 520, SEUIL = 1400, SEUIL_DOIGT = 700, RETOUR = 420;
  /* le bouton du fond et son panneau restent utilisables quand tout est parti */
  var GARDES = '.ets-fond-bouton,.ets-fond-tiroir,.rond.paysage';
  var C = { p: 0, but: 0, jeu: null, image: 0, mode: '', depuis: 0, foyer: null, tenu: false, doigt: false };
  function reprendre() { C.jeu.forEach(function (a) { a.cancel(); }); C.jeu = null; }
  function preparer() {
    if (C.jeu) return; var sobre = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(window.ETSEnergie && window.ETSEnergie.eco()), H = innerHeight;
    C.jeu = Array.from(document.querySelectorAll(PIECES)).map(function (e) {
      var r = e.getBoundingClientRect(), fixe = getComputedStyle(e).position === 'fixed', haut = C.doigt && !fixe || r.top + r.height / 2 < H * .3;   /* au doigt, la page suit le geste et ne s'allonge pas */
      var a = e.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: sobre ? 'none' : 'translateY(' + (haut ? -60 : 90) + 'px)' }], { duration: 1000, fill: 'both', easing: 'ease-in-out' });
      a.pause(); return a;
    });
  }
  function placer(p) {
    C.p = p; if (p > 0) preparer(); if (!C.jeu) return;
    C.jeu.forEach(function (a) { a.currentTime = p * 1000; });
    document.documentElement.classList.toggle('ets-contemple', p >= 1);
    document.querySelectorAll(RACINES).forEach(function (e) { e.classList.toggle('ets-ecarte', p >= 1); });
    if (p <= 0) { reprendre(); if (C.foyer && C.foyer.isConnected) C.foyer.focus({ preventScroll: true }); C.foyer = null; }
  }
  function aller(but) {
    if (but === C.but && C.image) return; C.but = but; cancelAnimationFrame(C.image); var t0 = 0;
    C.image = requestAnimationFrame(function pas(t) {
      var d = t0 ? Math.min(60, t - t0) / DUREE : 0; t0 = t;
      var p = C.p < but ? Math.min(but, C.p + d) : Math.max(but, C.p - d); placer(p);
      C.image = p === but ? 0 : requestAnimationFrame(pas);
    });
  }
  var mot = null;
  function indice(v) {
    if (!mot) { if (!v) return; mot = document.createElement('div'); mot.className = 'ets-fond-indice'; mot.setAttribute('role', 'status'); document.body.append(mot); }
    clearTimeout(mot.fin); mot.textContent = v ? (C.doigt ? 'Touche l’écran pour revenir' : 'Remonte loin avec la molette pour tout faire revenir') : ''; mot.classList.toggle('vu', v);
    if (v) mot.fin = setTimeout(function () { mot.classList.remove('vu'); }, 2600);
  }
  /* survol : vrai pour l'aperçu tenu par la souris sur le bouton, qui garde le bouton visible */
  F.contempler = function (v, survol) {
    if (v === undefined) return C.mode !== '';
    if (v && !C.mode) { C.foyer = document.activeElement !== document.body ? document.activeElement : null; C.depuis = performance.now(); }
    C.mode = v ? (survol ? 'survol' : 'plein') : '';
    document.documentElement.classList.toggle('ets-contemple-plein', C.mode === 'plein'); indice(C.mode === 'plein'); aller(v ? 1 : 0);
  };
  function revenir() { if (C.mode && !C.tenu && performance.now() - C.depuis > 350) { F.contempler(false); return true; } return false; }

  var cale = false;   /* au doigt : la page n'a pas bougé pendant le geste. Sur iPhone, la barre du navigateur fausse la hauteur restante. */
  function peutDescendre(e) {
    /* la page elle-même ne compte que si elle défile vraiment, pas quand nos éléments écartés la dépassent */
    var page = C.p === 0 && !/hidden|clip/.test(getComputedStyle(document.body).overflowY);
    for (; e && e.nodeType === 1; e = e.parentElement) {
      if (e === document.body && getComputedStyle(document.documentElement).overflowY === 'visible') continue;   /* c'est alors la page qui défile, pas body */
      if (e.scrollHeight - e.clientHeight - e.scrollTop > (cale && e === document.scrollingElement ? 160 : 2) && e.clientHeight > 0 && (e === document.scrollingElement ? page : /auto|scroll/.test(getComputedStyle(e).overflowY))) return true;
    }
    return false;
  }
  function gestes() {
    var cumul = 0, retenu = false, pause = 0, relache = 0, doigt = 0, appui = null, depart = null;
    function pousser(dy, cible) {
      clearTimeout(pause); clearTimeout(relache); relache = setTimeout(function () { retenu = false; }, 260);
      pause = setTimeout(function () { cumul = 0; if (!C.mode && C.p > 0) aller(0); }, 900);
      var seuil = C.doigt ? SEUIL_DOIGT : SEUIL, avance = function (c) { return Math.max(0, c / seuil - .35) / .65 * .45; };   /* rien ne bouge au début : il faut vouloir */
      if (C.mode) { if (C.mode === 'plein' && !cible.closest(GARDES)) { cumul = dy < 0 ? cumul + dy : 0; if (cumul < -RETOUR) { cumul = 0; retenu = true; revenir(); } } return; }
      if (dy <= 0) { cumul = Math.max(0, cumul + dy); if (C.p > 0) { cancelAnimationFrame(C.image); C.image = 0; placer(avance(cumul)); } return; }
      /* l'élan d'une liste qu'on vient de finir ne compte pas : il faut un nouveau geste */
      if (peutDescendre(cible)) { retenu = true; cumul = 0; return; }
      if (retenu || cible.closest('dialog,[role=dialog],[aria-modal=true],.ets-fond-tiroir,.b-porte,.ouv')) return;
      cumul += dy; cancelAnimationFrame(C.image); C.image = 0; C.but = 0;
      if (cumul >= seuil) { cumul = 0; F.contempler(true); } else placer(avance(cumul));
    }
    addEventListener('wheel', function (e) {
      cale = false;
      if (e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.target.closest) return;
      pousser(Math.max(-140, Math.min(140, e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? 300 : 1))), e.target);
    }, { passive: true });
    /* au doigt : arrivé en bas, on relâche, puis un nouveau glissement vers le haut découvre le fond */
    addEventListener('pointerdown', function (e) { C.doigt = e.pointerType === 'touch'; }, true);
    addEventListener('touchstart', function (e) {
      var t = e.touches.length === 1 ? e.touches[0] : null; doigt = t ? t.clientY : 0; appui = t ? { x: t.clientX, y: t.clientY, t: performance.now() } : null; retenu = false; cumul = 0;
      cale = false; depart = t ? { y: t.clientY, s: document.scrollingElement.scrollTop } : null;
    }, { passive: true });
    addEventListener('touchmove', function (e) {
      if (!doigt || e.defaultPrevented || e.touches.length !== 1) return; var t = e.touches[0];
      if (appui && Math.hypot(t.clientX - appui.x, t.clientY - appui.y) > 12) { if (Math.abs(t.clientX - appui.x) > Math.abs(t.clientY - appui.y)) { doigt = 0; return; } appui = null; }
      if (depart && depart.y - t.clientY > 36 && Math.abs(document.scrollingElement.scrollTop - depart.s) < 1 && !cale) { cale = true; retenu = false; }
      if (!appui && e.target.closest) pousser((doigt - t.clientY) * 1.8, e.target); if (!appui) doigt = t.clientY;
    }, { passive: true });
    addEventListener('touchend', function (e) {
      if (C.mode === 'plein' && appui && performance.now() - appui.t < 600 && !(e.target.closest && e.target.closest(GARDES))) revenir();   /* Safari n'envoie pas de clic sur un fond vide */
      else if (!C.mode && C.p > 0) { cumul = 0; aller(0); }
      doigt = 0; appui = null;
    }, { passive: true });
    addEventListener('touchcancel', function () { doigt = 0; appui = null; if (!C.mode && C.p > 0) { cumul = 0; aller(0); } }, { passive: true });
    addEventListener('keydown', function (e) { if (C.mode && e.key === 'Escape' && revenir()) e.preventDefault(); });
    addEventListener('hashchange', function () { if (C.mode) F.contempler(false); });
  }

  F.bouton = function (o) {
    if (o && o.racines) RACINES = o.racines; if (o && o.pieces) PIECES = o.pieces;   /* pour une autre application que le CRM */
    var b = document.createElement('button'), t = document.createElement('div');
    b.type = 'button'; b.className = 'ets-fond-bouton'; b.setAttribute('aria-label', 'Choisir le fond d’écran ; rester dessus deux secondes, ou appuyer longtemps, pour le contempler'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 18 5.5-5 3.5 3 3-2.5 4.5 4"/></svg>';
    t.className = 'ets-fond-tiroir'; t.hidden = true; document.body.append(t, b); F.panneau(t, o);
    function ouvrir(v) { t.hidden = !v; b.setAttribute('aria-expanded', String(v)); }
    b.insertAdjacentHTML('beforeend', '<svg class="tour" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20.5" pathLength="100"/></svg>');
    var attente = 0, maintien = 0, long = false;
    function lacher() { clearTimeout(attente); b.classList.remove('attend'); if (C.mode === 'survol') F.contempler(false); }
    b.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || !t.hidden || C.mode) return; b.classList.add('attend');
      attente = setTimeout(function () { b.classList.remove('attend'); F.contempler(true, true); }, 2000);
    });
    b.addEventListener('pointerleave', lacher); addEventListener('blur', lacher);
    /* appui long : le fond reste découvert après avoir relâché, jusqu'au prochain toucher */
    function finMaintien() { clearTimeout(maintien); b.classList.remove('serre'); if (C.tenu) setTimeout(function () { C.tenu = false; }, 400); }
    b.addEventListener('pointerdown', function (e) {
      if (e.button) return; long = false; clearTimeout(attente); b.classList.remove('attend'); b.classList.add('serre');
      maintien = setTimeout(function () { long = true; b.classList.remove('serre'); ouvrir(false); C.tenu = true; F.contempler(true); if (navigator.vibrate) navigator.vibrate(12); }, 600);
    });
    b.addEventListener('pointerleave', function () { clearTimeout(maintien); b.classList.remove('serre'); });   /* C.tenu attend le vrai relâchement */
    addEventListener('pointerup', finMaintien); addEventListener('pointercancel', finMaintien);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('ets-fond-fermer', function () { ouvrir(false); });
    gestes();
    b.addEventListener('click', function () { if (long) { long = false; return; } lacher(); ouvrir(t.hidden); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !t.hidden) { ouvrir(false); b.focus(); } });
  };
})(window.ETSFonds);

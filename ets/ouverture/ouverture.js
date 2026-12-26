/* ETS : ouverture animée du logo, au lancement du logiciel ou de l'application. Sans dépendance ni réseau.
   ETSOuverture.jouer({ nom: 'HUB', charger: function () { return promesse; } }) rend une promesse, tenue quand l'écran est découvert.
   Le travail lourd (fonds d'écran) se fait dans `charger`, lancé une fois le logo posé : l'animation reste fluide. */
(function (global) {
  'use strict';
  /* logo E cubique d'ETS : mêmes tracés que l'icône de l'application */
  var HAUT = 'M0 143Q0 111 27.9 95.4L175.3 12.7Q198 0 220.7 12.6L378.5 100.3Q396 110 378.5 119.7L297 165L206.7 114.9Q198 110 189.3 114.9L0 221Z';
  var MILIEU = 'M297 165L378.6 211.2Q396 221 378.5 230.7L297 276L198 221Z';
  var BAS = 'M0 221L99 276L189.2 325.2Q198 330 206.8 325.2L297 276L378.5 321.3Q396 331 378.5 340.7L220.7 428.4Q198 441 175.3 428.3L27.9 345.6Q0 330 0 298Z';
  var F1 = 'M189.3 114.9Q198 110 206.7 114.9L297 165L198 221L99 165Z', F2 = 'M0 221L99 165L198 221L99 276Z', F3 = 'M198 221L297 276L206.8 325.2Q198 330 189.2 325.2L99 276Z';
  var HEXA = [[198, -14], [410, 104], [410, 337], [198, 455], [-14, 337], [-14, 104]];
  function svg(c) { return '<svg viewBox="0 0 396 441" aria-hidden="true">' + c + '</svg>'; }
  function p(d, f) { return '<path d="' + d + '" fill="' + f + '"/>'; }
  /* remplissage de la barre : chaque goutte tombe et fait avancer le liquide jusqu'à cette part (%) */
  var GOUTTES = [16, 33, 50, 67, 84], enCours = null;

  function construire(nom, opt) {
    var o = document.createElement('div'), n = fondDeNuit(opt), s = o.sombre = n || estSombre(opt); o.className = 'ouv ' + (n ? 'ouv-nuit ouv-clairlune' : s ? 'ouv-nuit' : 'ouv-jour'); o.setAttribute('role', 'img'); o.setAttribute('aria-label', 'ETS ' + nom);
    function mot(m) { return '<span>' + m.split('').map(function (l) { return '<i>' + l + '</i>'; }).join('') + '</span>'; }
    o.innerHTML = '<div class="ouv-cadre"><canvas class="ouv-relief"></canvas><canvas class="ouv-relief ouv-vif"></canvas><div class="ouv-ombre"></div><div class="ouv-lueur"></div><div class="ouv-trait"></div><div class="ouv-trait"></div><div class="ouv-trait"></div>' +
      '<div class="ouv-onde">' + svg('<path d="M198 0L396 110V331L198 441L0 331V110Z" fill="none" stroke="' + (s ? '#c6d5ec' : '#ffffff') + '" stroke-width="3" stroke-linejoin="round"/>') + '</div>' +
      '<div class="ouv-logo">' +
        svg('<g fill="none" stroke="' + (s ? '#e6eefb' : '#33415c') + '" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">' + [HAUT, MILIEU, BAS].map(function (d) { return '<path class="t" pathLength="100" stroke-dasharray="0 100" d="' + d + '"/>'; }).join('') + '</g>') +
        svg(p(F1, s ? '#dedede' : '#242c2e')) + svg(p(F2, s ? '#e8e8e8' : '#1c2224')) + svg(p(F3, s ? '#f4f4f4' : '#181c1f')) + svg(p(HAUT, s ? '#919191' : '#40464b')) + svg(p(MILIEU, s ? '#c8c8c8' : '#363a3d')) + svg(p(BAS, s ? '#fff' : '#131416')) +
        svg('<defs><clipPath id="ouv-c"><path d="' + HAUT + MILIEU + BAS + F1 + F2 + F3 + '"/></clipPath><linearGradient id="ouv-g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="' + (s ? .95 : .38) + '"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#ouv-c)"><g class="r"><rect x="-190" y="-260" width="150" height="960" fill="url(#ouv-g)" transform="rotate(30 -115 220)"/></g></g>') +
      '</div><div class="ouv-nom" aria-hidden="true">' + mot('ETS') + mot(nom) + '</div><div class="ouv-barre"><svg width="0" height="0"><filter id="ouv-goutte" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="3.2"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8"/></filter></svg><div class="ouv-liquide"><b></b>' + GOUTTES.map(function () { return '<i></i>'; }).join('') + '</div><u></u></div></div>';
    return o;
  }

  /* clair ou sombre : le réglage déjà appliqué par l'application, sinon celui de l'appareil */
  function estSombre(opt) {
    var t = (opt && opt.theme) || document.documentElement.getAttribute('data-theme') || '';
    if (/sombre|nuit|dark/.test(t)) return true; if (/clair|jour|light/.test(t)) return false;
    return !(global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches);
  }
  /* le paysage est-il déjà de nuit ? alors le verre reste transparent, même en mode nuit */
  function fondDeNuit(opt) {
    if (opt && 'fondNuit' in opt && opt.fondNuit !== undefined) return !!opt.fondNuit;
    var F = global.ETSFonds; return !!(F && F.dehors && F.dehors() === 'nuit');
  }
  /* un coup de marteau : creux doux, éclairé d'un côté, ombré de l'autre */
  function coup(sombre) {
    var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 96;
    [[36, 34, sombre ? 'rgba(255,255,255,' : 'rgba(255,255,255,', sombre ? .055 : .30], [58, 60, sombre ? 'rgba(0,0,0,' : 'rgba(52,68,98,', sombre ? .17 : .075]].forEach(function (x) {
      var q = g.createRadialGradient(x[0], x[1], 0, x[0], x[1], 34); q.addColorStop(0, x[2] + x[3] + ')'); q.addColorStop(.55, x[2] + x[3] * .35 + ')'); q.addColorStop(1, x[2] + '0)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96);
    });
    return c;
  }
  /* verre martelé : de grandes formes irrégulières qui partagent leurs côtés, transparentes, sans stries.
     vif = les reflets sur les arêtes, révélés par la lumière du logo et plus faibles en s'éloignant */
  function relief(c, vif, sombre) {
    var W = global.innerWidth, H = global.innerHeight, d = Math.min(global.devicePixelRatio || 1, 1.5), g = c.getContext('2d'); if (!g) return;
    c.width = W * d; c.height = H * d; g.scale(d, d); g.lineJoin = 'round'; g.lineCap = 'round';
    var a = Math.max(92, Math.min(190, Math.max(W, H) / 9.5)), b = a * .74, n = Math.ceil(Math.max(W / a, H / b) / 1.6) + 3, graine = 20261;
    function h() { graine = graine * 16807 % 2147483647; return graine / 2147483647; }
    var P = {}, i, j;
    for (i = -n; i <= n; i++) for (j = -n; j <= n; j++) P[i + ',' + j] = [W / 2 + (i - j) * a + (h() - .5) * a * .9, H * .44 + (i + j) * b + (h() - .5) * b * .9];
    function forme(s) {
      var ton = h(), sens = h() * 6.283, cx = 0, cy = 0, r = 0;
      s.forEach(function (q) { cx += q[0] / s.length; cy += q[1] / s.length; }); s.forEach(function (q) { r = Math.max(r, Math.hypot(q[0] - cx, q[1] - cy)); });
      if (cx < -r || cx > W + r || cy < -r || cy > H + r) return;
      function chemin() { g.beginPath(); s.forEach(function (q, z) { if (z) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); }
      var ux = Math.cos(sens), uy = Math.sin(sens), q = g.createLinearGradient(cx - ux * r, cy - uy * r, cx + ux * r, cy + uy * r);
      var hautes = vif ? (sombre ? .05 + ton * .07 : .20 + ton * .25) : (sombre ? .015 + ton * .045 : .10 + ton * .26), basses = vif ? 0 : (sombre ? .06 + (1 - ton) * .20 : .02 + (1 - ton) * .075);
      q.addColorStop(0, 'rgba(255,255,255,' + hautes + ')'); q.addColorStop(.5, 'rgba(255,255,255,0)');
      if (basses) { q.addColorStop(.501, sombre ? 'rgba(0,0,0,0)' : 'rgba(58,76,110,0)'); q.addColorStop(1, (sombre ? 'rgba(0,0,0,' : 'rgba(58,76,110,') + basses + ')'); }
      chemin(); g.fillStyle = q; g.fill();
      /* arête biseautée : un filet clair à l'intérieur, une ombre douce */
      g.save(); chemin(); g.clip(); chemin();
      if (vif) { g.lineWidth = 7; g.strokeStyle = sombre ? 'rgba(200,214,238,.05)' : 'rgba(255,255,255,.35)'; g.stroke(); g.lineWidth = 1.8; g.strokeStyle = sombre ? 'rgba(226,234,248,.34)' : 'rgba(255,255,255,.95)'; g.stroke(); }
      else { g.lineWidth = 9; g.strokeStyle = sombre ? 'rgba(0,0,0,.10)' : 'rgba(58,76,110,.035)'; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = sombre ? 'rgba(255,255,255,.075)' : 'rgba(255,255,255,.55)'; g.stroke(); }
      g.restore();
    }
    for (i = -n; i < n; i++) for (j = -n; j < n; j++) {
      var A = P[i + ',' + j], B = P[(i + 1) + ',' + j], D = P[(i + 1) + ',' + (j + 1)], E = P[i + ',' + (j + 1)], t = h();
      if (t < .46) forme([A, B, D, E]); else if (t < .73) { forme([A, B, D]); forme([A, D, E]); } else { forme([A, B, E]); forme([B, D, E]); }
    }
    if (!vif) { var m = coup(sombre), p = 78, x, y; for (y = -p; y < H + p; y += p * .8) for (x = -p; x < W + p; x += p) { var z = p * (1.1 + h() * 1.3); g.globalAlpha = .35 + h() * .65; g.drawImage(m, x + (h() - .5) * p - z / 2, y + (h() - .5) * p - z / 2, z, z * (.75 + h() * .4)); } g.globalAlpha = 1; }
    else { var R = Math.max(W, H) * .5, lum = g.createRadialGradient(W / 2, H * .44, 0, W / 2, H * .44, R); [[0, 1], [.25, .8], [.55, .36], [.8, .14], [1, .06]].forEach(function (x) { lum.addColorStop(x[0], 'rgba(0,0,0,' + x[1] + ')'); }); g.globalCompositeOperation = 'destination-in'; g.fillStyle = lum; g.fillRect(0, 0, W, H); }
  }

  function animer(o) {
    var A = [], q = function (s) { return o.querySelectorAll(s); }, S = q('.ouv-logo>svg'), doux = 'cubic-bezier(.16,.84,.24,1)', choc = 'cubic-bezier(.2,1.25,.35,1)';
    function an(e, k, d, r, ease, autre) { var a = e.animate(k, Object.assign({ duration: d, delay: r || 0, easing: ease || doux, fill: 'both' }, autre)); A.push(a); return a; }
    var M = q('.ouv-relief'); relief(M[0], false, o.sombre); relief(M[1], true, o.sombre);
    an(M[0], [{ opacity: 0 }, { opacity: 1 }], 900, 0, 'ease-out');
    /* à l'impact, la lumière du logo gagne le mur et montre les stries, puis se pose */
    an(M[1], [{ opacity: 0, clipPath: 'circle(0 at 50% 44%)' }, { opacity: 1, offset: .3 }, { opacity: .72, clipPath: 'circle(75vmax at 50% 44%)' }], 1500, 1200, 'cubic-bezier(.2,.6,.4,1)');
    /* 1. trois rais de lumière suivent les axes du cube */
    [30, -30, 90].forEach(function (g, i) {
      an(q('.ouv-trait')[i], [{ opacity: 0, transform: 'rotate(' + g + 'deg) translateX(' + (i % 2 ? 42 : -42) + '%) scaleX(.55)' }, { opacity: 1, offset: .22 }, { opacity: .85, offset: .62 }, { opacity: 0, transform: 'rotate(' + g + 'deg) translateX(0) scaleX(.10)' }], 780, i * 80, 'cubic-bezier(.35,.1,.25,1)');
    });
    /* 2. le contour se trace */
    q('.t').forEach(function (t, i) { an(t, [{ strokeDasharray: '0 100' }, { strokeDasharray: '100 100' }], 700, 170 + i * 80, 'cubic-bezier(.6,0,.2,1)'); });
    an(S[0], [{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], 1500, 0, 'linear');
    /* 3. les trois couches s'emboîtent */
    [[4, 0, -58, 660], [5, 44, 25, 750], [6, 0, 58, 840]].forEach(function (c) {
      an(S[c[0]], [{ opacity: 0, transform: 'translate(' + c[1] + '%,' + c[2] + '%)' }, { opacity: 1, offset: .35 }, { opacity: 1, transform: 'none' }], 560, c[3], choc);
    });
    [1, 2, 3].forEach(function (i) { an(S[i], [{ opacity: 0 }, { opacity: 1 }], 260, 1080 + i * 50, 'ease-out'); });
    /* 4. impact : lueur, onde, reflet */
    an(q('.ouv-lueur')[0], [{ opacity: 0, transform: 'scale(.35)' }, { opacity: 1, transform: 'scale(1)', offset: .32 }, { opacity: .55, transform: 'scale(.92)' }], 1300, 1140, 'ease-out');
    an(q('.ouv-onde')[0], [{ opacity: 0, transform: 'scale(.78)' }, { opacity: .85, offset: .12 }, { opacity: 0, transform: 'scale(2.5)' }], 950, 1230);
    an(q('.ouv-logo')[0], [{ transform: 'scale(1)' }, { transform: 'scale(1.045)', offset: .3 }, { transform: 'scale(1)' }], 460, 1220, 'ease-out');
    an(q('.r')[0], [{ transform: 'translateX(-60px)' }, { transform: 'translateX(760px)' }], 820, 1460, 'cubic-bezier(.45,.05,.4,1)');
    /* 5. le nom monte lettre par lettre */
    q('.ouv-nom i').forEach(function (l, i) { an(l, [{ transform: 'translateY(115%)' }, { transform: 'none' }], 620, 1360 + i * 34); });
    an(q('.ouv-barre')[0], [{ opacity: 0, transform: 'scaleX(.4)' }, { opacity: 1, transform: 'none' }], 420, 1180);
    var pas = 230, t0 = 1420, etapes = [{ width: '0%', offset: 0 }], total = GOUTTES.length * pas + 260;
    q('.ouv-liquide i').forEach(function (g, i) {
      g.style.left = (GOUTTES[i] - 7) + '%';
      an(g, [{ opacity: 1, transform: 'translate(-50%,-30px) scale(0)' }, { opacity: 1, transform: 'translate(-50%,-26px) scale(1,1.15)', offset: .35, easing: 'cubic-bezier(.5,0,.9,.6)' }, { opacity: 1, transform: 'translate(-50%,0) scale(.86,1.3)', offset: .72 }, { opacity: 1, transform: 'translate(-50%,0) scale(1.5,.8)', offset: .86 }, { opacity: 0, transform: 'translate(-50%,0) scale(1)' }], 460, t0 + i * pas, 'linear');
      var d = (i * pas + 330) / (total + 230); etapes.push({ width: (i ? GOUTTES[i - 1] : 0) + '%', offset: d, easing: 'cubic-bezier(.2,1.5,.4,1)' }, { width: GOUTTES[i] + '%', offset: Math.min(.995, d + 170 / (total + 230)) });
    });
    etapes.push({ width: GOUTTES[GOUTTES.length - 1] + '%', offset: 1 });
    an(q('.ouv-liquide b')[0], etapes, total + 230, t0, 'linear');
    return A;
  }

  /* 6. sortie : le cube devient une fenêtre qui s'ouvre sur l'écran */
  function decouper(o, k) {
    if (k <= 0) { o.style.clipPath = ''; return; }
    var c = o.querySelector('.ouv-cadre'), W = o.clientWidth, H = o.clientHeight, l = o.querySelector('.ouv-logo').offsetWidth, cx = W / 2, cy = c.offsetTop + c.clientHeight * .44, max = Math.hypot(W, H) / l * 1.5;
    var s = l / 396 * (.02 + Math.pow(k, 2.6) * max);
    var h = HEXA.map(function (a) { return (cx + (a[0] - 198) * s).toFixed(1) + 'px ' + (cy + (a[1] - 220.5) * s).toFixed(1) + 'px'; });
    o.style.clipPath = 'polygon(evenodd,0 0,' + W + 'px 0,' + W + 'px ' + H + 'px,0 ' + H + 'px,0 0,' + h.join(',') + ',' + h[0] + ',0 0)';
  }
  /* tout est prêt : la dernière goutte finit de remplir la barre */
  function remplir(o) {
    var b = o.querySelector('.ouv-liquide b'), a = b.animate([{ width: getComputedStyle(b).width }, { width: '100%' }], { duration: 260, easing: 'cubic-bezier(.3,1.2,.5,1)', fill: 'both' });
    return attendre(300).then(function () { return a; });
  }
  function sortir(o) {
    var racine = document.documentElement, D = 720, opt = { duration: 300, easing: 'ease-in', fill: 'both' };
    racine.classList.remove('ouv-attente');
    o.querySelector('.ouv-logo').animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], opt);
    ['.ouv-nom', '.ouv-barre'].forEach(function (s) { o.querySelector(s).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }); });
    return new Promise(function (ok) {
      var t0 = 0, vu = false;
      requestAnimationFrame(function pas(t) {
        if (!t0) t0 = t; var k = Math.min(1, Math.max(0, (t - t0 - 90) / D)); decouper(o, k);
        if (k > .30 && !vu) { vu = true; racine.classList.add('ouv-entree'); }
        if (k < 1) requestAnimationFrame(pas); else { o.remove(); setTimeout(function () { racine.classList.remove('ouv-entree'); }, 1300); ok(); }
      });
    });
  }
  function attendre(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  global.ETSOuverture = {
    /* nom : second mot ; charger : fonction qui rend une promesse ; toujours : rejouer même après une actualisation */
    jouer: function (opt) {
      opt = opt || {}; if (enCours) return enCours;
      var deja = false, charger = function () { try { return Promise.resolve(opt.charger ? opt.charger() : null).catch(function () {}); } catch (e) { return Promise.resolve(); } };
      try { deja = !opt.toujours && sessionStorage.getItem('ets-ouverture') === '1'; sessionStorage.setItem('ets-ouverture', '1'); } catch (e) { /* sans mémoire : on joue */ }
      if (deja || !document.body.animate) return charger();
      var calme = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var o = construire(opt.nom || 'HUB', opt), racine = document.documentElement, A;
      document.body.appendChild(o);
      try { A = animer(o); } catch (e) { o.remove(); return charger(); } /* jamais d'écran bloqué */
      racine.classList.add('ouv-attente');
      var passer, saut = new Promise(function (ok) { passer = ok; });
      function finir() { A.forEach(function (a) { if (a.effect.getTiming().iterations !== Infinity) a.finish(); }); }
      o.addEventListener('click', function () { finir(); passer(); }); function touche(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { finir(); passer(); } } document.addEventListener('keydown', touche);
      if (calme) finir();
      enCours = Promise.race([attendre(calme ? 500 : 2350), saut]).then(function () {
        return Promise.all([Promise.race([charger(), attendre(opt.max || 6000)]), Promise.race([attendre(450), saut])]);
      }).then(function () {
        document.removeEventListener('keydown', touche);
        if (calme) { racine.classList.remove('ouv-attente'); return o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'both' }).finished.then(function () { o.remove(); }); }
        return remplir(o).then(function () { return sortir(o); });
      }).catch(function () { o.remove(); racine.classList.remove('ouv-attente', 'ouv-entree'); }).then(function () { enCours = null; });
      return enCours;
    },
    /* pour les essais : fige l'ouverture à un instant donné, en millisecondes */
    _figer: function (ms, nom, theme, fondNuit) { var o = document.querySelector('.ouv') || document.body.appendChild(construire(nom || 'HUB', { theme: theme, fondNuit: fondNuit })); o._a = o._a || animer(o); o._a.forEach(function (a) { a.pause(); a.currentTime = ms; }); },
    _sortie: function (k) { decouper(document.querySelector('.ouv'), k); }
  };
})(window);

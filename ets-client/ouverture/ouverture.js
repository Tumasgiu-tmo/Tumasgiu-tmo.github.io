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
  var enCours = null;

  function construire(nom) {
    var o = document.createElement('div'); o.className = 'ouv'; o.setAttribute('role', 'img'); o.setAttribute('aria-label', 'ETS ' + nom);
    function mot(m) { return '<span>' + m.split('').map(function (l) { return '<i>' + l + '</i>'; }).join('') + '</span>'; }
    o.innerHTML = '<div class="ouv-fond"></div><canvas class="ouv-relief"></canvas><canvas class="ouv-relief ouv-vif"></canvas><div class="ouv-ombre"></div><div class="ouv-lueur"></div><div class="ouv-trait"></div><div class="ouv-trait"></div><div class="ouv-trait"></div>' +
      '<div class="ouv-onde">' + svg('<path d="M198 0L396 110V331L198 441L0 331V110Z" fill="none" stroke="#c6d5ec" stroke-width="3" stroke-linejoin="round"/>') + '</div>' +
      '<div class="ouv-logo">' +
        svg('<g fill="none" stroke="#e6eefb" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">' + [HAUT, MILIEU, BAS].map(function (d) { return '<path class="t" pathLength="100" stroke-dasharray="0 100" d="' + d + '"/>'; }).join('') + '</g>') +
        svg(p(F1, '#dedede')) + svg(p(F2, '#e8e8e8')) + svg(p(F3, '#f4f4f4')) + svg(p(HAUT, '#919191')) + svg(p(MILIEU, '#c8c8c8')) + svg(p(BAS, '#fff')) +
        svg('<defs><clipPath id="ouv-c"><path d="' + HAUT + MILIEU + BAS + F1 + F2 + F3 + '"/></clipPath><linearGradient id="ouv-g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#ouv-c)"><g class="r"><rect x="-190" y="-260" width="150" height="960" fill="url(#ouv-g)" transform="rotate(30 -115 220)"/></g></g>') +
      '</div><div class="ouv-nom" aria-hidden="true">' + mot('ETS') + mot(nom) + '</div><div class="ouv-barre"><b></b></div>';
    return o;
  }

  /* mur noir en relief : des cubes isométriques, la même forme que le logo ; vif = arêtes éclairées */
  function relief(c, vif) {
    var W = global.innerWidth, H = global.innerHeight, d = Math.min(global.devicePixelRatio || 1, 1.5), g = c.getContext('2d'); if (!g) return;
    c.width = W * d; c.height = H * d; g.scale(d, d); g.lineJoin = 'round';
    var R = Math.max(34, Math.min(62, Math.max(W, H) / 26)), w = R * Math.sqrt(3), graine = 11, cx = W / 2, cy = H * .44;
    function hasard() { graine = graine * 16807 % 2147483647; return graine / 2147483647; }
    for (var j = -Math.ceil(cy / R / 1.5) - 1; cy + j * R * 1.5 < H + R; j++) for (var i = -Math.ceil(cx / w) - 1; cx + i * w < W + w; i++) {
      var x = cx + i * w + (j & 1 ? w / 2 : 0), y = cy + j * R * 1.5, creux = hasard() < .34, a = [], t = hasard();
      for (var k = 0; k < 6; k++) { var an = Math.PI / 3 * k - Math.PI / 2; a.push([x + Math.cos(an) * R * .975, y + Math.sin(an) * R * .975]); }
      /* trois faces ; un cube en creux tourne d'un sixième de tour */
      [0, 2, 4].forEach(function (f, n) {
        var s = creux ? f + 1 : f, p0 = a[(s + 5) % 6], p1 = a[s % 6], p2 = a[(s + 1) % 6], l = (creux ? [13, 8, 17] : [22, 8, 14])[n] + t * 6 - 3;
        var q = g.createLinearGradient(p1[0], p1[1], x, y), v = vif ? l * 1.75 : l;
        q.addColorStop(0, 'rgb(' + [v * 1.25, v * 1.27, v * 1.34].map(Math.round) + ')'); q.addColorStop(1, 'rgb(' + [v * .62, v * .62, v * .66].map(Math.round) + ')');
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.lineTo(x, y); g.closePath(); g.fillStyle = q; g.fill();
        g.lineWidth = 1; g.strokeStyle = vif ? 'rgba(205,215,232,.20)' : 'rgba(255,255,255,.035)'; g.stroke();
      });
    }
  }

  function animer(o) {
    var A = [], q = function (s) { return o.querySelectorAll(s); }, S = q('.ouv-logo>svg'), doux = 'cubic-bezier(.16,.84,.24,1)', choc = 'cubic-bezier(.2,1.25,.35,1)';
    function an(e, k, d, r, ease, autre) { var a = e.animate(k, Object.assign({ duration: d, delay: r || 0, easing: ease || doux, fill: 'both' }, autre)); A.push(a); return a; }
    var M = q('.ouv-relief'); relief(M[0], false); relief(M[1], true);
    an(M[0], [{ opacity: 0 }, { opacity: 1 }], 900, 0, 'ease-out');
    /* à l'impact, la lumière court sur le relief puis retombe */
    an(M[1], [{ opacity: 0, clipPath: 'circle(0 at 50% 44%)' }, { opacity: .95, offset: .12 }, { opacity: 0, clipPath: 'circle(75vmax at 50% 44%)' }], 1500, 1230, 'cubic-bezier(.2,.6,.4,1)');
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
    an(q('.ouv-barre')[0], [{ opacity: 0 }, { opacity: 1 }], 400, 2200, 'ease-out');
    an(q('.ouv-barre b')[0], [{ transform: 'translateX(-110%)' }, { transform: 'translateX(290%)' }], 1100, 2200, 'cubic-bezier(.5,0,.5,1)', { iterations: Infinity });
    return A;
  }

  /* 6. sortie : le cube devient une fenêtre qui s'ouvre sur l'écran */
  function decouper(o, k) {
    if (k <= 0) { o.style.clipPath = ''; return; }
    var W = o.clientWidth, H = o.clientHeight, l = o.querySelector('.ouv-logo').offsetWidth, cx = W / 2, cy = H * .44, max = Math.hypot(W, H) / l * 1.5;
    var s = l / 396 * (.02 + Math.pow(k, 2.6) * max);
    var h = HEXA.map(function (a) { return (cx + (a[0] - 198) * s).toFixed(1) + 'px ' + (cy + (a[1] - 220.5) * s).toFixed(1) + 'px'; });
    o.style.clipPath = 'polygon(evenodd,0 0,' + W + 'px 0,' + W + 'px ' + H + 'px,0 ' + H + 'px,0 0,' + h.join(',') + ',' + h[0] + ',0 0)';
  }
  function sortir(o) {
    var racine = document.documentElement, D = 720, opt = { duration: 300, easing: 'ease-in', fill: 'both' };
    o.querySelector('.ouv-logo').animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], opt);
    ['.ouv-nom', '.ouv-barre'].forEach(function (s) { o.querySelector(s).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }); });
    return new Promise(function (ok) {
      var t0 = 0, vu = false;
      requestAnimationFrame(function pas(t) {
        if (!t0) t0 = t; var k = Math.min(1, Math.max(0, (t - t0 - 90) / D)); decouper(o, k);
        if (k > .30 && !vu) { vu = true; racine.classList.remove('ouv-attente'); racine.classList.add('ouv-entree'); }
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
      var o = construire(opt.nom || 'HUB'), racine = document.documentElement, A;
      document.body.appendChild(o);
      try { A = animer(o); } catch (e) { o.remove(); return charger(); } /* jamais d'écran bloqué */
      racine.classList.add('ouv-attente');
      var passer, saut = new Promise(function (ok) { passer = ok; });
      function finir() { A.forEach(function (a) { if (a.effect.getTiming().iterations !== Infinity) a.finish(); }); }
      o.addEventListener('click', function () { finir(); passer(); }); function touche(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { finir(); passer(); } } document.addEventListener('keydown', touche);
      if (calme) finir();
      enCours = Promise.race([attendre(calme ? 500 : 2150), saut]).then(function () {
        return Promise.all([Promise.race([charger(), attendre(opt.max || 6000)]), Promise.race([attendre(450), saut])]);
      }).then(function () {
        document.removeEventListener('keydown', touche);
        if (calme) { racine.classList.remove('ouv-attente'); return o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'both' }).finished.then(function () { o.remove(); }); }
        return sortir(o);
      }).catch(function () { o.remove(); racine.classList.remove('ouv-attente', 'ouv-entree'); }).then(function () { enCours = null; });
      return enCours;
    },
    /* pour les essais : fige l'ouverture à un instant donné, en millisecondes */
    _figer: function (ms, nom) { var o = document.querySelector('.ouv') || document.body.appendChild(construire(nom || 'HUB')); o._a = o._a || animer(o); o._a.forEach(function (a) { a.pause(); a.currentTime = ms; }); },
    _sortie: function (k) { decouper(document.querySelector('.ouv'), k); }
  };
})(window);

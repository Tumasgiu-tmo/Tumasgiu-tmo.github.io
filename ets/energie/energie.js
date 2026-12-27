/* Économie d'énergie, commune à l'application et au logiciel.
   Réglage : 'auto' (suit l'appareil), 'eco' (toujours), 'complet' (jamais). Événement « ets-energie » à chaque changement.
   Aucun navigateur ne donne directement le mode économie du téléphone. Indices suivis en automatique :
   - affichage plafonné à 30 images/s : ce que font l'iPhone en mode économie d'énergie et Chrome avec son économiseur ;
   - batterie à 20 % ou moins, débranchée (Chrome, Edge, Android ; l'iPhone ne la communique pas) ;
   - « moins d'animations » sur un appareil tactile (certains Android le posent avec l'économiseur). */
(function (global) {
  'use strict';
  var CLE = 'ets-energie', D = document, racine = D.documentElement;
  var reglage = 'auto', eco = false, raison = '', bridage = false, basse = false, mesure = null, suite = 0;
  var requete = global.matchMedia ? function (q) { return global.matchMedia(q); } : function () { return { matches: false }; };
  var sobre = requete('(prefers-reduced-motion: reduce)'), tactile = requete('(pointer: coarse)');
  try { var lu = localStorage.getItem(CLE); if (lu === 'eco' || lu === 'complet') reglage = lu; } catch (e) { /* réglage non gardé */ }

  function calculer() {
    var avant = eco, dit = raison;
    raison = reglage === 'eco' ? 'manuel' : reglage === 'complet' ? '' : bridage ? 'telephone' : basse ? 'batterie' : sobre.matches && tactile.matches ? 'animations' : '';
    eco = !!raison;
    if (eco) racine.setAttribute('data-energie', 'eco'); else racine.removeAttribute('data-energie');
    if (avant !== eco || dit !== raison) D.dispatchEvent(new CustomEvent('ets-energie', { detail: API.etat() }));
  }
  /* Vrai si l'écran est tenu à 30 images/s : intervalles réguliers autour de 33 ms. Un appareil qui rame est irrégulier. */
  function plafonne(t) {
    if (t.length < 20) return false;
    var s = t.slice().sort(function (a, b) { return a - b; }), m = s[s.length >> 1];
    return m > 29 && m < 38 && t.filter(function (x) { return x > 28 && x < 39; }).length >= t.length * 0.85;
  }
  function relever() {
    return new Promise(function (ok) {
      var t = [], avant = 0, fin = setTimeout(function () { ok(null); }, 4000);
      requestAnimationFrame(function pas(n) {
        if (D.hidden) { clearTimeout(fin); return ok(null); }
        if (avant) t.push(n - avant); avant = n;
        if (t.length < 26) requestAnimationFrame(pas); else { clearTimeout(fin); ok(plafonne(t)); }
      });
    });
  }
  /* Si l'affichage semble bridé, on refait la mesure fond à l'arrêt : sans cela, un appareil lent passerait pour économe. */
  function verifier() {
    clearTimeout(suite); suite = setTimeout(verifier, 60000);
    if (mesure || reglage !== 'auto' || D.hidden) return mesure || Promise.resolve();
    mesure = relever().then(function (oui) {
      if (!oui || eco) return oui;
      D.dispatchEvent(new CustomEvent('ets-energie-essai', { detail: true }));
      return relever().then(function (r) { D.dispatchEvent(new CustomEvent('ets-energie-essai', { detail: false })); return r; });
    }).then(function (r) { mesure = null; if (r !== null) { bridage = r; calculer(); } });
    return mesure;
  }
  function batterie(b) {
    function lire() { basse = !b.charging && b.level <= (basse ? 0.25 : 0.2); calculer(); }
    b.addEventListener('levelchange', lire); b.addEventListener('chargingchange', lire); lire();
  }

  var TEXTES = { telephone: 'Économie d’énergie de l’appareil détectée.', batterie: 'Batterie faible : économie activée.', animations: 'L’appareil demande moins d’animations.', manuel: 'Activée à la main.' };
  var CHOIX = [['auto', 'Automatique'], ['eco', 'Économie'], ['complet', 'Tout animer']];
  var API = global.ETSEnergie = {
    eco: function () { return eco; },
    etat: function () { return { reglage: reglage, eco: eco, raison: raison }; },
    regler: function (v) { if (!CHOIX.some(function (c) { return c[0] === v; })) return; reglage = v; try { localStorage.setItem(CLE, v); } catch (e) { /* non gardé */ } calculer(); if (v === 'auto') verifier(); },
    verifier: verifier,
    _plafonne: plafonne,
    /* Dessine le réglage dans un élément : trois boutons et l'état du moment. */
    panneau: function (zone) {
      zone.innerHTML = '<div class="ets-energie" role="group" aria-label="Économie d’énergie"><div class="ets-energie-choix">' + CHOIX.map(function (c) { return '<button type="button" data-e="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div><small role="status"></small></div>';
      function maj() {
        zone.querySelectorAll('[data-e]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.e === reglage)); });
        zone.querySelector('small').textContent = eco ? TEXTES[raison] + ' Les animations sont coupées.' : reglage === 'complet' ? 'Les animations restent, même batterie faible.' : 'Suit l’appareil : les animations se coupent quand il économise sa batterie.';
      }
      zone.addEventListener('click', function (e) { var b = e.target.closest('[data-e]'); if (b) { API.regler(b.dataset.e); maj(); } });
      D.addEventListener('ets-energie', maj); maj();
    }
  };
  calculer();
  if (sobre.addEventListener) sobre.addEventListener('change', calculer);
  if (navigator.getBattery) navigator.getBattery().then(batterie).catch(function () {});
  D.addEventListener('visibilitychange', function () { clearTimeout(suite); if (!D.hidden) suite = setTimeout(verifier, 800); });
  addEventListener('load', function () { suite = setTimeout(verifier, 600); });
})(window);

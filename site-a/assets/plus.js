/* Compléments communs aux sites A, B et C : photos jointes à la demande, décor et mot de saison, boutons flottants, aide au choix.
   Source : commun/plus.js, copié dans chaque site par commun/copier.sh. Réglages et textes : clé « plus » de reglages.json. */
(() => {
  'use strict';
  const G = window.SITE || window.ETS || {}, P = G.plus; if (!P) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (n, a = {}, ...k) => { const e = document.createElement(n); Object.entries(a).forEach(([c, v]) => { if (v === true) e.setAttribute(c, ''); else if (v !== false && v != null) e.setAttribute(c, v); }); e.append(...k.filter(x => x != null)); return e; };
  const svg = d => { const t = document.createElement('template'); t.innerHTML = `<svg class="fl" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return t.content.firstChild; };
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ───────── Photos du terrain : réduites dans le navigateur, ce qui retire aussi la position GPS. ───────── */
  const T = P.photos, MAX = 5;
  let photos = [];
  const reduire = async f => {
    const u = URL.createObjectURL(f), i = new Image();
    try {
      i.src = u; await i.decode();
      // Le total de cinq photos doit rester sous la limite du serveur (6,5 Mo).
      for (const [cote, q] of [[1600, .8], [1400, .7], [1100, .6]]) {
        const k = Math.min(1, cote / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
        const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
        if (b && b.size < 1200000) return b;
      }
      throw new Error('taille');
    } finally { URL.revokeObjectURL(u); }
  };
  const zone = $('[data-photos]');
  if (zone && T) {
    const champ = el('input', { type: 'file', accept: 'image/*', multiple: true, id: 'px-fichiers', 'aria-describedby': 'px-aide' });
    const liste = el('ul', { class: 'px-liste' }), dire = el('p', { class: 'px-dit', role: 'status' });
    const bouton = el('label', { class: 'px-bouton', for: 'px-fichiers' }, svg('<path d="M4 8.500A1.500 1.500 0 0 1 5.500 7h2.300l1.400-2h5.600l1.400 2h2.300A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z"/><circle cx="12" cy="12.800" r="3.300"/>'), T.bouton);
    const peindre = () => {
      liste.replaceChildren(...photos.map((p, i) => {
        const b = el('button', { type: 'button', 'aria-label': T.retirer.replace('{n}', i + 1) }, svg('<path d="M7 7l10 10M17 7L7 17"/>'));
        b.addEventListener('click', () => { URL.revokeObjectURL(p.url); photos.splice(i, 1); peindre(); dire.textContent = T.compte.replace('{n}', photos.length); champ.focus(); });
        return el('li', {}, el('img', { src: p.url, alt: T.vignette.replace('{n}', i + 1) }), b);
      }));
      champ.disabled = photos.length >= MAX; bouton.classList.toggle('px-plein', champ.disabled);
      zone.dispatchEvent(new Event('change', { bubbles: true }));   // les récapitulatifs du formulaire se remettent à jour
    };
    champ.addEventListener('change', async () => {
      const lus = [...champ.files], place = MAX - photos.length; champ.value = '';
      let rate = false; dire.textContent = T.lecture;
      for (const f of lus.slice(0, place)) { try { const b = await reduire(f); photos.push({ b, url: URL.createObjectURL(b) }); } catch (e) { rate = true; } }
      peindre(); dire.textContent = rate ? T.illisible : lus.length > place ? T.trop : T.compte.replace('{n}', photos.length);
    });
    zone.append(el('p', { class: 'px-titre' }, T.titre), el('div', { class: 'px-ligne' }, champ, bouton, liste), el('p', { class: 'px-aide', id: 'px-aide' }, T.aide), dire);
    window.EtsPhotos = {
      nombre: () => photos.length,
      joindre: d => { photos.forEach((p, i) => d.append('photos[]', p.b, `photo-${i + 1}.jpg`)); return d; },
      vider: () => { photos.forEach(p => URL.revokeObjectURL(p.url)); photos = []; peindre(); dire.textContent = ''; }
    };
  }

  /* Le serveur répond par un code (champs, mail, trop…) : on le traduit en une phrase utile. */
  window.EtsErreur = code => (P.erreurs || {})[code] || '';

  /* ───────── La saison du moment, d'après la date. Essai : ?saison=noel ───────── */
  const jour = new Date(), n = (jour.getMonth() + 1) * 100 + jour.getDate(), SA = P.saisons || {};
  const voulu = new URLSearchParams(location.search).get('saison') || P.saison || 'auto';
  const nom = voulu === 'auto' ? Object.keys(SA).find(k => n >= SA[k].de[0] * 100 + SA[k].de[1] && n <= SA[k].a[0] * 100 + SA[k].a[1]) : SA[voulu] ? voulu : '';
  const mot = $('[data-mot-saison]');
  if (nom && mot) {
    const x = SA[nom], typo = t => String(t).replace(/ ([?!:;])/g, '\u00a0$1');
    mot.append(el('p', {}, el('b', {}, x.n), typo(x.t), ' ', el('span', {}, typo(x.p))), el('a', { href: x.l[0] }, x.l[1]));
    mot.hidden = false;
  }

  /* Décor : quelques flocons, pétales, feuilles ou grains de lumière sur la photo d'ouverture. Arrêté dès qu'on ne la voit plus. */
  const SORTES = { noel: 'neige', nouvelan: 'neige', valentin: 'petale', printemps: 'petale', ete: 'lumiere', automne: 'feuille' };
  const scene = $(P.decorSur || '.b-hero'), sorte = SORTES[nom];
  if (scene && sorte && P.decor !== false && !calme) {
    const c = el('canvas', { class: 'px-decor', 'aria-hidden': 'true' }), g = c.getContext('2d'); scene.append(c);
    const alea = (a, b) => a + Math.random() * (b - a), TONS = { petale: ['#F6E3E4', '#EFD0D3', '#FBF3EE'], feuille: ['#B98544', '#9A6A34', '#C9A45C', '#7E7A3A'] };
    let L = 0, H = 0, G2 = [], vu = false, avant = 0, tour = 0;
    const grain = haut => ({ x: alea(0, L), y: haut ? alea(-H * .2, 0) : alea(0, H), r: sorte === 'neige' ? alea(1, 3.4) : sorte === 'lumiere' ? alea(.8, 2.2) : alea(4, 8), v: sorte === 'lumiere' ? -alea(4, 14) : alea(16, 46), p: alea(0, 6.28), w: alea(.4, 1.3), t: (TONS[sorte] || [''])[Math.floor(alea(0, (TONS[sorte] || ['']).length))] });
    const taille = () => { L = c.width = scene.clientWidth; H = c.height = scene.clientHeight; const q = Math.round(Math.min(sorte === 'neige' ? 80 : 30, L * H / (sorte === 'neige' ? 9000 : 26000))); G2 = Array.from({ length: q }, () => grain(false)); };
    const dessiner = t => {
      tour = 0; const dt = Math.min(.05, (t - avant) / 1000 || 0); avant = t; g.clearRect(0, 0, L, H);
      G2.forEach((o, i) => {
        o.p += dt * o.w; o.y += o.v * dt; o.x += Math.sin(o.p) * 14 * dt;
        if (o.y > H + 12 || o.y < -H * .25) { G2[i] = sorte === 'lumiere' ? Object.assign(grain(false), { y: H + 6 }) : grain(true); return; }
        if (sorte === 'neige' || sorte === 'lumiere') { g.globalAlpha = sorte === 'neige' ? .75 : .35 + .35 * Math.sin(o.p * 2); g.fillStyle = sorte === 'neige' ? '#fff' : '#FFE9B0'; g.beginPath(); g.arc(o.x, o.y, o.r, 0, 6.29); g.fill(); }
        else { g.globalAlpha = .85; g.fillStyle = o.t; g.save(); g.translate(o.x, o.y); g.rotate(o.p); g.scale(1, .35 + .5 * Math.abs(Math.sin(o.p * 1.4))); g.beginPath(); g.ellipse(0, 0, o.r, o.r * .62, 0, 0, 6.29); g.fill(); g.restore(); }
      });
      if (vu && !document.hidden) tour = requestAnimationFrame(dessiner);
    };
    const relancer = () => { if (vu && !document.hidden && !tour) { avant = performance.now(); tour = requestAnimationFrame(dessiner); } };
    addEventListener('load', () => { taille(); new IntersectionObserver(l => { vu = l[0].isIntersecting; relancer(); }).observe(scene); });
    addEventListener('resize', () => { if (Math.abs(scene.clientWidth - L) > 2) taille(); }); document.addEventListener('visibilitychange', relancer);
  }

  /* ───────── WhatsApp et retour en haut, côte à côte. ───────── */
  const F = P.flottants;
  if (F) {
    const numero = String((G.contact || {}).whatsapp || '').replace(/\D/g, ''), groupe = el('div', { class: 'px-flot' }), dit = el('p', { class: 'px-bulle', role: 'status' });
    if (numero || P.apercu) {
      const w = el('a', { class: 'px-rond', href: numero ? 'https://wa.me/' + numero + '?text=' + encodeURIComponent(F.message) : '#', 'aria-label': F.whatsapp }, svg('<path d="M4.500 19.500l1.100-3.900a7.700 7.700 0 1 1 3 2.900z"/><path d="M9.300 8.700c-.5 2.700 2.900 6.300 5.700 6l.8-1.500-1.900-1-.9.8c-.9-.4-1.700-1.200-2.100-2.100l.8-.9-.9-1.900z"/>'));
      if (numero) { w.target = '_blank'; w.rel = 'noopener'; }
      else w.addEventListener('click', e => { e.preventDefault(); dit.textContent = F.sansNumero; clearTimeout(dit.t); dit.t = setTimeout(() => { dit.textContent = ''; }, 5000); });
      groupe.append(w);
    }
    const h = el('button', { class: 'px-rond', type: 'button', 'aria-label': F.haut }, svg('<path d="M12 19V5M6 11l6-6 6 6"/>'));
    h.addEventListener('click', () => { scrollTo({ top: 0, behavior: calme ? 'auto' : 'smooth' }); const l = $('.logo'); if (l) l.focus({ preventScroll: true }); });
    groupe.append(h, dit); document.body.append(groupe);
    // Ils se taisent devant le formulaire, pour ne rien couvrir de ce qu'on remplit.
    const visite = $('#visite');
    const voir = () => { const b = visite && visite.getBoundingClientRect(); document.body.classList.toggle('px-visite', !!b && b.top < innerHeight * .7 && b.bottom > innerHeight * .6); groupe.classList.toggle('la', scrollY > innerHeight * .9 && !(b && b.top < innerHeight * .7 && b.bottom > innerHeight * .6)); };
    addEventListener('scroll', voir, { passive: true }); voir();
  }

  /* ───────── Espace client : tant que le serveur n'est pas branché, on le dit au lieu de ne rien faire. ───────── */
  if (P.compteDemo) {
    const mot = el('p', { class: 'px-toast', role: 'status' }); document.body.append(mot);
    document.addEventListener('click', e => { const a = e.target.closest('[data-compte][href="#"]'); if (!a) return; e.preventDefault(); mot.textContent = P.compteDemo; clearTimeout(mot.t); mot.t = setTimeout(() => { mot.textContent = ''; }, 5000); });
  }

  /* ───────── « Aidez-moi à choisir » : trois questions, puis la formule se règle toute seule. ───────── */
  const A = P.aide, coin = $('[data-aide-choix]');
  if (A && coin) {
    const f = el('form', { class: 'px-q' }), rep = el('p', { class: 'px-res', role: 'status' });
    A.questions.forEach((q, i) => { const g = el('fieldset', {}, el('legend', {}, q.titre)); q.choix.forEach((c, j) => g.append(el('label', {}, el('input', { type: 'radio', name: 'pxq' + i, value: j }), el('span', {}, c)))); f.append(g); });
    f.addEventListener('submit', e => e.preventDefault());
    f.addEventListener('change', () => {
      const v = A.questions.map((q, i) => f.elements['pxq' + i].value); if (v.includes('')) return;
      const s = v.reduce((a, x) => a + +x, 0), x = A.formules[s <= 2 ? 0 : s <= 4 ? 1 : 2];
      rep.textContent = A.resultat.replace('{nom}', x.nom).replace('{n}', x.passages);
      document.dispatchEvent(new CustomEvent('site:choix', { detail: { forfait: x.code } }));
    });
    coin.append(el('details', { class: 'px-aidez' }, el('summary', {}, el('b', {}, A.titre), el('span', {}, A.sous)), f, rep));
  }
})();

// Service nommé dans un texte, pour la pastille de couleur (voir data-sv dans plus.css).
window.ETSservice = t => { t = String(t || '').toLowerCase(); const s = [['jardin', 'jardin'], ['terrasse', 'terrasse'], ['allee', 'all']].filter(x => t.includes(x[1])).map(x => x[0]); return s.length === 1 || s.length === 2 ? s.join(' ') : 'tout'; };

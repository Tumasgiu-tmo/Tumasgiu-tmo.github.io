/* Socle du concept C, repris de la maquette validée. window.SITE vient de reglages.js. */
(() => {
  const R = document.documentElement, $$ = (s, r = document) => [...r.querySelectorAll(s)], $ = (s, r = document) => r.querySelector(s);
  const S = window.SITE || {};
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const nu = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim();
  const SECT = (S.secteurs || []).map(s => s.mots);
  const lieux = S.communes || $$('#communes option').map(o => o.value);
  // Outils partagés avec les autres morceaux du site.
  window.SITE_OUTILS = { $, $$, nu, calme, lieux, secteurDe: l => SECT.findIndex(s => s.some(n => nu(l).includes(n))) };

  $$('.pil').forEach(p => { const b = document.createElement('i'); b.className = 'bord'; p.prepend(b); });
  if (/Chrome\//.test(navigator.userAgent)) R.classList.add('chrome');
  const sombre = () => R.dataset.theme === 'sombre';
  $$('.theme').forEach(t => { t.setAttribute('aria-checked', sombre()); t.addEventListener('click', () => { const s = !sombre(); s ? R.dataset.theme = 'sombre' : delete R.dataset.theme; try { localStorage.setItem('site_theme', s ? 'sombre' : 'clair'); } catch (e) {} $$('.theme').forEach(x => x.setAttribute('aria-checked', s)); }); });
  $$('.cmp input').forEach(i => i.addEventListener('input', () => i.parentNode.style.setProperty('--c', i.value + '%')));
  if (!calme && matchMedia('(hover:hover)').matches) $$('.tilt').forEach(t => { t.addEventListener('pointermove', e => { const b = t.getBoundingClientRect(); t.style.setProperty('--rx', ((e.clientX - b.left) / b.width - .5).toFixed(3)); t.style.setProperty('--ry', ((e.clientY - b.top) / b.height - .5).toFixed(3)); }); t.addEventListener('pointerleave', () => { t.style.setProperty('--rx', 0); t.style.setProperty('--ry', 0); }); });
  // La barre passe en clair quand elle quitte une photo sombre (toute section marquée data-sombre, l'ouverture et la scène finale).
  const fonces = $$('.c-hero,.c-fin,[data-sombre]');
  const barre = () => { const sur = fonces.some(f => { if (!f.offsetParent) return false; const b = f.getBoundingClientRect(); return b.top < 60 && b.bottom > 60; }); $$('.pil').forEach(p => p.classList.toggle('cl', !sur)); };
  addEventListener('scroll', barre, { passive: true });
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });

  // « On passe chez vous ? » : la même réponse que sur le site.
  const T = S.hero || {};
  $$('[data-cherche]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const v = f.elements.ou.value.trim(), l = nu(v).length > 2 && lieux.find(x => nu(x).includes(nu(v))), r = $('.rep', f) || $('.rep', f.closest('section')) || $('.rep', f.closest('.k'));
    r.textContent = !v ? T.reponse_vide : (l ? T.reponse_oui : T.reponse_non).replace('{lieu}', l || v);
    const i = l ? window.SITE_OUTILS.secteurDe(l) : -1; $$('.sect').forEach((g, j) => g.classList.toggle('ici', j === i));
    document.dispatchEvent(new CustomEvent('site:commune', { detail: { commune: l || '', saisie: v, quoi: f.elements.quoi ? f.elements.quoi.value : '', secteur: i } }));
  }));

  // Profondeur : chaque image glisse à sa vitesse, la scène s'ouvre.
  let dem = 0;
  const maj = () => {
    dem = 0; if (calme) return;
    const h = innerHeight;
    $$('[data-v]').forEach(e => { if (!e.offsetParent) return; const b = e.getBoundingClientRect(); if (b.bottom < -200 || b.top > h + 200) return; e.style.setProperty('--y', ((b.top + b.height / 2 - h / 2 - (parseFloat(e.style.getPropertyValue('--y')) || 0)) * +e.dataset.v).toFixed(1)); });
    const s = Math.min(1, scrollY / h).toFixed(3); $$('.c-hero').forEach(e => e.style.setProperty('--s', s));
    const sc = $('.c-scene'); if (sc && sc.offsetParent) { const b = sc.getBoundingClientRect(); sc.style.setProperty('--t', Math.min(1, Math.max(0, -b.top / (b.height - h) * 1.5)).toFixed(3)); }
  };
  addEventListener('scroll', () => { if (!dem) dem = requestAnimationFrame(maj); }, { passive: true }); addEventListener('resize', maj);
  if (calme) $$('.c-scene').forEach(s => s.style.setProperty('--t', 1));

  // La lumière et les plans suivent le pointeur.
  if (!calme && matchMedia('(hover:hover)').matches) $$('.c-hero').forEach(bh => bh.addEventListener('pointermove', e => { const b = bh.getBoundingClientRect(); bh.style.setProperty('--mx', ((e.clientX - b.left) / b.width - .5).toFixed(3)); bh.style.setProperty('--my', ((e.clientY - b.top) / b.height - .5).toFixed(3)); bh.style.setProperty('--px', ((e.clientX - b.left) / b.width * 100).toFixed(1)); bh.style.setProperty('--py', ((e.clientY - b.top) / b.height * 100).toFixed(1)); }));

  // Survoler un secteur l'allume sur la carte.
  $$('.c-sect li').forEach(li => { li.addEventListener('pointerenter', () => $$('.sect').forEach((g, j) => g.classList.toggle('ici', j === +li.dataset.s))); });

  // Apparitions.
  const io = 'IntersectionObserver' in window && new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('vu'); io.unobserve(x.target); } }), { threshold: .15 });
  const observer = () => $$('.rev:not(.vu)').forEach(e => io ? io.observe(e) : e.classList.add('vu'));
  window.SITE_OUTILS.observer = observer;
  maj(); barre(); observer();
})();
/* Menu du téléphone, carte Râteau de la signature, année du pied de page. */
(() => {
  'use strict';
  const { $, $$ } = window.SITE_OUTILS;
  const menu = $('#menu-tel'), bouton = $('.pil-m');
  if (menu && bouton) {
    const ouvrir = o => { menu.classList.toggle('ouvert', o); bouton.setAttribute('aria-expanded', o); menu.inert = !o; if (o) { const a = $('a', menu); a && a.focus({ preventScroll: true }); } };
    menu.inert = true;
    bouton.addEventListener('click', () => ouvrir(!menu.classList.contains('ouvert')));
    menu.addEventListener('click', e => { if (e.target.closest('a')) ouvrir(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('ouvert')) { ouvrir(false); bouton.focus(); } });
    document.addEventListener('click', e => { if (menu.classList.contains('ouvert') && !e.target.closest('#menu-tel,.pil-m')) ouvrir(false); });
    matchMedia('(min-width:901px)').addEventListener('change', () => ouvrir(false));
  }
  // La carte « Râteau » de la signature ouvre l'assistant.
  $$('.t5').forEach(c => { if (!$('.ra-pil,[class^="ra-"]')) return; c.setAttribute('role', 'button'); c.tabIndex = 0; const go = () => document.dispatchEvent(new CustomEvent('site:assistant')); c.addEventListener('click', go); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
  // Au téléphone, le bouton Râteau s'efface devant les formulaires pour ne pas couvrir leurs boutons.
  if ('IntersectionObserver' in window) { const vus = new Set(), o = new IntersectionObserver(l => { l.forEach(x => x.isIntersecting ? vus.add(x.target) : vus.delete(x.target)); document.body.classList.toggle('ra-cache', vus.size > 0); }, { rootMargin: '-40% 0px -10% 0px' }); $$('#visite, section[class*="tr-"], .sm-bloc').forEach(e => o.observe(e)); }
  // Lien WhatsApp : seulement si un numéro est réglé.
  const S = window.SITE || {}, wa = (S.contact || {}).whatsapp;
  $$('[data-whatsapp]').forEach(a => { if (!wa) return; a.href = 'https://wa.me/' + wa.replace(/\D/g, '') + '?text=' + encodeURIComponent((S.pied || {}).whatsapp_message || ''); a.hidden = false; });
})();
/* 04 : détail des prestations. Onglets par univers, demande de visite préremplie. */
(() => {
  'use strict';
  const O = window.SITE_OUTILS, S = window.SITE || {};
  if (!O) return;
  const bloc = O.$('.pd-bloc'); if (!bloc) return;
  const T = S.prestations_detail || {}, prestas = (S.catalogue || {}).prestations || [];
  const boite = O.$('[data-pd-onglets]', bloc), onglets = O.$$('[data-pd-onglet]', bloc), panneaux = O.$$('[data-pd-panneau]', bloc);

  // Sans script, tous les panneaux se lisent à la suite. Avec, ils deviennent des onglets.
  const choisir = (famille, anime) => {
    onglets.forEach(o => { const ici = o.dataset.pdOnglet === famille; o.setAttribute('aria-selected', ici); o.tabIndex = ici ? 0 : -1; });
    panneaux.forEach(p => { const ici = p.dataset.pdPanneau === famille; p.hidden = !ici; p.classList.toggle('pd-entre', ici && !!anime && !O.calme); });
  };
  if (boite && onglets.length && panneaux.length) {
    boite.setAttribute('role', 'tablist');
    onglets.forEach(o => { o.setAttribute('role', 'tab'); o.addEventListener('click', () => choisir(o.dataset.pdOnglet, true)); });
    panneaux.forEach(p => { p.setAttribute('role', 'tabpanel'); p.tabIndex = -1; });
    boite.addEventListener('keydown', e => {
      const i = onglets.indexOf(document.activeElement); if (i < 0) return;
      const n = onglets.length, j = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault(); choisir(onglets[j].dataset.pdOnglet, true); onglets[j].focus();
    });
    choisir(onglets[0].dataset.pdOnglet, false);
  }

  // La demande de visite reçoit les prestations choisies, puis la page descend jusqu'au formulaire.
  const demander = (noms, message) => {
    document.dispatchEvent(new CustomEvent('site:demande', { detail: { prestations: noms, message, commune: '', offre: '' } }));
    let cible = null; try { cible = T.ancre_demande && O.$(T.ancre_demande); } catch (e) {}
    if (cible) cible.scrollIntoView({ behavior: O.calme ? 'auto' : 'smooth', block: 'start' });
  };
  bloc.addEventListener('click', e => {
    const b = e.target.closest('[data-pd-presta],[data-pd-univers]'); if (!b) return;
    if (b.dataset.pdPresta) {
      const p = prestas.find(x => x.code === b.dataset.pdPresta); if (!p) return;
      demander([p.nom], (T.message_prestation || '').replace('{nom}', p.nom));
    } else {
      const f = b.dataset.pdUnivers, u = (T.univers || []).find(x => x.famille === f) || {};
      demander(prestas.filter(x => x.famille === f).map(x => x.nom), (T.message_univers || '').replace('{nom}', u.nom || ''));
    }
  });

  // La recherche du haut (« Quoi ? ») ouvre l'univers qui correspond.
  document.addEventListener('site:commune', e => {
    const q = O.nu((e.detail && e.detail.quoi) || ''); if (!q) return;
    const o = onglets.find(x => { const m = O.nu(x.dataset.pdOnglet); return m.length > 3 && q.includes(m); });
    if (o) choisir(o.dataset.pdOnglet, false);
  });
})();
/* 06 : la méthode. La ligne se trace au défilement, les étapes s'allument. Statique au téléphone et en animations réduites. */
(() => {
  'use strict';
  const O = window.SITE_OUTILS; if (!O || O.calme) return;
  const liste = O.$('[data-me]'); if (!liste) return;
  const etapes = O.$$('.me-etape', liste), large = matchMedia('(min-width:1081px)');
  let dem = 0;
  const maj = () => {
    dem = 0;
    if (!large.matches) { liste.classList.remove('me-anime'); return; }
    liste.classList.add('me-anime');
    const b = liste.getBoundingClientRect(), h = innerHeight;
    if (b.bottom < -200 || b.top > h + 200) return;
    const p = Math.min(1, Math.max(0, (h * .86 - b.top) / (h * .5)));
    liste.style.setProperty('--p', p.toFixed(3));
    etapes.forEach((e, i) => e.classList.toggle('me-vu', p > i / etapes.length + .02));
  };
  const demande = () => { if (!dem) dem = requestAnimationFrame(maj); };
  addEventListener('scroll', demande, { passive: true });
  addEventListener('resize', demande);
  maj();
})();
/* Offres : prix recalculés depuis le catalogue, ajout au panier, entretien à la carte. */
(() => {
  'use strict';
  const S = window.SITE || {}, K = S.catalogue, T = S.offres;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)], $ = (s, r = document) => r.querySelector(s);
  if (!K || !T || !$('[data-of]')) return;
  const F = T.forfaits || {}, C = T.composer || {};
  const taux = (K.remise_en_ligne && K.remise_en_ligne.taux) || 0;
  // Mêmes règles que le gabarit : remise en ligne, arrondi à l'euro le plus proche, écriture française.
  const enLigne = p => Math.floor(p * (1 - taux) + 0.500001);
  const euros = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f') + '\u00a0€';
  const gabarit = (t, o) => (t || '').replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  const dire = (nom, detail) => document.dispatchEvent(new CustomEvent(nom, { detail }));
  const annonce = $('[data-of-annonce]');

  /* ── Forfaits : durée et surface ── */
  const regle = $('[data-of-regle]');
  const choix = () => {
    const d = regle && regle.elements['of-duree'], s = regle && regle.elements['of-surface'];
    const duree = d ? d.value : Object.keys(K.forfaits[0].prix_mois_ttc)[0], code = s ? s.value : K.surfaces[0].code;
    return { duree, code, surface: (K.surfaces.find(x => x.code === code) || {}).nom || code, dureeNom: gabarit(T.selecteurs.duree_gabarit, { n: duree }) };
  };
  const tarif = (f, c) => { const p = ((f.prix_mois_ttc || {})[c.duree] || {})[c.code]; return p == null ? null : { plein: p, ligne: enLigne(p), mois: +c.duree }; };
  const ecrire = (e, t) => { if (!e || e.textContent === t) return; e.textContent = t; e.classList.remove('of-maj'); void e.offsetWidth; e.classList.add('of-maj'); };
  const longue = Math.max(...Object.keys(K.forfaits[0].prix_mois_ttc).map(Number));
  const majForfaits = () => {
    const c = choix();
    $$('[data-of-forfait]').forEach(carte => {
      const f = K.forfaits.find(x => x.code === carte.dataset.ofForfait), t = f && tarif(f, c); if (!t) return;
      ecrire($('[data-of-v=m1]', carte), euros(t.ligne));
      ecrire($('[data-of-v=t1]', carte), gabarit(F.total_gabarit, { total: euros(t.ligne * t.mois), n: t.mois }));
      ecrire($('[data-of-v=m2]', carte), euros(t.plein));
      ecrire($('[data-of-v=t2]', carte), gabarit(F.total_gabarit, { total: euros(t.plein * t.mois), n: t.mois }));
      const n = $('[data-of-note-duree]', carte);
      if (n) { n.hidden = t.mois >= longue || !F.note_duree_gabarit; n.textContent = gabarit(F.note_duree_gabarit, { n: t.mois }); }
    });
  };
  if (regle) { regle.addEventListener('change', majForfaits); regle.addEventListener('submit', e => e.preventDefault()); }
  majForfaits();

  /* ── Ajout au panier et « visite d'abord » ── */
  $('[data-of]').parentNode.addEventListener('click', e => {
    const b = e.target.closest('[data-ajout-panier][data-of-type]');
    if (b) {
      const code = b.dataset.ajoutPanier; let detail = null;
      if (b.dataset.ofType === 'forfait') {
        const f = K.forfaits.find(x => x.code === code), c = choix(), t = f && tarif(f, c);
        if (t) detail = { type: 'forfait', code, nom: f.nom, prix: t.ligne, duree: t.mois, surface: c.code, surface_nom: c.surface, prix_devis: t.plein, total: t.ligne * t.mois };
      } else {
        const p = K.packs.find(x => x.code === code);
        if (p) detail = { type: 'pack', code, nom: p.nom, prix: enLigne(p.prix_ttc), prix_devis: p.prix_ttc };
      }
      if (!detail) return;
      dire('site:panier-ajout', detail);
      b.textContent = T.bouton_ajoute; if (annonce) annonce.textContent = T.bouton_ajoute + ' : ' + detail.nom;
      clearTimeout(b._of); b._of = setTimeout(() => { b.textContent = T.bouton_panier; }, 2200);
      return;
    }
    const v = e.target.closest('[data-of-visite]');
    if (v) {
      const f = K.forfaits.find(x => x.code === v.dataset.ofVisite), c = choix(); if (!f) return;
      const o = { nom: f.nom, duree: c.dureeNom, surface: c.surface };
      dire('site:demande', { prestations: [], offre: gabarit(F.offre_gabarit, o), message: gabarit(F.message_gabarit, o) });
    }
    // Le lien lui-même fait défiler vers la demande de visite.
  });

  /* ── Composer mon entretien ── */
  const compo = $('[data-of-compo]'), liste = $('[data-of-choisis]'), vide = $('[data-of-vide]');
  if (!compo || !liste) return;
  const lignes = new Map();
  const etat = () => {
    const codes = $$('input[name=of-presta]:checked', compo).map(i => i.value);
    const fr = $('input[name=of-frequence]:checked', compo), su = $('input[name=of-etendue]:checked', compo);
    return { codes, prestations: codes.map(c => K.prestations.find(p => p.code === c)).filter(Boolean), frequence: fr ? fr.value : '', surface: su ? su.value : '' };
  };
  const fait = (cle, v) => { const d = $('[data-of-fait=' + cle + ']'); if (!d) return; d.hidden = !v; $('dd', d).textContent = v; };
  const majCompo = () => {
    const e = etat();
    lignes.forEach((li, code) => { if (!e.codes.includes(code)) { li.remove(); lignes.delete(code); } });
    e.prestations.forEach(p => {
      if (lignes.has(p.code)) return;
      const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small');
      b.textContent = p.nom; s.textContent = p.resume || ''; li.append(b, s); lignes.set(p.code, li);
    });
    // Même ordre que dans le catalogue.
    e.prestations.forEach(p => liste.append(lignes.get(p.code)));
    if (vide) vide.hidden = e.prestations.length > 0;
    fait('frequence', e.frequence); fait('surface', e.surface);
  };
  compo.addEventListener('change', majCompo); compo.addEventListener('submit', e => e.preventDefault());
  majCompo();
  const envoi = $('[data-of-envoi]');
  if (envoi) envoi.addEventListener('click', () => {
    const e = etat(), noms = e.prestations.map(p => p.nom);
    dire('site:demande', {
      prestations: noms, codes: e.codes, offre: C.offre, frequence: e.frequence, surface: e.surface,
      message: gabarit(C.message_gabarit, { prestations: noms.join(', ') || C.message_vide, frequence: e.frequence || C.message_vide, surface: e.surface || C.message_vide })
    });
  });
})();
/* Votre terrain, vu du ciel : l'outil (assets/maison/) n'est chargé qu'à l'approche de la section ou au premier clic. */
(() => {
  'use strict';
  const S = window.SITE || {}, T = S.terrain, O = window.SITE_OUTILS;
  if (!T || !O) return;
  const cadre = O.$('[data-tr]'); if (!cadre) return;
  const attente = O.$('[data-tr-attente]', cadre), dit = O.$('[data-tr-dit]', cadre), bouton = O.$('[data-tr-ouvrir]', cadre), secours = O.$('[data-tr-secours]', cadre), outil = O.$('#tr-outil');
  const F = T.fichiers;
  const style = h => new Promise((ok, non) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.onload = ok; l.onerror = non; document.head.append(l); });
  const script = s => new Promise((ok, non) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = non; document.head.append(e); });
  let etat = 0; // 0 : rien, 1 : en cours, 2 : monté
  const charger = async vise => {
    if (etat) return; etat = 1;
    bouton.disabled = true; if (vise) dit.textContent = T.attente_charge;
    try {
      // L'habillage de l'outil est dans la feuille du site (sélecteurs plus précis que ceux de maison.css).
      await Promise.all([style(F.leaflet_css), style(F.module_css), script(F.leaflet_js)]);
      await script(F.module_js);
      // Aperçus sans réseau : l'exemple embarqué (mairie d'Aléria) n'est chargé que si la fabrication l'a demandé (--apercu).
      if (F.exemple_js) await script(F.exemple_js);
      window.EtsMaison.monter(outil, { formulaire: '#vi-form', communes: '#communes' });
      const note = O.$('.m-ou .m-note', outil); if (note && T.module_note) note.textContent = T.module_note;
      outil.hidden = false; attente.hidden = true; cadre.classList.add('tr-pret'); etat = 2;
      if (vise) { const c = O.$('.m-champ input', outil); if (c) c.focus({ preventScroll: true }); }
    } catch (e) {
      etat = 0; dit.textContent = T.erreur; bouton.hidden = true; secours.hidden = false;
    }
  };
  bouton.addEventListener('click', () => charger(true));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { io.disconnect(); charger(false); } }, { rootMargin: '500px 0px' });
    io.observe(cadre);
  }
})();
/* 11 : inspirations. Défilement horizontal natif, plus : flèches, clavier, glisser à la souris, compteur. */
(() => {
  'use strict';
  const O = window.SITE_OUTILS, S = window.SITE || {}; if (!O) return;
  const T = S.inspirations || {};
  O.$$('[data-in]').forEach(bloc => {
    const piste = O.$('[data-in-piste]', bloc), vues = O.$$('.in-vue', bloc); if (!piste || !vues.length) return;
    const fleches = O.$('[data-in-fleches]', bloc), compte = O.$('[data-in-compte]', bloc), boutons = O.$$('[data-in-vers]', bloc);
    const doux = () => O.calme ? 'auto' : 'smooth';
    const bord = () => parseFloat(getComputedStyle(piste).scrollPaddingLeft) || 0;
    const fin = () => piste.scrollWidth - piste.clientWidth;
    // La vue courante : celle dont le bord gauche est le plus près de l'accroche.
    const ici = () => { const x = piste.scrollLeft + bord(); let k = 0, d = Infinity; vues.forEach((v, i) => { const e = Math.abs(v.offsetLeft - x); if (e < d) { d = e; k = i; } }); return k; };
    const aller = i => { const k = Math.max(0, Math.min(vues.length - 1, i)); piste.scrollTo({ left: Math.min(fin(), vues[k].offsetLeft - bord()), behavior: doux() }); };
    let dem = 0;
    const maj = () => {
      dem = 0;
      const au_bout = piste.scrollLeft >= fin() - 2, k = au_bout ? vues.length - 1 : ici();
      if (compte && T.compteur) compte.textContent = T.compteur.replace('{n}', k + 1).replace('{total}', vues.length);
      boutons.forEach(b => { b.disabled = +b.dataset.inVers < 0 ? piste.scrollLeft <= 2 : au_bout; });
    };
    piste.addEventListener('scroll', () => { if (!dem) dem = requestAnimationFrame(maj); }, { passive: true });
    addEventListener('resize', maj);
    if (fleches) fleches.hidden = false;
    boutons.forEach(b => b.addEventListener('click', () => { const s = +b.dataset.inVers; if (s > 0 && piste.scrollLeft >= fin() - 2) return; aller(ici() + s); }));
    piste.addEventListener('keydown', e => {
      const k = { ArrowRight: ici() + 1, ArrowLeft: ici() - 1, Home: 0, End: vues.length - 1 }[e.key];
      if (k === undefined) return; e.preventDefault(); aller(k);
    });

    // Glisser à la souris (le doigt, lui, fait défiler nativement).
    let depart = null;
    piste.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; depart = { x: e.clientX, g: piste.scrollLeft, bouge: false }; });
    addEventListener('pointermove', e => {
      if (!depart) return;
      const dx = e.clientX - depart.x;
      if (!depart.bouge && Math.abs(dx) < 5) return;
      depart.bouge = true; piste.classList.add('in-glisse'); piste.scrollLeft = depart.g - dx;
    });
    const lacher = () => {
      if (!depart) return;
      const bouge = depart.bouge; depart = null;
      if (!bouge) return;
      // On rejoint la vue la plus proche avant de rendre l'accroche, pour éviter un saut.
      const k = ici(), cible = Math.min(fin(), vues[k].offsetLeft - bord());
      piste.scrollTo({ left: cible, behavior: doux() });
      setTimeout(() => piste.classList.remove('in-glisse'), O.calme ? 0 : 450);
    };
    addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);
    maj();
  });
})();
/* 12 · Questions fréquentes : recherche, filtre par thème, appel à Râteau. */
(() => {
  'use strict';
  const O = window.SITE_OUTILS, T = (window.SITE || {}).questions || {};
  const zone = O && O.$('.fq-zone'); if (!zone) return;
  const $ = O.$, $$ = O.$$;
  // Sans accents, chiffres gardés (« 6 ou 12 mois », « 14 jours »).
  const net = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const racine = m => m.length > 3 ? m.replace(/[sx]$/, '') : m;
  const champ = $('#fq-champ', zone), efface = $('.fq-efface', zone), compte = $('.fq-compte', zone), vide = $('.fq-vide', zone);
  const groupes = $$('.fq-groupe', zone), boutons = $$('.fq-themes button', zone);
  const mots = {}; (T.faq || []).forEach(q => { mots[net(q.question)] = q.mots || ''; });
  const fiches = $$('.fq-q', zone).map(d => ({ d, theme: d.parentNode.dataset.theme || '', texte: net(d.textContent + ' ' + ($('h3', d.parentNode) || d).textContent + ' ' + (mots[net($('summary', d).textContent)] || '')) }));
  let theme = '';

  const filtrer = () => {
    const cherche = net(champ.value).split(' ').filter(m => m.length > 1 || /\d/.test(m)).map(racine);
    let n = 0;
    fiches.forEach(f => {
      const ok = (!theme || f.theme === theme) && cherche.every(m => f.texte.includes(m));
      f.d.hidden = !ok; if (ok) n++; else f.d.open = false;
    });
    groupes.forEach(g => { g.hidden = !$('.fq-q:not([hidden])', g); if (!g.hidden) g.classList.add('vu'); });
    vide.hidden = n > 0;
    efface.hidden = !champ.value;
    const actif = cherche.length || theme;
    compte.textContent = !actif || !n ? '' : (n === 1 ? T.compte_un : String(T.compte_plusieurs || '').replace('{n}', n)) || '';
    // Une seule réponse trouvée : autant l'ouvrir.
    if (cherche.length && n === 1) fiches.find(f => !f.d.hidden).d.open = true;
  };

  champ.addEventListener('input', filtrer);
  champ.form.addEventListener('submit', e => { e.preventDefault(); filtrer(); });
  champ.form.addEventListener('reset', () => setTimeout(() => { filtrer(); champ.focus(); }));
  boutons.forEach(b => b.addEventListener('click', () => {
    theme = b.dataset.theme;
    boutons.forEach(x => x.setAttribute('aria-pressed', x === b));
    filtrer();
  }));

  // La carte et la réponse vide ouvrent l'assistant (événement écouté par Râteau).
  $$('[data-fq-rateau]').forEach(b => b.addEventListener('click', () => {
    const question = b.dataset.fqRateau === 'saisie' ? champ.value.trim() : '';
    document.dispatchEvent(new CustomEvent('site:assistant', { detail: question ? { question } : {} }));
  }));
})();
/* Demande de visite gratuite. Sans adresse dans SITE.serveur.demande : démonstration, rien ne part. */
(() => {
  'use strict';
  const S = window.SITE || {}, V = S.visite, O = window.SITE_OUTILS;
  if (!V || !O) return;
  const f = O.$('#vi-form'); if (!f) return;
  const { $, $$, nu } = O, E = f.elements, M = V.erreurs;
  const carte = f.closest('.vi-carte'), merci = $('[data-vi-merci]', carte), alerte = $('[data-vi-alerte]', f), etat = $('[data-vi-etat]', f), bouton = $('[data-vi-bouton]', f);
  const offre = $('[data-vi-offre]', f), tournee = $('[data-vi-tournee]', f);
  const cases = n => $$(`[name=${n}]`, f), coches = n => cases(n).filter(c => c.checked).map(c => c.value);
  const jour = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const demain = new Date(); demain.setDate(demain.getDate() + 1); E.date_visite.min = jour(demain);

  /* ---------- Vérifications ---------- */
  const controles = () => {
    const r = [], tel = E.tel.value.trim(), mail = E.mail.value.trim(), d = E.date_visite;
    if (!coches('prestation').length) r.push(['prestation', M.prestation]);
    if (!E.commune.value.trim()) r.push(['commune', M.commune]);
    if (d.validity.badInput || (d.value && d.value < jour(new Date()))) r.push(['date_visite', M.date]);
    if (!E.nom.value.trim()) r.push(['nom', M.nom]);
    if (!tel && !mail) r.push(['tel', M.contact]);
    else if (tel && tel.replace(/\D/g, '').length < 8) r.push(['tel', M.tel]);
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) r.push(['mail', M.mail]);
    if (!E.consentement.checked) r.push(['consentement', M.consentement]);
    return r;
  };
  const boite = n => $(`[data-vi-champ=${n}]`, f);
  const marquer = (n, texte) => {
    const b = boite(n); if (!b) return;
    b.classList.toggle('vi-faux', !!texte); $('.vi-err', b).textContent = texte || '';
    $$('input,select,textarea', b).forEach(c => texte ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid'));
  };
  const premier = n => $('input,select,textarea', boite(n));
  const afficher = liste => {
    $$('[data-vi-champ]', f).forEach(b => marquer(b.dataset.viChamp, (liste.find(e => e[0] === b.dataset.viChamp) || [])[1]));
    // Un refus du serveur reste affiché tant qu'un nouvel envoi n'a pas été tenté.
    if (!liste.length && panne) return;
    panne = false; alerte.hidden = !liste.length; alerte.replaceChildren();
    if (!liste.length) return;
    const p = document.createElement('p'), ul = document.createElement('ul');
    p.textContent = liste.length === 1 ? M.resume_un : M.resume.replace('{n}', liste.length);
    liste.forEach(([n, t]) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => premier(n).focus()); li.append(b); ul.append(li); });
    alerte.append(p, ul);
  };
  let tente = false, panne = false;

  /* ---------- Commune : dans la tournée ou non ---------- */
  const dansTournee = () => {
    const v = E.commune.value.trim(), l = nu(v).length > 2 && O.lieux.find(x => nu(x).includes(nu(v)) || nu(v).includes(nu(x.replace(/\(.*/, ''))));
    tournee.textContent = nu(v).length > 2 ? (l ? V.commune_oui : V.commune_non).replace('{lieu}', l || v) : '';
  };
  E.commune.addEventListener('change', dansTournee);

  f.addEventListener('input', e => {
    if (tente) afficher(controles());
    // L'outil « vu du ciel » prévient par un événement input sur le formulaire lui-même.
    if (e.target === f) { dansTournee(); etat.textContent = V.prerempli; }
  });
  f.addEventListener('change', () => { if (tente) afficher(controles()); });

  /* ---------- Ce qui part ---------- */
  const creneau = () => {
    const j = coches('jours'), m = coches('moment')[0] || '', d = E.date_visite.value;
    const morceaux = [...j, ...(m && m !== V.moment_defaut ? [m] : [])].map((t, i) => i ? t.toLowerCase() : t);
    if (d) morceaux.push(`${V.date_resume} ${d.split('-').reverse().join('/')}`);
    return morceaux.join(', ');
  };
  const demande = () => {
    const c = creneau(), o = E.formule.value;
    const message = [E.message.value.trim(), o && `${V.offre_avant} ${offre.dataset.nom || o}`, c && `${V.creneau_resume} : ${c}`].filter(Boolean).join('\n');
    return { nom: E.nom.value.trim(), tel: E.tel.value.trim(), mail: E.mail.value.trim(), commune: E.commune.value.trim(), prestation: coches('prestation').join(', '), surface: E.surface.value, date_visite: E.date_visite.value, formule: o.slice(0, 40), origine: V.origine, message, _gotcha: E._gotcha.value };
  };
  const confirmer = (reel, d, parMail) => {
    const R = V.recap, noms = cases('prestation').filter(c => c.checked).map(c => c.nextElementSibling.textContent);
    $('[data-vi-m-puce]', merci).textContent = reel ? V.ok_puce : V.demo_puce;
    $('[data-vi-m-titre]', merci).innerHTML = reel ? V.ok_titre : V.demo_titre;
    $('[data-vi-m-texte]', merci).textContent = reel ? V.ok_texte + (parMail ? ' ' + V.ok_mail : '') : V.demo_texte;
    const lignes = [[R.prestations, noms.join(', ')], [R.commune, d.commune], [R.surface, d.surface], [R.creneau, creneau()], [R.contact, [d.nom, d.tel, d.mail].filter(Boolean).join(' · ')], [R.offre, offre.dataset.nom || ''], [R.message, E.message.value.trim()], [R.photos, window.EtsPhotos && EtsPhotos.nombre() ? String(EtsPhotos.nombre()) : '']];
    $('[data-vi-recap]', merci).replaceChildren(...lignes.filter(l => l[1]).flatMap(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; return [dt, dd]; }));
    merci.classList.toggle('vi-demo', !reel); $('[data-vi-modifier]', merci).hidden = reel;
    f.hidden = true; merci.hidden = false;
    if (reel) { f.reset(); if (window.EtsPhotos) EtsPhotos.vider(); retirerOffre(); tournee.textContent = ''; etat.textContent = ''; tente = false; }
    const t = $('[data-vi-m-titre]', merci); t.focus({ preventScroll: true });
    if (carte.getBoundingClientRect().top < 0) carte.scrollIntoView({ behavior: O.calme ? 'auto' : 'smooth', block: 'start' });
  };
  const revenir = () => { merci.hidden = true; f.hidden = false; };
  $('[data-vi-modifier]', merci).addEventListener('click', () => { revenir(); cases('prestation')[0].focus(); });

  f.addEventListener('submit', async e => {
    e.preventDefault(); tente = true; panne = false;
    const liste = controles(); afficher(liste);
    if (liste.length) { premier(liste[0][0]).focus(); return; }
    const d = demande(), adresse = (S.serveur || {}).demande;
    // Démonstration, ou champ leurre rempli par un robot : rien ne part.
    if (!adresse || d._gotcha) return confirmer(false, d);
    const corps = new FormData(); Object.entries(d).forEach(([k, v]) => corps.append(k, v));
    if (window.EtsPhotos) EtsPhotos.joindre(corps);
    bouton.disabled = true; const libelle = bouton.textContent; bouton.textContent = V.bouton_envoi;
    try {
      const r = await fetch(adresse, { method: 'POST', body: corps, credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout ? AbortSignal.timeout(60000) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.erreur || 'defaut');
      confirmer(true, d, !!j.confirmation);
    } catch (x) {
      const p = document.createElement('p'); p.textContent = V.serveur_erreurs[x.message] || V.serveur_erreurs.defaut;
      panne = true; alerte.replaceChildren(p); alerte.hidden = false; alerte.focus();
    } finally { bouton.disabled = false; bouton.textContent = libelle; }
  });

  /* ---------- Préremplissage depuis le reste du site ---------- */
  const poserOffre = nom => { offre.dataset.nom = nom; E.formule.value = nom; $('[data-vi-offre-nom]', offre).textContent = nom; offre.hidden = false; };
  function retirerOffre() { delete offre.dataset.nom; E.formule.value = ''; offre.hidden = true; }
  $('[data-vi-offre-retirer]', offre).addEventListener('click', () => { retirerOffre(); cases('prestation')[0].focus(); });
  const catalogue = ((S.catalogue || {}).prestations || []);
  // Accepte « Jardin », un code du catalogue (TON), un nom de prestation ou une famille : coche l'espace concerné.
  const cocher = demandes => {
    const restes = [];
    (demandes || []).forEach(t => {
      const p = catalogue.find(c => c.code === t || nu(c.nom) === nu(String(t))), n = nu(String(t) + ' ' + (p ? p.famille + ' ' + p.nom : ''));
      const c = cases('prestation').filter((b, i) => nu(b.value) === nu(String(t)) || V.prestations[i].mots.some(m => n.includes(m)));
      c.forEach(b => { b.checked = true; }); if (!c.length) restes.push(p ? p.nom : String(t));
    });
    return restes;
  };
  const ajouterMessage = t => { t = String(t || '').trim(); if (t && !E.message.value.includes(t)) E.message.value = [E.message.value.trim(), t].filter(Boolean).join('\n'); };
  document.addEventListener('site:demande', e => {
    const d = e.detail || {};
    revenir();
    const restes = cocher(d.prestations);
    if (restes.length) ajouterMessage(restes.join(', '));
    ajouterMessage(d.message);
    if (d.commune) { E.commune.value = d.commune; dansTournee(); }
    if (d.offre) poserOffre(String(d.offre));
    etat.textContent = V.prerempli; if (tente) afficher(controles());
    if (!d.sans_defilement) requestAnimationFrame(() => f.closest('section').scrollIntoView({ behavior: O.calme ? 'auto' : 'smooth', block: 'start' }));
  });
  document.addEventListener('site:commune', e => {
    const d = e.detail || {}, v = d.commune || d.saisie;
    if (v) { E.commune.value = v; dansTournee(); }
    if (d.quoi && !coches('prestation').length) cocher([d.quoi]);
    if (tente) afficher(controles());
  });
})();
/* 20 · Râteau, l'assistant. Réponses préparées dans la page ; si SITE.serveur.assistant est rempli,
   la question part au serveur (POST JSON {messages:[{role,content}]}) et les réponses préparées servent de repli. */
(() => {
  'use strict';
  const S = window.SITE || {}, O = window.SITE_OUTILS, T = S.rateau;
  const fen = O && O.$('.ra-fenetre'); if (!fen || !T) return;
  const $ = O.$, $$ = O.$$, calme = O.calme;
  const bouton = $('.ra-bouton'), voile = $('.ra-voile'), fil = $('.ra-fil', fen), champ = $('#ra-champ', fen), forme = $('.ra-dire', fen);
  const serveur = (S.serveur || {}).assistant || '';
  const versVisite = (S.nav || {}).bouton_vers || '#visite';
  const net = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // Les expressions des réglages gardent leurs \b et leurs ? : on n'en retire que les accents. Chaque mot doit commencer un mot.
  const expr = m => { try { return new RegExp('\\b(?:' + String(m).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ')', 'g'); } catch (e) { return null; } };
  const AIDE = (T.aide || []).map(a => ({ a, re: expr(a.mots) })).filter(x => x.re);
  const idees = (T.aide || []).filter(a => a.bouton);
  const reBlague = T.blague_mots ? expr(T.blague_mots) : null;
  const PRIX = /\d[\d\s\u00a0\u202f.,]*(€|euros?\b)/i;
  const hist = [];          // conversation envoyée au serveur, s'il y en a un
  let ouvert = false, retour = null, occupe = false, pile = [], tours = 0, finDite = false, accueilli = false;

  /* ── Le fil ── */
  const bas = () => { fil.scrollTop = fil.scrollHeight; };
  const bulle = (texte, qui, o = {}) => {
    const p = document.createElement('p');
    p.className = 'ra-m ' + (qui === 'moi' ? 'ra-moi' : 'ra-lui') + (o.blague ? ' ra-blague' : '');
    const nom = document.createElement('span'); nom.className = 'vh'; nom.textContent = (qui === 'moi' ? T.vous : T.lui) + ' : ';
    p.append(nom, document.createTextNode(texte));
    if (o.visite && T.visite_bouton) {
      const a = document.createElement('a'); a.className = 'ra-action'; a.href = versVisite; a.textContent = T.visite_bouton;
      a.addEventListener('click', () => {
        const d = Object.assign({}, o.demande || {});
        if (!d.message && o.question && T.visite_message) d.message = T.visite_message.replace('{question}', o.question);
        document.dispatchEvent(new CustomEvent('site:demande', { detail: d }));
        fermer(false);
      });
      p.append(document.createElement('br'), a);
    }
    fil.append(p); bas(); return p;
  };
  const attente = () => {
    const p = document.createElement('p'); p.className = 'ra-m ra-lui ra-attente'; p.setAttribute('aria-label', T.attente || '');
    for (let i = 0; i < 3; i++) { const b = document.createElement('i'); b.style.setProperty('--i', i); p.append(b); }
    fil.append(p); bas(); return p;
  };

  /* ── Les réponses préparées ── */
  const blague = () => {
    const L = (T.blagues || []).map(b => typeof b === 'string' ? b : b.texte).filter(Boolean);
    if (!L.length) return null;
    if (!pile.length) {
      // Toute la liste y est passée : Râteau le dit, puis recommence.
      if (tours && !finDite && T.blagues_fin) { finDite = true; return { texte: T.blagues_fin }; }
      finDite = false; tours++; pile = L.slice().reverse();
    }
    return { texte: pile.pop(), blague: true };
  };
  const trouver = question => {
    const q = net(question); if (!q) return null;
    if (reBlague && (reBlague.lastIndex = 0, reBlague.test(q))) return blague();
    let mieux = null, poids = 0;
    AIDE.forEach(({ a, re }) => { re.lastIndex = 0; let m, p = 0; while ((m = re.exec(q))) { p = Math.max(p, m[0].length); if (!m[0]) re.lastIndex++; } if (p > poids) { poids = p; mieux = a; } });
    return mieux ? { texte: mieux.reponse, visite: !!mieux.visite } : null;
  };
  const secours = () => ({ texte: T.secours || '', visite: true });

  /* ── Le serveur, s'il est branché ── */
  const demander = async () => {
    let m = hist.slice(-11); while (m.length && m[0].role !== 'user') m = m.slice(1);
    const c = 'AbortController' in window ? new AbortController() : null, t = setTimeout(() => c && c.abort(), 25000);
    try {
      const r = await fetch(serveur, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: m }), signal: c ? c.signal : undefined });
      if (!r.ok) return null;
      const j = await r.json();
      // Aucun prix de prestation ne sort de Râteau, d'où qu'il vienne.
      if (!j || j.ok !== true || typeof j.reponse !== 'string' || !j.reponse.trim() || PRIX.test(j.reponse)) return null;
      const d = j.demande || {};
      return { texte: j.reponse.trim(), visite: j.proposer_visite === true, demande: { prestations: Array.isArray(d.prestation) ? d.prestation : [], message: d.message || '', commune: d.commune || '', offre: d.formule || '' } };
    } catch (e) { return null; } finally { clearTimeout(t); }
  };

  const poser = async (question, prete) => {
    question = String(question || '').trim().slice(0, 300); if (!question || occupe) return;
    occupe = true;
    bulle(question, 'moi'); hist.push({ role: 'user', content: question });
    const pts = attente();
    const locale = () => prete || trouver(question);
    let r = null;
    const estBlague = reBlague && (reBlague.lastIndex = 0, reBlague.test(net(question)));
    if (serveur && !estBlague) r = await demander();
    if (!r) { r = locale() || secours(); if (!calme) await new Promise(f => setTimeout(f, 420)); }
    pts.remove();
    bulle(r.texte, 'lui', { blague: r.blague, visite: r.visite, demande: r.demande, question });
    hist.push({ role: 'assistant', content: r.texte.slice(0, 1500) });
    occupe = false;
  };

  /* ── Ouvrir, fermer ── */
  const focusables = () => $$('button,a[href],input,[tabindex="0"]', fen).filter(e => !e.disabled && e.offsetParent);
  const ouvrir = () => {
    if (ouvert) return; ouvert = true;
    retour = document.activeElement && document.activeElement !== document.body ? document.activeElement : bouton;
    clearTimeout(fen.t);
    fen.hidden = false; voile.hidden = false; fen.offsetWidth;
    fen.classList.add('ra-ouvert'); voile.classList.add('ra-ouvert');
    bouton.setAttribute('aria-expanded', 'true'); voir();
    if (!accueilli) { accueilli = true; if (T.accueil) bulle(T.accueil, 'lui'); }
    // Au doigt, on ne fait pas surgir le clavier : le visiteur choisit.
    (matchMedia('(hover:hover) and (pointer:fine)').matches ? champ : fen).focus({ preventScroll: true });
    bas();
  };
  const fermer = (rendre = true) => {
    if (!ouvert) return; ouvert = false;
    fen.classList.remove('ra-ouvert'); voile.classList.remove('ra-ouvert');
    bouton.setAttribute('aria-expanded', 'false'); voir();
    fen.t = setTimeout(() => { fen.hidden = true; voile.hidden = true; }, calme ? 0 : 460);
    if (rendre && retour && retour.focus && document.contains(retour)) retour.focus({ preventScroll: true });
  };

  // Le bouton attend la fin du premier écran, et s'efface quand la fenêtre est ouverte.
  const voir = () => bouton.classList.toggle('ra-la', !ouvert && (accueilli || scrollY > innerHeight * .6));
  bouton.hidden = false; voir();
  addEventListener('scroll', voir, { passive: true }); addEventListener('resize', voir);

  bouton.addEventListener('click', ouvrir);
  $('.ra-fermer', fen).addEventListener('click', () => fermer());
  voile.addEventListener('click', () => fermer());
  fen.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); fermer(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) return;
    const premier = f[0], dernier = f[f.length - 1], ici = document.activeElement;
    if (e.shiftKey && (ici === premier || ici === fen)) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && ici === dernier) { e.preventDefault(); premier.focus(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ouvert && !e.defaultPrevented) fermer(); });
  forme.addEventListener('submit', e => { e.preventDefault(); const v = champ.value; if (!v.trim() || occupe) return; champ.value = ''; poser(v); });
  $$('[data-ra-idee]', fen).forEach(b => b.addEventListener('click', () => { const a = idees[+b.dataset.raIdee]; if (a) poser(a.bouton, { texte: a.reponse, visite: !!a.visite }); }));
  $$('[data-ra-blague]', fen).forEach(b => b.addEventListener('click', () => poser(T.blague_bouton)));

  // Les autres morceaux du site ouvrent Râteau par cet événement.
  document.addEventListener('site:assistant', e => { ouvrir(); const q = e.detail && e.detail.question; if (q) poser(q); });
})();
/* Panier, tunnel de commande de démonstration et espace client de démonstration.
   Même mémoire que la vraie boutique (espace-ets, vitrine.js) : clé ets_panier, { v:1, code:'', lignes:[…], maj }.
   Tant que SITE.serveur.boutique est vide : tout reste dans la page, rien n'est envoyé, rien n'est payé.
   Dès qu'il est rempli : « Continuer » suit SITE.liens.panier et l'icône du compte suit son lien. */
(() => {
  'use strict';
  const S = window.SITE || {}, O = window.SITE_OUTILS, T = S.panier, C = S.compte || {};
  if (!O || !T) return;
  const { $, $$ } = O;
  const tiroir = $('#pa-panier'), fenetre = $('#pa-compte'), voile = $('[data-pa-voile]'), annonce = $('[data-pa-annonce]');
  if (!tiroir || !voile) return;
  const demo = !(S.serveur && S.serveur.boutique);
  const cat = S.catalogue || {}, forfaits = cat.forfaits || [], packs = cat.packs || [], surfaces = cat.surfaces || [];
  const calme = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- Mémoire (comme vitrine.js) ---------- */
  const CLE = (T.memoire && T.memoire.cle) || 'ets_panier', VIE = ((T.memoire && T.memoire.jours) || 30) * 864e5;
  let secours = null;
  const lire = () => { try { const o = JSON.parse(localStorage.getItem(CLE) || 'null'); if (!o || !Array.isArray(o.lignes) || Date.now() - o.maj > VIE) { if (o) localStorage.removeItem(CLE); return null; } return o; } catch (e) { return null; } };
  const panier = () => lire() || secours || { v: 1, code: '', lignes: [] };
  const garder = p => { secours = p; try { p.maj = Date.now(); localStorage.setItem(CLE, JSON.stringify(p)); } catch (e) { /* mémoire refusée : le panier vit le temps de la page */ } rafraichir(); document.dispatchEvent(new CustomEvent('ets:panier', { detail: p })); };
  const prochain = () => (new Date().getMonth() + 1) % 12;
  /** Un seul forfait par panier : le nouveau remplace l'ancien. Une même offre n'est pas ajoutée deux fois. */
  const ajouter = l => { const p = panier(); p.lignes = p.lignes.filter(x => !(x.type === l.type && (l.type === 'forfait' || x.code === l.code))); p.lignes.push(l); garder(p); };
  const retirer = i => { const p = panier(); p.lignes.splice(i, 1); garder(p); };
  const modifier = (i, champs) => { const p = panier(); if (p.lignes[i]) { Object.assign(p.lignes[i], champs); garder(p); } };
  const vider = () => { secours = null; try { localStorage.removeItem(CLE); } catch (e) { /* rien */ } rafraichir(); document.dispatchEvent(new CustomEvent('ets:panier', { detail: panier() })); };

  /* ---------- Prix : toujours recalculés depuis le catalogue ---------- */
  const remise = cat.remise_en_ligne || {};
  const enLigne = (plein, genre) => { if (plein == null) return null; const t = !remise.s_applique_a || remise.s_applique_a.includes(genre) ? +remise.taux || 0 : 0; return Math.round(Math.round(plein * (1 - t) * 100) / 100); };
  let monnaie; try { monnaie = new Intl.NumberFormat((S.marque && S.marque.langue) || 'fr', { style: 'currency', currency: cat.devise || 'EUR', maximumFractionDigits: 0 }); } catch (e) { monnaie = { format: n => n + ' €' }; }
  const euros = n => monnaie.format(n);
  const dit = (t, v) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  const ligne = l => {
    if (l.type === 'forfait') {
      const f = forfaits.find(x => x.code === l.code);
      if (!f) return { l, nom: l.code, inconnue: true, prix: null };
      const grille = (f.prix_mois_ttc || {})[l.duree] || {}, mois = enLigne(grille[l.surface], 'forfaits');
      const s = surfaces.find(x => x.code === l.surface);
      return { l, f, nom: T.prefixe_forfait + ' ' + f.nom, detail: dit(T.option_duree, { n: l.duree }) + (s ? ' · ' + s.nom : ''), prix: mois, mois, total: mois == null ? null : mois * l.duree };
    }
    const k = packs.find(x => x.code === l.code);
    if (!k) return { l, nom: l.code, inconnue: true, prix: null };
    const prix = enLigne(k.prix_ttc, 'packs');
    return { l, k, nom: T.prefixe_pack + ' ' + k.nom, detail: T.detail_pack, prix, total: prix };
  };
  const calcul = p => {
    const L = p.lignes.map(ligne), F = L.filter(x => x.l.type === 'forfait' && x.prix != null), K = L.filter(x => x.l.type === 'pack' && x.prix != null);
    const som = (a, c) => a.reduce((s, x) => s + x[c], 0);
    return { L, mois: som(F, 'mois'), forfait: som(F, 'total'), packs: som(K, 'total'), total: som(F, 'total') + som(K, 'total'), duree: F[0] ? F[0].l.duree : 0, aForfait: !!F.length, aPack: !!K.length, incomplet: L.some(x => x.prix == null) };
  };

  const el = (nom, attrs, ...enfants) => {
    const e = document.createElement(nom);
    for (const [k, v] of Object.entries(attrs || {})) { if (v === false || v == null) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    e.append(...enfants.filter(x => x != null && x !== false));
    return e;
  };
  const dire = t => { if (!annonce) return; annonce.textContent = ''; setTimeout(() => { annonce.textContent = t; }, 60); };

  /* ---------- Pastille ---------- */
  const pastille = () => {
    const n = panier().lignes.length;
    $$('[data-panier]').forEach(a => {
      a.classList.add('pa-ic');
      if (n) a.dataset.n = n; else delete a.dataset.n;
      a.setAttribute('aria-label', dit(n > 1 ? T.aria_plusieurs : n ? T.aria_un : T.aria_vide, { n }));
      a.setAttribute('aria-haspopup', 'dialog');
    });
  };

  /* ---------- Fenêtres : ouverture, piège de focus, Échap, retour du focus ---------- */
  let ouvert = null, avant = null, minuterie = 0;
  const visibles = d => $$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])', d).filter(e => e.getClientRects().length > 0);
  const ouvrir = (d, declencheur) => {
    if (ouvert === d) return;
    if (ouvert) fermer(true);
    clearTimeout(minuterie);
    [tiroir, fenetre].forEach(x => { if (x && x !== d) x.hidden = true; });
    avant = declencheur || document.activeElement;
    ouvert = d;
    [voile, d].forEach(e => { e.hidden = false; });
    void d.offsetWidth;   // la position de départ est prise avant d'animer
    [voile, d].forEach(e => e.classList.add('pa-la'));
    document.documentElement.classList.add('pa-bloque');
    const t = $('.pa-titre', d); (t || d).focus({ preventScroll: true });
  };
  function fermer(sansFocus) {
    const d = ouvert; if (!d) return;
    ouvert = null;
    [voile, d].forEach(e => e.classList.remove('pa-la'));
    document.documentElement.classList.remove('pa-bloque');
    const finir = () => { d.hidden = true; if (!ouvert) voile.hidden = true; };
    if (calme()) finir(); else minuterie = setTimeout(finir, 560);
    if (d === tiroir && etat.etape === 6) { etat.etape = 1; etat.fait = null; }
    if (d === fenetre) ecran('connexion');
    if (sansFocus !== true && avant && avant.focus && document.contains(avant)) avant.focus({ preventScroll: true });
    avant = null;
  }
  document.addEventListener('keydown', e => {
    if (!ouvert) return;
    if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
    if (e.key !== 'Tab') return;
    const f = visibles(ouvert); if (!f.length) { e.preventDefault(); return; }
    const premier = f[0], dernier = f[f.length - 1], ici = document.activeElement;
    if (!ouvert.contains(ici)) { e.preventDefault(); premier.focus(); }
    else if (e.shiftKey && (ici === premier || ici === ouvert || ici.classList.contains('pa-titre'))) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && ici === dernier) { e.preventDefault(); premier.focus(); }
  });
  voile.addEventListener('click', () => fermer());

  /* ---------- Tiroir : état de la démonstration (gardé en mémoire vive seulement) ---------- */
  const etat = { etape: 1, client: null, rappel: null, anticipe: false, fait: null };
  const ET = T.etapes || [], titre = $('#pa-titre'), pas = $('[data-pa-pas]', tiroir), fil = $('[data-pa-fil]', tiroir), etq = $('[data-pa-demo]', tiroir), retour = $('[data-pa-retour]', tiroir), corps = $('[data-pa-corps]', tiroir);

  const totaux = (c, cible) => {
    const rang = (t, v, fort) => el('div', { class: fort ? 'pa-fort' : null }, el('dt', null, t), el('dd', null, v));
    cible.replaceChildren(...[
      c.aForfait && rang(T.total_mois, euros(c.mois)),
      c.aPack && c.aForfait && rang(T.total_packs, euros(c.packs)),
      (c.aForfait || c.aPack) && rang(c.aForfait ? T.total : T.total_seul, euros(c.total) + ' ' + T.ttc, true)].filter(Boolean));
  };
  const resume = (c, cible) => cible.replaceChildren(...c.L.map(x => el('li', null,
    el('span', null, x.nom, el('small', null, x.detail)),
    el('span', null, x.l.type === 'forfait' ? euros(x.mois) + ' ' + T.par_mois : euros(x.prix)))));

  const choix = (i, nom, libelle, options, valeur) => {
    const s = el('select', { 'data-pa-regl': nom + '-' + i, onchange: e => { const v = e.target.value; modifier(i, { [nom]: nom === 'duree' ? Number(v) : v }); const n = $('[data-pa-regl="' + nom + '-' + i + '"]', tiroir); if (n) n.focus(); } },
      ...options.map(([v, t]) => { const o = el('option', { value: v }, t); if (String(v) === String(valeur)) o.selected = true; return o; }));
    return el('label', { class: 'pa-champ' }, el('span', null, libelle), s);
  };
  const dessiner = () => {
    const p = panier(), c = calcul(p), plein = p.lignes.length > 0;
    $('[data-pa-vide]', tiroir).hidden = plein;
    $('[data-pa-plein]', tiroir).hidden = !plein;
    $('[data-pa-pied]', tiroir).hidden = !plein;
    $('[data-pa-lignes]', tiroir).replaceChildren(...c.L.map((x, i) => {
      const f = x.l.type === 'forfait' && x.f;
      return el('li', null,
        el('div', null, el('b', { 'data-sv': f ? 'tout' : ETSservice(x.famille || (x.p || x.k || {}).famille || x.detail) }, x.nom), el('small', null, x.inconnue ? T.inconnue : x.prix == null ? T.sans_surface : (f ? dit(T.sur_duree, { total: euros(x.total), n: x.l.duree }) : x.detail))),
        x.prix != null && el('div', { class: 'pa-prix' }, el('b', null, euros(x.prix)), el('small', null, f ? T.par_mois : T.en_une_fois)),
        f && el('div', { class: 'pa-regl' },
          choix(i, 'duree', T.champ_duree, Object.keys(f.prix_mois_ttc || {}).sort((a, b) => b - a).map(d => [d, dit(T.option_duree, { n: d })]), x.l.duree),
          choix(i, 'surface', T.champ_surface, (x.l.surface ? [] : [['', T.option_choisir]]).concat(surfaces.map(s => [s.code, s.nom])), x.l.surface || '')),
        el('div', { class: 'pa-ligne-bas' }, el('button', { type: 'button', class: 'pa-lien', 'aria-label': dit(T.retirer_aria, { nom: x.nom }), onclick: () => { retirer(i); dire(dit(T.retire, { nom: x.nom })); (ouvert === tiroir) && titre.focus({ preventScroll: true }); } }, T.retirer)));
    }));
    if (plein) totaux(c, $('[data-pa-total]', tiroir));
    $('[data-pa-bloque]', tiroir).hidden = true;
    return c;
  };

  const aller = n => {
    const p = panier();
    if (n > 1 && n < 6 && (!demo || !p.lignes.length || calcul(p).incomplet)) n = 1;
    etat.etape = n;
    $$('[data-pa-etape]', tiroir).forEach(s => { s.hidden = +s.dataset.paEtape !== n; });
    titre.innerHTML = (ET[n - 1] || ET[0] || {}).titre || '';
    const suivi = demo && n > 1;
    etq.hidden = !suivi; pas.hidden = !suivi; fil.hidden = !suivi; retour.hidden = !(suivi && n < 6);
    pas.textContent = dit(T.pas, { n, total: ET.length }) + (ET[n - 1] ? ' · ' + ET[n - 1].nom : '');
    $$('i', fil).forEach((b, i) => b.classList.toggle('pa-fait', i < n));
    const c = n === 1 ? dessiner() : calcul(p);
    if (n === 4) {
      resume(c, $('[data-pa-resume]', tiroir)); totaux(c, $('[data-pa-total-recap]', tiroir));
      const k = etat.client || {}, r = etat.rappel || {};
      $('[data-pa-recap-coord]', tiroir).replaceChildren(k.nom || '', el('br'), [k.adresse, k.commune].filter(Boolean).join(', '), el('br'), [k.email, k.tel].filter(Boolean).join(' · '));
      $('[data-pa-recap-rappel]', tiroir).textContent = [r.moment, r.precision].filter(Boolean).join(' · ');
      const v = { duree: c.duree, mois: euros(c.mois), total_forfait: euros(c.forfait), total_packs: euros(c.packs), total: euros(c.total) };
      $('[data-pa-phrase]', tiroir).textContent = [c.aForfait ? dit(T.phrase_forfait, v) : dit(T.phrase_pack_seul, v), c.aForfait && c.aPack ? dit(T.phrase_pack_en_plus, v) : '', T.phrase_fin].filter(Boolean).join(' ');
    }
    if (n === 5) $('[data-pa-montant]', tiroir).textContent = euros(c.total) + ' ' + T.ttc;
    if (n === 6 && etat.fait) {
      const d = etat.fait;
      $('[data-pa-numero]', tiroir).textContent = d.no;
      resume(d.c, $('[data-pa-resume-fin]', tiroir)); totaux(d.c, $('[data-pa-total-fin]', tiroir));
      $('[data-pa-rappel-fin]', tiroir).textContent = T.recap_rappel + ' : ' + [d.rappel.moment, d.rappel.precision].filter(Boolean).join(' · ');
    }
    corps.scrollTop = 0;
    if (ouvert === tiroir) titre.focus({ preventScroll: true });
  };
  const rafraichir = () => { pastille(); if (etat.etape === 1) dessiner(); else if (etat.etape < 6 && !panier().lignes.length) aller(1); };
  const ouvrirPanier = d => { if (etat.etape === 6 && ouvert !== tiroir) { etat.etape = 1; etat.fait = null; } aller(etat.etape); ouvrir(tiroir, d); };

  /* ---------- Formulaires de la démonstration ---------- */
  const erreur = (champ, texte) => {
    const boite = champ.closest('.pa-champ'); let m = $('.pa-err-c', boite);
    if (!texte) { champ.removeAttribute('aria-invalid'); champ.removeAttribute('aria-describedby'); if (m) m.remove(); return; }
    if (!m) { m = el('small', { class: 'pa-err-c', id: 'pa-e-' + champ.name }); boite.append(m); }
    m.textContent = texte; champ.setAttribute('aria-invalid', 'true'); champ.setAttribute('aria-describedby', m.id);
  };
  const verifier = f => {
    let premier = null;
    $$('input[required]', f).forEach(i => {
      const v = i.value.trim();
      const t = !v ? T.erreur_vide : i.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? T.erreur_email : i.type === 'tel' && v.replace(/\D/g, '').length < 8 ? T.erreur_tel : '';
      erreur(i, t); if (t && !premier) premier = i;
    });
    if (premier) premier.focus();
    return !premier;
  };
  tiroir.addEventListener('input', e => { if (e.target.getAttribute && e.target.getAttribute('aria-invalid')) erreur(e.target, ''); });
  tiroir.addEventListener('change', e => { const z = e.target.closest && e.target.closest('form'); const m = z && $('[data-pa-erreur]', z); if (m) m.hidden = true; });
  tiroir.addEventListener('submit', e => {
    const f = e.target; e.preventDefault();
    const genre = f.dataset.paForm, alerte = $('[data-pa-erreur]', f);
    if (genre === 'coord') {
      if (!verifier(f)) return;
      etat.client = Object.fromEntries(['nom', 'email', 'tel', 'adresse', 'commune'].map(k => [k, f.elements[k].value.trim()]));
      aller(etat.rappel ? 4 : 3);
    } else if (genre === 'rappel') {
      const m = f.elements.moment.value;
      if (!m) { alerte.hidden = false; $('input[name=moment]', f).focus(); return; }
      etat.rappel = { moment: m, precision: f.elements.precision.value.trim() };
      aller(4);
    } else if (genre === 'recap') {
      if (!f.elements.cgv.checked) { alerte.hidden = false; f.elements.cgv.focus(); return; }
      etat.anticipe = f.elements.anticipe.checked;
      aller(5);
    }
  });
  tiroir.addEventListener('click', e => {
    const b = e.target.closest('[data-pa-retour],[data-pa-fermer],[data-pa-vers],[data-pa-continuer],[data-pa-payer],[data-pa-ferme]');
    if (!b) return;
    if (b.matches('[data-pa-fermer]')) fermer();
    else if (b.matches('[data-pa-ferme]')) fermer(true);   // lien vers une ancre de la page : on ferme et on laisse le lien faire
    else if (b.matches('[data-pa-retour]')) aller(etat.etape - 1);
    else if (b.matches('[data-pa-vers]')) aller(+b.dataset.paVers);
    else if (b.matches('[data-pa-continuer]')) {
      const c = calcul(panier());
      if (c.incomplet) { e.preventDefault(); $('[data-pa-bloque]', tiroir).hidden = false; const s = $('select', tiroir); if (s) s.focus(); return; }
      if (!demo) return;   // vrai tunnel : le lien part vers SITE.liens.panier
      e.preventDefault();
      aller(!etat.client ? 2 : !etat.rappel ? 3 : 4);
    } else if (b.matches('[data-pa-payer]')) {
      // Rien n'est envoyé : on fabrique un numéro factice, on vide le panier et les saisies.
      const p = panier();
      etat.fait = { c: calcul(p), rappel: etat.rappel || {}, no: (T.succes_numero_prefixe || '') + String(Math.floor(1000 + Math.random() * 9000)) };
      etat.etape = 6; etat.client = null; etat.rappel = null; etat.anticipe = false;
      $$('form', tiroir).forEach(f => f.reset());
      vider(); aller(6);
    }
  });

  /* ---------- Espace client de démonstration ---------- */
  const ecran = nom => {
    if (!fenetre) return;
    $$('[data-pa-ecran]', fenetre).forEach(s => { s.hidden = s.dataset.paEcran !== nom; });
    $('[data-pa-compte-titre]', fenetre).innerHTML = nom === 'bord' ? C.bord_titre : C.connexion_titre;
    $$('form', fenetre).forEach(f => f.reset());   // rien n'est gardé, pas même le temps de la visite
    if (ouvert === fenetre) $('.pa-titre', fenetre).focus({ preventScroll: true });
  };
  if (fenetre) {
    fenetre.addEventListener('submit', e => { e.preventDefault(); ecran('bord'); });
    fenetre.addEventListener('click', e => {
      const b = e.target.closest('[data-pa-fermer],[data-pa-ferme],[data-pa-deconnexion]'); if (!b) return;
      if (b.matches('[data-pa-deconnexion]')) ecran('connexion'); else fermer(b.matches('[data-pa-ferme]'));
    });
  }
  const ouvrirCompte = d => { if (!fenetre) return; ouvrir(fenetre, d); };

  /* ---------- Branchements ---------- */
  // Les icônes gardent leur lien : on ne l'intercepte qu'ici, quand tout le script a bien démarré.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('[data-panier],[data-compte]'); if (!a) return;
    if (a.matches('[data-panier]')) { e.preventDefault(); ouvrirPanier(a); }
    else if (demo && fenetre) { e.preventDefault(); ouvrirCompte(a); }
  });
  document.addEventListener('site:panier-ajout', e => {
    const d = e.detail || {}; if (!d.code || (d.type !== 'forfait' && d.type !== 'pack')) return;
    const l = d.type === 'forfait' ? { type: 'forfait', code: d.code, duree: Number(d.duree) === 6 ? 6 : Number(d.duree) || 12, surface: d.surface || '', debut: prochain() } : { type: 'pack', code: d.code };
    ajouter(l);
    dire(dit(T.ajoute, { nom: ligne(l).inconnue ? (d.nom || d.code) : ligne(l).nom }));
    if (T.ouvrir_a_l_ajout) { etat.etape = 1; ouvrirPanier(); }
  });
  // Un autre onglet, ou le script de la vraie boutique, a changé le panier.
  addEventListener('storage', e => { if (e.key === CLE || e.key === null) rafraichir(); });
  document.addEventListener('ets:panier', e => { if (e.detail !== secours) { secours = null; rafraichir(); } });

  window.SITE_PANIER = { panier, nombre: () => panier().lignes.length, ajouter, retirer, vider, ouvrir: ouvrirPanier, ouvrirCompte, fermer: () => fermer(), demo };
  pastille(); dessiner();
})();
/* Pages légales : sommaire tiré des titres d'articles, article en cours, impression. */
(() => {
  'use strict';
  const O = window.SITE_OUTILS; if (!O) return;
  const { $, $$ } = O, page = $('.lg-page'); if (!page) return;
  $$('[data-lg-imprimer]', page).forEach(b => { b.hidden = false; b.addEventListener('click', () => print()); });
  const som = $('.lg-som', page), liste = som && $('ol', som), titres = $$('.lg-corps h2[id]', page);
  if (!som || titres.length < 3) return;
  const bouton = $('.lg-som-b', som), ici = $('.lg-som-ici', som);
  const liens = titres.map(t => { const li = document.createElement('li'), a = document.createElement('a'); a.href = '#' + encodeURIComponent(t.id); a.textContent = t.textContent; li.append(a); liste.append(li); return a; });
  som.hidden = false; som.parentNode.classList.add('lg-avec');
  const fermer = () => bouton.setAttribute('aria-expanded', 'false');
  bouton.addEventListener('click', () => bouton.setAttribute('aria-expanded', bouton.getAttribute('aria-expanded') !== 'true'));
  liste.addEventListener('click', e => { if (e.target.closest('a')) fermer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && bouton.getAttribute('aria-expanded') === 'true') { fermer(); bouton.focus(); } });
  document.addEventListener('click', e => { if (!som.contains(e.target)) fermer(); });
  let dem = 0, courant = -1;
  const suivre = () => {
    dem = 0;
    const seuil = som.offsetHeight < 80 ? 160 : 130;
    let n = 0; titres.forEach((t, i) => { if (t.getBoundingClientRect().top < seuil) n = i; });
    if (n === courant) return; courant = n;
    liens.forEach((a, i) => i === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    ici.textContent = titres[n].textContent;
    if (liste.scrollHeight > liste.clientHeight || som.scrollHeight > som.clientHeight) liens[n].scrollIntoView({ block: 'nearest' });
  };
  addEventListener('scroll', () => { if (!dem) dem = requestAnimationFrame(suivre); }, { passive: true });
  suivre();
})();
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
/* Au téléphone, les questions s'ouvrent sur le premier thème : le bouton « tous » montre la liste entière. */
(() => {
  if (!matchMedia('(max-width:820px)').matches) return;
  const b = document.querySelector('.fq-themes button[data-theme]:not([data-theme=""])'); if (b) b.click();
})();

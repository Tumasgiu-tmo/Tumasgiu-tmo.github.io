
/* === 00-base.js === */
/* Socle : outils communs, barre de verre, thème, profondeur, apparitions. Repris du prototype B. */
window.B = (() => {
  const R = document.documentElement, $$ = (s, r = document) => [...r.querySelectorAll(s)], $ = (s, r = document) => r.querySelector(s);
  const S = window.SITE || {};
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const survol = matchMedia('(hover:hover)').matches;
  const nu = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim();
  const lieux = S.communes || [];
  const SECT = (S.secteurs || []).map(s => s.cles);
  /** Retrouve une commune desservie et son secteur à partir d'un texte libre. */
  const commune = v => { const l = nu(v).length > 2 && lieux.find(x => nu(x).includes(nu(v))); return { nom: l || '', secteur: l ? SECT.findIndex(s => s.some(n => nu(l).includes(n))) : -1 }; };
  const euro = n => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n) + ' €';
  const memoire = { lire(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* mémoire refusée */ } } };

  if (/Chrome\//.test(navigator.userAgent)) R.classList.add('chrome');
  $$('.pil').forEach(p => { const b = document.createElement('i'); b.className = 'bord'; p.prepend(b); });

  // Thème clair ou sombre, retenu d'une visite à l'autre.
  const theme = s => { s ? R.dataset.theme = 'sombre' : delete R.dataset.theme; $$('.theme').forEach(x => x.setAttribute('aria-checked', s)); };
  if (memoire.lire('site_theme') === 'sombre') theme(true);
  $$('.theme').forEach(t => t.addEventListener('click', () => { const s = R.dataset.theme !== 'sombre'; theme(s); memoire.ecrire('site_theme', s ? 'sombre' : 'clair'); }));

  // Comparateur avant et après.
  $$('.cmp input').forEach(i => i.addEventListener('input', () => i.parentNode.style.setProperty('--c', i.value + '%')));

  // Cartes inclinées.
  if (!calme && survol) $$('.tilt').forEach(t => { t.addEventListener('pointermove', e => { const b = t.getBoundingClientRect(); t.style.setProperty('--rx', ((e.clientX - b.left) / b.width - .5).toFixed(3)); t.style.setProperty('--ry', ((e.clientY - b.top) / b.height - .5).toFixed(3)); }); t.addEventListener('pointerleave', () => { t.style.setProperty('--rx', 0); t.style.setProperty('--ry', 0); }); });

  $$('.tilt[data-vers]').forEach(t => t.addEventListener('click', e => { if (!e.target.closest('a')) $('a', t).click(); }));

  // La barre passe en clair quand elle quitte une photo sombre.
  const sombres = () => $$('.b-hero,.b-nuit,.b-pied');
  const barre = () => { const sur = sombres().some(e => { const b = e.getBoundingClientRect(); return b.top < 60 && b.bottom > 60; }); $$('.pil').forEach(p => p.classList.toggle('cl', !sur)); };
  addEventListener('scroll', barre, { passive: true });

  // Menu du téléphone.
  const feuille = $('.feuille'), mb = $('.menu-b');
  const menu = o => { if (!feuille) return; feuille.classList.toggle('ouvert', o); mb.setAttribute('aria-expanded', o); };
  if (mb) { mb.addEventListener('click', () => menu(!feuille.classList.contains('ouvert'))); feuille.addEventListener('click', e => { if (e.target.closest('a')) menu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); }); addEventListener('scroll', () => menu(false), { passive: true }); }

  // « On passe chez vous ? » : la même réponse partout, et le secteur s'allume sur la carte.
  const F = (S.accueil || {}).formulaire || {};
  const allumer = i => { $$('.sect').forEach((g, j) => g.classList.toggle('ici', j === i)); $$('[data-s]').forEach(li => li.classList.toggle('ici', +li.dataset.s === i)); };
  $$('[data-cherche]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const v = f.elements.ou.value.trim(), c = commune(v), r = $('.rep', f) || $('.rep', f.closest('section'));
    r.textContent = !v ? F.vide : (c.nom ? F.oui : F.non).replace('{commune}', c.nom || v);
    allumer(c.secteur);
    document.dispatchEvent(new CustomEvent('site:commune', { detail: { saisie: v, commune: c.nom, secteur: c.secteur, besoin: f.elements.quoi ? f.elements.quoi.value : '' } }));
  }));

  // Profondeur : chaque image glisse à sa vitesse, l'ouverture s'éclaire, les sections sombres s'entrouvrent.
  let dem = 0;
  const maj = () => {
    dem = 0; if (calme) return;
    const h = innerHeight;
    $$('[data-v]').forEach(e => { if (!e.offsetParent) return; const b = e.getBoundingClientRect(); if (b.bottom < -200 || b.top > h + 200) return; e.style.setProperty('--y', ((b.top + b.height / 2 - h / 2 - (parseFloat(e.style.getPropertyValue('--y')) || 0)) * +e.dataset.v).toFixed(1)); });
    const s = Math.min(1, scrollY / h).toFixed(3); $$('.b-hero').forEach(e => e.style.setProperty('--s', s));
    $$('.b-nuit').forEach(e => { const b = e.getBoundingClientRect(); if (b.bottom < 0 || b.top > h) return; e.style.setProperty('--s', Math.min(1, Math.max(0, (h - b.top) / (h + b.height))).toFixed(3)); });
  };
  addEventListener('scroll', () => { if (!dem) dem = requestAnimationFrame(maj); }, { passive: true }); addEventListener('resize', maj);

  // La lumière et les plans suivent le pointeur.
  if (!calme && survol) $$('.b-hero,.b-nuit').forEach(bh => bh.addEventListener('pointermove', e => { const b = bh.getBoundingClientRect(); bh.style.setProperty('--mx', ((e.clientX - b.left) / b.width - .5).toFixed(3)); bh.style.setProperty('--my', ((e.clientY - b.top) / b.height - .5).toFixed(3)); bh.style.setProperty('--px', ((e.clientX - b.left) / b.width * 100).toFixed(1)); bh.style.setProperty('--py', ((e.clientY - b.top) / b.height * 100).toFixed(1)); }));

  // Apparitions.
  const io = 'IntersectionObserver' in window && new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('vu'); io.unobserve(x.target); } }), { threshold: .15 });
  const observer = () => $$('.rev:not(.vu)').forEach(e => io ? io.observe(e) : e.classList.add('vu'));

  // Liens sans destination (démonstration) : ne pas remonter en haut de page.
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });

  const pret = () => { maj(); barre(); observer(); };
  document.addEventListener('DOMContentLoaded', pret); addEventListener('load', pret);
  return { $, $$, S, calme, survol, nu, commune, allumer, euro, memoire, observer, maj, serveur: !!(S.serveur && S.serveur.actif) };
})();

/* === 04-prestations.js === */
/* 04 : prestations par univers. Un seul univers visible à la fois, choisi dans la pilule ou depuis les cartes inclinées. */
(() => {
  const { $, $$ } = window.B;
  const sec = $('.p-sec'); if (!sec) return;
  const nav = $('.p-nav', sec), bts = $$('[data-p-va]', sec), uns = $$('.p-univers', sec);

  // « Demander une visite » : le formulaire de visite reçoit l'univers choisi.
  $$('[data-p-visite]', sec).forEach(a => a.addEventListener('click', () => document.dispatchEvent(new CustomEvent('site:choix', { detail: { univers: a.dataset.pVisite } }))));
  if (!nav || !bts.length || !uns.length) return;

  const choisir = (code, anime) => {
    if (!uns.some(u => u.dataset.p === code)) return false;
    uns.forEach(u => { const ici = u.dataset.p === code; if (ici && anime && !u.classList.contains('p-ici')) { u.classList.remove('p-entre'); void u.offsetWidth; u.classList.add('p-entre'); } u.classList.toggle('p-ici', ici); });
    bts.forEach(b => b.setAttribute('aria-pressed', b.dataset.pVa === code));
    return true;
  };
  const duHash = () => { const m = /^#univers-(.+)$/.exec(location.hash); return m ? m[1] : ''; };

  sec.classList.add('p-js'); nav.hidden = false;
  const depart = duHash();
  choisir(depart, false) || choisir(uns[0].dataset.p, false);
  if (depart) requestAnimationFrame(() => { const e = document.getElementById('univers-' + depart); if (e) e.scrollIntoView(); });

  bts.forEach(b => b.addEventListener('click', () => choisir(b.dataset.pVa, true)));
  // Les trois cartes inclinées (et tout lien vers #univers-…) : on montre l'univers avant que la page n'y descende.
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#univers-"]'); if (a) choisir(a.getAttribute('href').slice(9), true); });
  addEventListener('hashchange', () => choisir(duHash(), true));
})();

/* === 06-methode.js === */
/* 06 : la méthode. Rien à piloter : les apparitions (.rev) et la profondeur de la section sombre viennent du socle. */

/* === 07-annee.js === */
/* 07 : le jardin au fil de l'année. La pilule choisit la formule dont on montre les passages, saison par saison. */
(() => {
  const { $, $$, S } = window.B;
  const cal = $('.p-a-cal'); if (!cal) return;
  const seg = $('.b-seg', cal), bts = $$('[data-p-f]', cal), blocs = $$('[data-p-de]', cal);
  if (!seg || !bts.length) return;
  const codes = bts.map(b => b.dataset.pF);
  const choisir = (code, anime) => {
    if (!codes.includes(code)) return false;
    blocs.forEach(b => { const ici = b.dataset.pDe === code; if (ici && anime && !b.classList.contains('p-ici')) { b.classList.remove('p-entre'); void b.offsetWidth; b.classList.add('p-entre'); } b.classList.toggle('p-ici', ici); });
    bts.forEach(b => b.setAttribute('aria-pressed', b.dataset.pF === code));
    return true;
  };
  cal.classList.add('p-a-js'); seg.hidden = false;
  choisir(cal.dataset.defaut, false) || choisir(codes[0], false);
  bts.forEach(b => b.addEventListener('click', () => choisir(b.dataset.pF, true)));
  // Un forfait choisi ailleurs sur la page (prix, formulaire) se reflète ici.
  document.addEventListener('site:choix', e => { const f = e.detail && e.detail.forfait; if (f) choisir(String(f), true); });
})();

/* === 08-forfaits.js === */
/* Forfaits : le configurateur (surface, durée) met à jour les trois cartes. Les prix viennent de la page, jamais d'un calcul ici. */
(() => {
  const { $, $$, euro } = window.B;
  const sec = $('#forfaits'); if (!sec) return;
  const etat = { surface: 's', duree: 12 };
  const cartes = $$('[data-forfait]', sec);
  const grille = c => { try { return JSON.parse(c.dataset.prix); } catch (e) { return {}; } };
  const possible = (d, s) => cartes.length && cartes.every(c => { const g = grille(c); return g[d] && g[d][s]; });
  if (!possible(etat.duree, etat.surface)) { etat.surface = 's'; etat.duree = 12; }
  if (!possible(etat.duree, etat.surface)) {
    // Prix non affichés : le choix du forfait suit quand même le visiteur jusqu'à la demande.
    cartes.forEach(c => { const v = $('[data-f-visite]', c); if (v) v.addEventListener('click', () => document.dispatchEvent(new CustomEvent('site:choix', { detail: { forfait: c.dataset.forfait } }))); });
    const g = $('[data-f-visite-xl]', sec);
    if (g) g.addEventListener('click', () => document.dispatchEvent(new CustomEvent('site:choix', { detail: { surface: 'xl' } })));
    return;
  }

  const peindre = anime => {
    $$('[data-f-surface] button', sec).forEach(b => b.setAttribute('aria-pressed', b.dataset.c === etat.surface));
    $$('[data-f-duree] button', sec).forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === +etat.duree));
    const six = $('[data-f-six]', sec); if (six) six.hidden = +etat.duree !== 6;
    cartes.forEach(c => {
      const [ligne, devis] = grille(c)[etat.duree][etat.surface];
      const mettre = (s, v) => { const e = $(s, c); if (e) e.textContent = v; };
      mettre('[data-f-ligne]', euro(ligne)); mettre('[data-f-ligne-total]', euro(ligne * etat.duree));
      mettre('[data-f-devis]', euro(devis)); mettre('[data-f-devis-total]', euro(devis * etat.duree));
      $$('[data-f-n]', c).forEach(e => { e.textContent = etat.duree; });
      if (anime) { c.classList.toggle('f-maj', false); void c.offsetWidth; c.classList.toggle('f-maj', true); }
    });
  };
  const choisir = (cle, v) => { etat[cle] = v; peindre(true); };
  $$('[data-f-surface] button', sec).forEach(b => b.addEventListener('click', () => choisir('surface', b.dataset.c)));
  $$('[data-f-duree] button', sec).forEach(b => b.addEventListener('click', () => choisir('duree', +b.dataset.c)));

  cartes.forEach(c => {
    const code = c.dataset.forfait;
    const v = $('[data-f-visite]', c);
    if (v) v.addEventListener('click', () => document.dispatchEvent(new CustomEvent('site:choix', { detail: { forfait: code, duree: etat.duree, surface: etat.surface } })));
    const a = $('[data-ajout-panier]', c);
    if (a) { a.hidden = false; a.addEventListener('click', () => { if (window.ETSBoutique) window.ETSBoutique.ajouter({ type: 'forfait', code, duree: etat.duree, surface: etat.surface, debut: (new Date().getMonth() + 1) % 12 }, a); }); }
  });
  const xl = $('[data-f-visite-xl]', sec);
  if (xl) xl.addEventListener('click', () => document.dispatchEvent(new CustomEvent('site:choix', { detail: { surface: 'xl' } })));

  // Le panier change la surface ou la durée : les cartes suivent.
  document.addEventListener('site:panier', e => {
    const l = ((e.detail || {}).lignes || []).find(x => x.type === 'forfait');
    if (l && l.surface && possible(l.duree, l.surface) && (l.surface !== etat.surface || +l.duree !== +etat.duree)) { etat.surface = l.surface; etat.duree = +l.duree; peindre(false); }
  });

  $('.f-conf', sec).hidden = false; sec.dataset.actif = '';
  peindre(false);
})();

/* === 09-packs.js === */
/* Packs : flèches de la rangée, ajout au panier et demande d'un pack. */
(() => {
  const { $, $$, calme } = window.B;
  const sec = $('#packs'); if (!sec) return;
  const rail = $('.f-rail', sec), nav = $('.f-nav', sec);
  if (rail && nav) {
    const fl = $$('[data-f-rail]', nav);
    const etat = () => { const max = rail.scrollWidth - rail.clientWidth; nav.hidden = max < 8; fl[0].disabled = rail.scrollLeft < 8; fl[1].disabled = rail.scrollLeft > max - 8; };
    fl.forEach(b => b.addEventListener('click', () => { const c = $('.f-pack', rail); rail.scrollBy({ left: +b.dataset.fRail * ((c ? c.offsetWidth : 360) + 16), behavior: calme ? 'auto' : 'smooth' }); }));
    rail.addEventListener('scroll', etat, { passive: true }); addEventListener('resize', etat); etat();
  }
  $$('[data-f-pack]', sec).forEach(a => a.addEventListener('click', () => document.dispatchEvent(new CustomEvent('site:choix', { detail: { pack: a.dataset.fPack } }))));
  $$('[data-ajout-pack]', sec).forEach(b => { b.hidden = false; b.addEventListener('click', () => { if (window.ETSBoutique) window.ETSBoutique.ajouter({ type: 'pack', code: b.dataset.ajoutPack }, b); }); });
})();

/* === 10-secteurs.js === */
/* Secteurs : la liste et la carte s'allument l'une l'autre. */
(() => {
  const { $, $$, allumer } = window.B;
  const sec = $('#secteurs'); if (!sec) return;
  const carte = $('.z-carte', sec), lignes = $$('.z-s', sec), zones = $$('.sect', carte);
  let fixe = -1;
  const etat = () => {
    carte.classList.toggle('z-choix', zones.some(g => g.classList.contains('ici')));
    lignes.forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === fixe));
  };
  const voir = i => { allumer(i); etat(); };
  const fixer = i => { fixe = fixe === i ? -1 : i; voir(fixe); };

  // Le tracé se dessine quand la carte arrive à l'écran, puis les transitions redeviennent courtes.
  carte.classList.add('z-pret');
  if (carte.classList.contains('vu')) carte.classList.add('z-fini');
  else new MutationObserver((l, o) => { if (carte.classList.contains('vu')) { o.disconnect(); setTimeout(() => carte.classList.add('z-fini'), 2400); } }).observe(carte, { attributes: true, attributeFilter: ['class'] });

  const brancher = (e, i) => {
    e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') voir(i); });
    e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') voir(fixe); });
    e.addEventListener('click', () => fixer(i));
  };
  lignes.forEach(b => { const i = +b.dataset.s; brancher(b, i); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) voir(i); }); b.addEventListener('blur', () => voir(fixe)); });
  zones.forEach((g, i) => brancher(g, i));

  // Une commune cherchée (ici ou à l'ouverture) fixe son secteur.
  document.addEventListener('site:commune', e => { fixe = e.detail.secteur; etat(); });
})();

/* === 11-terrain.js === */
/* Votre terrain, vu du ciel : l'outil (Leaflet, maison.css, maison.js) n'est chargé qu'à l'approche de la section
   ou au bouton. Ces trois fichiers viennent du site ; rien ne part vers l'IGN avant une action du visiteur. */
(() => {
  const { $ } = window.B;
  const boite = $('.z-outil'); if (!boite) return;
  const msg = $('.z-att-m', boite), bouton = $('[data-ouvrir]', boite), libelle = $('span', bouton), secours = $('.z-att-b a', boite), suite = $('.z-suite');
  const FICHIERS = ['assets/leaflet/leaflet.css', 'assets/maison.css', 'assets/leaflet/leaflet.js', 'assets/maison.js'], DELAI = 12000;
  const recus = {};
  /** Charge une feuille ou un script une seule fois ; un échec retire la balise pour permettre un nouvel essai. */
  const charger = u => recus[u] || (recus[u] = new Promise((ok, non) => {
    const css = u.endsWith('.css'), e = document.createElement(css ? 'link' : 'script');
    const rate = () => { delete recus[u]; e.onload = e.onerror = null; e.remove(); non(new Error(u)); };
    const t = setTimeout(rate, DELAI);
    e.onload = () => { clearTimeout(t); ok(); }; e.onerror = () => { clearTimeout(t); rate(); };
    css ? (e.rel = 'stylesheet', e.href = u) : (e.src = u, e.async = false);
    document.head.append(e);
  }));
  const etat = (e, texte) => { boite.dataset.etat = e; msg.textContent = texte || ''; bouton.disabled = e === 'charge'; };
  let monte = false, enCours = null;
  const ouvrir = demande => enCours || (enCours = (async () => {
    etat('charge', msg.dataset.charge);
    try {
      await Promise.all(FICHIERS.slice(0, 2).map(charger));
      await charger(FICHIERS[2]); await charger(FICHIERS[3]);
      if (((window.SITE || {}).options || {}).vueDuCielExemple) await charger('assets/maison-exemple.js'); // aperçu sans réseau seulement
      if (!window.L || !window.EtsMaison) throw new Error('outil absent');
      if (!monte) { window.EtsMaison.monter('#z-maison', { formulaire: '#devis', communes: '#communes' }); monte = true; }
      etat('pret');
      const champ = $('#z-maison .m-champ input');
      if (demande && champ) champ.focus({ preventScroll: true });
    } catch (e) {
      etat('erreur', msg.dataset.erreur);
      libelle.textContent = bouton.dataset.encore; secours.hidden = false;
    }
    enCours = null;
  })());
  bouton.addEventListener('click', () => ouvrir(true));
  if ('IntersectionObserver' in window) new IntersectionObserver((l, o) => { if (l.some(x => x.isIntersecting)) { o.disconnect(); if (!monte) ouvrir(false); } }, { rootMargin: '300px 0px' }).observe(boite);

  // Une fois les surfaces reportées dans la demande, un bouton y conduit.
  $('#z-maison').addEventListener('ets-maison', () => { if (suite) suite.hidden = false; });
})();

/* === 13-questions.js === */
// Questions fréquentes : recherche sans accent ni majuscule, premières questions puis toute la liste, passerelle vers Râteau.
(() => {
  const { $, $$, S, nu } = window.B;
  const sec = $('#questions'); if (!sec) return;
  const T = S.questions || {}, N = +T.visibles || 7;
  const champ = $('.q-cher input', sec), eff = $('.q-eff', sec), vide = $('.q-vide', sec), plus = $('.q-plus', sec), bTout = $('[data-q-tout]', sec), compte = $('[data-q-compte]', sec);
  const liste = $$('.q-acc details', sec).map(d => ({ d, t: nu(d.textContent) }));
  let tout = liste.length <= N;

  const maj = annonce => {
    const mots = nu(champ.value).split(' ').filter(Boolean);
    let n = 0;
    liste.forEach((x, i) => { const ok = mots.length ? mots.every(m => x.t.includes(m)) : tout || i < N; x.d.hidden = !ok; if (!ok) x.d.open = false; if (ok) n++; });
    eff.hidden = !champ.value;
    vide.hidden = !mots.length || n > 0;
    plus.hidden = !!mots.length || liste.length <= N;
    bTout.textContent = tout ? T.voirMoins : T.voirTout; bTout.setAttribute('aria-expanded', tout);
    if (annonce) compte.textContent = !mots.length ? '' : n ? ((T.compte || [])[n > 1 ? 1 : 0] || '').replace('{n}', n) : T.aucune;
  };

  $('.q-cher', sec).hidden = false;
  champ.addEventListener('input', () => maj(true));
  champ.addEventListener('keydown', e => { if (e.key === 'Escape' && champ.value) { e.stopPropagation(); champ.value = ''; maj(true); } });
  eff.addEventListener('click', () => { champ.value = ''; maj(true); champ.focus(); });
  bTout.addEventListener('click', () => {
    tout = !tout; maj();
    if (tout) { const x = liste[N]; if (x) $('summary', x.d).focus({ preventScroll: true }); }
    else { const y = sec.getBoundingClientRect().top; if (y < 0) $('.q-liste', sec).scrollIntoView(); }
  });
  // Une ancre vers une question au-delà des premières (ou la touche de recherche du navigateur) : on montre tout.
  sec.addEventListener('toggle', e => { if (e.target.open && e.target.hidden) { tout = true; maj(); } }, true);

  // « Demander à Râteau » : l'assistant s'ouvre, avec la recherche en cours s'il y en a une.
  sec.addEventListener('click', e => {
    const b = e.target.closest('[data-rateau]'); if (!b) return;
    const q = b.hasAttribute('data-rateau-recherche') ? champ.value.trim() : '';
    document.dispatchEvent(new CustomEvent('site:rateau', { detail: q ? { question: q } : {} }));
  });
  maj();
})();

/* === 14-visite.js === */
/* Demande de visite : trois étapes, récapitulatif, brouillon, préremplissage. En démonstration, rien ne part. */
(() => {
  const B = window.B; if (!B) return;
  const { $, $$, S, nu } = B;
  const f = $('#devis'), V = S.visite; if (!f || !V) return;
  const E = V.erreurs, L = V.recap.libelles, el = f.elements;
  const val = v => String(v == null ? '' : v).trim();
  const carte = f.closest('.v-carte'), merci = $('#v-merci'), etat = $('#v-etat');
  const pas = $$('.v-pas', f), fil = $('.v-fil', f), ou = $('#v-ou'), avant = $('#v-avant'), envoyer = $('#v-envoyer');
  const fleche = envoyer.querySelector('svg').outerHTML;
  let etape = 0;

  // ── Lecture de la demande, dans l'ordre du récapitulatif.
  const jour = d => { const [a, m, j] = d.split('-'); return a && m && j ? `${j}/${m}/${a}` : d; };
  const lire = () => {
    const d = new FormData(f), g = k => val(d.get(k));
    return [['prestation', d.getAll('prestation').join(', ')], ['commune', g('commune')], ['surface', g('surface')], ['bien', g('bien')], ['sol', g('sol')],
      ['rythme', g('rythme')], ['formule', g('formule')], ['message', g('message')], ['nom', g('nom')], ['tel', g('tel')], ['mail', g('mail')],
      ['date_visite', jour(g('date_visite'))], ['creneau', g('creneau')], ['origine', g('origine')], ['photos', window.EtsPhotos && EtsPhotos.nombre() ? String(EtsPhotos.nombre()) : ''], ['accord_rappel', g('accord_rappel') ? V.recap.oui : '']]
      .filter(x => x[1]).map(([k, t]) => [L[k] || k, t]);
  };
  const liste = (dl, l) => dl.replaceChildren(...l.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  // Une question ne s'affiche, et ne part, que si la prestation la concerne.
  const selon = () => { const p = $$('[name=prestation]:checked', f).map(x => x.dataset.cle); $$('[data-si]', f).forEach(b => { const vu = b.dataset.si.split(' ').some(x => p.includes(x)); b.hidden = !vu; $$('select,input', b).forEach(c => { c.disabled = !vu; }); }); };
  const recap = () => { selon(); const l = lire(); liste($('#v-dl'), l); $('#v-rien').hidden = l.length > 0; };

  // ── Brouillon : gardé dans l'onglet, sans le champ piège.
  const CLE = 'b-demande';
  const garder = v => { try { v ? sessionStorage.setItem(CLE, JSON.stringify(v)) : sessionStorage.removeItem(CLE); } catch (e) { /* stockage refusé : la page marche sans */ } };
  const brouillon = () => { try { return JSON.parse(sessionStorage.getItem(CLE)); } catch (e) { return null; } };
  const noter = () => garder([...new FormData(f)].filter(([k, v]) => typeof v === 'string' && v && k !== '_gotcha'));
  const cocher = (nom, v, oui = true) => { const c = $$(`[name=${nom}]`, f).find(x => x.value === v); if (c) c.checked = oui; };
  const reprendre = b => (b || []).forEach(([k, v]) => { const e = el[k]; if (!e) return; if (e instanceof RadioNodeList || e.type === 'checkbox' || e.type === 'radio') cocher(k, v); else e.value = v; });

  // ── Erreurs : dites en clair, reliées au champ, effacées dès qu'elles sont corrigées.
  const erreur = (id, t, champs) => {
    const e = $('#v-e-' + id); if (!e) return; e.textContent = t || ''; e.hidden = !t;
    (champs || [el[id]]).forEach(c => { if (c && c.setAttribute) t ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid'); });
  };
  const fauteMail = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(v) ? '' : /\s/.test(v) ? E.mailEspace : !v.includes('@') ? E.mailArobase : /@.+@/.test(v) ? E.mailDeux : E.mailFin;
  const fauteTel = v => { const n = v.replace(/\D/g, '').length; return !v ? '' : /[a-z@]/i.test(v) ? E.telLettres : n < 8 ? E.telCourt : n > 15 ? E.telLong : ''; };
  const a = new Date(), auj = [a.getFullYear(), a.getMonth() + 1, a.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  const fauteDate = v => v && v < auj ? E.date : '';
  el.date_visite.min = auj;
  const controle = { mail: fauteMail, tel: fauteTel, date_visite: fauteDate }, idErr = { date_visite: 'date' };
  Object.entries(controle).forEach(([k, t]) => el[k].addEventListener('blur', () => erreur(idErr[k] || k, t(val(el[k].value)), [el[k]])));
  const nettoyer = ({ target }) => {
    const n = target.name; if (!n) return;
    if (n === 'prestation') { if ($$('[name=prestation]:checked', f).length) erreur('prestation', '', $$('[name=prestation]', f)); return; }
    if (n === 'accord_rappel') { if (target.checked) erreur('accord', '', [target]); return; }
    const id = idErr[n] || n, e = $('#v-e-' + id);
    if (e && !e.hidden && !(controle[n] ? controle[n](val(target.value)) : !val(target.value))) erreur(id, '', [target]);
    if ((n === 'tel' || n === 'mail') && val(target.value)) erreur('joindre', '', [el.tel, el.mail].filter(c => !controle[c.name](val(c.value))));
    if (n === 'mail' && val(target.value)) erreur('accord', '', [el.accord_rappel]);
  };

  // ── Les trois étapes. Sans JavaScript, tout reste visible d'un coup.
  const aller = (n, focus) => {
    etape = n;
    pas.forEach((c, i) => { c.hidden = i !== n; });
    $$('li', fil).forEach((l, i) => { l.classList.toggle('fait', i < n); i === n ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current'); });
    ou.textContent = V.etapeSur.replace('{n}', n + 1).replace('{total}', pas.length);
    avant.hidden = !n; etat.textContent = '';
    envoyer.innerHTML = ''; envoyer.append(n === pas.length - 1 ? V.boutons.envoyer : V.boutons.suivant[n], ' '); envoyer.insertAdjacentHTML('beforeend', fleche);
    if (focus) { pas[n].focus({ preventScroll: true }); if (carte.getBoundingClientRect().top < 70) carte.scrollIntoView(); }
  };
  f.classList.add('js'); fil.hidden = false; ou.hidden = false;

  const verifier = n => {
    const d = new FormData(f), g = k => val(d.get(k)), fautes = [];
    const test = (e, id, t, cible, champs) => { if (e !== n) return; erreur(id, t, champs || [cible]); if (t) fautes.push(cible); };
    const cases = $$('[name=prestation]', f);
    test(0, 'prestation', d.getAll('prestation').length ? '' : E.prestation, cases[0], cases);
    test(0, 'commune', g('commune') ? '' : E.commune, el.commune);
    test(2, 'nom', g('nom') ? '' : E.nom, el.nom);
    const ft = fauteTel(g('tel')), fm = fauteMail(g('mail')), rien = !g('tel') && !g('mail');
    test(2, 'tel', ft, el.tel); test(2, 'mail', fm, el.mail);
    if (n === 2) { erreur('joindre', rien ? E.joindre : ''); if (rien) { el.tel.setAttribute('aria-invalid', 'true'); el.mail.setAttribute('aria-invalid', 'true'); fautes.push(el.tel); } }
    test(2, 'date', fauteDate(g('date_visite')), el.date_visite);
    // Le rappel téléphonique demande un accord : sans e-mail, il n'y a pas d'autre moyen de répondre.
    test(2, 'accord', g('tel') && !ft && !g('mail') && !g('accord_rappel') ? E.accord : '', el.accord_rappel);
    return fautes.sort((x, y) => x.compareDocumentPosition(y) & 2 ? 1 : -1);
  };

  const finir = (demo, suite) => {
    const F = V.fin;
    liste($('#v-merci-dl'), lire());
    $('#v-merci-t').innerHTML = demo ? F.titreDemo : F.titre;
    $('#v-merci-p').textContent = demo ? F.demo : F.texte + (suite && suite.confirmation ? ' ' + F.confirmation : '');
    f.reset(); if (window.EtsPhotos) EtsPhotos.vider(); garder(null); recap(); aller(0);
    f.hidden = true; merci.hidden = false; $('#v-recap').classList.add('fini');
    merci.focus({ preventScroll: true }); if (carte.getBoundingClientRect().top < 70) carte.scrollIntoView();
  };
  $('#v-encore').addEventListener('click', () => { merci.hidden = true; f.hidden = false; $('#v-recap').classList.remove('fini'); aller(0, true); });
  avant.addEventListener('click', () => aller(etape - 1, true));

  f.addEventListener('submit', async e => {
    e.preventDefault();
    const fautes = verifier(etape);
    if (fautes.length) { etat.textContent = ''; fautes[0].focus(); return; }
    if (etape < pas.length - 1) { aller(etape + 1, true); return; }
    // Dernière étape : on revérifie tout, au cas où une réponse aurait été retirée en revenant en arrière.
    for (let i = 0; i < pas.length - 1; i++) { const m = verifier(i); if (m.length) { aller(i, false); m[0].focus(); return; } }
    const d = new FormData(f);
    if (!B.serveur || !(S.serveur || {}).demande) { finir(true); return; }   // Démonstration : rien ne part.
    if (val(d.get('_gotcha'))) { finir(false); return; }                      // Robot : on ne dit rien, on n'envoie rien.
    d.delete('_gotcha'); d.set('prestation', d.getAll('prestation').join(', '));
    const fo = el.formule.selectedOptions[0]; if (fo && fo.dataset.pack) d.set('pack', fo.dataset.pack); if (fo && fo.dataset.forfait) d.set('forfait', fo.dataset.forfait);
    if (window.EtsPhotos) EtsPhotos.joindre(d);
    envoyer.disabled = true; f.classList.add('part'); etat.textContent = V.etats.envoi;
    try {
      const r = await fetch(S.serveur.demande, { method: 'POST', headers: { Accept: 'application/json' }, body: d });
      const suite = await r.json().catch(() => ({}));
      if (!r.ok || suite.ok === false) throw (window.EtsErreur && EtsErreur(suite.erreur)) || r.status;
      finir(false, suite);
    } catch (x) { etat.textContent = typeof x === 'string' ? x : x === 429 ? V.etats.trop : V.etats.echec; }
    envoyer.disabled = false; f.classList.remove('part');
  });

  // ── Préremplissage depuis le reste de la page.
  const choisir = (sel, test) => { const o = [...sel.options].find(test); if (o) sel.value = o.value; return !!o; };
  const maj = () => { if ($$('[name=prestation]:checked', f).length) erreur('prestation', '', $$('[name=prestation]', f)); if (val(el.commune.value)) erreur('commune', ''); recap(); noter(); };
  document.addEventListener('site:choix', ({ detail }) => {
    const d = detail || {}, u = { allees: 'allee', cour: 'allee', terrasses: 'terrasse', jardins: 'jardin' }[d.univers] || d.univers;
    if (u) { const c = $(`[name=prestation][data-cle="${CSS.escape(String(u))}"]`, f); if (c) { c.checked = true; erreur('prestation', '', $$('[name=prestation]', f)); } }
    if (d.forfait && choisir(el.formule, o => o.dataset.forfait === String(d.forfait))) { const j = $('[name=prestation][data-cle=jardin]', f); if (j) j.checked = true; if (!d.duree && !val(el.rythme.value)) cocher('rythme', (V.suivis.find(s => s[0] === '12') || [])[1]); }
    if (d.pack && choisir(el.formule, o => o.dataset.pack === String(d.pack))) cocher('rythme', (V.suivis.find(s => s[0] === '1') || [])[1]);
    if (d.duree) { const r = $(`[name=rythme][data-code="${parseInt(d.duree, 10)}"]`, f); if (r) r.checked = true; }
    if (d.surface) choisir(el.surface, o => o.dataset.code === String(d.surface) || o.value === d.surface);
    if (d.commune) el.commune.value = d.commune;
    if (d.message) el.message.value = (val(el.message.value) + '\n' + d.message).trim();
    maj();
  });
  document.addEventListener('site:commune', ({ detail }) => {
    const d = detail || {}, c = val(d.commune) || val(d.saisie);
    if (c) { el.commune.value = c; erreur('commune', ''); }
    const b = nu(d.besoin || ''), tout = /\btous\b/.test(b);
    if (b) $$('[name=prestation]', f).forEach(x => { if (tout || b.includes(nu(x.dataset.cle)) || (x.dataset.cle === 'allee' && /\bcour\b/.test(b))) x.checked = true; });
    maj();
  });

  reprendre(brouillon());
  f.addEventListener('input', e => { nettoyer(e); maj(); });
  f.addEventListener('change', e => { nettoyer(e); maj(); });
  recap(); aller(0);
  // Pour les autres outils de la page (assistant, panier) : rafraîchir après avoir rempli des champs.
  B.visite = { maj, aller: n => aller(Math.max(0, Math.min(pas.length - 1, n | 0))), lire };
})();

/* === 16-legal.js === */
/* Pages de texte : coordonnées de la société, sommaire, tableaux défilables, formulaire de rétractation. */
(() => {
  const B = window.B; if (!B) return;
  const { $, $$, S } = B, T = $('.texte-legal'); if (!T) return;
  const val = v => String(v == null ? '' : v).trim(), P = S.pied || {};

  // Les « À compléter » se remplissent depuis reglages.json (societe) dès qu'une valeur existe.
  $$('[data-societe]', T).forEach(e => { const v = val((S.societe || {})[e.dataset.societe]); if (v) { e.textContent = v; e.classList.remove('vide'); } });

  // Tableaux : un cadre qui défile au doigt, sans toucher au texte.
  $$('table', T).forEach(t => { const d = document.createElement('div'); d.className = 'v-defile'; d.tabIndex = 0; d.setAttribute('role', 'region'); d.setAttribute('aria-label', (t.previousElementSibling || {}).textContent || 'Tableau'); t.before(d); d.append(t); });

  // Sommaire, pour les textes longs.
  const som = $('#v-som'), h = $$('h2[id]', T);
  if (som && h.length > 3) {
    const liens = h.map(x => { const li = document.createElement('li'), a = document.createElement('a'); a.href = '#' + x.id; a.textContent = x.textContent; li.append(a); $('ol', som).append(li); return a; });
    som.hidden = false;
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) liens.forEach((a, i) => a.classList.toggle('ici', h[i] === x.target)); }), { rootMargin: '-90px 0px -70% 0px' }); h.forEach(x => io.observe(x)); }
  }

  // Rétractation : chaque ligne pointillée devient un champ (le libellé reste celui du modèle). Sans JavaScript, le modèle reste imprimable tel quel.
  const R = P.retractation, pts = /\s*\.{6,}\s*$/;
  const lignes = $$('p', T).filter(p => pts.test(p.textContent) && !p.children.length);
  if (!R || !/retractation/.test(location.pathname) || lignes.length < 3) return;
  const f = document.createElement('form'); f.className = 'v-retract'; f.noValidate = true; f.id = 'retractation';
  lignes[0].before(f);
  let n = 0, dernier = '';
  // Tout ce qui se trouve entre la première et la dernière ligne pointillée entre dans le formulaire.
  const bloc = []; for (let e = f.nextElementSibling; e; e = e.nextElementSibling) { bloc.push(e); if (e === lignes[lignes.length - 1]) break; }
  bloc.forEach(p => {
    const t = p.textContent.replace(pts, '').replace(/\s*:\s*$/, '').trim();
    if (!lignes.includes(p)) { dernier = p; f.append(p); return; }
    if (!t) { p.classList.add('v-papier'); f.append(p); if (dernier) dernier.classList.add('v-papier'); return; }   // Signature : seulement sur papier.
    const l = document.createElement('label'), s = document.createElement('span'), i = document.createElement('input');
    l.className = 'b-champ'; s.textContent = t; i.name = 'champ_' + (++n); i.type = 'text'; i.dataset.libelle = t; i.autocomplete = /^Nom/.test(t) ? 'name' : /^Adresse/.test(t) ? 'street-address' : 'off';
    if (/^Date/.test(t)) { const a = new Date(); i.value = a.toLocaleDateString('fr-FR'); }
    l.append(s, i); f.append(l); p.remove(); dernier = '';
  });
  const mail = document.createElement('label'); mail.className = 'b-champ v-ecran'; mail.innerHTML = '<span></span><input name="mail" type="email" inputmode="email" autocomplete="email">'; mail.firstChild.textContent = R.email;
  const bas = document.createElement('div'); bas.className = 'v-retract-bas';
  const bt = (cl, t, type) => { const b = document.createElement('button'); b.className = cl; b.type = type; b.textContent = t; bas.append(b); return b; };
  const env = bt('bt', R.envoyer, 'submit'), imp = bt('bt li', R.imprimer, 'button');
  const rep = document.createElement('p'); rep.className = 'rep'; rep.setAttribute('role', 'status');
  f.append(mail, bas, rep);
  imp.addEventListener('click', () => print());
  const adresse = (S.serveur || {}).retractation;
  if (B.serveur && !adresse) { env.hidden = true; mail.hidden = true; }   // Site ouvert sans service d'envoi : le formulaire s'imprime.
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const champs = $$('input[data-libelle]', f), vides = champs.slice(0, 3).filter((c, i) => i !== 1 && !val(c.value));
    champs.forEach(c => c.removeAttribute('aria-invalid'));
    if (vides.length) { vides.forEach(c => c.setAttribute('aria-invalid', 'true')); rep.textContent = R.vide; vides[0].focus(); return; }
    if (!B.serveur) { rep.textContent = R.demo; return; }   // Démonstration : rien ne part.
    const d = new FormData(); champs.forEach(c => d.append(c.dataset.libelle, val(c.value))); d.append('mail', val(f.elements.mail.value));
    env.disabled = true; rep.textContent = R.envoi;
    try { const r = await fetch(adresse, { method: 'POST', headers: { Accept: 'application/json' }, body: d }); if (!r.ok) throw r.status; rep.textContent = R.recu; f.reset(); }
    catch (x) { rep.textContent = R.echec; }
    env.disabled = false;
  });
})();

/* === 90-panier.js === */
/* Panier et parcours de commande de DÉMONSTRATION : tout se passe dans le navigateur, rien n'est envoyé, aucun paiement.
   Mémoire : ets_panier seulement (même format que la boutique réelle). Les coordonnées saisies ne sont jamais gardées. */
(() => {
  const B = window.B, { $, $$, S, calme, euro, memoire, commune } = B;
  const T = S.boutique || {}, P = T.panier || {}, L = T.libelles || {}, liens = T.liens || {};
  const CLE = 'ets_panier', VIE = 30 * 864e5;
  const tiroir = $('#panier'), fond = $('.f-fond');
  let tarifs = { forfaits: {}, packs: {} };
  try { if (tiroir) tarifs = JSON.parse(tiroir.dataset.tarifs); } catch (e) { /* pas de tarifs : panier vide */ }
  const surfaces = S.surfaces || [], durees = ((T.forfaits || {}).durees) || [[12, '12 mois'], [6, '6 mois']];
  const dire = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));

  /* ---------- Panier ---------- */
  let secours = null;
  const connue = l => l && (l.type === 'forfait' ? tarifs.forfaits[l.code] : l.type === 'pack' && tarifs.packs[l.code]);
  const panier = () => {
    const o = memoire.lire(CLE);
    const p = (o && Array.isArray(o.lignes) && Date.now() - o.maj <= VIE) ? o : (secours || { v: 1, code: '', lignes: [] });
    p.lignes = p.lignes.filter(connue); return p;
  };
  const garder = p => { p.maj = Date.now(); secours = p; memoire.ecrire(CLE, p); pastille(); document.dispatchEvent(new CustomEvent('site:panier', { detail: p })); };
  const nombre = () => panier().lignes.length;
  function pastille() {
    const n = nombre();
    $$('[data-panier]').forEach(a => { if (n) a.dataset.n = n; else a.removeAttribute('data-n'); a.setAttribute('aria-label', n ? 'Mon panier, ' + n + (n > 1 ? ' offres' : ' offre') : 'Mon panier, vide'); });
    $$('[data-ajout-panier],[data-ajout-pack]').forEach(b => {
      const dedans = panier().lignes.some(l => (b.dataset.ajoutPack ? l.type === 'pack' && l.code === b.dataset.ajoutPack : l.type === 'forfait' && l.code === b.dataset.ajoutPanier));
      b.textContent = dedans ? L.ajoute : L.ajouter; b.classList.toggle('f-dedans', dedans);
    });
  }
  const nomDe = l => (l.type === 'forfait' ? tarifs.forfaits : tarifs.packs)[l.code].nom;
  const Boutique = window.ETSBoutique = {
    panier, nombre,
    /** Ajoute une offre. Un seul forfait par panier : le nouveau remplace l'ancien. Un même pack n'est pas ajouté deux fois. */
    ajouter(l, origine) {
      if (!connue(l)) return;
      const p = panier(), avant = p.lignes.find(x => x.type === 'forfait');
      p.lignes = p.lignes.filter(x => !(x.type === l.type && (l.type === 'forfait' || x.code === l.code)));
      p.lignes.push(l); garder(p);
      const remplace = l.type === 'forfait' && avant && avant.code !== l.code;
      ouvrir(origine, dire(remplace ? P.remplace : P.ajoute, { nom: nomDe(l) }));
    },
    retirer(i) { const p = panier(); p.lignes.splice(i, 1); garder(p); },
    modifier(i, champs) { const p = panier(); if (p.lignes[i]) { Object.assign(p.lignes[i], champs); garder(p); } },
    vider() { secours = null; try { localStorage.removeItem(CLE); } catch (e) { /* rien */ } pastille(); document.dispatchEvent(new CustomEvent('site:panier', { detail: panier() })); },
    ouvrir: () => ouvrir(),
  };

  /* ---------- Prix : lus dans la page, jamais recalculés ici ---------- */
  const prixForfait = l => { const g = ((tarifs.forfaits[l.code] || {}).prix || {})[l.duree]; const c = g && g[l.surface]; return c ? { mois: c[0], total: c[0] * l.duree } : null; };
  const comptes = p => {
    const f = p.lignes.find(l => l.type === 'forfait'), packs = p.lignes.filter(l => l.type === 'pack');
    const pf = f ? prixForfait(f) : null, unefois = packs.reduce((s, l) => s + tarifs.packs[l.code].prix[0], 0);
    return { f, packs, pf, unefois, total: (pf ? pf.total : 0) + unefois, complet: !f || !!pf };
  };
  const moisNom = m => new Date(2001, m, 1).toLocaleDateString('fr-FR', { month: 'long' });
  const debutTexte = m => { const a = new Date(), an = a.getFullYear() + (m <= a.getMonth() ? 1 : 0); return moisNom(m) + ' ' + an; };
  const dureeTexte = d => (durees.find(x => +x[0] === +d) || [d, d + ' mois'])[1];
  const surfaceTexte = c => (surfaces.find(s => s.code === c) || {}).nom || '';

  /* ---------- Petits outils d'écriture ---------- */
  const el = (nom, attrs, ...enfants) => {
    const e = document.createElement(nom);
    for (const [k, v] of Object.entries(attrs || {})) { if (v === false || v == null) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    e.append(...enfants.flat().filter(x => x != null && x !== false));
    return e;
  };
  const trait = d => { const s = el('span', { class: 'f-ic', 'aria-hidden': 'true' }); s.innerHTML = '<svg class="fl" viewBox="0 0 24 24"><path d="' + d + '"/></svg>'; return s; };
  const FLECHE = 'M7 17L17 7M9 7h8v8', COCHE = 'M5 12.5l4.5 4.500L19 7.500', INFO = 'M12 11v5M12 8h.01M3.500 12a8.500 8.500 0 1 0 17 0a8.500 8.500 0 1 0-17 0';
  const demo = () => el('p', { class: 'f-demo' }, trait(INFO), T.demo);
  const avecLiens = (texte, paires) => {
    let morceaux = [texte];
    (paires || []).forEach(([mots, cle]) => {
      morceaux = morceaux.flatMap(m => { if (typeof m !== 'string' || !liens[cle]) return [m]; const i = m.indexOf(mots); return i < 0 ? [m] : [m.slice(0, i), el('a', { class: 'lien', href: liens[cle], target: '_blank', rel: 'noopener' }, mots), m.slice(i + mots.length)]; });
    });
    return morceaux;
  };
  const champ = (nom, libelle, attrs) => el('label', { class: 'b-champ' }, el('span', null, libelle), el('input', Object.assign({ name: nom, value: client[nom] || '', required: true }, attrs)));

  /* ---------- État du parcours (jamais écrit dans la mémoire du navigateur) ---------- */
  const client = { prenom: '', nom: '', email: '', telephone: '', adresse: '', commune: '' };
  let etape = 0, cases = { un: false, deux: false }, moyen = 'carte', commande = null, message = '', dernier = null;

  if (!tiroir) { pastille(); return; }
  const corps = $('[data-f-corps]', tiroir), pied = $('[data-f-pied]', tiroir), titre = $('#f-t-titre', tiroir), pas = $('[data-f-pas]', tiroir), prog = $('[data-f-prog]', tiroir), retour = $('[data-f-retour]', tiroir);

  /* ---------- Les écrans ---------- */
  function ligneForfait(l, i, fige) {
    const f = tarifs.forfaits[l.code], px = prixForfait(l);
    const tete = el('div', { class: 'f-ltete' }, el('div', null, el('span', { class: 'pastille', 'data-sv': 'tout' }, P.forfait), el('h3', { class: 's' }, f.nom)),
      !fige && el('button', { class: 'f-ret', type: 'button', 'aria-label': P.retirer + ' ' + f.nom, onclick: () => retirer(i) }, P.retirer));
    const prix = px
      ? el('p', { class: 'f-lprix' }, el('b', { class: 'chiffre' }, euro(px.mois)), el('span', null, ' ' + L.parMois + ', ' + P.ttc), el('span', { class: 'f-ltot' }, euro(px.total) + ' ' + L.sur + ' ' + dureeTexte(l.duree)))
      : el('p', { class: 'f-alerte' }, P.surfaceManque);
    if (fige) return el('li', { class: 'f-ligne' }, tete, el('p', { class: 'petit' }, [surfaceTexte(l.surface), dureeTexte(l.duree), P.debut.toLowerCase() + ' : ' + debutTexte(l.debut)].join(' · ')), prix);
    const selS = el('select', { 'data-k': 'surface', onchange: e => modifier(i, { surface: e.target.value }, 'surface') }, !l.surface && el('option', { value: '' }, P.choisirSurface), surfaces.map(s => el('option', { value: s.code, selected: s.code === l.surface }, s.nom)));
    const mois0 = (new Date().getMonth() + 1) % 12;
    const selD = el('select', { 'data-k': 'debut', onchange: e => modifier(i, { debut: +e.target.value }, 'debut') }, Array.from({ length: 12 }, (x, k) => (mois0 + k) % 12).map(m => el('option', { value: m, selected: m === +l.debut }, debutTexte(m))));
    const seg = el('div', { class: 'b-seg', role: 'group', 'aria-label': P.duree }, durees.map(d => el('button', { type: 'button', 'data-k': 'duree' + d[0], 'aria-pressed': String(+d[0] === +l.duree), onclick: () => modifier(i, { duree: +d[0] }, 'duree' + d[0]) }, d[1])));
    return el('li', { class: 'f-ligne' }, tete,
      el('div', { class: 'f-lreg' }, el('label', { class: 'b-champ f-large' }, el('span', null, P.surface), selS), el('div', { class: 'b-champ' }, el('span', null, P.duree), seg), el('label', { class: 'b-champ' }, el('span', null, P.debut), selD)),
      prix);
  }
  function lignePack(l, i, fige) {
    const k = tarifs.packs[l.code];
    return el('li', { class: 'f-ligne' },
      el('div', { class: 'f-ltete' }, el('div', null, el('span', { class: 'pastille', 'data-sv': ETSservice(k.famille) }, P.pack + ' · ' + k.famille), el('h3', { class: 's' }, k.nom)),
        !fige && el('button', { class: 'f-ret', type: 'button', 'aria-label': P.retirer + ' ' + k.nom, onclick: () => retirer(i) }, P.retirer)),
      el('p', { class: 'petit' }, (T.packs || {}).plafond + ' : ' + k.plafond + '.'),
      el('p', { class: 'f-lprix' }, el('b', { class: 'chiffre' }, euro(k.prix[0])), el('span', null, ' ' + P.ttc + ', ' + L.enUneFois)));
  }
  const lignes = (p, fige) => el('ul', { class: 'f-lignes' }, p.lignes.map((l, i) => (l.type === 'forfait' ? ligneForfait : lignePack)(l, i, fige)));
  function totaux(c) {
    const rang = (a, b, fort) => el('div', { class: fort ? 'fort' : null }, el('dt', null, a), el('dd', null, b));
    return el('dl', { class: 'f-totaux' },
      c.pf && rang(P.parMois + ' (' + dureeTexte(c.f.duree) + ')', euro(c.pf.mois)),
      c.packs.length > 0 && rang(P.packs, euro(c.unefois)),
      c.complet && rang((c.pf ? dire(P.totalDuree, { duree: dureeTexte(c.f.duree) }) : P.total) + ', ' + P.ttc, euro(c.total), true));
  }

  const ecrans = [
    // 0. Panier
    () => {
      const p = panier(), c = comptes(p);
      if (!p.lignes.length) {
        corps.append(el('div', { class: 'f-vide' }, el('h3', { class: 's' }, P.vide), el('p', null, P.videTexte),
          el('div', { class: 'f-act' }, el('a', { class: 'bt', href: '#forfaits', onclick: () => fermer(true) }, P.voirForfaits), el('a', { class: 'bt li', href: '#packs', onclick: () => fermer(true) }, P.voirPacks))));
        return;
      }
      corps.append(el('p', { class: 'f-msg', role: 'status' }, message && trait(COCHE), message), lignes(p),
        el('label', { class: 'b-champ', hidden: !(S.options || {}).promotions }, el('span', null, (P.promo || {}).libelle), el('input', { name: 'code', autocomplete: 'off', disabled: !(S.options || {}).promotions })),
        el('p', { class: 'petit' }, P.infos), el('p', { class: 'petit' }, P.note + ' ' + ((S.prix || {}).avertissement || '')));
      pied.append(totaux(c),
        B.serveur ? el('a', { class: 'bt', href: S.serveur.panier }, P.versServeur, trait(FLECHE))
          : el('button', { class: 'bt', type: 'button', disabled: !c.complet, onclick: () => aller(1) }, P.continuer, trait(FLECHE)),
        !B.serveur && demo());
    },
    // 1. Coordonnées et terrain
    () => {
      const C = P.coordonnees, rep = el('p', { class: 'f-alerte', role: 'alert' }), ou = el('p', { class: 'f-msg', role: 'status' });
      const verifier = v => { const c = commune(v); ou.replaceChildren(); ou.classList.toggle('non', !!v && !c.nom); if (v) ou.append(c.nom ? trait(COCHE) : '', dire(c.nom ? C.communeOui : C.communeNon, { commune: c.nom || v })); return c; };
      const f = el('form', { class: 'f-form', novalidate: true, onsubmit: e => {
        e.preventDefault();
        Object.keys(client).forEach(k => { client[k] = f.elements[k].value.trim(); });
        const vides = Object.keys(client).filter(k => !client[k]);
        $$('input', f).forEach(i => i.setAttribute('aria-invalid', String(vides.includes(i.name))));
        if (vides.length) { rep.textContent = dire(C.manque, { champs: vides.map(k => C[k].toLowerCase()).join(', ') }); f.elements[vides[0]].focus(); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(client.email)) { rep.textContent = C.emailFaux; f.elements.email.setAttribute('aria-invalid', 'true'); f.elements.email.focus(); return; }
        const c = verifier(client.commune);
        if (!c.nom) { rep.textContent = ''; f.elements.commune.setAttribute('aria-invalid', 'true'); f.elements.commune.focus(); return; }
        client.commune = c.nom; aller(2);
      } },
        el('p', { class: 'petit' }, C.texte),
        el('div', { class: 'f-duo' }, champ('prenom', C.prenom, { autocomplete: 'given-name' }), champ('nom', C.nom, { autocomplete: 'family-name' })),
        champ('email', C.email, { type: 'email', autocomplete: 'email', inputmode: 'email' }),
        champ('telephone', C.telephone, { type: 'tel', autocomplete: 'tel', inputmode: 'tel' }),
        champ('adresse', C.adresse, { autocomplete: 'street-address' }),
        champ('commune', C.commune, { list: 'communes', autocomplete: 'address-level2', onchange: e => verifier(e.target.value.trim()) }),
        ou, rep,
        el('button', { class: 'bt' }, C.suite, trait(FLECHE)), demo());
      corps.append(el('h3', { class: 's f-h' }, C.titre), f);
      if (client.commune) verifier(client.commune);
    },
    // 2. Vérification : textes exacts du parcours de commande
    () => {
      const V = P.verification, p = panier(), c = comptes(p), rep = el('p', { class: 'f-alerte', role: 'alert' });
      const packsNoms = c.packs.length ? (c.packs.length > 1 ? L.lesPacks : L.lePack) + ' ' + c.packs.map(l => '« ' + tarifs.packs[l.code].nom + ' »').join(', ').replace(/, ([^,]*)$/, ' ' + L.et + ' $1') : '';
      const phrases = [];
      if (c.pf) phrases.push(dire(V.phrase, { duree: dureeTexte(c.f.duree), total: euro(c.pf.total), mois: euro(c.pf.mois) }));
      if (c.pf && c.packs.length) phrases.push(dire(V.phraseAvecPacks, { packs: packsNoms, montant: euro(c.unefois), total: euro(c.total) }));
      if (!c.pf) phrases.push(dire(V.phrasePacksSeuls, { packs: packsNoms, total: euro(c.total) }));
      const c1 = el('input', { type: 'checkbox', name: 'cgv', checked: cases.un, onchange: e => { cases.un = e.target.checked; if (cases.un) rep.textContent = ''; } });
      const c2 = el('input', { type: 'checkbox', name: 'anticipe', checked: cases.deux, 'aria-describedby': 'f-c2-note', onchange: e => { cases.deux = e.target.checked; } });
      const bloc = (t, bouton, ...dedans) => el('section', { class: 'f-bloc' }, el('div', { class: 'f-btete' }, el('h4', null, t), bouton), dedans);
      const modif = n => el('button', { class: 'f-ret', type: 'button', onclick: () => aller(n) }, V.modifier);
      corps.append(el('h3', { class: 's f-h' }, V.titre),
        bloc(P.etapes[0], modif(0), lignes(p, true), totaux(c), el('ul', { class: 'b-coche f-garanties' }, el('li', null, el('span', null, V.tva)), c.pf && el('li', null, el('span', null, V.sansRenouvellement)))),
        bloc(V.terrain, modif(1), el('p', null, client.adresse + ', ' + client.commune)),
        bloc(V.contact, modif(1), el('p', null, client.prenom + ' ' + client.nom), el('p', { class: 'petit' }, client.email + ' · ' + client.telephone)),
        el('label', { class: 'f-case' }, c1, el('span', null, avecLiens(V.case1, V.case1Liens))),
        el('label', { class: 'f-case' }, c2, el('span', null, V.case2)),
        el('p', { class: 'petit f-cnote', id: 'f-c2-note' }, V.case2Note),
        el('div', { class: 'f-engage' }, phrases.map(t => el('p', null, t))),
        rep,
        el('button', { class: 'bt f-commander', type: 'button', onclick: () => { if (!cases.un) { rep.textContent = V.case1Manque; c1.focus(); return; } aller(3); } }, V.bouton),
        demo());
    },
    // 3. Moyen de paiement (simulé : aucun champ de carte)
    () => {
      const M = P.paiement, c = comptes(panier()), F = M.financement || {}, credit = !!(S.options || {}).financement;
      const choix = (code, nom, texte, plus) => el('label', { class: 'f-moyen' }, el('input', { type: 'radio', name: 'moyen', value: code, checked: moyen === code, onchange: () => { moyen = code; } }), el('span', null, el('b', null, nom), texte && el('small', null, texte), plus));
      corps.append(el('h3', { class: 's f-h' }, M.titre), el('p', null, M.texte),
        el('div', { class: 'f-moyens', role: 'radiogroup', 'aria-label': M.titre },
          (M.moyens || []).map(m => choix(m.code, m.nom, m.texte)),
          // Paiement en plusieurs fois : emplacement prévu, affiché seulement si l'option est activée dans les réglages.
          el('div', { class: 'f-credit', hidden: !credit }, choix('credit', F.nom, F.partenaire ? dire(F.reserve, { partenaire: F.partenaire }) : ''), el('p', { class: 'f-legal' }, F.mentionLegale))),
        el('ul', { class: 'b-coche f-garanties' }, c.pf && el('li', null, el('span', null, dire(M.echeancier, { n: c.f.duree, mois: euro(c.pf.mois) }))), c.packs.length > 0 && el('li', null, el('span', null, dire(M.comptant, { montant: euro(c.unefois) })))),
        totaux(c), demo(),
        el('button', { class: 'bt', type: 'button', onclick: () => { commande = { panier: panier(), anticipe: cases.deux }; aller(4); Boutique.vider(); } }, M.bouton, trait(FLECHE)));
    },
    // 4. Confirmation
    () => {
      const K = P.confirmation, p = commande.panier, c = comptes(p);
      corps.append(el('div', { class: 'f-bravo' }, trait(COCHE), el('h3', { class: 's', tabindex: '-1' }, c.f ? K.titre : K.titrePack), el('p', null, K.texte)),
        el('p', { class: 'f-demo fort' }, trait(INFO), K.simule),
        el('section', { class: 'f-bloc' }, el('div', { class: 'f-btete' }, el('h4', null, K.recap)), lignes(p, true), totaux(c)),
        el('p', { class: 'f-retract' }, K.retractation + ' ', liens.retractation ? el('a', { class: 'lien', href: liens.retractation, target: '_blank', rel: 'noopener' }, K.renoncer) : el('b', null, K.renoncer)),
        el('p', { class: 'petit' }, commande.anticipe ? K.anticipe : K.premierPassage),
        el('button', { class: 'bt li', type: 'button', onclick: () => fermer() }, K.fermer));
    },
  ];

  function rendre(cle) {
    const vide = !nombre() && etape < 4;
    if (vide) etape = 0;
    corps.replaceChildren(); pied.replaceChildren();
    ecrans[etape]();
    const n = (P.etapes || []).length;
    titre.textContent = etape === 4 ? P.enteteConfirmation : etape === 0 ? P.titre : P.etapes[etape];
    pas.textContent = vide || etape === 4 ? '' : dire(P.etape, { n: etape + 1, t: n }) + (etape ? '' : ' · ' + P.etapes[0]);
    prog.hidden = vide || etape === 4; [...prog.children].forEach((i, k) => i.classList.toggle('fait', k <= etape));
    retour.hidden = !(etape === 1 || etape === 2);
    tiroir.dataset.etape = etape;
    const cible = cle && $('[data-k="' + cle + '"]', tiroir); if (cible) cible.focus();
  }
  function aller(n) { etape = n; message = ''; rendre(); corps.scrollTop = 0; (etape === 4 ? $('.f-bravo h3', corps) : titre).focus(); }
  function modifier(i, champs, cle) { message = ''; Boutique.modifier(i, champs); rendre(cle); }
  function retirer(i) { const l = panier().lignes[i]; message = l ? dire(P.retire, { nom: nomDe(l) }) : ''; Boutique.retirer(i); rendre(); titre.focus(); }

  /* ---------- Ouverture, fermeture, focus ---------- */
  const autour = () => [...document.body.children].filter(e => e !== tiroir && e !== fond && !/^(SCRIPT|DATALIST)$/.test(e.tagName) && !e.hasAttribute('data-f-bulle'));
  const ouvert = () => !tiroir.hidden && tiroir.classList.contains('ouvert');
  let attente = 0;
  function ouvrir(origine, msg) {
    message = msg || '';
    if (etape === 4) { etape = 0; cases = { un: false, deux: false }; commande = null; }
    if (msg) etape = 0;
    if (!ouvert()) {
      dernier = origine || document.activeElement;
      clearTimeout(attente); tiroir.hidden = false; fond.hidden = false;
      autour().forEach(e => { if (!e.inert) { e.inert = true; e.dataset.fInerte = ''; } });
      document.documentElement.classList.add('f-fige');
      void tiroir.offsetWidth; tiroir.classList.add('ouvert'); fond.classList.add('ouvert');
    }
    rendre(); corps.scrollTop = 0; titre.focus({ preventScroll: true });
  }
  function fermer(sansFocus) {
    if (tiroir.hidden) return;
    tiroir.classList.remove('ouvert'); fond.classList.remove('ouvert');
    $$('[data-f-inerte]').forEach(e => { e.inert = false; e.removeAttribute('data-f-inerte'); });
    document.documentElement.classList.remove('f-fige');
    attente = setTimeout(() => { tiroir.hidden = true; fond.hidden = true; }, calme ? 0 : 420);
    if (etape === 4) { etape = 0; cases = { un: false, deux: false }; commande = null; }
    if (sansFocus !== true && dernier && dernier.isConnected) dernier.focus({ preventScroll: true });
    dernier = null;
  }
  $$('[data-f-fermer]').forEach(b => b.addEventListener('click', () => fermer()));
  retour.addEventListener('click', () => aller(etape - 1));
  tiroir.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
    if (e.key !== 'Tab') return;
    const f = $$('a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary,[tabindex="0"]', tiroir).filter(x => x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const a = document.activeElement, premier = f[0], der = f[f.length - 1];
    if (e.shiftKey && (a === premier || !f.includes(a))) { e.preventDefault(); der.focus(); }
    else if (!e.shiftKey && a === der) { e.preventDefault(); premier.focus(); }
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-panier]');
    if (a) { e.preventDefault(); ouvrir(a); }
  });
  addEventListener('storage', e => { if (e.key === CLE) { pastille(); if (ouvert() && etape === 0) rendre(); } });

  /* ---------- Espace client : pas encore branché en démonstration ---------- */
  const bulle = $('[data-f-bulle]'); let fin = 0;
  if (bulle && !B.serveur) document.addEventListener('click', e => {
    const a = e.target.closest('[data-compte]');
    if (!a) { if (!bulle.hidden) { bulle.classList.remove('ouvert'); bulle.hidden = true; } return; }
    e.preventDefault();
    bulle.textContent = T.compte; bulle.hidden = false; void bulle.offsetWidth; bulle.classList.add('ouvert');
    clearTimeout(fin); fin = setTimeout(() => { bulle.classList.remove('ouvert'); bulle.hidden = true; }, 6000);
  });

  pastille();
})();

/* === 91-rateau.js === */
// Râteau, l'assistant du site. En démonstration tout se passe dans la page : rien n'est envoyé.
(() => {
  const B = window.B, { $, $$, S, calme, survol } = B;
  const fen = $('#rateau'), btn = $('.q-rb'); if (!fen || !btn) return;
  const T = S.rateau || {}, BL = T.blague || {}, fil = $('.q-fil', fen), form = $('.q-dire', fen), champ = form.elements.question, voile = $('.q-voile');
  const simple = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const motif = mots => { const m = String(mots || '').split('|').map(simple).filter(Boolean); return m.length ? new RegExp('\\b(' + m.join('|') + ')', 'g') : null; };
  const AIDE = ((S.assistant || {}).aide || []).map(a => ({ cle: simple(a.bouton), re: motif(a.mots), reponse: a.reponse })).filter(a => a.re && a.reponse);
  const blagues = BL.liste || [], reBlague = blagues.length && motif(BL.mots); let iBlague = 0;
  const compter = (re, t) => (t.match(re) || []).length;

  /** La réponse qui a le plus de mots en commun avec la question l'emporte ; une suggestion cliquée gagne d'office. */
  const choisir = q => {
    const t = simple(q);
    if (reBlague && (t === simple(BL.bouton) || compter(reBlague, t))) return blagues[iBlague++ % blagues.length];
    let mieux = null, max = 0;
    AIDE.forEach(a => { const n = a.cle && a.cle === t ? 99 : compter(a.re, t); if (n > max) { max = n; mieux = a; } });
    return mieux && mieux.reponse;
  };

  const typo = t => String(t).replace(/ ([?!:;])/g, '\u00a0$1');
  const bas = () => { fil.scrollTop = fil.scrollHeight; };
  const bulle = (texte, qui) => { const d = document.createElement('div'), p = document.createElement('p'); d.className = qui; p.textContent = typo(texte); d.append(p); fil.append(d); bas(); return d; };
  const action = (d, libelle, fait, lien) => {
    const a = document.createElement(lien ? 'a' : 'button'); a.className = 'bt pt' + (lien ? '' : ' tr'); a.textContent = libelle;
    lien ? a.href = lien : a.type = 'button';
    a.addEventListener('click', fait); d.append(a); bas();
  };
  const parleDeVisite = t => /\b(visite|devis)/.test(simple(t));

  const dire = (q, reponse) => {
    if (reponse) { const d = bulle(reponse, 'lui'); if (parleDeVisite(reponse)) action(d, T.visite, () => fermer(false), '#visite'); return; }
    // Repli : la question part dans la demande de visite, où une personne la lira.
    const d = bulle(T.repli, 'lui');
    action(d, T.repliBouton, () => {
      const m = $('#visite textarea');
      if (m) { m.value = (m.value.trim() + '\n' + q).trim(); m.dispatchEvent(new Event('input', { bubbles: true })); }
      else document.dispatchEvent(new CustomEvent('site:choix', { detail: { message: q } }));
      fermer(false); const v = $('#visite'); if (v) v.scrollIntoView();
    });
  };

  let attente = null;
  const repondre = q => {
    q = String(q || '').trim().slice(0, 300); if (!q || attente) return;
    bulle(q, 'moi');
    const att = attente = document.createElement('div'); att.className = 'lui ecrit'; att.innerHTML = '<p><span class="vh"></span><i></i><i></i><i></i></p>'; $('.vh', att).textContent = T.ecrit || ''; fil.append(att); bas();
    const fin = r => { if (attente !== att) return; attente = null; att.remove(); dire(q, r); };
    const local = () => fin(choisir(q));
    const adresse = B.serveur && S.serveur.assistant;
    if (!adresse) { setTimeout(local, calme ? 0 : 650); return; }
    // Serveur déclaré : il répond, et au moindre souci les réponses préparées prennent le relais sans message d'erreur.
    const arret = new AbortController(), delai = setTimeout(() => arret.abort(), 20000);
    fetch(adresse, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: String(q).slice(0, 600) }] }), signal: arret.signal })
      .then(x => x.ok ? x.json() : Promise.reject())
      .then(x => { const r = x && typeof x.reponse === 'string' ? x.reponse.trim().slice(0, 1500) : ''; if (!r) throw 0; fin(r); })
      .catch(local).finally(() => clearTimeout(delai));
  };

  // Ouvrir, fermer. Le bouton rond se range dès que la fenêtre est là.
  let ouvert = false, retour = null, minuterie = 0, accueilli = false;
  const ouvrir = question => {
    if (!ouvert) {
      ouvert = true; clearTimeout(minuterie);
      retour = document.activeElement && document.activeElement !== document.body ? document.activeElement : btn;
      fen.hidden = false; if (voile) voile.hidden = false; fen.offsetWidth;
      fen.classList.add('ouvert'); if (voile) voile.classList.add('ouvert');
      btn.setAttribute('aria-expanded', 'true');
      if (!accueilli) { accueilli = true; const b = AIDE.find(a => 'bonjour'.match(a.re)); if (b) bulle(b.reponse, 'lui'); }
      (survol ? champ : fen).focus({ preventScroll: true });
      etat();
    }
    if (question) repondre(question);
  };
  const fermer = (rendre = true) => {
    if (!ouvert) return;
    ouvert = false; fen.classList.remove('ouvert'); if (voile) voile.classList.remove('ouvert');
    btn.setAttribute('aria-expanded', 'false');
    const dedans = fen.contains(document.activeElement);
    minuterie = setTimeout(() => { fen.hidden = true; if (voile) voile.hidden = true; }, calme ? 0 : 320);
    etat();
    if (rendre && dedans) (retour && retour.isConnected && retour.offsetParent ? retour : btn).focus({ preventScroll: true });
  };

  // Le rond ne recouvre ni la barre, ni les boutons de l'ouverture, ni l'envoi de la demande, et se range sous un tiroir ou un menu ouvert.
  const visible = e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && +s.opacity > .05 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth; };
  const occupe = () => $$('.feuille.ouvert,[aria-modal="true"],dialog[open]').some(e => !fen.contains(e) && visible(e));
  const GENE = '.pil,.b-hero .b-act,.b-hero form,#visite [type=submit]';
  let dem = 0;
  const etat = () => {
    dem = 0;
    const occ = occupe(); if (occ && ouvert) return fermer(false);
    const cs = getComputedStyle(btn), l = btn.offsetWidth, d = innerWidth - parseFloat(cs.right), b = innerHeight - parseFloat(cs.bottom), m = 10;
    const gene = $$(GENE).some(e => { const r = e.getBoundingClientRect(); return r.width && r.left < d + m && r.right > d - l - m && r.top < b + m && r.bottom > b - l - m; });
    btn.classList.toggle('range', ouvert || occ || gene);
  };
  const voir = () => { if (!dem) dem = requestAnimationFrame(etat); };
  addEventListener('scroll', voir, { passive: true }); addEventListener('resize', voir); addEventListener('load', voir);
  ['click', 'keyup', 'transitionend', 'site:panier'].forEach(n => document.addEventListener(n, voir));

  btn.addEventListener('click', () => ouvrir());
  $('.q-rx', fen).addEventListener('click', () => fermer());
  if (voile) voile.addEventListener('click', () => fermer());
  addEventListener('keydown', e => { if (e.key === 'Escape' && ouvert) fermer(); });
  form.addEventListener('submit', e => { e.preventDefault(); const q = champ.value; champ.value = ''; repondre(q); });
  $('.q-sug', fen).addEventListener('click', e => { const b = e.target.closest('button'); if (b) repondre(b.textContent); });
  document.addEventListener('site:rateau', e => ouvrir(e.detail && e.detail.question));

  btn.classList.add('range'); btn.hidden = false; etat();
})();

/* === 92-saison.js === */
// Le mot de saison : une phrase, un lien, un bouton pour le fermer. Réglages : saison (auto, aucune ou un nom), saisons. Essai : ?saison=noel
(() => {
  const { $, $$, S, memoire } = window.B;
  const carte = $('.q-saison'), SA = S.saisons; if (!carte || !SA) return;
  const jour = new Date(), n = (jour.getMonth() + 1) * 100 + jour.getDate();
  const parDate = () => Object.keys(SA).find(k => n >= SA[k].de[0] * 100 + SA[k].de[1] && n <= SA[k].a[0] * 100 + SA[k].a[1]);
  const essai = new URLSearchParams(location.search).get('saison');
  const voulu = essai || S.saison || 'auto';
  let theme = voulu === 'auto' ? parDate() : SA[voulu] ? voulu : undefined;
  if (!theme) return;
  const x = SA[theme], cle = theme + jour.getFullYear(), typo = t => String(t).replace(/ ([?!:;])/g, '\u00a0$1');
  if (!essai && memoire.lire('site_saison') === cle) return;
  $('.q-sn', carte).textContent = x.n; $('.q-st', carte).textContent = typo(x.t); $('.q-sp', carte).textContent = typo(x.p);
  const lien = $('.q-sl', carte); lien.href = x.l[0]; $('span', lien).textContent = x.l[1];

  // Elle attend que l'ouverture soit passée, et se tait devant la demande de visite, l'assistant, le panier ou le menu.
  const visible = e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && +s.opacity > .05 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth; };
  const occupe = () => $$('.feuille.ouvert,[aria-modal="true"],dialog[open],.q-r.ouvert').some(visible);
  const touche = (a, b) => a.width && a.left < b.right && a.right > b.left && a.top < b.bottom + 16 && a.bottom > b.top - 16;
  let dem = 0;
  const etat = () => {
    dem = 0; if (!theme) return;
    const h = $('.b-hero'), c = carte.getBoundingClientRect();
    // Un mot en passant, pas un bandeau : elle s'efface après deux écrans.
    const ok = scrollY > (h ? h.offsetHeight * .9 : 200) && scrollY < (h ? h.offsetHeight : 0) + innerHeight * .9 && !occupe() && !$$('#visite,.q-carte').some(e => touche(e.getBoundingClientRect(), c));
    carte.classList.toggle('la', ok);
  };
  const voir = () => { if (!dem) dem = requestAnimationFrame(etat); };
  const taire = () => { carte.classList.remove('la'); theme = undefined; if (!essai) memoire.ecrire('site_saison', cle); };
  addEventListener('scroll', voir, { passive: true }); addEventListener('resize', voir);
  ['click', 'keyup', 'transitionend', 'site:panier', 'site:rateau'].forEach(k => document.addEventListener(k, voir));
  $('.q-sx', carte).addEventListener('click', taire); lien.addEventListener('click', taire);
  addEventListener('keydown', e => { if (e.key === 'Escape' && carte.classList.contains('la') && carte.contains(document.activeElement)) taire(); });
})();

/* === 95-plus.js === */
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

/* Site A « Méditerranée » : comportements de la page. Les données viennent de window.ETS (posé par fabriquer.py). */
(() => {
  'use strict';
  const R = document.documentElement, E = window.ETS || {}, T = E.textes || {};
  const $$ = (s, r = document) => [...r.querySelectorAll(s)], $ = (s, r = document) => r.querySelector(s);
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const nu = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim();
  const SECT = E.secteurs || [];
  const lieux = $$('#communes option').map(o => o.value);
  const milliers = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
  const gabarit = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);

  if (/Chrome\//.test(navigator.userAgent)) R.classList.add('chrome');

  // Message bref en bas de page.
  let tm; const toast = $('.a-toast');
  const dire = m => { if (!toast) return; toast.textContent = m; toast.classList.add('on'); clearTimeout(tm); tm = setTimeout(() => toast.classList.remove('on'), 4200); };

  // Clair et sombre.
  $$('.theme').forEach(t => t.addEventListener('click', () => { const s = R.dataset.theme !== 'sombre'; s ? R.dataset.theme = 'sombre' : delete R.dataset.theme; $$('.theme').forEach(x => x.setAttribute('aria-checked', s)); }));

  // Comparateur avant et après.
  $$('.cmp input').forEach(i => i.addEventListener('input', () => i.parentNode.style.setProperty('--c', i.value + '%')));

  // Menu du téléphone.
  const menu = $('#menu'), bm = $('.pil-m');
  if (menu && bm) {
    const ouvrir = o => {
      if (o) menu.hidden = false;
      requestAnimationFrame(() => menu.classList.toggle('on', o));
      bm.setAttribute('aria-expanded', o); R.classList.toggle('a-fige', o);
      if (o) $('.ferme', menu).focus(); else { setTimeout(() => { if (!menu.classList.contains('on')) menu.hidden = true; }, calme ? 0 : 460); bm.focus(); }
    };
    bm.addEventListener('click', () => ouvrir(!menu.classList.contains('on')));
    $('.ferme', menu).addEventListener('click', () => ouvrir(false));
    menu.addEventListener('click', e => { if (e.target.closest('a,[data-panier]')) ouvrir(false); });
    menu.addEventListener('keydown', e => {
      if (e.key === 'Escape') ouvrir(false);
      if (e.key === 'Tab') { const f = $$('a,button', menu), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
  }

  // Espace client : tant que le serveur n'est pas branché, on le dit.
  $$('[data-compte]').forEach(a => { if (a.getAttribute('href') === '#') a.addEventListener('click', e => { e.preventDefault(); dire(T.compteDemo || ''); }); });

  // WhatsApp : simple lien, absent tant que le numéro est vide.
  const wa = ((E.contact || {}).whatsapp || '').replace(/\D/g, '');
  $$('[data-whatsapp]').forEach(a => {
    if (!wa) { a.hidden = true; return; }
    const f = a.dataset.fiche;
    a.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(f ? 'Bonjour, je souhaite une visite gratuite pour : ' + f + '. Ma commune : ' : 'Bonjour, je souhaite une visite gratuite. Ma commune : ');
    a.hidden = false; const b = a.closest('[data-whatsapp-bloc]'); if (b) b.hidden = false;
  });

  // « On passe chez vous ? » : la même réponse partout, et le secteur s'allume sur la carte.
  const allumer = i => { $$('.sect').forEach((g, j) => g.classList.toggle('ici', j === i)); $$('.a-sect li').forEach((li, j) => li.classList.toggle('ici', j === i)); };
  $$('[data-cherche]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const tx = T.recherche || {}, v = f.elements.ou.value.trim(), l = nu(v).length > 2 && lieux.find(x => nu(x).includes(nu(v))), r = f.nextElementSibling;
    r.textContent = !v ? tx.vide : gabarit(l ? tx.oui : tx.non, { lieu: l || v });
    if (v) { const a = document.createElement('a'); a.href = '#visite'; a.className = 'a-lien'; a.style.marginLeft = '12px'; a.textContent = tx.suite; r.append(' ', a); const c = $('#devis [name=commune]'); if (c && !c.value) c.value = l || v; }
    allumer(l ? SECT.findIndex(s => s.some(n => nu(l).includes(n))) : -1);
  }));
  $$('.a-sect li').forEach(li => { li.addEventListener('pointerenter', () => allumer(+li.dataset.s)); });

  // Profondeur : chaque image glisse à sa vitesse.
  let dem = 0;
  const maj = () => {
    dem = 0; if (calme) return;
    const h = innerHeight;
    $$('[data-v]').forEach(e => { if (!e.offsetParent) return; const b = e.getBoundingClientRect(); if (b.bottom < -200 || b.top > h + 200) return; e.style.setProperty('--y', ((b.top + b.height / 2 - h / 2 - (parseFloat(e.style.getPropertyValue('--y')) || 0)) * +e.dataset.v).toFixed(1)); });
  };
  addEventListener('scroll', () => { if (!dem) dem = requestAnimationFrame(maj); }, { passive: true }); addEventListener('resize', maj);

  // L'image de la prestation suit le pointeur.
  const flot = $('.a-flot');
  if (flot) $$('.a-liste li[data-img]').forEach(li => {
    li.addEventListener('pointerenter', () => { $('img', flot).src = li.dataset.img; flot.classList.add('on'); });
    li.addEventListener('pointerleave', () => flot.classList.remove('on'));
    li.addEventListener('pointermove', e => { flot.style.setProperty('--fx', e.clientX); flot.style.setProperty('--fy', e.clientY); });
    li.style.cursor = 'pointer';
    li.addEventListener('click', e => { if (!e.target.closest('a')) { const a = $('a', li); if (a) a.click(); } });
  });

  // Forfaits : durée et surface changent les prix, sans rechargement.
  const regl = $('[data-reglage]'), F = E.forfaits || [], taux = (E.remise || {}).taux || 0;
  const enLigne = p => Math.round(p * (1 - taux));
  const choix = () => ({ duree: regl ? regl.elements.duree.value : '12', surface: regl ? regl.elements.surface.value : 's' });
  const prix = () => {
    const { duree, surface } = choix(), tx = T.forfaits || {};
    F.forEach((f, i) => {
      const li = $('[data-forfait="' + f.code + '"]'); if (!li) return;
      const p = f.prix_mois_ttc[duree][surface], pl = enLigne(p);
      $('[data-pl]', li).textContent = pl;
      $('[data-tot]', li).textContent = gabarit(tx.total, { total: milliers(pl * +duree), duree });
      const sd = $('[data-sd]', li); if (sd) sd.textContent = gabarit(tx.surDevis, { prix: p });
      const s = F[i + 1], ec = $('[data-ecart]', li);
      if (ec) ec.textContent = s ? gabarit(tx.ecart, { nom: s.nom, ecart: enLigne(s.prix_mois_ttc[duree][surface]) - pl, passages: s.passages_par_an - f.passages_par_an }) : '';
    });
  };
  if (regl) { regl.addEventListener('change', prix); regl.addEventListener('submit', e => e.preventDefault()); prix(); }

  // Panier : le module de commande fait le reste.
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ajout]'); if (!b) return;
    const C = window.EtsCommande; if (!C) return;
    C.ajouter(b.dataset.ajout === 'forfait' ? Object.assign({ type: 'forfait', code: b.dataset.code }, choix()) : { type: 'pack', code: b.dataset.code });
  });

  // « Aidez-moi à choisir ».
  const aide = $('[data-aide]');
  if (aide) aide.addEventListener('change', () => {
    const v = [0, 1, 2].map(i => aide.elements['q' + i].value), res = $('[data-aide-res]');
    if (v.some(x => x === '')) return;
    const n = v.reduce((a, x) => a + +x, 0), f = F[n <= 2 ? 0 : n <= 4 ? 1 : 2] || F[0], tx = T.aide || {};
    res.innerHTML = '';
    const s = document.createElement('span');
    gabarit(tx.resultat, { nom: f.nom, passages: f.passages_par_an }).split('*').forEach((m, i) => { const el = i % 2 ? document.createElement('em') : document.createTextNode(m); if (i % 2) el.textContent = m; s.append(el); });
    const a = document.createElement('a'); a.className = 'a-lien'; a.href = '#forfait-' + f.code; a.textContent = tx.voir;
    res.append(s, a);
  });

  // Questions : la suite de la liste.
  const pb = $('[data-plus-bouton]');
  if (pb) pb.addEventListener('click', () => { const l = $$('[data-plus]'); l.forEach(d => d.hidden = false); pb.parentNode.remove(); if (l[0]) $('summary', l[0]).focus(); });

  // Préremplissage de la demande depuis une prestation ou un forfait.
  const form = $('form[data-visite]');
  document.addEventListener('click', e => {
    if (!form) return;
    const a = e.target.closest('[data-formule],[data-pre]'); if (!a) return;
    if (a.dataset.formule) form.elements.formule.value = a.dataset.formule;
    if (a.dataset.pre) { const m = form.elements.message; if (!m.value.includes(a.dataset.pre)) m.value = (m.value ? m.value + '\n' : '') + 'Prestation : ' + a.dataset.pre + '.'; }
  });
  document.addEventListener('ets:rateau-demande', e => { const d = e.detail && e.detail.demande; if (!form || !d) return; Object.keys(d).forEach(k => { const c = form.elements[k]; if (c && typeof d[k] === 'string' && !c.value) c.value = d[k]; }); });

  // Demande de visite : contrôle, puis envoi au serveur s'il est branché, sinon démonstration.
  if (form) {
    const err = $('[data-erreur]', form), ok = $('[data-ok]'), tx = (T.visite || {}).erreurs || {};
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const d = new FormData(form), v = k => (d.get(k) || '').toString().trim();
      const faute = (m, c) => { err.textContent = m; const el = typeof c === 'string' ? form.elements[c] : c; (el.length && !el.tagName ? el[0] : el).focus(); };
      if (!d.getAll('prestation').length) return faute(tx.prestation, 'prestation');
      if (!v('nom')) return faute(tx.nom, 'nom');
      if (!v('commune')) return faute(tx.commune, 'commune');
      if (!v('tel') && !v('mail')) return faute(tx.contact, 'tel');
      if (v('mail') && !/^\S+@\S+\.\S+$/.test(v('mail'))) return faute(tx.mail, 'mail');
      // Le serveur attend une seule valeur « Jardin, Terrasse » : plusieurs champs du même nom se perdraient.
      d.set('prestation', d.getAll('prestation').join(', '));
      const PH = window.EtsPhotos, nPhotos = PH ? PH.nombre() : 0;
      const adresse = (E.serveur || {}).demande, bouton = $('button.a-bt', form);
      if (adresse) {
        bouton.disabled = true; if (PH) PH.joindre(d);
        let j = {};
        try { const r = await fetch(adresse, { method: 'POST', body: d, headers: { Accept: 'application/json' } }); j = await r.json(); } catch (x) { /* réseau coupé : message d'envoi ci-dessous */ }
        if (!j.ok) { bouton.disabled = false; err.textContent = (window.EtsErreur && EtsErreur(j.erreur)) || tx.envoi; return; }
        bouton.disabled = false; $('[data-ok-demo]').hidden = true;
      }
      const dl = $('[data-ok-recap]'); dl.innerHTML = '';
      [['Extérieurs', d.getAll('prestation').join(', ')], ['Commune', v('commune')], ['Suivi', v('rythme')], ['Formule', v('formule')], ['Surface', v('surface')], ['Date souhaitée', v('date_visite')], ['Photos', nPhotos ? String(nPhotos) : ''], ['Contact', [v('nom'), v('tel'), v('mail')].filter(Boolean).join(' · ')]]
        .forEach(([k, x]) => { if (!x) return; const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = x; dl.append(dt, dd); });
      form.hidden = true; ok.hidden = false; ok.focus();
    });
    $('[data-autre]').addEventListener('click', () => { form.reset(); if (window.EtsPhotos) EtsPhotos.vider(); form.hidden = false; ok.hidden = true; form.elements.nom.focus(); });
  }

  // Terrain vu du ciel : monté quand la section approche, rien n'est chargé avant une action du visiteur.
  const mz = $('#maison');
  if (mz) { const monter = () => { if (window.EtsMaison && !mz.dataset.ok) { mz.dataset.ok = 1; window.EtsMaison.monter('#maison', { formulaire: '#devis', communes: '#communes' }); } }; addEventListener('load', monter); if (document.readyState === 'complete') monter(); }

  // Apparitions.
  const io = 'IntersectionObserver' in window && new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('vu'); io.unobserve(x.target); } }), { threshold: .12 });
  $$('.rev,.dev').forEach(e => io ? io.observe(e) : e.classList.add('vu'));
  maj();
})();

(() => {
  const R = window.ETS || {}, C = R.contact || {}, F = R.formulaire || {}, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const val = v => String(v ?? '').trim();
  const tel = t => { t = val(t).replace(/[^\d+]/g, ''); return t.startsWith('0') && t.length === 10 ? '+33' + t.slice(1) : t; };

  // Coordonnées : un champ vide reste masqué.
  const lien = { telephone: v => 'tel:' + tel(v), whatsapp: v => 'https://wa.me/' + tel(v).replace('+', '') + '?text=' + encodeURIComponent('Bonjour, je souhaite une visite pour mon jardin, ma terrasse ou mon allée.'), email: v => 'mailto:' + v, instagram: v => 'https://www.instagram.com/' + v.replace(/^@/, '') + '/' };
  $$('[data-contact]').forEach(a => {
    const k = a.dataset.contact, v = val(C[k]);
    if (!v) return;
    a.href = lien[k](v); a.hidden = false;
    if (!a.dataset.garder) a.textContent = k === 'instagram' ? '@' + v.replace(/^@/, '') : k === 'whatsapp' ? 'WhatsApp' : v;
  });

  // Prix.
  const prix = k => { const v = val((R.prix || {})[k]); return v && (/^[\d\s.,]+$/.test(v) ? v + ' €' + (val(R.mentionPrix) && ' ' + val(R.mentionPrix)) : v); };
  $$('[data-prix]').forEach(e => { const v = prix(e.dataset.prix); if (v) e.textContent = v + (e.dataset.unite || ''); });
  // Mentions légales.
  $$('[data-societe]').forEach(e => { const v = val((R.societe || {})[e.dataset.societe]); if (v) { e.textContent = v; e.classList.remove('vide'); } });

  // Mentions : ouvrir le volet visé.
  $$('[data-ouvre]').forEach(a => a.addEventListener('click', () => { $('#' + a.dataset.ouvre).open = true; }));

  // La page de confidentialité s'arrête ici.
  if (!$('#devis')) return;

  // Barre : l'onglet de la partie affichée.
  const barre = $$('.barre a'), parties = barre.map(a => $(a.hash));
  let att = 0;
  const herbe = $('.tonte'), flot = $('.flot');
  const suivre = () => {
    att = 0;
    flot.classList.toggle('bas', scrollY > 250);
    const h = herbe.getBoundingClientRect(); if (h.top < innerHeight && h.bottom > 0) herbe.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * .95 - h.top) / (innerHeight * .75))).toFixed(4));
    const fin = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    let i = 0;
    parties.forEach((s, j) => { if (j && s.getBoundingClientRect().top <= innerHeight * .4) i = j; });
    if (fin) i = parties.length - 1;
    barre.forEach((a, j) => j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', () => { att ||= requestAnimationFrame(suivre); }, { passive: true }); addEventListener('resize', suivre); suivre();

  // Avant / après.
  $$('.volet input').forEach(r => r.addEventListener('input', () => r.closest('.volet').style.setProperty('--v', r.value + '%')));

  // Onglets des prestations.
  document.documentElement.classList.add('js');
  const on = $$('[role=tab]'), choisir = (k, focus) => on.forEach(b => { const o = b.dataset.cle === k; b.setAttribute('aria-selected', o); b.tabIndex = o ? 0 : -1; $('#' + b.getAttribute('aria-controls')).hidden = !o; if (o && focus) b.focus(); });
  $('.onglets').hidden = false; choisir('jardin');
  on.forEach((b, i) => { b.addEventListener('click', () => choisir(b.dataset.cle)); b.addEventListener('keydown', e => { const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (p) choisir(on[(i + p + on.length) % on.length].dataset.cle, true); }); });
  $$('[data-onglet]').forEach(a => a.addEventListener('click', () => choisir(a.dataset.onglet)));

  // Composition du contrat.
  const K = JSON.parse($('#formules').textContent), k = $('#contrat'), f = $('#devis');
  const etatC = () => ({ f: $('[name=cf]:checked', k).value, six: $('[name=cd]:checked', k).value === '6', m: +$('#debut').value });
  const pl = (n, a, b) => n + ' ' + (n > 1 ? b : a);
  const dessiner = () => {
    const { f: c, six, m } = etatC(), F = K.f[c], dans = i => !six || (i - m + 12) % 12 < 6;
    $('#bloc-debut').hidden = !six;
    $$('.pile-m li', k).forEach((li, i) => { li.classList.toggle('hors', !dans(i)); li.innerHTML = '<i></i>'.repeat(F.p[i]); });
    $$('.noms li', k).forEach((li, i) => li.classList.toggle('hors', !dans(i)));
    $$('.lig', k).forEach(l => { const q = F[l.dataset.l]; $$('li', l).forEach((li, i) => { li.classList.toggle('hors', !dans(i)); li.classList.toggle('oui', q.includes(i)); }); $('.nb', l).textContent = q.filter(dans).length; $('.vh', l).textContent = ' : ' + (q.filter(dans).map(i => K.m[i]).join(', ') || 'aucun sur la période'); });
    const n = F.p.reduce((a, b, i) => a + (dans(i) ? b : 0), 0), q = [[F.t, 'nettoyage de terrasse ou d’allée', 'nettoyages de terrasse ou d’allée'], [F.h, 'taille de haies', 'tailles de haies'], [F.d, 'débroussaillage léger', 'débroussaillages légers']].map(([l, a, b]) => [l.filter(dans).length, a, b]).filter(x => x[0]).map(x => pl(...x));
    $('#total').textContent = n; $('#periode').textContent = (six ? 6 : 12) + '\u00a0mois';
    const l = [pl(n, 'passage au jardin', 'passages au jardin'), ...q];
    $$('.pile-m i', k).forEach((e, i) => { e.style.animationDelay = i * 22 + 'ms'; });
    $('.bilan').textContent = (six ? (/^[ao]/.test(K.m[m]) ? 'D’' : 'De ') + K.m[m] + ' à ' + K.m[(m + 5) % 12] + '\u00a0: ' : 'Sur 12\u00a0mois\u00a0: ') + (l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l.at(-1) : l[0]) + '.';
    const pr = [['s', 'jusqu’à 300 m²'], ['m', '300 à 800 m²'], ['l', '800 à 1 500 m²']].map(([s, t]) => [prix(c + (six ? '6' : '12') + '.' + s), t]).filter(x => x[0]);
    $('.tarif', k).textContent = pr.length ? pr.map(([v, t]) => t + ' : ' + v + ' / mois').join('  ·  ') : 'Prix fixé après la visite, selon la surface.';
  };
  k.addEventListener('change', dessiner); dessiner();
  // Aide au choix : elle règle la formule et la durée, le visiteur garde la main.
  $('.conseil').addEventListener('change', () => {
    const [vie, haie, net] = ['vie', 'haie', 'net'].map(x => +$('#q-' + x).value), pts = vie + haie + net * 1.5, c = pts >= 4.5 ? 'prestige' : pts >= 2 ? 'residence' : 'essentiel', six = vie === 0;
    $(`[name=cf][value=${c}]`).checked = true; $(`[name=cd][value="${six ? 6 : 12}"]`).checked = true; dessiner();
    $('.avis').textContent = 'Essayez ' + K.f[c].n + ' sur ' + (six ? 6 : 12) + '\u00a0mois : c’est réglé juste en dessous. Un point de départ, pas un verdict. On ajuste avec vous à la visite.';
  });
  $('#prendre').addEventListener('click', () => {
    const { f: c, six, m } = etatC(), e = f.elements;
    e.formule.value = K.f[c].n; e.rythme.value = 'Contrat de ' + (six ? 6 : 12) + '\u00a0mois'; $('[data-cle=jardin][type=checkbox]').checked = true; $('[data-cle=terrasse][type=checkbox]').checked = true;
    e.debut.value = six ? K.m[m] : ''; recap();
  });
  $$('[data-formule]').forEach(a => a.addEventListener('click', () => { $(`[name=cf][value=${a.dataset.formule}]`).checked = true; $('[name=cd][value="12"]').checked = true; dessiner(); }));
  $$('[data-demande]').forEach(a => a.addEventListener('click', () => { $(`[data-cle=${a.dataset.demande}][type=checkbox]`).checked = true; recap(); }));

  // Demande de devis.
  const etat = $('#etat');
  const photos = () => [...f.elements.photos.files];
  const jour = new Date(); f.elements.date_visite.min = [jour.getFullYear(), jour.getMonth() + 1, jour.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  const lire = () => {
    const d = new FormData(f), g = k => val(d.get(k));
    return [['Lieu', g('lieu')], ['Prestations', d.getAll('prestation').join(', ')], ['Type de bien', g('bien')], ['Sol', g('sol')], ['Formule jardin', g('formule')], ['Surface', g('surface')], ['Suivi envisagé', g('rythme')], ['Début souhaité', g('debut')], ['Commune', g('commune')], ['Précisions', g('message')], ['Nom', g('nom')], ['Téléphone', g('tel')], ['E-mail', g('mail')], ['Visite souhaitée', g('date_visite').split('-').reverse().join('/')], ['Connu par', g('origine')], ['Photos', photos().map(x => x.name).join(', ')]].filter(x => x[1]);
  };
  function recap()  { selon(); const l = lire(), dl = $('.recap dl'); dl.replaceChildren(...l.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); $('#rien').hidden = l.length > 0; }
  // Une question ne s'affiche, et ne part, que si la prestation la concerne.
  const selon = () => { const p = $$('[data-cle][type=checkbox]:checked', f).map(x => x.dataset.cle); $$('[data-si]', f).forEach(b => { const vu = b.dataset.si.split(' ').some(x => p.includes(x)); b.hidden = !vu; $('select', b).disabled = !vu; }); };
  // Brouillon : gardé dans l'onglet, sans les photos ni le champ piège. Rien dans l'aperçu.
  const garderB = v => { if (R.apercu) return; try { return v === undefined ? JSON.parse(sessionStorage.getItem('ets-demande')) : v ? sessionStorage.setItem('ets-demande', JSON.stringify(v)) : sessionStorage.removeItem('ets-demande'); } catch { /* stockage refusé : la page marche sans */ } };
  const reprendre = b => (b || []).forEach(([k, v]) => { const e = f.elements[k]; if (!e) return; if (k === 'prestation') { const c = $$('[name=prestation]', f).find(x => x.value === v); if (c) c.checked = true; } else e.value = v; });
  reprendre(garderB());
  f.addEventListener('input', () => garderB([...new FormData(f)].filter(([k, v]) => typeof v === 'string' && v && k !== '_gotcha'))); f.addEventListener('input', recap); recap();
  const mode = R.apercu ? 'essai' : val(F.adresse) ? 'envoi' : val(C.email) ? 'mail' : 'copie';
  const envoyer = $('#envoyer'), dernier = { envoi: 'Envoyer ma demande', mail: 'Préparer mon e-mail', copie: 'Copier ma demande', essai: 'Essayer l’envoi' }[mode];
  // La demande se remplit en trois étapes. Sans JavaScript, tout reste visible.
  const pas = $$('.pas li'), champs = $$('fieldset', f);
  let etape = 0;
  const aller = (n, focus) => {
    etape = n;
    champs.forEach((c, i) => { c.hidden = i !== n; });
    pas.forEach((l, i) => { l.classList.toggle('fait', i < n); i === n ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current'); });
    $('#avant').hidden = !n; envoyer.textContent = n === champs.length - 1 ? dernier : 'Suivant\u00a0: ' + ['le rythme', 'vous joindre'][n]; etat.textContent = '';
    if (focus) { champs[n].focus({ preventScroll: true }); if (f.getBoundingClientRect().top < 0) f.scrollIntoView(); }
  };
  $('.pas').hidden = false; aller(0);
  $('#avant').addEventListener('click', () => aller(etape - 1, true));
  $('#encore').addEventListener('click', () => { f.classList.remove('fini'); $('#encore').hidden = true; aller(0, true); });
  // Redessiner la photo la réduit et retire ses données cachées, dont la position GPS.
  const reduire = async x => {
    const u = URL.createObjectURL(x), i = new Image();
    try {
      i.src = u; await i.decode();
      const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
      const r = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .8));
      if (!r) throw 0;
      return r;
    } finally { URL.revokeObjectURL(u); }
  };
  // Les photos partent avec le formulaire, si le service d'envoi les accepte.
  const avecPhotos = mode === 'essai' || (mode === 'envoi' && /^oui$/i.test(val(F.photos)));
  $('#bloc-photos').hidden = !avecPhotos; $('#photos-mail').hidden = mode !== 'mail';
  const erreur = (id, t) => { const e = $('#e-' + id); e.textContent = t; e.hidden = !t; const c = f.elements[id]; if (c?.setAttribute) t ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid'); };
  // Le message dit ce qui cloche, pas seulement que ça cloche.
  const fauteMail = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(v) ? '' : /\s/.test(v) ? 'Il y a une espace dans cette adresse e-mail.' : !v.includes('@') ? 'Il manque le @ dans cette adresse e-mail.' : /@.+@/.test(v) ? 'Il y a deux @ dans cette adresse e-mail.' : 'Il manque la fin de cette adresse e-mail, comme .fr ou .com.';
  const fauteTel = v => { const n = v.replace(/\D/g, '').length; return !v ? '' : /[a-z@]/i.test(v) ? 'Ce champ attend un numéro de téléphone.' : n < 8 ? 'Il manque des chiffres à ce numéro.' : n > 15 ? 'Il y a trop de chiffres dans ce numéro.' : ''; };
  const controle = { mail: fauteMail, tel: fauteTel };
  Object.entries(controle).forEach(([k, t]) => { const e = f.elements[k]; e.addEventListener('blur', () => erreur(k, t(val(e.value)))); });
  // Une erreur corrigée s'efface tout de suite.
  f.addEventListener('input', ({ target: { name, value } }) => { const e = name && $('#e-' + name); if (e && !e.hidden && !(controle[name] ? controle[name](val(value)) : name === 'photos' || !val(value))) erreur(name, ''); if ((name === 'tel' || name === 'mail') && val(value)) erreur('joindre', ''); });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const d = new FormData(f), fautes = [];
    const test = (n, id, ko, t, cible) => { if (n !== etape) return; erreur(id, ko ? t : ''); if (ko) fautes.push(cible); };
    test(0, 'prestation', !d.getAll('prestation').length, 'Choisissez au moins une prestation. Promis, aucune ne mord.', $('input[name=prestation]', f));
    test(1, 'photos', photos().length > 5 || photos().some(x => !x.type.startsWith('image/')), 'Choisissez des images, 5 au plus. On veut voir le jardin, pas tout l’album.', f.elements.photos);
    test(2, 'nom', !val(d.get('nom')), 'Indiquez votre nom. « Portail bleu », ça marche moins bien au téléphone.', f.elements.nom);
    test(2, 'commune', !val(d.get('commune')), 'Indiquez la commune du terrain. La plaine est longue.', f.elements.commune);
    test(2, 'joindre', !val(d.get('tel')) && !val(d.get('mail')), 'Laissez un téléphone ou un e-mail. Le pigeon voyageur est en congé.', f.elements.tel);
    for (const k of ['tel', 'mail']) { const t = controle[k](val(d.get(k))); test(2, k, t, t, f.elements[k]); }
    if (fautes.length) { etat.textContent = ''; fautes[0].focus(); return; }
    if (etape < champs.length - 1) { aller(etape + 1, true); return; }
    const txt = 'Demande de visite et de devis (sans réservation)\n\n' + lire().map(([a, b]) => a + ' : ' + b).join('\n');
    if (mode === 'essai') {
      etat.textContent = 'Site en préparation : rien n’est parti et rien n’est gardé. Une fois le site ouvert, la confirmation s’affichera ici.';
    } else if (mode === 'envoi') {
      if (val(d.get('_gotcha'))) return;
      d.set('_subject', 'Demande de visite, ' + val(d.get('commune')));
      if (val(d.get('mail'))) d.set('_replyto', val(d.get('mail')));
      const b = envoyer; b.disabled = true; f.classList.add('part'); etat.textContent = 'Envoi en cours… On s’essuie les bottes.';
      d.set('prestation', d.getAll('prestation').join(', '));
      d.delete('photos');
      try { for (const [i, x] of photos().entries()) d.append('photos[]', await reduire(x), 'photo-' + (i + 1) + '.jpg'); }
      catch { erreur('photos', 'Une photo n’a pas pu être lue. Choisissez une image JPEG ou PNG.'); b.disabled = false; f.classList.remove('part'); aller(1); f.elements.photos.focus(); return; }
      try {
        const r = await fetch(val(F.adresse), { method: 'POST', headers: { Accept: 'application/json' }, body: d });
        if (!r.ok) throw r.status;
        const suite = await r.json().catch(() => ({}));
        f.reset(); garderB(null); f.elements.debut.value = ''; recap(); aller(0); f.classList.add('fini'); $('#encore').hidden = false;
        etat.textContent = 'Votre demande est bien envoyée. Les mauvaises herbes ne se doutent de rien. Ce n’est pas encore une réservation : nous vous rappelons pour convenir d’une date.' + (suite.confirmation ? ' Un e-mail de confirmation vient de partir.' : ''); f.scrollIntoView();
      } catch (x) { etat.textContent = x === 429 ? 'Plusieurs demandes sont déjà parties d’ici. Réessayez un peu plus tard : votre saisie est conservée.' : 'L’envoi n’a pas abouti. Vérifiez votre connexion et réessayez : votre saisie est conservée.'; }
      b.disabled = false; f.classList.remove('part');
    } else if (mode === 'mail') {
      location.href = 'mailto:' + val(C.email) + '?subject=' + encodeURIComponent('Demande de visite') + '&body=' + encodeURIComponent(txt.replace(/\n/g, '\r\n'));
      etat.textContent = 'Votre messagerie s’ouvre avec la demande déjà rédigée. Il reste à l’envoyer. Nous vous rappelons ensuite pour convenir d’une date.';
    } else {
      try { await navigator.clipboard.writeText(txt); }
      catch { const t = document.createElement('textarea'); t.value = txt; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
      etat.textContent = 'Votre demande est copiée. Collez-la dans un message pour nous l’envoyer.';
    }
  });

  // « On passe chez vous ? » : réponse immédiate, puis commune reportée dans la demande.
  const ici = $('.ici-aussi'), lieux = $$('#communes option').map(o => o.value), nu = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim();
  ici.hidden = false;
  ici.addEventListener('submit', e => {
    e.preventDefault();
    const v = val($('input', ici).value), l = nu(v).length > 2 && lieux.find(x => nu(x).includes(nu(v))), r = $('p', ici);
    $('a', ici).hidden = !v;
    r.textContent = !v ? 'Écrivez le nom de votre commune.' : l ? l + ', on connaît. Même les ronds-points.' : v + ' n’est pas dans notre tournée habituelle. Demandez quand même : on regarde la carte et on vous répond.';
    if (v) { f.elements.commune.value = l || v; recap(); }
  });

  // Mouvements : rien si le visiteur a demandé à les réduire.
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!calme && 'IntersectionObserver' in window) {
    const quoi = $$('.tetiere,.titre2,.tete-p,.panneau .defile>li,.regl,.suivi,.trois>li,.manege .defile>li,.etapes>li,.devis>*,.rangs,#secteur>*,.faq');
    const vu = new IntersectionObserver(l => l.filter(x => x.isIntersecting).forEach((x, i) => { vu.unobserve(x.target); x.target.style.transitionDelay = Math.min(i, 5) * 70 + 'ms'; x.target.classList.add('vu'); setTimeout(() => { x.target.classList.remove('cache', 'vu'); x.target.style.transitionDelay = ''; }, 1100); }), { rootMargin: '0px 0px -6% 0px' });
    quoi.forEach(e => { if (e.getBoundingClientRect().top > innerHeight) { e.classList.add('cache'); vu.observe(e); } });
    // Le comparateur montre son geste une fois, puis laisse la main.
    const demo = new IntersectionObserver(l => l.forEach(x => {
      if (!x.isIntersecting) return;
      demo.unobserve(x.target);
      const v = x.target, r = $('input', v), t0 = performance.now(); let stop = false;
      r.addEventListener('pointerdown', () => { stop = true; }, { once: true }); r.addEventListener('keydown', () => { stop = true; }, { once: true });
      const pasA = t => { const k = Math.min(1, (t - t0) / 2600); if (stop) return; r.value = 50 + 34 * Math.sin(k * Math.PI * 2) * (1 - k * .3); v.style.setProperty('--v', r.value + '%'); if (k < 1) requestAnimationFrame(pasA); };
      requestAnimationFrame(pasA);
    }), { threshold: .6 });
    $$('.volet').forEach(v => demo.observe(v));
    // Léger relief de la scène sous la souris.
    if (matchMedia('(hover:hover)').matches) { const v = $('.vue'); $('.hero').addEventListener('pointermove', e => { v.style.setProperty('--x', ((e.clientX / innerWidth - .5) * -16).toFixed(1) + 'px'); v.style.setProperty('--y', ((e.clientY / innerHeight - .5) * -10).toFixed(1) + 'px'); }); }
  }

  // Carrousel de l'année : il s'ouvre sur la saison en cours.
  const man = $('.manege'), rail = $('.defile', man), cartes = $$('li', rail).filter(l => l.dataset.mois), fl = $$('.fleches button', man);
  const enCours = cartes.find(l => l.dataset.mois.split(',').includes(String(jour.getMonth())));
  const mot = document.createElement('span'); mot.className = 'tag ici'; mot.textContent = 'En ce moment'; enCours.append(mot);
  const etatF = () => { fl[0].disabled = rail.scrollLeft < 8; fl[1].disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8; };
  $('.fleches', man).hidden = false;
  fl.forEach((b, i) => b.addEventListener('click', () => rail.scrollBy({ left: (i ? 1 : -1) * (cartes[1].offsetLeft - cartes[0].offsetLeft), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })));
  rail.addEventListener('scroll', etatF, { passive: true }); rail.scrollLeft = enCours.offsetLeft - cartes[0].offsetLeft; etatF();

  // Habits de saison. « saison » dans reglages.js : auto, aucune, ou le nom d'un thème. Essai : ?saison=noel
  const SA = JSON.parse($('#saisons').textContent), ann = $('.annonce'), racine = document.documentElement;
  const parDate = () => { const n = (jour.getMonth() + 1) * 100 + jour.getDate(); return Object.keys(SA).find(k => n >= SA[k].de[0] * 100 + SA[k].de[1] && n <= SA[k].a[0] * 100 + SA[k].a[1]); };
  const garde = (v) => { try { return v ? localStorage.setItem('ets-saison', v) : localStorage.getItem('ets-saison'); } catch { return null; } };
  let theme, minuterie, essaiS = false;
  const cle = () => theme + jour.getFullYear();
  // Le mot de saison se tait pendant une demande, quand l'aide est ouverte et une fois fermé.
  const montrer = () => { if (!theme || !ann.hidden || (!essaiS && garde() === cle())) return; const r = $('#visite').getBoundingClientRect(); if ($('.robot').open || (r.top < innerHeight && r.bottom > 0)) return; ann.hidden = false; };
  const habiller = (k, essai) => {
    clearTimeout(minuterie); ann.hidden = true; essaiS = !!essai;
    theme = k === 'auto' || !k ? parDate() : SA[k] ? k : undefined;
    theme ? racine.dataset.saison = theme : delete racine.dataset.saison;
    const c = $('.chute'); c.replaceChildren();
    if (!theme) return;
    const x = SA[theme]; racine.style.setProperty('--saison', x.c);
    if (theme !== 'ete') for (let i = 0; i < 18; i++) { const e = document.createElement('i'); e.style.cssText = `left:${(i * 61.8) % 100}%;animation-duration:${9 + i * 7 % 8}s;animation-delay:-${i * 5 % 17}s;scale:${.6 + i * 3 % 5 / 6}`; c.append(e); }
    $('.pastille', ann).innerHTML = x.d; $('b', ann).textContent = x.t.replace(/ ([?!:;])/g, '\u00a0$1'); $('p', ann).textContent = x.p.replace(/ ([?!:;])/g, '\u00a0$1');
    const a = $('a', ann); a.href = x.l[0]; a.textContent = x.l[1];
    // Il attend que l'accueil soit passé, pour ne jamais couvrir les premiers boutons.
    if (essai) minuterie = setTimeout(montrer, 600);
  };
  const taire = () => { clearTimeout(minuterie); ann.hidden = true; if (essaiS) theme = undefined; else garde(cle()); };
  $('.rond', ann).addEventListener('click', taire); $('a', ann).addEventListener('click', taire);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !ann.hidden && !$('.robot').open) taire(); });
  addEventListener('scroll', () => { if (scrollY > innerHeight * .9 && ann.hidden) { clearTimeout(minuterie); minuterie = setTimeout(montrer, 900); } }, { passive: true });
  const demande = new URLSearchParams(location.search).get('saison');
  habiller(demande || val(R.saison) || 'auto', demande);
  // Dans l'aperçu seulement : le bouton WhatsApp se voit avant d'avoir un numéro.
  const wa = $('.wa'), mw = $('.essai-mot');
  if (mw && wa.hidden) { wa.hidden = false; wa.addEventListener('click', e => { e.preventDefault(); mw.hidden = false; setTimeout(() => { mw.hidden = true; }, 4000); }); }

  // Aide automatique : tout se passe dans la page, rien n'est envoyé.
  const dlg = $('.robot'), fil = $('.fil'), dire = $('#dire'), ouvre = $('.aide-b');
  if (!dlg.showModal) return;
  const AIDE = JSON.parse($('#reponses').textContent).map(([q, m, r]) => [q, new RegExp('\\b(' + m + ')'), r]);
  const simple = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
  const bulle = (t, qui) => { const p = document.createElement('p'); p.className = qui; p.textContent = t.replace(/ ([?!:;])/g, '\u00a0$1'); fil.append(p); return p; };
  const repondre = q => {
    bulle(q, 'moi');
    // La réponse qui a le plus de mots en commun avec la question l'emporte.
    const t = simple(q), note = a => (a[0] === q ? 99 : (t.match(new RegExp(a[1].source, 'g')) || []).length), r = AIDE.reduce((x, y) => note(y) > note(x) ? y : x);
    const att = bulle('', 'lui ecrit'); fil.scrollTop = fil.scrollHeight;
    setTimeout(() => { att.remove(); dit(q, r, note(r)); }, calme ? 0 : 650);
  };
  const dit = (q, r, sait) => {
    const der = sait ? bulle(r[2], 'lui') : bulle('Là, je sèche. Votre question mérite une vraie personne : je peux la glisser dans votre demande.', 'lui');
    if (!sait) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Ajouter à ma demande'; der.append(b);
      b.addEventListener('click', () => { const m = f.elements.message; m.value = (val(m.value) + '\n' + q).trim(); recap(); dlg.close(); $('#visite').scrollIntoView(); });
    }
    fil.scrollTop = fil.scrollHeight;
  };
  ouvre.hidden = false; ouvre.addEventListener('click', () => dlg.showModal());
  $$('.puces button').forEach(b => b.addEventListener('click', () => repondre(b.textContent.replace(/\u00a0/g, ' '))));
  $('.dire').addEventListener('submit', e => { e.preventDefault(); const q = val(dire.value); if (!q) return; dire.value = '';
    // Dans l'aperçu seulement : « saison noël » change l'habit, sans bouton visible.
    const s = R.apercu && simple(q).match(/^saison (.+)/), k = s && ['auto', 'aucune', ...Object.keys(SA)].find(x => x === s[1].replace(/ /g, ''));
    if (k) { dlg.close(); scrollTo(0, 0); habiller(k, true); } else repondre(q); });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-ferme]')) dlg.close(); });
})();

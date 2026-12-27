/* Mode télé : l'iPhone recopie son écran sur la télé (Centre de contrôle, puis Recopie de l'écran) et l'app montre quatre vues en grand,
   qui défilent seules. Les données viennent de l'espace collaborateur, avec les mêmes droits que sur le téléphone. Rien n'est écrit ni envoyé. */
window.ETSTele = (() => {
  'use strict';
  const DUREE = 20000, CALME = 8000;
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const heure = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  let vue = 'jour', pause = false, discret = false, calme = false, actif = false, donnees = null, outils = null, racine = null;
  let suite = 0, minuteur = 0, horloge = 0, voile = 0, verrou = null, jourAffiche = '';
  try { discret = localStorage.getItem('etsapp-tele-discret') === '1'; } catch (e) {}

  /* « Discret » : quand d'autres regardent la télé, noms réduits aux initiales, montants et messages masqués. */
  const nom = t => discret ? String(t || '').split(/[\s-]+/).filter(Boolean).slice(0, 3).map(m => m[0].toUpperCase() + '.').join(' ') : t;
  const montant = t => discret ? '••• €' : t;

  const vuesDispo = () => [['jour', 'Aujourd’hui', true], ['semaine', 'La semaine', donnees.passages], ['traiter', 'À traiter', donnees.demandes || donnees.alertes], ['devis', 'Devis', donnees.devis]].filter(v => v[2]);
  const liste = (l, rendu, max) => l.slice(0, max).map(rendu).join('') + (l.length > max ? `<p class="tele-plus">et ${l.length - max} de plus</p>` : '');
  const rien = t => `<p class="tele-rien">${h(t)}</p>`;
  const pluriel = (n, un, plusieurs) => n > 1 ? plusieurs : un;

  const passage = p => `<div class="tele-l${p.type}"><b class="tele-h">${h(p.heure)}</b><span class="tele-m"><b>${h(nom(p.client))}</b><span>${h(p.titre)} · ${h(p.qui)}</span></span>${p.etat ? `<span class="p ${p.etat === 'Terminé' ? 'ok' : 'att'}">${h(p.etat)}</span>` : ''}</div>`;

  function jour() {
    const auj = iso(new Date()), du = (donnees.passages || []).filter(p => p.date === auj);
    const chiffres = [
      donnees.passages && [du.length, pluriel(du.length, 'passage', 'passages')],
      donnees.demandes && [donnees.demandes.length, pluriel(donnees.demandes.length, 'demande', 'demandes')],
      donnees.devis && [donnees.devis.length, 'devis en attente']
    ].filter(Boolean);
    return `<section class="g tele-cadran"><div class="tele-grande-heure" data-heure>${heure()}</div><div class="tele-date">${h(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
      <div class="tele-chiffres">${chiffres.map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('')}</div></section>
      <section class="g"><h2>Aujourd’hui</h2>${!donnees.passages ? rien('Ce compte n’affiche pas le planning.') : du.length ? liste(du, passage, 5) : rien('Aucun passage aujourd’hui.')}</section>`;
  }

  function semaine() {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i);
      const l = donnees.passages.filter(p => p.date === iso(d));
      return `<section class="g tele-jour${i ? '' : ' on'}"><h3><span>${h(d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''))}</span><b>${d.getDate()}</b></h3>${l.length ? liste(l, p => `<div class="tele-c${p.type}"><b>${h(p.heure)}</b><span>${h(nom(p.client))}</span></div>`, 3) : rien('Aucun')}</section>`;
    }).join('');
  }

  function traiter() {
    const dem = donnees.demandes, al = donnees.alertes, regles = {};
    (al || []).forEach(a => (regles[a.regle] ||= []).push(a.texte));
    return (dem ? `<section class="g"><h2>Demandes des clients</h2>${dem.length ? liste(dem, d => `<div class="tele-l"><span class="tele-m"><b>${h(nom(d.qui))} · ${h(d.sujet)}</b><span>${discret ? 'Message masqué' : h(d.message)}</span></span><span class="p att">${h(d.etat)}</span></div>`, 4) : rien('Aucune demande en attente.')}</section>` : '') +
      (al ? `<section class="g"><h2>Alertes</h2>${al.length ? liste(Object.entries(regles), ([r, t]) => `<div class="tele-l"><span class="tele-m"><b>${h(r)}</b>${discret ? '' : `<span>${h(t[0])}</span>`}</span><span class="p al">${t.length}</span></div>`, 4) : rien('Tout est à jour.')}</section>` : '');
  }

  function devis() {
    const l = donnees.devis, total = l.reduce((s, d) => s + d.brut, 0);
    return `<section class="g tele-cadran"><div class="tele-date">En attente de réponse, TTC</div><div class="tele-total">${h(montant(donnees.euros(total)))}</div><div class="tele-chiffres"><div><b>${l.length}</b><span>${pluriel(l.length, 'devis envoyé', 'devis envoyés')}</span></div></div></section>
      <section class="g"><h2>Devis envoyés</h2>${l.length ? liste(l, d => `<div class="tele-l"><span class="tele-m"><b>${h(nom(d.client))}</b><span>${h(d.objet)}${d.envoye ? ' · envoyé ' + h(d.envoye) : ''}</span></span><b class="tele-f">${h(montant(d.montant))}</b></div>`, 5) : rien('Aucun devis en attente.')}</section>`;
  }

  function html(d, o) {
    donnees = d; outils = o;
    const vues = vuesDispo();
    if (!vues.some(v => v[0] === vue)) vue = 'jour';
    if (suite <= Date.now()) suite = Date.now() + DUREE;
    const ecoule = ((DUREE - (suite - Date.now())) / 1000).toFixed(1);
    return `<div class="tele${calme ? ' calme' : ''}">
      <header class="tele-tete"><img src="logo-blanc.png" alt="ETS"><span>Bonjour ${h(d.prenom)}</span>${o.demo ? '<em>Démonstration, données fictives</em>' : ''}${d.horsLigne ? '<em>Hors ligne</em>' : ''}${vue === 'jour' ? '' : `<time data-heure>${heure()}</time>`}</header>
      <div class="tele-scene vue-${vue}">${{ jour, semaine, traiter, devis }[vue]()}</div>
      <footer class="tele-pied">${vues.map(v => `<button data-a="tele" data-v="vue:${v[0]}"${v[0] === vue ? ' class="on" aria-current="page"' : ''}>${v[1]}${v[0] === vue && !pause ? `<i style="animation-duration:${DUREE / 1000}s;animation-delay:-${ecoule}s"></i>` : ''}</button>`).join('')}<span class="tele-vide"></span><button data-a="tele" data-v="pause" aria-pressed="${pause}">${pause ? 'Reprendre' : 'Pause'}</button><button data-a="tele" data-v="discret" aria-pressed="${discret}">Discret</button><button data-a="tele" data-v="quitter">Quitter</button></footer>
    </div>
    <div class="tele-portrait"><div class="g"><h2>Mode télé</h2><p>Tourne ton iPhone à l’horizontale. Si rien ne bouge, désactive le verrouillage de la rotation.</p><p>Puis ouvre le Centre de contrôle, touche « Recopie de l’écran » et choisis ta télé.</p><button class="cta clair" data-a="tele" data-v="quitter">Revenir à l’app</button></div></div>`;
  }

  /* Les commandes s'effacent après quelques secondes ; un toucher les rappelle, un second passe à la vue suivante. */
  function calmer() {
    calme = false; racine?.querySelector('.tele')?.classList.remove('calme');
    clearTimeout(voile); voile = setTimeout(() => { calme = true; racine?.querySelector('.tele')?.classList.add('calme'); }, CALME);
  }
  function programmer() {
    clearTimeout(minuteur);
    if (actif && !pause) minuteur = setTimeout(() => avancer(1), Math.max(500, suite - Date.now()));
  }
  function avancer(sens) {
    const v = vuesDispo().map(x => x[0]);
    vue = v[(v.indexOf(vue) + sens + v.length) % v.length];
    suite = Date.now() + DUREE; outils.rendre();
  }
  /* L'iPhone ne doit pas se verrouiller pendant qu'il alimente la télé (iOS 18.4 ou plus sur l'écran d'accueil). */
  async function veiller() {
    try {
      const v = await navigator.wakeLock?.request('screen');
      if (!v) return;
      if (!actif) return void v.release();
      verrou = v; v.addEventListener('release', () => { if (verrou === v) verrou = null; });
    } catch (e) { /* refusé : l'écran suivra le verrouillage automatique du téléphone */ }
  }

  function apres(el) {
    const premier = !actif;
    racine = el; actif = true; jourAffiche = iso(new Date());
    document.documentElement.classList.add('tele-active');
    const scene = el.querySelector('.tele');
    scene.addEventListener('click', e => { if (e.target.closest('button') || calme) return calmer(); avancer(1); });
    if (premier) calmer();
    programmer();
    clearInterval(horloge);
    horloge = setInterval(() => {
      if (iso(new Date()) !== jourAffiche) return outils.rendre();
      racine.querySelectorAll('[data-heure]').forEach(x => { x.textContent = heure(); });
    }, 5000);
    if (!verrou) veiller();
  }
  function arreter() {
    if (!actif) return;
    actif = false; calme = false; pause = false; vue = 'jour'; suite = 0;
    clearTimeout(minuteur); clearTimeout(voile); clearInterval(horloge);
    document.documentElement.classList.remove('tele-active');
    verrou?.release().catch(() => {}); verrou = null;
  }
  function clic(v) {
    if (v === 'quitter') return outils.quitter();
    if (v === 'pause') pause = !pause;
    else if (v === 'discret') { discret = !discret; try { localStorage.setItem('etsapp-tele-discret', discret ? '1' : '0'); } catch (e) {} }
    else if (v.startsWith('vue:')) vue = v.slice(4);
    else return;
    suite = Date.now() + DUREE; outils.rendre();
  }

  document.addEventListener('visibilitychange', () => { if (actif && !verrou && document.visibilityState === 'visible') veiller(); });
  /* Avec un clavier, ou pour les essais sur ordinateur. */
  document.addEventListener('keydown', e => {
    if (!actif) return;
    if (e.key === 'ArrowRight') avancer(1);
    else if (e.key === 'ArrowLeft') avancer(-1);
    else if (e.key === 'Escape') outils.quitter();
  });

  return { html, apres, arreter, clic };
})();

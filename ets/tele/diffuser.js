/* Récepteur du mode télé, pour le navigateur de la télé seule : aucun compte, aucune écriture. Une première fois, ouvrir cette
   page et entrer le code à 6 chiffres que l'iPhone affiche ; ensuite, la laisser ouverte (un signet suffit). L'iPhone envoie
   l'état (données, vue, pause, discret) par un canal Supabase Realtime nommé par ce code ; voir tele/tele.js pour l'envoi. */
(() => {
  'use strict';
  const $ = document.getElementById('app');
  let saisie = '', relie = false, canal = null, client = null, derniereEtat = null;
  const o = { demo: false, rendre: rendreLocal, quitter: deconnecter };

  function sb() {
    if (!client) { try { client = window.supabase?.createClient(window.ETS_REGLAGES.url, window.ETS_REGLAGES.cle, { auth: { persistSession: false } }) || null; } catch (e) { client = null; } }
    return client;
  }

  function rendrePave(message) {
    $.className = 'tele-accueil';
    const cases = Array.from({ length: 6 }, (_, i) => `<span>${saisie[i] ? '•' : ''}</span>`).join('');
    const touches = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
    $.innerHTML = `<div class="g">
      <h2>Mode télé</h2>
      <p class="mute s">Ouvre « Mode télé » sur l’iPhone, touche « Diffuser » et entre ici le code affiché.</p>
      <div class="tele-case">${cases}</div>
      <div class="tele-cadenas">${touches.map(t => t === '' ? '<span></span>' : `<button type="button" data-k="${t}">${t}</button>`).join('')}</div>
      ${message ? `<p class="s mute">${message}</p>` : ''}
    </div>`;
  }
  function ajouter(chiffre) {
    if (relie || saisie.length >= 6) return;
    saisie += chiffre; rendrePave();
    if (saisie.length === 6) connecter(saisie);
  }
  function effacer() { if (relie) return; saisie = saisie.slice(0, -1); rendrePave(); }

  function connecter(code) {
    rendrePave('Connexion…');
    const c = sb();
    if (!c) return rendrePave('Cette page ne peut pas joindre le service ETS pour le moment. Vérifie le réseau de la télé et réessaie.');
    try { canal?.unsubscribe(); } catch (e) {}
    canal = c.channel('tele-' + code, { config: { broadcast: { self: false } } });
    canal.on('broadcast', { event: 'etat' }, ({ payload }) => { derniereEtat = payload; afficher(); });
    canal.on('broadcast', { event: 'au-revoir' }, () => deconnecter('Diffusion arrêtée depuis l’iPhone.'));
    canal.subscribe(statut => {
      if (statut === 'SUBSCRIBED') { relie = true; canal.send({ type: 'broadcast', event: 'bonjour', payload: {} }).catch(() => {}); rendrePave('Relié. En attente du premier écran…'); }
      else if (statut === 'CHANNEL_ERROR' || statut === 'TIMED_OUT') { relie = false; saisie = ''; rendrePave('La connexion a échoué. Vérifie le code et réessaie.'); }
    });
  }
  /* Nouvel état reçu de l'iPhone : il fait autorité (vue, pause, discret compris). */
  function afficher() {
    o.demo = !!derniereEtat.demo;
    $.className = ''; $.innerHTML = window.ETSTele.recevoir(derniereEtat, o);
    window.ETSTele.apres($);
  }
  /* Nouveau rendu demandé localement (clic sur la télé elle-même) : mêmes données, mais sans écraser ce que le clic vient de changer. */
  function rendreLocal() {
    if (!derniereEtat) return;
    $.innerHTML = window.ETSTele.html(derniereEtat.donnees, o);
    window.ETSTele.apres($);
  }
  function deconnecter(message) {
    try { canal?.unsubscribe(); } catch (e) {}
    canal = null; relie = false; saisie = ''; derniereEtat = null;
    window.ETSTele.arreter();
    rendrePave(message);
  }

  document.documentElement.classList.add('tele-recepteur');
  $.addEventListener('click', e => {
    const k = e.target.closest('[data-k]');
    if (k) return k.dataset.k === '⌫' ? effacer() : ajouter(k.dataset.k);
    const b = e.target.closest('[data-a]'); if (!b) return;
    const { a, v } = b.dataset;
    if (a === 'tele') window.ETSTele.clic(v);
  });
  document.addEventListener('keydown', e => {
    if (relie) return;
    if (/^[0-9]$/.test(e.key)) ajouter(e.key); else if (e.key === 'Backspace') effacer();
  });
  rendrePave();
})();

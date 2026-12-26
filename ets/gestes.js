/* Gestes : appui façon lampe torche (pression forte ou appui long), retour par le bord gauche. */
(() => {
  'use strict';
  const DUREE = 500;   // appui long, en millisecondes
  const FORCE = 0.6;   // pression forte, sur les iPhone qui la mesurent (3D Touch)

  /* o.fort : déclenché par la pression ou l'appui long ; o.relache : à faire une fois le doigt levé ; o.touche : simple toucher. */
  function appui(el, o) {
    let minuteur, depart, parti = false, fini = false, mini = 1;
    el.classList.add('appui');
    const relacher = () => { clearTimeout(minuteur); depart = null; el.classList.remove('presse', 'force'); el.style.removeProperty('--enfonce'); };
    function declencher() {
      if (parti || !depart) return;
      parti = true; clearTimeout(minuteur);
      el.classList.remove('presse', 'force', 'parti'); void el.offsetWidth; el.classList.add('parti');
      el.style.removeProperty('--enfonce');
      if (navigator.vibrate) navigator.vibrate(14);   // Android ; l'iPhone ne laisse pas une page web vibrer
      if (o.fort) o.fort();
    }
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      parti = false; fini = false; mini = 1; depart = { x: e.clientX, y: e.clientY };
      el.classList.remove('parti'); el.classList.add('presse');
      minuteur = setTimeout(declencher, DUREE);
    });
    /* La force ne compte que si elle varie : certains téléphones annoncent toujours 1. */
    const force = e => {
      const f = e.touches ? e.touches[0]?.force : e.webkitForce;
      if (!depart || parti || !(f > 0)) return;
      mini = Math.min(mini, f);
      if (mini < 0.45) {
        el.classList.add('force'); el.style.setProperty('--enfonce', Math.min(f / FORCE, 1).toFixed(2));
        if (f >= FORCE) declencher();
      }
    };
    el.addEventListener('touchstart', force, { passive: true });
    el.addEventListener('touchmove', force, { passive: true });
    el.addEventListener('touchforcechange', force, { passive: true });
    el.addEventListener('pointermove', e => { if (depart && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 16) relacher(); });
    el.addEventListener('pointerup', () => {
      if (!depart) return;
      const simple = !parti; relacher(); fini = true;
      // Après le clic que le téléphone envoie au relâchement, pour qu'il ne referme rien.
      setTimeout(() => { if (simple) { el.classList.remove('rebond'); void el.offsetWidth; el.classList.add('rebond'); if (o.touche) o.touche(); } else if (o.relache) o.relache(); }, 60);
    });
    el.addEventListener('pointercancel', relacher);
    el.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') relacher(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    // Clavier et lecteurs d'écran : pas d'appui long, l'action part directement.
    el.addEventListener('click', e => { e.stopPropagation(); if (e.detail === 0 && !fini) { if (o.fort) o.fort(); if (o.relache) o.relache(); } fini = false; });
  }

  /* Retour sans bouton : glisser depuis le bord gauche. peut() dit s'il y a un écran d'avant. */
  function bord(peut, retour, quoi) {
    let g = null, dernier = 0;
    addEventListener('popstate', () => { dernier = Date.now(); });
    const lacher = () => { const m = quoi(); if (m) { m.style.transition = 'transform .25s'; m.style.transform = ''; } g = null; };
    document.addEventListener('touchstart', e => { const c = e.touches[0]; g = e.touches.length === 1 && c.clientX <= 28 && peut() ? { x: c.clientX, y: c.clientY, d: 0 } : null; }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (!g) return;
      const c = e.touches[0], dx = c.clientX - g.x, dy = Math.abs(c.clientY - g.y);
      if (dy > 40 && dy > dx) return lacher();
      g.d = dx; const m = quoi(); if (m && dx > 0) { m.style.transition = 'none'; m.style.transform = `translateX(${Math.min(dx, 160)}px)`; }
    }, { passive: true });
    document.addEventListener('touchend', () => {
      if (!g) return;
      const assez = g.d > 70, depuis = Date.now(); lacher();
      // Si le téléphone a déjà fait le retour lui-même, on ne revient pas deux fois.
      if (assez) setTimeout(() => { if (dernier < depuis - 300) retour(); }, 250);
    });
    document.addEventListener('touchcancel', lacher);
  }

  window.ETSGestes = { appui, bord };
})();

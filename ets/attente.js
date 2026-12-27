/* Ce que le téléphone garde tant que le serveur ne l'a pas reçu, rangé par compte.
   Textes et cases dans localStorage, photos dans IndexedDB. Rien n'est effacé sans demande explicite. */
window.ETSAttente = (() => {
  'use strict';
  const CLE = 'etsapp-attente', COPIE = 'etsapp-copie';
  const cle = u => CLE + '-' + u;
  const lu = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };

  function ecrire(k, v) {
    const texte = JSON.stringify(v);
    try { localStorage.setItem(k, texte); return true; } catch (e) {}
    // Téléphone plein : une saisie compte plus que la copie de lecture, qui se retélécharge.
    try { localStorage.removeItem(COPIE); localStorage.setItem(k, texte); return true; } catch (e) { return false; }
  }
  /* Anciennes versions : une seule file pour tout le téléphone. Elle rejoint celle de son compte. */
  function reprendre() {
    ['etsc-attente', CLE].forEach(k => {
      const a = lu(k);
      if (a?.u && a.p) { if (!ecrire(cle(a.u), Object.assign({}, a.p, lu(cle(a.u))))) return; }
      try { localStorage.removeItem(k); } catch (e) {}
    });
  }

  let base = null;
  const ouvrir = () => base = base || new Promise((ok, non) => {
    const r = indexedDB.open('etsapp', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); base = null; }; ok(r.result); };
    r.onerror = () => { base = null; non(r.error); };
  });
  async function magasin(mode, action) {
    const b = await ouvrir();
    return new Promise((ok, non) => {
      const t = b.transaction('photos', mode), r = action(t.objectStore('photos'));
      t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error);
    });
  }

  return {
    reprendre,
    saisies: u => lu(cle(u)) || {},
    /* Un passage à la fois : deux fenêtres ouvertes ne s'effacent pas l'une l'autre. Sans saisie, le passage quitte la file. */
    noter(u, passage, saisie) {
      const p = lu(cle(u)) || {};
      if (saisie) p[passage] = saisie; else delete p[passage];
      if (Object.keys(p).length) return ecrire(cle(u), p);
      try { localStorage.removeItem(cle(u)); } catch (e) {}
      return true;
    },
    photos: async u => ((await magasin('readonly', m => m.getAll())) || []).filter(f => f.u === u).sort((a, b) => a.at - b.at),
    garderPhoto: f => magasin('readwrite', m => m.put(f)),
    retirerPhoto: id => magasin('readwrite', m => m.delete(id)),
    async effacer(u) {
      try { localStorage.removeItem(cle(u)); } catch (e) {}
      for (const f of await this.photos(u)) await this.retirerPhoto(f.id);
    }
  };
})();

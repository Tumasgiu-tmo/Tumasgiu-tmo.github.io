/* Outil « Votre terrain, vu du ciel » pour ETS Entretien. Demande Leaflet 1.9.4.
   EtsMaison.monter(bloc, { formulaire: '#devis', communes: '#communes' })
   Aucune requête extérieure ne part avant une action du visiteur. Rien n'est gardé dans le navigateur par cet outil. */
(() => {
  'use strict';
  const TYPES = [
    { cle: 'jardin', nom: 'Jardin', valeur: 'Jardin', c: '#8FD16A', le: 'du jardin' },
    { cle: 'terrasse', nom: 'Terrasse', valeur: 'Terrasse', c: '#FFC247', le: 'de la terrasse' },
    { cle: 'allee', nom: 'Allée ou cour', valeur: 'Allée ou cour', c: '#7CCBFF', le: 'de l’allée' }];
  const T = Object.fromEntries(TYPES.map(t => [t.cle, t]));
  const CORSE = [42.25, 9.45];

  /* ---------- Calculs, sans carte ni page : testables seuls ---------- */
  const RAD = Math.PI / 180, A = 6378137, E2 = 0.00669437999014;
  // Mètres par degré à cette latitude (ellipsoïde WGS84).
  const echelle = lat => { const s = Math.sin(lat * RAD), w = 1 - E2 * s * s; return { y: RAD * A * (1 - E2) / Math.pow(w, 1.5), x: RAD * A * Math.cos(lat * RAD) / Math.sqrt(w) }; };
  // Un anneau est une liste de [lat, lng].
  const aire = p => {
    if (p.length < 3) return 0;
    const [la, lo] = p[0], e = echelle(la); let s = 0;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += (a[1] - lo) * e.x * (b[0] - la) * e.y - (b[1] - lo) * e.x * (a[0] - la) * e.y; }
    return Math.abs(s / 2);
  };
  const dedans = (y, x, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [yi, xi] = p[i], [yj, xj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; } return r; };
  // Une forme est une liste d'anneaux : le premier est le contour, les autres sont des trous.
  const dansForme = (y, x, f) => dedans(y, x, f[0]) && !f.slice(1).some(t => dedans(y, x, t));
  // GeoJSON vers formes, en [lat, lng], sans l'altitude.
  const formes = g => !g ? [] : (g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : []).map(f => f.map(r => r.slice(0, -1).map(c => [c[1], c[0]])));
  // Surface de `sur` non couverte par `sans`, par grille de points : gère trous et chevauchements.
  const reste = (sur, sans, n = 260) => {
    if (!sur.length) return 0;
    const pts = sur.flatMap(f => f[0]), ys = pts.map(p => p[0]), xs = pts.map(p => p[1]);
    const y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs), e = echelle((y0 + y1) / 2);
    const pas = Math.max((y1 - y0) * e.y, (x1 - x0) * e.x) / n; if (!pas) return 0;
    let k = 0;
    for (let y = y0 + pas / e.y / 2; y < y1; y += pas / e.y) for (let x = x0 + pas / e.x / 2; x < x1; x += pas / e.x) if (sur.some(f => dansForme(y, x, f)) && !sans.some(f => dansForme(y, x, f))) k++;
    return k * pas * pas;
  };
  const croise = p => {
    const o = (a, b, c) => Math.sign((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])), n = p.length;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % n]; if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true; }
    return false;
  };
  // Arrondi visible : on n'affiche pas une précision que la photo n'a pas.
  const arrondi = v => v < 10 ? Math.round(v) : Math.round(v / (v < 200 ? 5 : v < 1000 ? 10 : 50)) * (v < 200 ? 5 : v < 1000 ? 10 : 50);
  const m2 = v => arrondi(v).toLocaleString('fr-FR') + '\u00a0m²';
  const nu = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*/, '').replace(/[^a-z]+/g, ' ').trim();
  const tranche = v => v <= 300 ? 1 : v <= 800 ? 2 : v <= 1500 ? 3 : 4;

  /* ---------- Page ---------- */
  const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const DESSIN = `<svg class="m-dessin" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="1200" height="700" fill="#DDE3D8"/><path d="M0 560Q300 520 600 565T1200 545V700H0Z" fill="#D2CCBF"/><path d="M0 585Q300 545 600 590T1200 570" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="26 22"/>
<path d="M150 70H1050V520H150Z" fill="#C4D1BB"/><path d="M430 520V390H520V520Z" fill="#E6E0D3"/><path d="M690 180H900V400H690Z" fill="#EBDCC3"/>
<g><path d="M400 170H690V390H400Z" fill="#B9776099"/><path d="M400 170H690L640 280H450Z" fill="#C98A70"/><path d="M400 390H690L640 280H450Z" fill="#B47459"/></g>
<g fill="#8FA585"><circle cx="220" cy="140" r="44"/><circle cx="285" cy="215" r="30"/><circle cx="215" cy="430" r="52"/><circle cx="975" cy="130" r="48"/><circle cx="985" cy="440" r="42"/><circle cx="590" cy="455" r="26"/></g><g fill="#7C9472"><circle cx="210" cy="130" r="24"/><circle cx="205" cy="418" r="30"/><circle cx="965" cy="120" r="27"/></g>
<path class="trait" pathLength="1" stroke="#4F7A37" d="M160 80H1040V510H530V400H905V172H392V400H420V510H160Z"/><path class="trait t2" pathLength="1" stroke="#A06A00" d="M695 185H895V395H695Z"/><path class="trait t3" pathLength="1" stroke="#1F6C9C" d="M435 515V395H515V515Z"/></svg>`;
  let serie = 0;

  function monter(bloc, options = {}) {
    if (typeof bloc === 'string') bloc = document.querySelector(bloc);
    const O = { api: 'https://data.geopf.fr', formulaire: '#devis', communes: '#communes', ...options };
    const id = 'm' + (++serie), doux = !matchMedia('(prefers-reduced-motion:reduce)').matches;
    const S = { adresse: '', commune: '', parcelles: new Map(), bati: [], zones: { jardin: [], terrasse: [], allee: [] }, saisie: {}, tout: false, trace: null, choisie: null };
    let carte, calque, poignees, repere, image, fond, tour = 0, erreursTuiles = 0;

    bloc.classList.add('ets-maison');
    bloc.innerHTML = `<div class="m-cadre"><div class="m-scene">${DESSIN}
<div class="m-carte" hidden></div><p class="m-badge" hidden>Exemple sur un lieu public. Sur le site, chacun voit sa propre adresse.</p><div class="m-mire"></div><div class="m-scan"></div>
<div class="m-outils" hidden><p><span role="status"></span></p><button type="button" class="m-b" data-a="annuler">Point précédent</button><button type="button" class="m-b fort" data-a="finir">Terminer</button><button type="button" class="m-b" data-a="supprimer">Supprimer</button><button type="button" class="m-b" data-a="quitter">Abandonner</button><button type="button" class="m-b fort" data-a="ok">C’est bon</button></div>
<div class="m-accueil"><form class="m-cherche" role="search" novalidate><label for="${id}-a">Où se trouve votre terrain ?</label>
<div class="m-champ"><input id="${id}-a" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-l" aria-describedby="${id}-n ${id}-d" autocomplete="off" maxlength="200" placeholder="Numéro, rue, commune"><button class="m-b fort">Voir ma maison</button><ul class="m-liste" id="${id}-l" role="listbox" aria-label="Adresses proposées" hidden></ul></div>
<div class="m-ou"><button type="button" class="m-b" data-a="localiser">${ico('M12 2v3M12 19v3M2 12h3M19 12h3M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 10.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z')}Me localiser</button><button type="button" class="m-b" data-a="exemple" hidden>Essayer avec un exemple</button><p class="m-note" id="${id}-n">L’adresse ou la position sert à afficher la photo aérienne. Elle est transmise à l’IGN, le service public de la carte, et ETS ne la reçoit pas à cette étape.</p></div>
<p class="m-dit" id="${id}-d" role="alert"></p></form></div></div>
<div class="m-panneau" hidden><div class="m-haut"><h3 tabindex="-1"></h3><p class="m-note" data-r="secteur"></p><button type="button" class="m-lien" data-a="changer">Changer d’adresse</button></div>
<div><ul class="m-faits" hidden><li><b data-r="terrain"></b>Terrain</li><li><b data-r="bati"></b>Bâti au sol</li><li><b data-r="ext"></b>Extérieur</li></ul><p class="m-note" data-r="etat" role="status" style="margin-top:10px"></p></div>
<ul class="m-zones">${TYPES.map(t => `<li style="--c:${t.c}"><span class="m-puce"></span><label for="${id}-${t.cle}">${t.nom}</label><span class="m-m2"><input id="${id}-${t.cle}" data-z="${t.cle}" type="number" inputmode="numeric" min="0" max="100000" step="1">m²</span><div class="acts"><button type="button" class="m-b" data-t="${t.cle}">Tracer<span class="vh" style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden"> le contour ${t.le}</span></button>${t.cle === 'jardin' ? '<button type="button" class="m-b" data-a="tout" hidden>Prendre tout l’extérieur</button>' : ''}</div></li>`).join('')}</ul>
<div class="m-fin"><p class="m-note">Surfaces estimées d’après la photo aérienne, qui peut dater de quelques années. Nous mesurons sur place, à la visite, avant tout devis.</p><label class="m-coche"><input type="checkbox" data-r="joindre">Joindre aussi l’adresse à ma demande</label><button type="button" class="m-b fort" data-a="ajouter" disabled>Ajouter à ma demande de visite</button><p class="m-note" data-r="ajoute" role="status"></p></div></div></div>`;
    const $ = s => bloc.querySelector(s), r = n => $(`[data-r=${n}]`), act = n => $(`[data-a=${n}]`);
    const cadre = $('.m-cadre'), scene = $('.m-scene'), champ = $('.m-champ input'), liste = $('.m-liste'), dit = $('.m-dit'), outils = $('.m-outils');

    const lire = async (chemin, p, signal) => {
      const u = new URL(O.api + chemin); Object.entries(p).forEach(([k, v]) => u.searchParams.set(k, v));
      const s = signal ? AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : signal : AbortSignal.timeout(12000);
      const x = await fetch(u, { signal: s, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' }); if (!x.ok) throw new Error(x.status); return x.json();
    };

    // Mode exemple : seulement si maison-exemple.js est chargé (aperçus sans réseau). Tout vient alors de la page.
    const EX = O.exemple || window.EtsMaisonExemple, aussi = EX ? ' Vous pouvez aussi essayer l’exemple.' : '';
    act('exemple').hidden = !EX;
    /* Recherche d'adresse */
    let props = [], actif = -1, minuterie, enCours;
    const fermer = () => { liste.hidden = true; actif = -1; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); };
    const surligner = i => { actif = i; [...liste.children].forEach((l, k) => l.setAttribute('aria-selected', k === i)); i < 0 ? champ.removeAttribute('aria-activedescendant') : champ.setAttribute('aria-activedescendant', `${id}-o${i}`); };
    const chercher = async q => {
      enCours?.abort(); enCours = new AbortController();
      const d = await lire('/geocodage/search', { q, limit: 15, autocomplete: 1, index: 'address,poi', lat: CORSE[0], lon: CORSE[1] }, enCours.signal);
      // ETS travaille en Corse : les adresses d'ailleurs (code postal hors 20) sont écartées. Les lieux-dits complètent les rues.
      const un = v => Array.isArray(v) ? v[0] || '' : v || '', vus = new Set();
      return (d.features || []).filter(f => f.geometry?.type === 'Point').map(f => {
        const p = f.properties, lieu = p._type === 'poi', cp = un(p.postcode), nom = un(p.name) || p.toponym || p.label || '', ville = un(p.city) || (lieu ? '' : nom);
        return { ll: [f.geometry.coordinates[1], f.geometry.coordinates[0]], nom, cp, ville, label: lieu ? [nom, cp, ville].filter(Boolean).join(' ') : p.label || nom, precis: p.type === 'housenumber' || (lieu && (p.category || []).some(c => c.startsWith('zone d’activité') || c.startsWith("zone d'activité"))) };
      }).filter(x => { const k = nu(x.nom + ' ' + x.ville) + (x.nom.match(/\d+/) || ''); return x.cp.startsWith('20') && !vus.has(k) && vus.add(k); }).slice(0, 6);
    };
    champ.addEventListener('input', () => {
      clearTimeout(minuterie); dit.textContent = ''; const q = champ.value.trim();
      if (q.length < 4) { enCours?.abort(); props = []; return fermer(); }
      minuterie = setTimeout(async () => {
        try { props = await chercher(q); } catch (e) { if (e.name !== 'AbortError') fermer(); return; }
        if (champ.value.trim() !== q) return;
        liste.replaceChildren(...props.map((f, i) => { const l = document.createElement('li'), s = document.createElement('small'); l.id = `${id}-o${i}`; l.setAttribute('role', 'option'); l.setAttribute('aria-selected', 'false'); l.append(f.nom); s.textContent = f.cp + ' ' + f.ville; l.append(s); l.addEventListener('mousedown', e => e.preventDefault()); l.addEventListener('click', () => prendre(f)); return l; }));
        liste.hidden = !props.length; champ.setAttribute('aria-expanded', String(!!props.length)); surligner(-1);
      }, 300);
    });
    champ.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !liste.hidden) { e.preventDefault(); fermer(); }
      if (liste.hidden || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault(); const n = props.length; surligner(e.key === 'ArrowDown' ? (actif + 1) % n : (actif <= 0 ? n : actif) - 1);
    });
    champ.addEventListener('blur', () => setTimeout(fermer, 150));
    $('.m-cherche').addEventListener('submit', async e => {
      e.preventDefault(); clearTimeout(minuterie); const q = champ.value.trim();
      if (actif >= 0 && props[actif]) return prendre(props[actif]);
      if (q.length < 4) { dit.textContent = 'Écrivez votre adresse, avec la commune.'; return champ.focus(); }
      const b = $('.m-cherche .fort'); b.disabled = true;
      try { const l = await chercher(q); l[0] ? prendre(l[0]) : dit.textContent = 'Adresse introuvable en Corse. Essayez avec le nom de la commune seul, puis touchez votre maison sur la photo.'; }
      catch { dit.textContent = 'Le service d’adresses ne répond pas. Réessayez dans un instant, ou passez directement à la demande de visite.' + aussi; }
      b.disabled = false;
    });
    const prendre = f => { fermer(); clearTimeout(minuterie); champ.value = f.label; ouvrir(f.ll, f.label, f.ville, f.precis); };

    act('localiser').addEventListener('click', () => {
      dit.textContent = ''; const b = act('localiser');
      if (!navigator.geolocation) { dit.textContent = 'Votre navigateur ne donne pas la position. Écrivez votre adresse.'; return; }
      b.disabled = true;
      navigator.geolocation.getCurrentPosition(async ({ coords: c }) => {
        b.disabled = false; let p = {};
        try { p = (await lire('/geocodage/reverse', { lat: c.latitude, lon: c.longitude, limit: 1, index: 'address' })).features?.[0]?.properties || {}; } catch { /* la photo suffit */ }
        ouvrir([c.latitude, c.longitude], p.label || '', p.city || '', c.accuracy < 40, true);
      }, e => { b.disabled = false; dit.textContent = e.code === 1 ? 'Position non partagée, aucun souci. Écrivez votre adresse.' : 'Position introuvable pour le moment. Écrivez votre adresse.'; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });

    /* Carte */
    const creer = () => {
      carte = L.map($('.m-carte'), { center: CORSE, zoom: 9, minZoom: 6, maxZoom: 21, zoomControl: false, scrollWheelZoom: false, zoomAnimation: doux, fadeAnimation: doux, doubleClickZoom: false });
      carte.attributionControl.setPrefix(false);
      L.control.zoom({ position: 'topright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(carte);
      fond = L.tileLayer(O.api + '/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg', { maxNativeZoom: 19, maxZoom: 21, attribution: 'Photos <a href="https://www.ign.fr/" target="_blank" rel="noopener">© IGN</a>, cadastre DGFiP' })
        .on('tileerror', () => { if (!S.exemple && ++erreursTuiles === 6) r('etat').textContent = 'La photo aérienne se charge mal. Vous pouvez écrire les surfaces à la main.'; }).addTo(carte);
      calque = L.layerGroup().addTo(carte); poignees = L.layerGroup().addTo(carte);
      const boite = $('.m-carte'); boite.setAttribute('aria-label', 'Photo aérienne de votre terrain'); boite.setAttribute('role', 'application');
      carte.on('click', e => S.trace ? poser(e.latlng) : S.choisie ? choisir(null) : analyser(e.latlng, true));
      // La molette fait défiler la page tant que la carte n'a pas été touchée.
      carte.on('mousedown', () => carte.scrollWheelZoom.enable()); boite.addEventListener('mouseleave', () => carte.scrollWheelZoom.disable());
      boite.addEventListener('keydown', e => { if (e.target !== boite) return; if (e.key === 'Enter') { e.preventDefault(); S.trace ? poser(carte.getCenter()) : analyser(carte.getCenter(), true); } if (e.key === 'Escape' && S.trace) quitter(); if (e.key === 'Backspace' && S.trace) { e.preventDefault(); annuler(); } });
      if (window.ResizeObserver) new ResizeObserver(() => carte.invalidateSize({ pan: false })).observe(boite);
    };
    function ouvrir(ll, label, commune, precis, positionne, ex) {
      const t = ++tour;
      Object.assign(S, { exemple: ex || null, adresse: label, commune, bati: [], zones: { jardin: [], terrasse: [], allee: [] }, saisie: {}, tout: false, trace: null, choisie: null }); S.parcelles.clear(); erreursTuiles = 0;
      $('.m-accueil').hidden = true; $('.m-carte').hidden = false; $('.m-panneau').hidden = false; cadre.classList.add('ouvert'); r('ajoute').textContent = ''; r('etat').textContent = '';
      if (!carte) creer(); carte.invalidateSize({ pan: false });
      ex ? fond.remove() : fond.addTo(carte).bringToBack(); image?.remove(); image = ex ? L.imageOverlay(ex.image, ex.bornes, { zIndex: 2, attribution: 'Exemple enregistré dans la page' }).addTo(carte) : null; carte.setMaxBounds(ex ? ex.bornes : null); carte.setMinZoom(ex ? 17 : 6); $('.m-badge').hidden = !ex;
      repere?.remove(); repere = L.circleMarker(ll, { radius: 7, color: '#fff', weight: 3, fillColor: '#16171C', fillOpacity: 1, interactive: false }).addTo(carte);
      const h = $('.m-panneau h3'); h.textContent = label || 'Votre terrain';
      secteur(); dessiner();
      const zoom = precis ? 19 : 17, arrivee = () => { if (t !== tour) return; precis ? analyser(L.latLng(ll), false) : r('etat').textContent = positionne ? 'Position approximative : touchez votre maison sur la photo.' : 'Nous sommes dans le secteur. Déplacez la photo et touchez votre maison.'; };
      if (doux && !ex) { carte.setView(CORSE, 9, { animate: false }); carte.once('moveend', arrivee); setTimeout(() => t === tour && carte.flyTo(ll, zoom, { duration: 3.2 }), 350); }
      else { carte.setView(ll, zoom, { animate: false }); arrivee(); }
      h.focus({ preventScroll: true });
    }
    const dansListe = () => { const l = document.querySelector(O.communes); return l && S.commune ? [...l.options].map(o => o.value).find(v => nu(v) === nu(S.commune)) : ''; };
    const secteur = () => { r('secteur').textContent = !S.commune ? '' : dansListe() ? S.commune + ' est dans notre tournée.' : document.querySelector(O.communes) ? S.commune + ' n’est pas dans notre tournée habituelle. Demandez quand même : nous vous répondons.' : S.commune; };

    /* Lecture du cadastre et du bâti, données publiques sans nom de propriétaire */
    const wfs = (type, filtre) => lire('/wfs/ows', { SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: type, OUTPUTFORMAT: 'application/json', SRSNAME: 'EPSG:4326', COUNT: 200, CQL_FILTER: filtre });
    async function analyser(ll, main) {
      const t = tour, lat = ll.lat.toFixed(7), lng = ll.lng.toFixed(7);
      scene.classList.add('m-lit'); r('etat').textContent = 'Lecture du terrain…';
      try {
        const f = S.exemple ? S.exemple.parcelles.find(p => formes(p.geometry).some(F => dansForme(ll.lat, ll.lng, F))) : (await wfs('CADASTRALPARCELS.PARCELLAIRE_EXPRESS:parcelle', `INTERSECTS(geom,SRID=4326;POINT(${lng} ${lat}))`)).features?.[0];
        if (t !== tour) return;
        if (!f) { r('etat').textContent = S.exemple ? 'L’exemple s’arrête ici. Touchez un terrain sur la photo.' : 'Pas de terrain à cet endroit, sans doute une rue. Touchez votre maison sur la photo.'; return; }
        const k = f.id || f.properties.idu;
        if (S.parcelles.has(k)) S.parcelles.delete(k); else S.parcelles.set(k, formes(f.geometry));
        await lireBati(); if (t !== tour) return;
        if (!main && S.parcelles.size) carte.fitBounds(L.latLngBounds([...S.parcelles.values()].flat(2)), { maxZoom: 20, padding: [50, 50], animate: doux });
        r('etat').textContent = S.parcelles.size ? 'Votre terrain est plus grand ? Touchez la parcelle voisine pour l’ajouter, ou une parcelle claire pour la retirer.' : 'Touchez votre maison sur la photo.';
      } catch { if (t === tour) r('etat').textContent = 'Le contour du terrain n’a pas pu être lu. Vous pouvez tracer vos zones sur la photo.'; }
      finally { if (t === tour) { scene.classList.remove('m-lit'); if (!S.parcelles.size) S.tout = false; dessiner(); } }
    }
    async function lireBati() {
      const pts = [...S.parcelles.values()].flat(2); if (!pts.length) { S.bati = null; return; }
      if (S.exemple) { S.bati = S.exemple.bati.flatMap(formes); return; }
      const b = L.latLngBounds(pts), c = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(7));
      try { S.bati = (await wfs('BDTOPO_V3:batiment', `BBOX(geometrie,${c.join(',')},'EPSG:4326')`)).features.flatMap(f => formes(f.geometry)); }
      catch { S.bati = null; }
    }

    /* Surfaces */
    const mesures = () => {
      const terrain = [...S.parcelles.values()].flat(), tot = reste(terrain, []), ext = S.bati ? reste(terrain, S.bati) : null;
      const s = {}; TYPES.forEach(({ cle: c }) => { s[c] = S.saisie[c] ?? (c === 'jardin' && S.tout ? reste(terrain, [...(S.bati || []), ...[...S.zones.terrasse, ...S.zones.allee].map(p => [p])]) : S.zones[c].reduce((a, p) => a + aire(p), 0)); });
      return { tot, ext, s };
    };
    const style = (c, fort) => ({ color: c, weight: fort ? 5 : 3, fillColor: c, fillOpacity: .34 });
    function dessiner(sansChamps) {
      if (!calque) return; calque.clearLayers();
      S.parcelles.forEach(fs => fs.forEach(f => L.polygon(f, { color: '#fff', weight: 3, dashArray: '9 7', fillColor: S.tout ? T.jardin.c : '#fff', fillOpacity: S.tout ? .3 : .1, interactive: false }).addTo(calque)));
      if (S.parcelles.size) (S.bati || []).forEach(f => { const c = f[0].reduce((a, p) => [a[0] + p[0] / f[0].length, a[1] + p[1] / f[0].length], [0, 0]); if ([...S.parcelles.values()].flat().some(p => dansForme(c[0], c[1], p))) L.polygon(f, { color: '#16171C', weight: 2, fillColor: '#16171C', fillOpacity: .32, interactive: false }).addTo(calque); });
      TYPES.forEach(t => S.zones[t.cle].forEach(p => { const z = L.polygon(p, style(t.c, S.choisie?.p === p)).addTo(calque); z.bindTooltip(m2(aire(p)), { permanent: true, direction: 'center', className: 'm-eti' }); z.on('click', e => { if (S.trace) return; L.DomEvent.stopPropagation(e); choisir({ t: t.cle, p }); }); }));
      if (S.trace) { const p = S.trace.p, c = T[S.trace.t].c; if (p.length > 1) L.polyline(p, { color: c, weight: 4, interactive: false }).addTo(calque); if (p.length > 2) L.polygon(p, { ...style(c), weight: 0, interactive: false }).addTo(calque); }
      chiffres(sansChamps);
    }
    function chiffres(sansChamps) {
      const { tot, ext, s } = mesures();
      $('.m-faits').hidden = !tot; if (tot) { r('terrain').textContent = m2(tot); r('bati').textContent = ext === null ? '?' : m2(tot - ext); r('ext').textContent = ext === null ? '?' : m2(ext); }
      act('tout').hidden = !tot || ext === null || S.tout;
      if (!sansChamps) TYPES.forEach(t => { $(`[data-z=${t.cle}]`).value = s[t.cle] ? arrondi(s[t.cle]) : ''; });
      TYPES.forEach(t => { $(`[data-t=${t.cle}]`).firstChild.data = S.zones[t.cle].length ? 'Ajouter une zone' : 'Tracer'; });
      act('ajouter').disabled = !TYPES.some(t => s[t.cle] > 0);
      return s;
    }

    /* Tracé */
    const icone = (c, k = '') => L.divIcon({ className: 'm-poignee ' + k, iconSize: [36, 36], html: '' });
    const poignee = (ll, c, k, opt) => { const m = L.marker(ll, { icon: icone(c, k), keyboard: false, ...opt }).addTo(poignees); m.getElement().style.setProperty('--c', c); return m; };
    const barre = (texte, ...noms) => { outils.hidden = !texte; $('.m-outils span').textContent = texte || ''; ['annuler', 'finir', 'supprimer', 'quitter', 'ok'].forEach(n => { act(n).hidden = !noms.includes(n); }); };
    const dire = () => {
      const n = S.trace.p.length, t = T[S.trace.t];
      barre(!n ? `Touchez un premier coin ${t.le}.` : n < 3 ? 'Continuez, coin après coin.' : croise(S.trace.p) ? 'Les lignes se croisent : retirez le dernier point.' : `Environ ${m2(aire(S.trace.p))}. Touchez le premier point pour fermer.`, 'quitter', ...(n ? ['annuler'] : []), 'finir');
      act('finir').disabled = n < 3 || croise(S.trace.p);
      poignees.clearLayers(); S.trace.p.forEach((ll, i) => poignee(ll, t.c, i ? '' : 'premier').on('click', e => { L.DomEvent.stopPropagation(e); if (!i && n > 2) finir(); }));
      dessiner();
    };
    const tracer = t => { choisir(null); S.trace = { t, p: [] }; scene.classList.add('m-trace'); dire(); $('.m-carte').focus({ preventScroll: true }); if (scene.getBoundingClientRect().top < 0) scene.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'start' }); };
    const poser = ll => { S.trace.p.push([ll.lat, ll.lng]); dire(); };
    const annuler = () => { S.trace.p.pop(); dire(); };
    const quitter = () => { S.trace = null; scene.classList.remove('m-trace'); poignees.clearLayers(); barre(''); dessiner(); };
    const finir = () => { if (S.trace.p.length < 3 || croise(S.trace.p)) return; const { t, p } = S.trace; S.zones[t].push(p); delete S.saisie[t]; if (t === 'jardin') S.tout = false; quitter(); choisir({ t, p }); };
    function choisir(z) {
      S.choisie = z; poignees?.clearLayers(); if (!z) { barre(''); return dessiner(); }
      const c = T[z.t].c, p = z.p, maj = () => { delete S.saisie[z.t]; dessiner(); };
      barre('Faites glisser les points pour ajuster.', 'supprimer', 'ok');
      p.forEach((ll, i) => {
        poignee(ll, c, '', { draggable: true }).on('drag', e => { p[i] = [e.latlng.lat, e.latlng.lng]; maj(); }).on('dragend', () => { if (croise(p)) $('.m-outils span').textContent = 'Les lignes se croisent : replacez ce point.'; else choisir(z); });
        const n = p[(i + 1) % p.length]; let neuf = false;
        poignee([(ll[0] + n[0]) / 2, (ll[1] + n[1]) / 2], c, 'demi', { draggable: true }).on('drag', e => { const q = [e.latlng.lat, e.latlng.lng]; if (!neuf) { p.splice(i + 1, 0, q); neuf = true; } else p[i + 1] = q; maj(); }).on('dragend', () => choisir(z));
      });
      dessiner();
    }
    const clic = { annuler, finir, quitter, ok: () => choisir(null), supprimer: () => { const { t, p } = S.choisie; S.zones[t].splice(S.zones[t].indexOf(p), 1); choisir(null); }, tout: () => { S.tout = true; S.zones.jardin = []; delete S.saisie.jardin; choisir(null); }, exemple: () => ouvrir(EX.ll, EX.label, EX.commune, true, false, EX), changer: () => { if (S.trace) quitter(); choisir(null); tour++; scene.classList.remove('m-lit'); $('.m-accueil').hidden = false; $('.m-panneau').hidden = true; cadre.classList.remove('ouvert'); champ.focus(); champ.select(); }, ajouter };
    bloc.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) tracer(b.dataset.t); else clic[b.dataset.a]?.(); });
    bloc.addEventListener('input', e => { const c = e.target.dataset?.z; if (!c) return; const v = parseFloat(e.target.value); if (v >= 0) S.saisie[c] = Math.min(v, 100000); else delete S.saisie[c]; dessiner(true); });

    /* Vers la demande de visite : mêmes noms de champs que le formulaire du site */
    function ajouter() {
      const s = mesures().s, pris = TYPES.filter(t => s[t.cle] > 0);
      const resume = { commune: dansListe() || S.commune, adresse: r('joindre').checked ? S.adresse : '', surfaces: Object.fromEntries(pris.map(t => [t.cle, arrondi(s[t.cle])])) };
      resume.texte = 'Repérage vu du ciel (estimations à confirmer sur place) : ' + pris.map(t => `${t.nom} environ ${m2(s[t.cle])}`).join(', ') + (resume.adresse ? '. Adresse : ' + resume.adresse : '') + '.';
      const f = document.querySelector(O.formulaire);
      if (f) {
        const e = f.elements; f.querySelectorAll('[name=prestation]').forEach(c => { if (pris.some(t => t.valeur === c.value)) c.checked = true; });
        if (e.surface?.options && s.jardin > 0 && e.surface.options.length > 4) e.surface.selectedIndex = tranche(s.jardin);
        if (e.commune && resume.commune) e.commune.value = resume.commune;
        if (e.message) e.message.value = [e.message.value.replace(/^Repérage vu du ciel.*\n?/m, '').trim(), resume.texte].filter(Boolean).join('\n');
        f.dispatchEvent(new Event('input', { bubbles: true })); f.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'start' });
      }
      r('ajoute').textContent = f ? 'C’est ajouté. Vous pouvez tout relire et corriger dans la demande avant de l’envoyer.' : resume.texte;
      bloc.dispatchEvent(new CustomEvent('ets-maison', { bubbles: true, detail: resume }));
    }
    return { ouvrir, etat: S };
  }
  window.EtsMaison = { monter, calculs: { aire, reste, croise, arrondi, tranche, formes } };
})();

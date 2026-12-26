/* Avant / après par IA, ETS Entretien.
 *
 * Se pose sur tout élément portant l'attribut data-avant-apres. Aucun script ni style écrit dans la page :
 * le module fonctionne sous une politique de sécurité stricte (default-src 'self').
 *
 * Attributs lus sur l'élément :
 *   data-donnees          adresse de donnees.json (prestations et exemples). Par défaut, à côté de ce script.
 *   data-api              adresse du serveur, par exemple /api/avant-apres. Vide : démonstration seule, rien n'est envoyé.
 *   data-visite           lien de la demande de visite. Par défaut /espace/rendez-vous/prendre.
 *   data-confidentialite  lien de la page de confidentialité.
 *
 * La photo du visiteur ne quitte son appareil que si le serveur annonce une vraie IA allumée ET que la case
 * d'accord est cochée. Elle est d'abord réduite et réenregistrée ici, ce qui efface la position GPS et les
 * autres données cachées du fichier.
 */
(function () {
  'use strict';

  var COTE_MAX = 1536; // plus grand côté envoyé, en pixels
  var ICI = (document.currentScript && document.currentScript.src) || '';
  var ATTENTES = [
    'On sort la tondeuse numérique…',
    'On rince à grande eau, sans gaspiller une goutte…',
    'Râteau ramasse les derniers pixels…',
    'On range le matériel, c’est presque prêt…'
  ];

  /** Crée un élément. attrs : attributs, plus « texte » et « sur » (écouteurs). */
  function el(nom, attrs, enfants) {
    var e = document.createElement(nom);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === 'texte') e.textContent = v;
      else if (k === 'sur') Object.keys(v).forEach(function (n) { e.addEventListener(n, v[n]); });
      else e.setAttribute(k, v === true ? '' : v);
    });
    (enfants || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }

  function charger(adresse) {
    return fetch(adresse, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('charger');
      return r.blob();
    }).then(function (b) { return createImageBitmap(b); });
  }

  /** Dessine une image dans un canevas neuf, réduit à cote_max. */
  function vers_canevas(image, cote_max) {
    var k = Math.min(1, cote_max / Math.max(image.width, image.height));
    var c = el('canvas', { width: Math.round(image.width * k), height: Math.round(image.height * k) });
    c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
    return c;
  }

  /** Bandeau écrit dans l'image elle-même, en bas à droite (côté « après ») : il la suit si quelqu'un la copie. */
  function marquer(canevas, texte) {
    var g = canevas.getContext('2d');
    var t = Math.max(13, Math.round(canevas.width / 52));
    g.font = '600 ' + t + 'px system-ui, sans-serif';
    var l = g.measureText(texte).width + t * 1.6;
    var h = t * 2.1;
    g.fillStyle = 'rgba(32, 39, 37, 0.82)';
    g.fillRect(canevas.width - l, canevas.height - h, l, h);
    g.fillStyle = '#F3F0E8';
    g.textBaseline = 'middle';
    g.fillText(texte, canevas.width - l + t * 0.8, canevas.height - h / 2 + 1);
  }

  function monter(racine) {
    var reglages = {
      donnees: new URL(racine.getAttribute('data-donnees') || (ICI ? new URL('donnees.json', ICI).href : 'donnees.json'), document.baseURI).href,
      api: (racine.getAttribute('data-api') || '').replace(/\/$/, ''),
      visite: racine.getAttribute('data-visite') || '/espace/rendez-vous/prendre',
      confidentialite: racine.getAttribute('data-confidentialite') || ''
    };
    var d = null;          // contenu de donnees.json
    var serveur = { mode: 'demo', reste: 0 }; // réponse de /etat
    var etat = {
      vue: 'photo',        // photo, choix, attente, resultat
      source: null,        // { genre: 'exemple', exemple } ou { genre: 'photo', image, masques: [] }
      famille: 'jardin',
      choix: [],           // codes des prestations cochées
      accord: false,
      resultat: null,      // { avant, apres, genre: 'exemple' | 'ia' | 'demo', note }
      erreur: ''
    };
    var zone = el('div', { class: 'aa' });
    racine.textContent = '';
    racine.appendChild(zone);

    function prestation(code) { return d.prestations.filter(function (p) { return p.code === code; })[0]; }
    function noms(codes) { return codes.map(function (c) { return prestation(c).nom; }).join(' + '); }
    function ia_allumee() { return serveur.mode === 'ia'; }

    /* ---------- Vues ---------- */

    function entete() {
      return el('header', { class: 'aa-tete' }, [
        el('div', { class: 'aa-pastilles' }, [
          el('span', { class: 'aa-pastille', texte: 'Simulation par IA' }),
          ia_allumee() ? null : el('span', { class: 'aa-pastille aa-pastille-demo', texte: 'Démonstration' })
        ]),
        el('h2', { class: 'aa-titre', texte: 'Voyez votre extérieur après notre passage' }),
        el('p', { class: 'aa-intro', texte: 'Une photo, une ou plusieurs prestations, et une IA imagine le résultat. C’est une image pour se projeter, pas une promesse : le vrai devis se fait sur place.' })
      ]);
    }

    function etapes(n) {
      var noms_etapes = ['Votre photo', 'Les prestations', 'L’avant et l’après'];
      return el('ol', { class: 'aa-etapes' }, noms_etapes.map(function (t, i) {
        return el('li', { class: i + 1 === n ? 'aa-ici' : (i + 1 < n ? 'aa-fait' : ''), 'aria-current': i + 1 === n ? 'step' : false }, [
          el('span', { class: 'aa-num', texte: String(i + 1) }), t
        ]);
      }));
    }

    function vue_photo() {
      var saisie = el('input', {
        type: 'file', id: 'aa-photo', accept: 'image/jpeg,image/png,image/webp', class: 'aa-cache',
        sur: { change: function () { if (saisie.files[0]) prendre_photo(saisie.files[0]); } }
      });
      var depot = el('label', {
        class: 'aa-depot', for: 'aa-photo',
        sur: {
          dragover: function (e) { e.preventDefault(); depot.classList.add('aa-survol'); },
          dragleave: function () { depot.classList.remove('aa-survol'); },
          drop: function (e) { e.preventDefault(); depot.classList.remove('aa-survol'); if (e.dataTransfer.files[0]) prendre_photo(e.dataTransfer.files[0]); }
        }
      }, [
        el('span', { class: 'aa-depot-titre', texte: 'Choisir une photo de votre extérieur' }),
        el('span', { class: 'aa-depot-aide', texte: 'Prise de jour, sans personne dessus. JPEG, PNG ou WebP.' })
      ]);
      var exemples = el('div', { class: 'aa-exemples' }, d.exemples.map(function (x) {
        var vignette = el('canvas', { class: 'aa-vignette', width: 320, height: 213, 'aria-hidden': 'true' });
        charger(new URL(x.avant, reglages.donnees).href).then(function (im) {
          vignette.getContext('2d').drawImage(im, 0, 0, vignette.width, vignette.height);
        }).catch(function () {});
        return el('button', { type: 'button', class: 'aa-exemple', sur: { click: function () { prendre_exemple(x); } } }, [
          vignette, el('span', { class: 'aa-exemple-nom', texte: x.titre }), el('span', { class: 'aa-exemple-quoi', texte: noms(x.prestations) })
        ]);
      }));
      return [
        etapes(1),
        etat.erreur ? el('p', { class: 'aa-erreur', role: 'alert', texte: etat.erreur }) : null,
        el('div', { class: 'aa-deux' }, [
          el('div', {}, [saisie, depot,
            el('p', { class: 'aa-note', texte: ia_allumee()
              ? 'Votre photo sert à créer cette simulation, puis elle est effacée. Vous pourrez masquer un visage ou une plaque avant l’envoi.'
              : 'En démonstration, votre photo reste sur votre appareil : elle n’est envoyée nulle part.' })
          ]),
          el('div', {}, [
            el('p', { class: 'aa-sous-titre', texte: 'Ou essayez avec un exemple' }),
            exemples,
            el('p', { class: 'aa-note', texte: d.credit_exemples })
          ])
        ])
      ];
    }

    function vue_choix() {
      var s = etat.source;
      var fige = s.genre === 'exemple';
      var apercu;
      if (fige) {
        apercu = el('canvas', { class: 'aa-apercu', width: 960, height: 640, 'aria-label': 'Photo d’exemple, avant' });
        charger(new URL(s.exemple.avant, reglages.donnees).href).then(function (im) {
          apercu.width = im.width; apercu.height = im.height;
          apercu.getContext('2d').drawImage(im, 0, 0);
        }).catch(function () {});
      } else {
        apercu = canevas_masques(s);
      }
      var onglets = el('div', { class: 'aa-onglets', role: 'group', 'aria-label': 'Univers' }, d.familles.map(function (f) {
        return el('button', {
          type: 'button', class: 'aa-onglet', 'aria-pressed': String(etat.famille === f.code), disabled: fige,
          sur: { click: function () { etat.famille = f.code; etat.choix = []; dessiner(); } }
        }, [f.nom]);
      }));
      var plein = etat.choix.length >= d.max_prestations;
      var cases = el('div', { class: 'aa-cases' }, d.prestations.filter(function (p) { return p.famille === etat.famille; }).map(function (p) {
        var coche = etat.choix.indexOf(p.code) >= 0;
        var c = el('input', {
          type: 'checkbox', id: 'aa-p-' + p.code, checked: coche, disabled: fige || (plein && !coche),
          sur: { change: function () {
            if (c.checked) etat.choix.push(p.code); else etat.choix = etat.choix.filter(function (x) { return x !== p.code; });
            dessiner();
          } }
        });
        return el('label', { class: 'aa-case', for: 'aa-p-' + p.code }, [c, el('span', {}, [
          el('strong', { texte: p.nom }), el('small', { texte: p.resume })
        ])]);
      }));
      var envoi_reel = !fige && ia_allumee();
      var accord = envoi_reel ? el('label', { class: 'aa-accord', for: 'aa-accord' }, [
        el('input', { type: 'checkbox', id: 'aa-accord', checked: etat.accord, sur: { change: function (e) { etat.accord = e.target.checked; dessiner(); } } }),
        el('span', {}, [
          'J’accepte que ma photo soit transmise à notre prestataire d’IA pour créer cette simulation. Elle n’est ni conservée ni réutilisée. ',
          reglages.confidentialite ? el('a', { href: reglages.confidentialite, texte: 'En savoir plus' }) : null
        ])
      ]) : null;
      var pret = etat.choix.length > 0 && (!envoi_reel || etat.accord);
      return [
        etapes(2),
        el('div', { class: 'aa-deux aa-deux-photo' }, [
          el('div', {}, [apercu,
            fige ? null : el('p', { class: 'aa-note', texte: 'Un visage, une plaque d’immatriculation, un numéro de rue ? Tracez un rectangle dessus pour le masquer.' }),
            fige || !s.masques.length ? null : el('button', { type: 'button', class: 'aa-lien', texte: 'Retirer les masques', sur: { click: function () { s.masques = []; dessiner(); } } })
          ]),
          el('div', {}, [
            el('p', { class: 'aa-sous-titre', texte: fige ? 'Prestations de cet exemple' : 'Que voulez-vous voir ? (' + d.max_prestations + ' au plus)' }),
            onglets, cases, accord,
            el('div', { class: 'aa-actions' }, [
              el('button', { type: 'button', class: 'aa-btn', disabled: !pret, texte: 'Voir l’après', sur: { click: lancer } }),
              el('button', { type: 'button', class: 'aa-lien', texte: 'Changer de photo', sur: { click: recommencer } })
            ]),
            envoi_reel && serveur.reste > 0 ? el('p', { class: 'aa-note', texte: 'Il vous reste ' + serveur.reste + (serveur.reste > 1 ? ' simulations' : ' simulation') + ' aujourd’hui.' }) : null
          ])
        ])
      ];
    }

    /** Aperçu de la photo du visiteur, où l'on trace des rectangles pour masquer. */
    function canevas_masques(s) {
      var c = vers_canevas(s.image, COTE_MAX);
      c.className = 'aa-apercu aa-masquable';
      c.setAttribute('aria-label', 'Votre photo. Tracez un rectangle pour masquer une zone.');
      var g = c.getContext('2d');
      function peindre(en_cours) {
        g.drawImage(s.image, 0, 0, c.width, c.height);
        g.fillStyle = '#202725';
        s.masques.concat(en_cours ? [en_cours] : []).forEach(function (m) { g.fillRect(m.x * c.width, m.y * c.height, m.l * c.width, m.h * c.height); });
      }
      peindre();
      var debut = null;
      function point(e) { var r = c.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; }
      function rect(a, b) { return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), l: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
      c.addEventListener('pointerdown', function (e) { debut = point(e); c.setPointerCapture(e.pointerId); e.preventDefault(); });
      c.addEventListener('pointermove', function (e) { if (debut) peindre(rect(debut, point(e))); });
      c.addEventListener('pointerup', function (e) {
        if (!debut) return;
        var m = rect(debut, point(e)); debut = null;
        if (m.l > 0.015 && m.h > 0.015) { s.masques.push(m); dessiner(); } else peindre();
      });
      c.addEventListener('pointercancel', function () { debut = null; peindre(); });
      s.exporter = function () { peindre(); return c; };
      return c;
    }

    function vue_attente() {
      var phrase = el('p', { class: 'aa-attente-texte', role: 'status', texte: ATTENTES[0] });
      var i = 0;
      var tic = setInterval(function () {
        if (!phrase.isConnected) return clearInterval(tic);
        phrase.textContent = ATTENTES[++i % ATTENTES.length];
      }, 2600);
      return [etapes(3), el('div', { class: 'aa-attente' }, [el('div', { class: 'aa-rail' }, [el('span', {})]), phrase])];
    }

    function vue_resultat() {
      var r = etat.resultat;
      var comp = el('div', { class: 'aa-comp' });
      comp.style.aspectRatio = r.apres.width + ' / ' + r.apres.height;
      r.apres.className = 'aa-img';
      r.avant.className = 'aa-img aa-img-avant';
      r.apres.setAttribute('role', 'img');
      r.apres.setAttribute('aria-label', 'Après : image créée par une IA, à titre d’illustration');
      r.avant.setAttribute('role', 'img');
      r.avant.setAttribute('aria-label', 'Avant');
      var curseur = el('input', {
        type: 'range', id: 'aa-curseur', class: 'aa-curseur', min: 0, max: 100, value: 50, 'aria-label': 'Déplacer la séparation entre avant et après',
        sur: { input: function () { comp.style.setProperty('--p', curseur.value + '%'); } }
      });
      comp.style.setProperty('--p', '50%');
      [r.apres, r.avant, el('span', { class: 'aa-barre', 'aria-hidden': 'true' }, [el('span', {})]),
        el('span', { class: 'aa-etiq aa-etiq-avant', texte: 'Avant' }), el('span', { class: 'aa-etiq aa-etiq-apres', texte: r.genre === 'ia' ? 'Après · simulation IA' : 'Après · exemple' }), curseur
      ].forEach(function (x) { comp.appendChild(x); });
      var codes = etat.choix.join(',');
      var lien = reglages.visite.charAt(0) === '#' ? reglages.visite
        : reglages.visite + (reglages.visite.indexOf('?') < 0 ? '?' : '&') + 'origine=avant-apres' + (codes ? '&prestations=' + encodeURIComponent(codes) : '');
      return [
        etapes(3),
        r.note ? el('p', { class: 'aa-avis', role: 'status', texte: r.note }) : null,
        comp,
        el('p', { class: 'aa-legende' }, [
          el('strong', { texte: noms(r.prestations) + '. ' }),
          r.genre === 'ia'
            ? 'Image créée par une intelligence artificielle à partir de votre photo. Elle illustre un résultat possible, sans valeur contractuelle : ce n’est ni un engagement ni une réalisation d’ETS. Seule la visite sur place permet un devis.'
            : 'Exemple de démonstration sur une photo d’illustration. Ce n’est pas une réalisation d’ETS, et le résultat réel dépend de l’état des lieux.'
        ]),
        el('div', { class: 'aa-actions' }, [
          el('a', { class: 'aa-btn', href: lien, texte: 'Demander une visite gratuite' }),
          el('button', { type: 'button', class: 'aa-lien', texte: 'Essayer une autre photo', sur: { click: recommencer } })
        ])
      ];
    }

    function dessiner() {
      var vues = { photo: vue_photo, choix: vue_choix, attente: vue_attente, resultat: vue_resultat };
      zone.textContent = '';
      zone.appendChild(entete());
      var corps = el('div', { class: 'aa-corps' }, vues[etat.vue]());
      zone.appendChild(corps);
      memoriser();
    }

    /* ---------- Actions ---------- */

    function recommencer() {
      etat.vue = 'photo'; etat.source = null; etat.choix = []; etat.resultat = null; etat.erreur = ''; etat.accord = false;
      dessiner();
    }

    function prendre_exemple(x) {
      etat.source = { genre: 'exemple', exemple: x };
      etat.famille = x.famille; etat.choix = x.prestations.slice(); etat.erreur = ''; etat.vue = 'choix';
      dessiner();
    }

    function prendre_photo(fichier) {
      if (!/^image\/(jpeg|png|webp)$/.test(fichier.type) || fichier.size > 25e6) {
        etat.erreur = 'Ce fichier ne convient pas. Choisissez une photo JPEG, PNG ou WebP de moins de 25 Mo.';
        return dessiner();
      }
      createImageBitmap(fichier, { imageOrientation: 'from-image' }).then(function (image) {
        if (Math.min(image.width, image.height) < 480) throw new Error('petite');
        etat.source = { genre: 'photo', image: image, masques: [] };
        etat.choix = []; etat.erreur = ''; etat.vue = 'choix';
        dessiner();
      }).catch(function (e) {
        etat.erreur = e.message === 'petite' ? 'Cette photo est trop petite. Il en faut une d’au moins 480 pixels de côté.' : 'Impossible de lire cette photo. Essayez avec une autre.';
        dessiner();
      });
    }

    function montrer_exemple(x, note) {
      var base = reglages.donnees;
      return Promise.all([charger(new URL(x.avant, base).href), charger(new URL(x.apres, base).href)]).then(function (im) {
        var apres = vers_canevas(im[1], COTE_MAX);
        marquer(apres, 'Exemple de démonstration');
        etat.resultat = { avant: vers_canevas(im[0], COTE_MAX), apres: apres, genre: 'exemple', prestations: x.prestations, note: note || '' };
        etat.vue = 'resultat';
        dessiner();
      });
    }

    function exemple_de(famille) { return d.exemples.filter(function (x) { return x.famille === famille; })[0] || d.exemples[0]; }

    function lancer() {
      var s = etat.source;
      etat.vue = 'attente';
      dessiner();
      var repli = function (note) { return montrer_exemple(exemple_de(etat.famille), note); };
      var faute = function () { etat.vue = 'choix'; etat.erreur = ''; dessiner(); };
      if (s.genre === 'exemple') {
        return void setTimeout(function () { montrer_exemple(s.exemple).catch(faute); }, 1500);
      }
      if (!ia_allumee()) {
        return void setTimeout(function () {
          repli('Démonstration : l’IA n’est pas encore branchée, et votre photo n’a été envoyée nulle part. Voici un exemple du même univers pour voir le principe.').catch(faute);
        }, 1500);
      }
      var avant = s.exporter();
      avant.toBlob(function (blob) {
        var f = new FormData();
        f.append('photo', blob, 'photo.jpg');
        f.append('prestations', etat.choix.join(','));
        f.append('accord', '1');
        fetch(reglages.api + '/generer', { method: 'POST', body: f, credentials: 'same-origin' }).then(function (r) {
          return r.json().then(function (j) { return { code: r.status, j: j }; });
        }).then(function (r) {
          if (r.code !== 200 || !r.j.image) throw new Error(r.j.erreur || 'serveur');
          var octets = Uint8Array.from(atob(r.j.image), function (c) { return c.charCodeAt(0); });
          return createImageBitmap(new Blob([octets], { type: 'image/jpeg' })).then(function (im) {
            var copie = vers_canevas(avant, COTE_MAX); // l'avant affiché garde les masques
            var apres = el('canvas', { width: copie.width, height: copie.height });
            apres.getContext('2d').drawImage(im, 0, 0, apres.width, apres.height);
            serveur.reste = r.j.reste;
            etat.resultat = { avant: copie, apres: apres, genre: 'ia', prestations: etat.choix.slice(), note: '' };
            etat.vue = 'resultat';
            dessiner();
          });
        }).catch(function (e) {
          var notes = {
            limite: 'Vous avez atteint le nombre de simulations possibles pour aujourd’hui. Voici un exemple, et la visite gratuite reste le meilleur moyen de savoir.',
            complet: 'La simulation fait une pause pour aujourd’hui. Voici un exemple du même univers en attendant.',
            refus: 'Cette photo n’a pas pu être traitée. Essayez avec une photo de votre extérieur, de jour et sans personne. Voici un exemple en attendant.'
          };
          repli(notes[e.message] || 'La simulation n’a pas abouti cette fois. Voici un exemple du même univers en attendant.').catch(faute);
        });
      }, 'image/jpeg', 0.86);
    }

    /* ---------- Reprise après rechargement (aperçus Claude seulement) ---------- */

    function memoriser() {
      var chaud = window.claude && window.claude.hot;
      if (!chaud || !chaud.snapshot) return;
      chaud.snapshot(function () {
        return { exemple: etat.source && etat.source.genre === 'exemple' ? etat.source.exemple.id : '', vue: etat.vue };
      });
    }

    function demarrer(repris) {
      var x = repris && repris.exemple && d.exemples.filter(function (e) { return e.id === repris.exemple; })[0];
      if (!x) return dessiner();
      prendre_exemple(x);
      if (repris.vue === 'resultat') montrer_exemple(x).catch(function () {});
    }

    var lire_donnees = fetch(reglages.donnees, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); });
    var lire_etat = reglages.api
      ? fetch(reglages.api + '/etat', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : serveur; }).catch(function () { return serveur; })
      : Promise.resolve(serveur);
    Promise.all([lire_donnees, lire_etat]).then(function (r) {
      d = r[0]; serveur = r[1];
      var chaud = window.claude && window.claude.hot;
      if (chaud && chaud.ready) chaud.ready(demarrer); else demarrer(chaud && chaud.data);
    }).catch(function (e) {
      if (window.console) console.error('avant-apres', e);
      zone.appendChild(el('p', { class: 'aa-erreur', texte: 'La simulation n’est pas disponible pour le moment.' }));
    });
  }

  // Dans un volet replié, la simulation et ses photos ne se chargent qu'à l'ouverture.
  function tout_monter() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-avant-apres]'), function (e) {
      var volet = e.closest('details');
      if (!volet || volet.open) return monter(e);
      volet.addEventListener('toggle', function () { monter(e); }, { once: true });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tout_monter); else tout_monter();
})();

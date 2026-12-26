/* Espace client : repris d'ETS Client, dans la coque commune. */
window.ETSEspaceClient = A => {
  'use strict';
  const { esc, iso, jour, dans } = A;
  let api, moi, data, demo, occupe = false, brouillon = { sujet: 'Jardin', message: '' };
  let filtre = 'devis', photos = {}, resa = 'Jardin';
  const SERVICES = { Jardin: 'jardin', Terrasse: 'terrasse', 'Allée': 'allee' };
  const teinte = nom => SERVICES[nom] || Object.values(SERVICES).find(k => String(nom || '').toLowerCase().includes(k === 'allee' ? 'allée' : k)) || 'tout';
  const marquer = (html, s) => html.replace('class="card pad"', `class="card pad service ${s}"`);
  const card = (titre, sous, tag, extra = '') => `<article class="card pad"><p class="title">${titre}</p>${sous ? `<p class="mute" style="margin-top:6px">${sous}</p>` : ''}${tag ? `<div class="tags"><span class="tag">${tag}</span></div>` : ''}${extra}</article>`;
  const tete = t => A.tete(t);
  const vide = t => `<div class="card pad mute">${t}</div>`;
  const euros = v => Number(v).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const date = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR') : '';
  const prochains = () => data.passages.filter(p => !p.termine && p.date >= dans(0)).sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
  const bouton = (a, v, t, style = 'lien') => `<button class="${style}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
  const passage = p => marquer(card(esc(jour(p.date)) + ' à ' + esc(p.heure), esc(p.titre) + (p.duree ? ' · ' + esc(p.duree) : ''), p.termine ? 'Réalisé' : 'Prévu'), teinte(p.type || p.titre));
  const boutonsResa = () => `<div class="services">${Object.keys(SERVICES).map(n => `<button class="card service ${SERVICES[n]}" data-a="resa" data-v="${n}">${n}</button>`).join('')}</div>`;
  // La prestation d'un coupon est écrite en tête de son détail ; sans cette mention, pas de couleur.
  const carteCoupon = c => {
    const m = /^Valable pour : (Jardin|Terrasse|Allée|Toutes prestations)\. ?/.exec(c.detail || '');
    const html = card(esc(c.titre), esc(m ? c.detail.slice(m[0].length) : c.detail) + (c.expire_le ? `<br><span class="s">Valable jusqu’au ${date(c.expire_le)}</span>` : ''), [m && esc(m[1]), c.code && 'Code : ' + esc(c.code)].filter(Boolean).join(' · '));
    return m ? marquer(html, teinte(m[1])) : html;
  };
  function detail(p) {
    if (!p.termine) return `<div class="actions">${bouton('agenda', p.id, 'Ajouter à mon agenda')}${data.demandes ? bouton('creneau', p.id, 'Changer le créneau') : ''}</div>`;
    if (!data.avis) return '';
    const ph = photos[p.id], note = data.avis.find(a => a.passage_id === p.id)?.note || 0;
    const images = (titre, l) => l.length ? `<p class="s mute">${titre}</p><div class="photos">${l.map(u => `<img src="${esc(u)}" alt="Photo ${titre.toLowerCase()}">`).join('')}</div>` : '';
    return `<div class="actions">${ph ? (ph.av.length + ph.ap.length ? images('Avant', ph.av) + images('Après', ph.ap) : '<p class="s mute">Pas de photo pour ce passage.</p>') : bouton('photos', p.id, 'Voir les photos')}
      <p class="s mute">${note ? 'Votre note' : 'Notez ce passage'}</p><div class="etoiles">${[1, 2, 3, 4, 5].map(n => `<button data-a="noter" data-v="${esc(p.id)}" data-n="${n}" aria-label="${n} sur 5" aria-pressed="${n <= note}">${n <= note ? '★' : '☆'}</button>`).join('')}</div></div>`;
  }
  const avecDetail = p => passage(p).replace('</article>', detail(p) + '</article>');
  const saison = () => { const t = theme(); return t ? `<div class="season" style="--tint:${t.tint}"><svg viewBox="0 0 24 24" aria-hidden="true">${t.i}</svg><span><b>${t.t}</b>${t.m}</span></div>` : ''; };
  const coupons = () => data.coupons.filter(c => !c.utilise_le && (!c.expire_le || c.expire_le >= dans(0)));
  const aFaire = () => [...(data.devis || []).filter(d => d.etat === 'Envoyé').map(d => ['devis', 'Un devis attend votre réponse', d.objet]),
    ...(data.factures || []).filter(f => f.etat === 'Émise').map(f => ['factures', 'Facture à régler', f.numero + ' · ' + euros(f.montant_ttc)])];
  const DOCS = {
    devis: ['Devis', d => card(esc(d.objet), `${esc(d.numero)} · ${euros(d.montant_ttc)} TTC`, esc(d.etat === 'Envoyé' ? 'En attente de votre réponse' : d.etat),
      d.etat === 'Envoyé' && data.demandes ? `<div class="actions">${bouton('devis', d.id + '|oui', 'Je suis d’accord', 'cta')}${bouton('devis', d.id + '|non', 'Je ne donne pas suite')}</div>` : '')],
    factures: ['Factures', f => card('Facture ' + esc(f.numero), `${euros(f.montant_ttc)} TTC · du ${date(f.date)}${f.etat === 'Émise' && f.echeance ? ' · à régler avant le ' + date(f.echeance) : ''}`, esc(f.etat === 'Émise' ? 'À régler' : f.etat))],
    contrats: ['Contrat', c => card(esc(c.formule), `${esc(c.periodicite)}${c.debut ? '<br>Du ' + date(c.debut) : ''}${c.fin ? ' au ' + date(c.fin) : ''}`, esc(c.etat))],
    documents: ['Autres', d => card(esc(d.titre), esc(d.categorie), '', /^https:\/\//.test(d.lien) ? `<a class="lien" href="${esc(d.lien)}" target="_blank" rel="noopener noreferrer">Ouvrir</a>` : '')],
  };

  const VUES = {
    home() {
      const p = prochains()[0], neuves = data.annonces.filter(a => !a.lu).length;
      return A.tete('Mon jardin', 'Bonjour ' + moi.nom, true) + `${saison()}
        <h2>Prochain passage</h2>${p ? avecDetail(p) : vide('Aucun passage prévu pour le moment.')}
        ${aFaire().length ? `<h2>À faire</h2><div class="stack">${aFaire().map(x => `<button class="card todo" data-a="docs" data-v="${x[0]}"><span><span style="display:block">${x[1]}</span><span class="s mute">${esc(x[2])}</span></span>›</button>`).join('')}</div>` : ''}
        ${data.demandes ? `<h2>Réserver</h2>${boutonsResa()}${'<button class="lien" data-aller="req">Une autre question ?</button>'}` : ''}
        ${coupons().length ? `<h2>Mes coupons</h2><div class="stack">${coupons().map(carteCoupon).join('')}</div>` : ''}
        ${data.annonces.length ? `<h2>Messages d’ETS${neuves ? ' · ' + neuves + ' à lire' : ''}</h2><div class="stack">${data.annonces.map(a => card(esc(a.titre), esc(a.texte), '', a.lu ? '' : `<button class="cta" data-a="lire" data-v="${esc(a.id)}" style="margin-top:12px">Marquer comme lu</button>`)).join('')}</div>` : ''}`;
    },
    pass() {
      const faits = data.passages.filter(p => p.termine);
      return tete('Mes passages') + `<h2>À venir</h2><div class="stack">${prochains().length ? prochains().map(avecDetail).join('') : vide('Aucun passage prévu.')}</div>
        <h2>Réalisés</h2><div class="stack">${faits.length ? faits.map(avecDetail).join('') : vide('Aucun passage réalisé pour l’instant.')}</div>`;
    },
    docs() {
      if (!data.devis) return tete('Mes documents') + vide('Vos devis et factures seront bientôt disponibles ici.');
      const liste = data[filtre] || [];
      return tete('Mes documents') + `<div class="filters" style="margin-bottom:12px">${Object.keys(DOCS).map(k => `<button data-a="docs" data-v="${k}" class="${filtre === k ? 'on' : ''}" aria-pressed="${filtre === k}">${DOCS[k][0]}</button>`).join('')}</div><div class="stack">${liste.length ? liste.map(DOCS[filtre][1]).join('') : vide('Rien pour le moment.')}</div>`;
    },
    req() {
      if (!data.demandes) return tete('Mes demandes') + vide('Les demandes en ligne seront bientôt disponibles. En attendant, contactez ETS Entretien comme d’habitude.');
      return tete('Mes demandes') + `<form class="card pad service ${teinte(resa)}" data-f="resa"><p class="title" style="margin-bottom:10px">Réserver un passage</p><label class="f">Prestation<select name="service">${Object.keys(SERVICES).map(n => `<option${n === resa ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Jour souhaité<input type="date" name="jour" min="${dans(1)}" required></label><label class="f">Moment<select name="moment"><option>Matin</option><option>Après-midi</option><option>Peu importe</option></select></label><label class="f">Précision (facultatif)<input name="precision" maxlength="500"></label><button class="cta plein"${occupe ? ' disabled' : ''}>Demander ce créneau</button><p class="s mute" style="margin-top:8px">ETS confirme avant que le passage soit prévu.</p></form>
        <h2>Autre demande</h2><form class="card pad" data-f="demande"><label class="f">De quoi s’agit-il ?<select name="sujet">${['Jardin', 'Terrasse', 'Allée', 'Changer un créneau', 'Devis', 'Facture', 'Autre'].map(s => `<option${s === brouillon.sujet ? ' selected' : ''}>${s}</option>`).join('')}</select></label><label class="f">En quelques mots<textarea name="message" rows="3" maxlength="1000" required>${esc(brouillon.message)}</textarea></label><button class="cta plein"${occupe ? ' disabled' : ''}>Envoyer la demande</button></form>
        <h2>Suivi</h2><div class="stack">${data.demandes.length ? data.demandes.map(d => card(esc(d.sujet), esc(d.message) + '<br><span class="s">' + esc(jour(d.cree_le)) + '</span>', esc(d.etat))).map((h, i) => marquer(h, teinte(data.demandes[i].sujet))).join('') : vide('Aucune demande pour l’instant.')}</div>`;
    },
    moi() {
      const c = data.coords;
      return tete('Mon compte') + `<div class="stack">${card(esc(moi.nom), demo ? 'Compte d’exemple' : 'Client ETS Entretien')}
        ${c ? `<form class="card pad" data-f="coords"><label class="f">Téléphone<input type="tel" name="telephone" maxlength="30" value="${esc(c.telephone)}" autocomplete="tel"></label><label class="f">Adresse d’intervention<input name="adresse" maxlength="200" value="${esc(c.adresse)}" autocomplete="street-address"></label><button class="cta plein">Enregistrer mes coordonnées</button></form>` : ''}
        ${card('Comment déplacer un passage ?', 'Dans Passages, « Changer le créneau ». ETS confirme avant tout changement.')}
        ${card('Que préparer avant notre venue ?', 'Un accès au jardin et un point d’eau. Le café reste facultatif.')}
        <form class="card pad" data-f="mdp"><label class="f">Nouveau mot de passe<input type="password" name="mdp" minlength="8" autocomplete="new-password" required></label><button class="cta plein">Changer le mot de passe</button></form>
        <button class="cta dark plein" data-a="sortir">Se déconnecter</button>${demo ? '' : '<button class="lien" data-a="supprimer">Supprimer mon compte</button>'}</div>`;
    },
  };

  const faire = (f, m) => A.faire(f, m);
  const dire = m => A.dire(m);
  const rendre = () => A.rendre();
  const vers = t => A.aller(t);
  /* Fichier d'agenda lu par les téléphones et les ordinateurs, fabriqué sur place. */
  function agenda(p) {
    const net = t => String(t).replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ');
    const quand = p.date.replace(/-/g, '') + 'T' + p.heure.replace(':', '') + '00';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ETS//Client//FR', 'BEGIN:VEVENT', 'UID:' + p.id + '@ets', 'DTSTAMP:' + quand, 'DTSTART:' + quand, 'DURATION:PT1H', 'SUMMARY:' + net('ETS : ' + p.titre), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); l.download = 'passage-ets.ics'; l.click();
  }


  function envoi(f, v) {
    if (f.dataset.f === 'mdp') return faire(() => api.changerMotDePasse(v.mdp), 'Mot de passe changé.');
    if (f.dataset.f === 'coords') return faire(() => api.enregistrerCoordonnees(v.telephone.trim(), v.adresse.trim()), 'Coordonnées enregistrées.');
    if (f.dataset.f === 'resa') return faire(() => api.demander('Réservation ' + v.service, `Jour souhaité : ${new Date(v.jour + 'T12:00').toLocaleDateString('fr-FR')}, ${v.moment.toLowerCase()}. ${v.precision.trim()}`.trim()), 'Réservation demandée. ETS vous confirme le créneau.');
    // La saisie est gardée si l'envoi échoue.
    brouillon = v;
    faire(async () => { await api.demander(v.sujet, v.message.trim()); brouillon = { sujet: 'Jardin', message: '' }; }, 'Demande envoyée.');
  }
  function clic(a, v, b) {
    const trouve = id => data.passages.find(p => p.id === id);
    if (a === 'creneau') { const p = trouve(v); brouillon = { sujet: 'Changer un créneau', message: `Passage du ${jour(p.date)} à ${p.heure} : ` }; return vers('req'); }
    if (a === 'agenda') return agenda(trouve(v));
    if (a === 'docs') { filtre = v; return A.ici() === 'docs' ? rendre() : vers('docs'); }
    if (a === 'photos') return faire(async () => { photos[v] = await api.photos(v); });
    if (a === 'noter') return faire(() => api.noter(v, +b.dataset.n, ''), 'Merci pour votre note.');
    if (a === 'devis') {
      const [id, choix] = v.split('|'), d = data.devis.find(x => x.id === id);
      if (!confirm(choix === 'oui' ? 'Prévenir ETS que vous êtes d’accord avec ce devis ? La signature se fera ensuite.' : 'Prévenir ETS que vous ne donnez pas suite ?')) return;
      return faire(() => api.demander('Devis', `${choix === 'oui' ? 'Je suis d’accord avec' : 'Je ne donne pas suite à'} : ${d.objet} (${d.numero})`), 'ETS est prévenu.');
    }
    if (a === 'lire') return faire(() => api.lire(v));
    if (a === 'sortir') return faire(async () => { await A.sortir(); });
    if (a === 'supprimer' && confirm('Supprimer définitivement votre compte ? Cette action ne peut pas être annulée.')) return faire(async () => { await api.supprimerCompte(); await A.sortir(); });
  }
  return {
    ouvrir(qui, estDemo) { moi = qui; demo = estDemo; api = estDemo ? A.demoClient() : window.ETSClient; data = null; photos = {}; filtre = 'devis'; return (estDemo ? Promise.resolve() : api.demarrer()).then(charger); },
    charger, clic, envoi, vues: VUES, pret: () => !!data, empreinte: () => JSON.stringify(data),
  };
  async function charger() { data = await api.tout(); }
};

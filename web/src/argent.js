// « Gagner de l'argent » : de l'idée au premier client payé. Calculs exacts, tout reste sur l'appareil ; Aura n'est appelée que si la personne touche un bouton « avec Aura ».
import { esc, renderMarkdown } from './markdown.js';
import { argent, DEVISES, nombre } from './facture.js';
import { donner } from './creer/fichiers.js';
import { pdfPossible, versDocx, versPdf } from './creer/documents.js';

const CLE = 'aura-argent';
export const oublierArgent = () => { try { localStorage.removeItem(CLE); } catch { /* stockage fermé */ } };
const vide = () => ({ etape: 0, devise: 'FCFA', quoi: '', pour: '', ou: '', plus: '', talents: '', temps: '', cout: '', prix: '', fixes: '', ventes: '', depart: '', salaire: '', delai: '', contact: '', offre: '', contacts: [], faits: [], journal: [] });
const lire = () => { try { const v = JSON.parse(localStorage.getItem(CLE)); return v && typeof v === 'object' ? { ...vide(), ...v, contacts: Array.isArray(v.contacts) ? v.contacts : [], faits: Array.isArray(v.faits) ? v.faits : [], journal: Array.isArray(v.journal) ? v.journal : [] } : vide(); } catch { return vide(); } };

/** Chiffres d'un mois. `seuil` : ventes à partir desquelles on ne perd plus d'argent ; null quand chaque vente fait perdre. */
export function calculerProjet({ cout = 0, prix = 0, fixes = 0, ventes = 0, depart = 0, salaire = 0 }) {
  const rond = (n) => Math.round(n * 1000) / 1000, haut = (n) => Math.ceil(rond(n)), marge = rond(prix - cout), benefice = rond(marge * ventes - fixes);
  return { marge, taux: prix > 0 ? Math.round(marge / prix * 100) : 0, seuil: marge > 0 ? haut(fixes / marge) : null, benefice, objectif: marge > 0 ? haut((fixes + salaire) / marge) : null,
    retour: depart > 0 && benefice > 0 ? haut(depart / benefice) : null, prixMini: ventes > 0 ? rond(cout + fixes / ventes) : null, prixObjectif: ventes > 0 && salaire > 0 ? rond(cout + (fixes + salaire) / ventes) : null };
}
export const totaux = (j) => j.reduce((t, x) => { t[x.t] += x.m; t.reste = t.vente - t.depense; return t; }, { vente: 0, depense: 0, reste: 0 });
export function ecrireOffre(p) {
  const prix = nombre(p.prix, true);
  return [`*${p.quoi || 'Mon offre'}*`, p.pour && `Pour : ${p.pour}`, p.plus && `Ce que vous y gagnez : ${p.plus}`, prix > 0 && `Prix : ${argent(prix, p.devise)}`, p.delai && `Délai : ${p.delai}`, p.ou && `Lieu : ${p.ou}`, `Pour commander : ${p.contact || 'répondez à ce message'}`].filter(Boolean).join('\n');
}
const ETAPES = ['Idée', 'Prix', 'Offre', 'Clients', 'Ventes', 'Dossier'];
const ACTIONS = ['Montrer l’offre à 5 personnes qui en ont besoin et noter leurs remarques', 'Prendre 3 photos nettes de mon produit ou de mon travail', 'Mettre l’offre en statut WhatsApp', 'Envoyer l’offre à 10 personnes que je connais', 'Demander à chaque client content de me recommander à une personne', 'Relancer les intéressés deux jours après'];
const STATUTS = ['À contacter', 'Contacté', 'Intéressé', 'Client'];
const CHIFFRES = [['cout', 'Ce que me coûte une vente', 'matières, emballage, transport'], ['prix', 'Mon prix de vente', 'ce que paie le client'], ['ventes', 'Ventes prévues par mois', 'soyez prudent'], ['fixes', 'Frais fixes par mois', 'loyer, téléphone, abonnement'], ['depart', 'Argent nécessaire pour démarrer', 'outils, premier stock'], ['salaire', 'Ce que je veux gagner par mois', 'pour vous, une fois tout payé']];

export function redigerDossier(p) {
  const n = (k) => { const v = nombre(p[k] || '0', true); return Number.isNaN(v) ? 0 : v; }, c = calculerProjet(Object.fromEntries(CHIFFRES.map(([k]) => [k, n(k)]))), m = (x) => argent(x, p.devise), t = totaux(p.journal), propre = (x) => String(x ?? '').replace(/[|*`<>#[\]\r\n]+/g, ' ').trim();
  return [`# ${propre(p.quoi) || 'Mon projet'}`, [p.pour && `**Clients :** ${propre(p.pour)}`, p.ou && `**Lieu :** ${propre(p.ou)}`, p.plus && `**Avantage :** ${propre(p.plus)}`].filter(Boolean).join('\n'),
    n('prix') ? `## Les chiffres d’un mois\n\n| Élément | Montant |\n|---|---|\n| Prix de vente | ${m(n('prix'))} |\n| Coût d’une vente | ${m(n('cout'))} |\n| Gain par vente | ${m(c.marge)} |\n| Frais fixes | ${m(n('fixes'))} |\n| Ventes prévues | ${n('ventes')} |\n| Résultat prévu | ${m(c.benefice)} |\n| Ventes minimum pour ne rien perdre | ${c.seuil ?? 'impossible à ce prix'} |${n('depart') ? `\n| Argent de départ | ${m(n('depart'))} |` : ''}` : '',
    '## Mon offre', texteOffre(p).split('\n').map((l) => l.replace(/^\*(.+)\*$/, '**$1**')).join('\n'),
    p.contacts.length ? `## Mes contacts\n\n${STATUTS.map((s, i) => `- ${s} : ${p.contacts.filter((x) => x.s === i).length}`).join('\n')}` : '',
    p.journal.length ? `## Argent réel\n\n- Ventes : ${m(t.vente)}\n- Dépenses : ${m(t.depense)}\n- Reste : ${m(t.reste)}` : '',
    'Les montants prévus sont des estimations à partir de mes chiffres, pas des gains garantis.'].filter(Boolean).join('\n\n');
}
const texteOffre = (p) => p.offre.trim() || ecrireOffre(p);

export function renderArgent(body, { toast, partager, copier, demander, facture, demarches }) {
  const p = lire(); let md = '';
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(p)); } catch { /* plein ou fermé : le parcours reste utilisable */ } };
  const champ = (k, label, aide = '', plus = '') => `<div class="field"><label for="ar_${k}">${label}</label><input id="ar_${k}" class="input" data-k="${k}" maxlength="200" value="${esc(p[k])}" placeholder="${esc(aide)}" ${plus}></div>`;
  const val = (k) => { const v = nombre(p[k] || '0', true); return Number.isNaN(v) ? 0 : v; };
  const chiffres = () => Object.fromEntries(CHIFFRES.map(([k]) => [k, val(k)]));
  const m = (n) => `${n < 0 ? '-' : ''}${argent(Math.abs(n), p.devise)}`;
  const bilan = () => {
    const mauvais = CHIFFRES.find(([k]) => p[k].trim() && Number.isNaN(nombre(p[k], true))); if (mauvais) return `<p class="notice error">« ${mauvais[1]} » : écrivez seulement un nombre.</p>`;
    const x = chiffres(), c = calculerProjet(x); if (!x.prix) return '<p class="muted">Écrivez votre coût et votre prix : le résultat s’affiche ici.</p>';
    if (c.marge <= 0) return `<p class="notice error"><strong>À ce prix, vous ne gagnez rien.</strong> Une vente vous coûte ${m(x.cout)} et rapporte ${m(x.prix)}. Montez le prix ou baissez le coût.</p>`;
    return `<ul class="ar-bilan"><li><span>Gain par vente</span><strong>${m(c.marge)}</strong></li><li><span>Ventes minimum par mois pour ne rien perdre</span><strong>${c.seuil}</strong></li>${x.ventes ? `<li><span>Résultat prévu par mois</span><strong class="${c.benefice < 0 ? 'moins' : 'plus'}">${m(c.benefice)}</strong></li>` : ''}${c.retour ? `<li><span>Argent de départ récupéré en</span><strong>${c.retour} mois</strong></li>` : ''}${x.salaire ? `<li><span>Ventes par mois pour gagner ${m(x.salaire)}</span><strong>${c.objectif}</strong></li>` : ''}</ul>
      ${x.ventes && c.benefice < 0 ? `<p class="notice">Avec ${x.ventes} vente${x.ventes > 1 ? 's' : ''}, il faudrait vendre au moins à ${m(Math.ceil(c.prixMini))} pour ne rien perdre.</p>` : c.prixObjectif > x.prix ? `<p class="notice">Pour gagner ${m(x.salaire)} avec ${x.ventes} vente${x.ventes > 1 ? 's' : ''}, le prix devrait être d’au moins ${m(Math.ceil(c.prixObjectif))}.</p>` : ''}`;
  };
  const vues = [
    () => `<h3>Que voulez-vous vendre ?</h3>${champ('quoi', 'Produit ou service', 'Ex. : gâteaux d’anniversaire')}${champ('pour', 'Pour qui ?', 'Ex. : familles de mon quartier')}${champ('ou', 'Où ?', 'Ex. : Cocody, livraison possible')}${champ('plus', 'Pourquoi vous choisir ?', 'Ex. : livré le jour même')}
      <details class="ar-aide" ${p.quoi ? '' : 'open'}><summary>Je n’ai pas encore d’idée</summary>${champ('talents', 'Ce que je sais faire ou ce que je possède', 'Ex. : cuisiner, un téléphone, une moto')}${champ('temps', 'Mon temps et mon argent de départ', 'Ex. : 2 h par jour, 15 000 FCFA')}<button type="button" class="btn" data-ar="idees">Trouver des idées avec Aura</button></details>
      <p class="small muted">Méfiez-vous des gains « garantis » : ne payez jamais pour obtenir un travail, un client ou un prêt.</p>`,
    () => `<h3>Combien ça coûte, combien ça rapporte ?</h3><div class="field"><label for="arDevise">Monnaie</label><select id="arDevise" class="select">${DEVISES.map(([c]) => `<option ${c === p.devise ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="fa-deux">${CHIFFRES.map(([k, t, a]) => champ(k, t, a, 'inputmode="decimal"')).join('')}</div><div id="arBilan" aria-live="polite">${bilan()}</div>`,
    () => `<h3>Le message qui donne envie d’acheter</h3>${champ('delai', 'Délai', 'Ex. : prêt en 24 h')}${champ('contact', 'Comment commander', 'Ex. : WhatsApp 07 00 00 00 00')}<div class="field"><label for="arOffre">Votre offre (modifiable)</label><textarea id="arOffre" class="input" rows="8" maxlength="1500">${esc(texteOffre(p))}</textarea></div>
      <div class="row-gap"><button type="button" class="btn primary" data-ar="offre-partager">Partager</button><button type="button" class="btn" data-ar="offre-copier">Copier</button><button type="button" class="btn" data-ar="offre-refaire">Réécrire avec mes infos</button></div><div class="row-gap"><button type="button" class="btn" data-ar="offre-aura">Améliorer avec Aura</button><button type="button" class="btn" data-ar="affiche">Créer l’affiche avec Aura</button></div>`,
    () => `<h3>Vos premiers clients</h3><div class="ar-faits">${ACTIONS.map((a, i) => `<label><input type="checkbox" data-fait="${i}" ${p.faits.includes(i) ? 'checked' : ''}><span>${a}</span></label>`).join('')}</div>
      <h3>À qui en parler</h3><form id="arContact" class="ar-ligne"><input class="input" id="arNom" maxlength="60" required aria-label="Nom de la personne" placeholder="Ex. : Awa, tante Adjoua" autocomplete="off"><button class="btn" type="submit">Ajouter</button></form>
      <ul class="list">${p.contacts.map((c, i) => `<li class="item"><div class="grow">${esc(c.n)}</div><select class="select" data-statut="${i}" aria-label="Où en êtes-vous avec ${esc(c.n)}">${STATUTS.map((s, k) => `<option value="${k}" ${k === c.s ? 'selected' : ''}>${s}</option>`).join('')}</select><button type="button" class="btn small" data-ar="message" data-i="${i}">Écrire</button><button type="button" class="btn small" data-ar="oter-contact" data-i="${i}" aria-label="Retirer ${esc(c.n)}">✕</button></li>`).join('') || '<li class="muted small">Notez ici les personnes à contacter. La liste reste sur cet appareil.</li>'}</ul>`,
    () => { const t = totaux(p.journal); return `<h3>Votre argent réel</h3><ul class="ar-bilan"><li><span>Ventes</span><strong>${m(t.vente)}</strong></li><li><span>Dépenses</span><strong>${m(t.depense)}</strong></li><li><span>Reste</span><strong class="${t.reste < 0 ? 'moins' : 'plus'}">${m(t.reste)}</strong></li></ul>
      <form id="arMouvement" class="ar-mouvement"><select id="arType" class="select" aria-label="Type"><option value="vente">Vente</option><option value="depense">Dépense</option></select><input id="arLibelle" class="input" maxlength="80" required aria-label="Quoi" placeholder="Ex. : 2 gâteaux" autocomplete="off"><input id="arMontant" class="input" inputmode="decimal" maxlength="16" required aria-label="Montant" placeholder="Montant" autocomplete="off"><button class="btn primary" type="submit">Noter</button></form>
      <ul class="list">${p.journal.map((x, i) => `<li class="item"><div class="grow"><div>${esc(x.d)}</div><div class="s">${esc(x.j)} · ${x.t === 'vente' ? 'Vente' : 'Dépense'}</div></div><strong>${x.t === 'vente' ? '+' : '-'}${argent(x.m, p.devise)}</strong><button type="button" class="btn small" data-ar="oter-mouvement" data-i="${i}" aria-label="Retirer ${esc(x.d)}">✕</button></li>`).reverse().slice(0, 60).join('')}</ul>
      <div class="row-gap"><button type="button" class="btn" data-ar="facture">Faire un devis ou une facture</button></div>`; },
    () => { md = redigerDossier(p); return `<div class="body fa-doc">${renderMarkdown(md).html}</div><div class="row-gap"><button type="button" class="btn primary" data-ar="pdf">PDF</button><button type="button" class="btn" data-ar="word">Word</button><button type="button" class="btn" data-ar="dossier-partager">Partager</button></div>
      <div class="row-gap"><button type="button" class="btn" data-ar="avis">Avis d’expert avec Aura</button><button type="button" class="btn" data-ar="presentation">PowerPoint avec Aura</button><button type="button" class="btn" data-ar="demarches">Déclarer mon activité</button></div><p><button type="button" class="link-btn" data-ar="effacer">Effacer ce parcours</button></p>`; },
  ];
  const peindre = (haut = true) => {
    body.innerHTML = `<p class="small muted">De l’idée au premier client payé, étape par étape. Tout reste sur cet appareil.</p><div class="ar-etapes" role="tablist" aria-label="Étapes">${ETAPES.map((t, i) => `<button type="button" role="tab" class="chip" data-etape="${i}" aria-selected="${i === p.etape}">${i + 1}. ${t}</button>`).join('')}</div>
      <div class="ar-vue">${vues[p.etape]()}</div><div class="ar-suite">${p.etape ? '<button type="button" class="btn" data-ar="avant">Retour</button>' : '<span></span>'}${p.etape < ETAPES.length - 1 ? `<button type="button" class="btn primary" data-ar="apres">Suivant : ${ETAPES[p.etape + 1]}</button>` : ''}</div>`;
    if (haut) body.scrollTop = 0; body.querySelector('[aria-selected="true"]').scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  const aller = (i) => { p.etape = i; garder(); peindre(); };
  const resume = () => `Mon projet : ${p.quoi || '(à trouver)'}${p.pour ? `, pour ${p.pour}` : ''}${p.ou ? `, à ${p.ou}` : ''}${p.plus ? `. Mon avantage : ${p.plus}` : ''}.`;
  body.oninput = (e) => {
    const t = e.target;
    if (t.dataset.k) { p[t.dataset.k] = t.value; if (body.querySelector('#arBilan')) body.querySelector('#arBilan').innerHTML = bilan(); garder(); }
    if (t.id === 'arOffre') { p.offre = t.value; garder(); }
  };
  body.onchange = (e) => {
    const t = e.target;
    if (t.id === 'arDevise') { p.devise = t.value; garder(); body.querySelector('#arBilan').innerHTML = bilan(); }
    if (t.dataset.fait) { const i = Number(t.dataset.fait); p.faits = t.checked ? [...new Set([...p.faits, i])] : p.faits.filter((x) => x !== i); garder(); }
    if (t.dataset.statut) { p.contacts[Number(t.dataset.statut)].s = Number(t.value); garder(); }
  };
  body.onsubmit = (e) => {
    e.preventDefault();
    if (e.target.id === 'arContact') { if (p.contacts.length >= 200) return toast('200 personnes au maximum.', true); const n = body.querySelector('#arNom').value.trim(); if (!n) return; p.contacts.push({ n, s: 0 }); garder(); peindre(false); body.querySelector('#arNom').focus(); }
    if (e.target.id === 'arMouvement') {
      const x = nombre(body.querySelector('#arMontant').value, true), d = body.querySelector('#arLibelle').value.trim(); if (!(x > 0)) return toast('Le montant doit être un nombre.', true); if (!d) return;
      if (p.journal.length >= 1000) return toast('1 000 lignes au maximum : faites un PDF du dossier, puis effacez les anciennes.', true);
      p.journal.push({ t: body.querySelector('#arType').value === 'depense' ? 'depense' : 'vente', d, m: x, j: new Date().toLocaleDateString('fr-FR') }); garder(); peindre(false); toast('Noté.');
    }
  };
  body.onclick = (e) => {
    const et = e.target.closest('[data-etape]'); if (et) return aller(Number(et.dataset.etape));
    const b = e.target.closest('[data-ar]'); if (!b) return; const a = b.dataset.ar, i = Number(b.dataset.i);
    if (a === 'avant') return aller(p.etape - 1);
    if (a === 'apres') return aller(p.etape + 1);
    if (a === 'idees') return demander(`Je cherche une activité honnête et légale pour gagner de l'argent. Ce que je sais faire ou possède : ${p.talents || 'à me demander'}. Mon temps et mon argent de départ : ${p.temps || 'à me demander'}.${p.ou ? ` Mon lieu : ${p.ou}.` : ''} Propose 5 idées réalistes, de la plus simple à lancer à la plus longue. Pour chacune : qui paie, ce qu'il faut pour commencer, le premier pas à faire aujourd'hui et le principal risque. N'invente aucun chiffre et ne promets aucun gain.`);
    if (a === 'offre-partager') return partager(texteOffre(p));
    if (a === 'offre-copier') return copier(texteOffre(p));
    if (a === 'offre-refaire') { p.offre = ''; garder(); return peindre(false); }
    if (a === 'offre-aura') return demander(`${resume()} Améliore ce message de vente pour WhatsApp : court, clair, honnête, sans promesse ni information inventée. Donne deux versions.\n\n${texteOffre(p)}`);
    if (a === 'affiche') { if (!p.quoi) return toast('Écrivez d’abord ce que vous vendez, à l’étape 1.', true); return demander(`Crée une image publicitaire réaliste et appétissante pour : ${p.quoi}${p.pour ? `, destinée à ${p.pour}` : ''}. Sans texte ni logo sur l'image.`); }
    if (a === 'message') return partager(`Bonjour ${p.contacts[i].n}, j’espère que vous allez bien. Je me lance et j’ai pensé à vous :\n\n${texteOffre(p)}\n\nEst-ce que cela vous intéresse, vous ou quelqu’un que vous connaissez ?`);
    if (a === 'oter-contact') { p.contacts.splice(i, 1); garder(); return peindre(false); }
    if (a === 'oter-mouvement') { if (!confirm(`Retirer « ${p.journal[i].d} » ?`)) return; p.journal.splice(i, 1); garder(); return peindre(false); }
    if (a === 'facture') return facture();
    if (a === 'demarches') return demarches();
    if (a === 'dossier-partager') return partager(md, true);
    if (a === 'avis') return demander(`Voici mon projet. Donne un avis d'expert honnête : les trois points les plus risqués, comment vérifier chacun à petit prix, et mes trois prochaines actions cette semaine. N'invente aucun chiffre.\n\n${md}`);
    if (a === 'presentation') return demander(`Crée une présentation PowerPoint de 7 diapositives pour convaincre un partenaire ou un prêteur, uniquement avec ces informations :\n\n${md}`);
    if (a === 'effacer') { if (!confirm('Effacer ce parcours de cet appareil ?')) return; oublierArgent(); Object.assign(p, vide()); return peindre(); }
    const nom = `Projet ${p.quoi || 'Aura'}`.slice(0, 60);
    if (a === 'pdf' && pdfPossible(md)) return donner(versPdf(md, nom), `${nom}.pdf`, 'application/pdf');
    if (a === 'pdf') toast('Cette écriture n’est pas possible en PDF : voici le fichier Word.');
    if (a === 'pdf' || a === 'word') return donner(versDocx(md), `${nom}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  };
  peindre();
}

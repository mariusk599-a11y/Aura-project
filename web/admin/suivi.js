// Console — À améliorer : retrouver la réponse dans sa conversation, la corriger, et voir où la correction resservira.
import { nomModele } from './clair.js';
import { esc } from '../src/markdown.js';

const SIGNAL = { avis_negatif: ['bad', 'Avis négatif'], contestee: ['bad', 'Contestée juste après'], echec: ['bad', 'Réponse interrompue'], abstention: ['', 'Sans information fiable'], lente: ['', 'Plus de 20 secondes'], avis_positif: ['ok', 'Avis positif'] };
const MOTIF = { faux: 'Incorrect', source_absente: 'Source manquante', incomplet: 'Incomplet', hors_sujet: 'Hors sujet', trop_long: 'Trop long', utile: 'Utile' };
const secondes = (v) => (v == null ? '—' : `${(Number(v) / 1000).toFixed(1).replace('.', ',')} s`);
const s = (n) => (n > 1 ? 's' : '');
/** Prérempli sans ce qui pourrait désigner quelqu'un. */
const sansPerso = (t) => String(t ?? '').replace(/\S+@\S+/g, '').replace(/\+?\d[\d .-]{7,}\d/g, '').replace(/\s+/g, ' ').trim().slice(0, 300);

export async function suivi(el, { api, table, dt, toast, aider }) {
  const f = { jours: 30, etat: 'a_revoir' }; let d = null, manque = [], sujets = [], q = { days: [] }, travaux = [];
  const $ = (x) => el.querySelector(x);
  el.innerHTML = `<section class="card"><h1>À améliorer</h1><p class="muted small">Retrouvez une réponse dans sa conversation, écrivez la correction une fois : Aura la suivra dans les autres conversations quand une question semblable revient.</p>
      <div class="row-gap"><label class="small">Période <select id="suJours" class="select"><option value="7">7 jours</option><option value="30" selected>30 jours</option><option value="90">90 jours</option></select></label></div>
      <p><button type="button" class="btn primary" data-su="aide">Corriger avec l’assistant</button></p><h2>Par quoi commencer</h2><div id="suPriorites"></div></section>
    <section class="card"><h2>Suivi des réponses</h2><div class="row-gap" role="group" aria-label="Réponses à afficher">${[['a_revoir', 'À revoir'], ['traitees', 'Traitées'], ['bien', 'Appréciées']].map(([k, n]) => `<button type="button" class="btn small" data-su="filtre" data-v="${k}" aria-pressed="${k === f.etat}">${n}</button>`).join('')}</div>
      <p class="muted small">Vos propres conversations s’affichent en entier. Pour les autres personnes, seul l’échange qu’elles ont noté est visible, comme l’annonce la politique de confidentialité.</p><div id="suListe"></div></section>
    <section class="card"><div class="row-between"><h2>Vos corrections</h2><button type="button" class="btn small" data-su="nouvelle">Ajouter</button></div><div id="suNouvelle"></div>
      <form id="suEssai" class="row-gap"><input name="q" class="input" maxlength="500" required minlength="3" aria-label="Question à essayer" placeholder="Essayer une question…"><button class="btn small">Essayer</button></form><p id="suEssaiR" class="small" role="status"></p><div id="suCorrections"></div></section>
    <section class="card"><h2>À réparer dans le programme</h2><p class="muted small">Les défauts qu’une consigne ne peut pas corriger. Copiez la liste pour la donner à la personne qui modifie Aura.</p><div class="row-gap"><button type="button" class="btn small" data-su="copier">Copier la liste</button></div><div id="suTravaux"></div></section>
    <section class="card"><h2>Questions sans réponse</h2><p class="muted small">Depuis le 28 décembre 2026, sans nom d’utilisateur : seulement les questions où la personne n’a reçu aucune réponse. Les plus demandées en premier.</p><div id="suManque"></div></section>
    <section class="card"><h2>Compétences à ajouter</h2><p class="muted small">Quand Aura n’a pas de compétence pour un travail demandé, elle note le sujet en quelques mots, sans le message ni la personne. « Garder » le met dans la liste « À réparer dans le programme ». Aura n’ajoute rien seule.</p><div id="suSujets"></div></section>
    <section class="card"><h2>Les chiffres, jour par jour</h2><p class="muted small">Avec source : une source est citée. Par l’IA : réponse rédigée par un modèle. Sans information : Aura a dit qu’elle ne savait pas.</p><div id="suJour"></div></section>`;

  const formulaire = (c, message = '') => `<form class="su-form" data-message="${esc(message)}" data-id="${esc(c.id ?? '')}">
      <label>Question concernée<input name="question" class="input" required minlength="3" maxlength="300" value="${esc(c.question ?? '')}"><span class="help">Gardez-la générale : retirez les noms et les détails personnels.</span></label>
      <label>Autres façons de la poser (une par ligne)<textarea name="formulations" class="textarea" rows="3" maxlength="1500">${esc(c.formulations ?? '')}</textarea></label>
      <label>Ce qu’Aura doit répondre ou respecter<textarea name="consigne" class="textarea" rows="4" required minlength="10" maxlength="1500">${esc(c.consigne ?? '')}</textarea><span class="help">Vérifiez l’information sur une source fiable : Aura vous fera confiance.</span></label>
      <div class="row-gap"><button class="btn primary small">Enregistrer la correction</button><button type="button" class="btn small" data-su="annuler">Annuler</button></div></form>`;
  const peindreListe = () => {
    const l = d.liste.filter((r) => (f.etat === 'bien' ? r.signal === 'avis_positif' : r.signal !== 'avis_positif' && (f.etat === 'traitees' ? r.statut : !r.statut)));
    $('#suListe').innerHTML = l.map((r) => `<article class="su-rep" data-m="${esc(r.id)}"><p class="row-gap"><span class="pill ${SIGNAL[r.signal]?.[0] ?? ''}">${SIGNAL[r.signal]?.[1] ?? ''}</span>${r.reason && MOTIF[r.reason] ? `<span class="pill">${MOTIF[r.reason]}</span>` : ''}<span class="muted small">${dt(r.created_at)}</span></p>
        <p class="small"><b>${r.a_moi ? `Conversation « ${esc(r.titre || 'Sans titre')} »` : 'Conversation d’une autre personne'}</b> · réponse ${r.position} sur ${r.total}</p>
        <p><b>Question :</b> ${esc(r.question ?? '')}</p><p class="small muted">${esc(r.reponse ?? '')}…</p>${r.comment ? `<p class="small"><b>Commentaire :</b> ${esc(r.comment)}</p>` : ''}
        <div class="row-gap"><button type="button" class="btn small" data-su="voir" aria-expanded="false">Voir dans la conversation</button>${r.signal === 'avis_positif' ? '' : r.statut ? `<span class="small">${r.statut === 'corrigee' ? 'Corrigée' : 'Rien à faire'}</span><button type="button" class="btn small" data-su="reprendre">Revoir</button>` : '<button type="button" class="btn small primary" data-su="corriger">Corriger</button><button type="button" class="btn small" data-su="rien">Rien à faire</button>'}</div><div class="su-zone"></div></article>`).join('')
      || `<p class="muted">${f.etat === 'a_revoir' ? 'Rien à revoir pour le moment.' : 'Aucune réponse ici.'}</p>`;
    if (!d.a_moi) $('#suListe').insertAdjacentHTML('beforeend', '<p class="small"><b>Vos conversations n’apparaissent pas encore.</b> Dans Aura, ouvrez Réglages puis connectez-vous avec votre compte administrateur : les suivantes seront suivies ici.</p>');
  };
  const peindreCorrections = () => {
    $('#suCorrections').innerHTML = d.corrections.map((c) => `<article class="su-rep" data-c="${esc(c.id)}"><p><b>${esc(c.question)}</b></p><p class="small">${esc(c.consigne)}</p><p class="muted small">${c.actif ? '' : 'En pause · '}${c.usages ? `Utilisée ${c.usages} fois, la dernière le ${dt(c.dernier_usage)}` : 'Pas encore utilisée'}</p>
        <div class="row-gap"><button type="button" class="btn small" data-su="modifier">Modifier</button><button type="button" class="btn small" data-su="pause">${c.actif ? 'Mettre en pause' : 'Remettre en service'}</button><button type="button" class="btn small danger" data-su="supprimer">Supprimer</button></div><div class="su-zone"></div></article>`).join('') || '<p class="muted">Aucune correction pour le moment.</p>';
  };
  const peindre = () => {
    const g = d.signaux, revoir = d.liste.filter((r) => !r.statut && r.signal !== 'avis_positif').length, top = manque.filter((m) => m.count > 1)[0], p = [];
    if (revoir) p.push(`<b>${revoir} réponse${s(revoir)} à relire</b> dans la liste ci-dessous.`);
    if (top) p.push(`<b>Question demandée ${top.count} fois sans réponse :</b> « ${esc(top.question)} ». Écrivez une correction ou une fiche.`);
    if (g.contestee) p.push(`<b>${g.contestee} réponse${s(g.contestee)} contestée${s(g.contestee)}</b> par la personne juste après, sur ${d.total}.`);
    if (g.abstention) p.push(`<b>${g.abstention} fois</b>, Aura a dit ne pas avoir d’information fiable.`);
    if (g.lente) p.push(`<b>${g.lente} réponse${s(g.lente)} de plus de 20 secondes</b> : voyez l’ordre des modèles dans « Modèles d’IA ».`);
    if (g.echec) p.push(`<b>${g.echec} réponse${s(g.echec)} interrompue${s(g.echec)}</b>.`);
    $('#suPriorites').innerHTML = p.length ? `<ol>${p.map((x) => `<li>${x}</li>`).join('')}</ol>` : '<p class="muted">Aucun problème repéré sur cette période.</p>';
    peindreListe(); peindreCorrections();
    $('#suTravaux').innerHTML = travaux.map((t) => `<article class="su-rep" data-t="${esc(t.id)}"><p><b>${esc(t.titre)}</b></p><p class="small">${esc(t.detail)}</p><div class="row-gap"><span class="muted small">${t.faite ? 'Réparé · ' : ''}${dt(t.cree_le)}</span><button type="button" class="btn small" data-su="faite">${t.faite ? 'Remettre à réparer' : 'C’est réparé'}</button></div></article>`).join('') || '<p class="muted">Rien à réparer pour le moment.</p>';
    el.querySelector('[data-su="copier"]').hidden = !travaux.some((t) => !t.faite);
    $('#suManque').innerHTML = manque.slice(0, 30).map((m, i) => `<article class="su-rep" data-q="${i}"><p>${esc(m.question)}</p><div class="row-gap"><span class="muted small">${m.count} fois · ${dt(m.last)}</span><button type="button" class="btn small" data-su="repondre">Écrire la réponse</button></div><div class="su-zone"></div></article>`).join('') || '<p class="muted">Aucune pour le moment.</p>';
    $('#suSujets').innerHTML = sujets.map((x) => `<article class="su-rep" data-s="${esc(x.sujet)}"><p><b>${esc(x.sujet)}</b></p><div class="row-gap"><span class="muted small">${x.demandes} fois · ${dt(x.dernier).split(' ')[0]}</span><button type="button" class="btn small primary" data-su="garder">Garder</button><button type="button" class="btn small" data-su="ecarter">Écarter</button></div></article>`).join('') || '<p class="muted">Aucun sujet pour le moment.</p>';
    $('#suJour').innerHTML = table(['Jour', 'Réponses', 'Avec source', 'Par l’IA', 'Sans information', 'Interrompues', 'Durée habituelle', 'Les plus lentes', 'Avis +', 'Avis −'], q.days.map((j) => `<tr><td>${esc(j.jour)}</td><td>${j.reponses}</td><td>${j.sourcees}</td><td>${j.generees_modele}</td><td>${j.abstentions}</td><td>${j.echecs}</td><td>${secondes(j.latence_mediane_ms)}</td><td>${secondes(j.latence_p95_ms)}</td><td>${j.avis_utiles}</td><td>${j.avis_negatifs}</td></tr>`));
  };
  const charger = async () => { [d, manque, q, travaux, sujets] = await Promise.all([api('suivi', { jours: f.jours }), api('unanswered_list').catch(() => []), api('quality_report').catch(() => ({ days: [] })), api('reparations_lire').then((l) => (Array.isArray(l) ? l : [])).catch(() => []), api('sujets_lire').then((l) => (Array.isArray(l) ? l : [])).catch(() => [])]); peindre(); };

  // Ce qu'Aura a trouvé, gardé, cité ou écarté : pour savoir à quelle étape la réponse a échoué.
  const ETATS = [['utilisee', 'Citées dans la réponse'], ['retenue', 'Données à Aura, non citées'], ['ecartee', 'Écartées']], RANGS = { A: 'officiel', B: 'référence', C: 'à recouper', D: 'indice', E: 'à écarter' };
  const lien = (o) => (/^https?:\/\//.test(o.url ?? '') ? `<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.titre)}</a>` : esc(o.titre));
  const suiviPreuves = (x) => {
    const l = Array.isArray(x.preuves) ? x.preuves : []; if (!l.length) return '<p class="small muted">Aucune page notée pour cette réponse : elle date d’avant ce suivi, ou Aura a répondu de mémoire.</p>';
    return `<div class="su-preuves">${x.piste ? `<p><b>Où chercher :</b> ${esc(x.piste)}</p>` : ''}${ETATS.map(([e, nom]) => { const s = l.filter((o) => o.etat === e); return s.length ? `<h4>${nom} (${s.length})</h4><ul>${s.map((o) => `<li>${RANGS[o.rang] ? `<span class="su-rang" title="${RANGS[o.rang]}">${esc(o.rang)}</span>` : ''}<span>${lien(o)}<span class="muted small"> · ${esc(o.motif || o.raison)}${o.lue && o.origine === 'web' ? ' · page ouverte' : ''}</span></span></li>`).join('')}</ul>` : ''; }).join('')}
      <p class="muted small">A officiel · B référence · C à recouper · D indice · E à écarter</p></div>`;
  };
  const voir = async (art, b) => {
    const z = art.querySelector('.su-zone'); if (z.dataset.vue) { z.innerHTML = ''; delete z.dataset.vue; b.setAttribute('aria-expanded', 'false'); return; }
    const x = await api('suivi_detail', { message_id: art.dataset.m }); z.dataset.vue = '1'; b.setAttribute('aria-expanded', 'true');
    z.innerHTML = `<div class="su-fil" tabindex="0" role="region" aria-label="Extrait de la conversation">${x.messages.map((m) => `<div class="su-msg ${m.role === 'user' ? 'moi' : ''} ${m.cible ? 'cible' : ''}"><span class="muted small">${m.role === 'user' ? 'Question' : m.cible ? 'La réponse à revoir' : 'Aura'} · ${dt(m.le)}</span><p>${esc(m.texte)}</p></div>`).join('')}</div>
      <p class="small muted">Réponse ${x.position} sur ${x.total} · ${secondes(x.latence_ms)} · ${esc(nomModele(x.modele).nom)}${x.competence ? ` · compétence ${esc(x.competence)}` : ''}</p>${x.sources.length ? `<p class="small"><b>Sources citées :</b> ${x.sources.map((o) => (/^https:\/\//.test(o.url ?? '') ? `<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.titre)}</a>` : esc(o.titre))).join(' · ')}</p>` : '<p class="small muted">Aucune source citée.</p>'}${suiviPreuves(x)}`;
    const c = z.querySelector('.cible'), fil = z.querySelector('.su-fil'); if (c) fil.scrollTop = c.offsetTop - fil.offsetTop - 8;
  };
  const ouvrir = (z, c, message) => { z.innerHTML = formulaire(c, message); delete z.dataset.vue; z.querySelector(c.question ? '[name="consigne"]' : '[name="question"]').focus(); };
  el.onclick = async (e) => {
    const b = e.target.closest('[data-su]'); if (!b) return; const art = b.closest('.su-rep'), z = art?.querySelector('.su-zone'), r = d?.liste.find((x) => x.id === art?.dataset.m), c = d?.corrections.find((x) => x.id === art?.dataset.c);
    b.disabled = true;
    try {
      switch (b.dataset.su) {
        case 'aide': aider(); break;
        case 'faite': { const t = travaux.find((x) => x.id === art.dataset.t); await api('reparation_faite', { id: t.id, faite: !t.faite }); await charger(); break; }
        case 'copier': await navigator.clipboard.writeText(travaux.filter((t) => !t.faite).map((t, i) => `${i + 1}. ${t.titre}\n${t.detail}`).join('\n\n')); toast('Liste copiée.'); break;
        case 'garder': case 'ecarter': await api('sujet_choix', { sujet: art.dataset.s, garder: b.dataset.su === 'garder' }); toast(b.dataset.su === 'garder' ? 'Sujet ajouté à la liste des travaux.' : 'Sujet écarté.'); await charger(); break;
        case 'filtre': f.etat = b.dataset.v; el.querySelectorAll('[data-su="filtre"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); peindreListe(); break;
        case 'voir': await voir(art, b); break;
        case 'corriger': ouvrir(z, { question: sansPerso(r.question) }, r.id); break;
        case 'repondre': ouvrir(z, { question: sansPerso(manque[Number(art.dataset.q)].question) }); break;
        case 'nouvelle': ouvrir($('#suNouvelle'), {}); break;
        case 'modifier': ouvrir(z, c); break;
        case 'annuler': b.closest('form').remove(); break;
        case 'rien': case 'reprendre': await api('suivi_statut', { message_id: r.id, statut: b.dataset.su === 'rien' ? 'ignoree' : 'a_revoir' }); await charger(); break;
        case 'pause': await api('correction_actif', { id: c.id, actif: !c.actif }); await charger(); break;
        case 'supprimer': if (confirm('Supprimer cette correction ? Aura ne la suivra plus.')) { await api('correction_supprimer', { id: c.id }); await charger(); } break;
      }
    } catch (err) { toast(err.message, true); }
    b.disabled = false;
  };
  el.onchange = async (e) => { if (e.target.id === 'suJours') { f.jours = Number(e.target.value); try { await charger(); } catch (err) { toast(err.message, true); } } };
  el.onsubmit = async (e) => {
    const F = e.target; if (!F.matches('.su-form, #suEssai')) return; e.preventDefault(); const v = Object.fromEntries(new FormData(F)), b = F.querySelector('.btn'); b.disabled = true;
    try {
      if (F.id === 'suEssai') { const { correction: c } = await api('correction_essai', { question: v.q }); $('#suEssaiR').textContent = c ? `Aura suivra la correction « ${c.question} ».` : 'Aucune correction ne s’applique : Aura répondra comme d’habitude.'; }
      else { await api('correction_enregistrer', { id: F.dataset.id || null, message_id: F.dataset.message || null, question: v.question, formulations: v.formulations, consigne: v.consigne }); toast('Correction enregistrée. Aura la suit dans une minute environ.'); await charger(); }
    } catch (err) { toast(err.message, true); }
    b.disabled = false;
  };
  await charger();
}

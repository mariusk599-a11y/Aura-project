// Choix dans la conversation : quand Aura attend une décision, les réponses possibles sont des boutons. Écrire sa réponse marche aussi.
/** Les phrases viennent du serveur (`_shared/actions_admin.ts`) ; un test vérifie qu'elles restent les mêmes. `ecrire` : la personne complète elle-même. */
export function choixDe(texte) {
  const t = String(texte ?? '');
  if (/^\*\*Voici l'e-mail\. Il n'est pas encore envoyé\.\*\*/.test(t)) return [{ nom: 'Envoyer', dire: 'Oui, envoie', fort: true }, { nom: 'Modifier', ecrire: 'Change ' }, { nom: 'Annuler', dire: 'Non, annule' }];
  if (/Rien n'est encore programmé\. Vous confirmez \?/.test(t)) return [{ nom: 'Confirmer', dire: 'Oui, je confirme', fort: true }, { nom: 'Annuler', dire: 'Non, annule' }];
  // Point du jour (`_shared/assistant_admin.ts`) : le code à 6 chiffres se tape ici, il n'est jamais envoyé dans la discussion.
  if (/^\*\*Votre point du jour\*\*/.test(t) && /entrez votre code à 6 chiffres\.\s*$/.test(t)) return [{ nom: 'Entrer mon code', code: true, fort: true }];
  // Objectif suivi (`_shared/objectif.ts`).
  if (/Je vous accompagne jusqu'au résultat \?\s*$/.test(t)) return [{ nom: 'Commencer', dire: 'Oui, commençons', fort: true }, { nom: 'Modifier', ecrire: 'Change ' }, { nom: 'Non merci', dire: 'Non merci' }];
  if (/Votre objectif est-il atteint \?\s*$/.test(t)) return [{ nom: 'Oui, atteint', dire: "Oui, c'est atteint", fort: true }, { nom: 'Pas encore', dire: 'Pas encore' }];
  const e = /\*\*Étape \d+ sur \d+ : (.{1,200}?)\*\*[\s\S]*Où en êtes-vous \?\s*$/.exec(t);
  if (e) return [{ nom: "C'est fait", dire: "C'est fait", fort: true }, { nom: 'Aide-moi', dire: `Aide-moi pour cette étape : ${e[1]}` }, { nom: 'Je suis bloqué', dire: 'Je suis bloqué' }];
  // Test de voix (`_shared/essai_voix.ts`) : `lire` ouvre le micro, qui s'arrête seul à la fin de la phrase.
  if (/\*\*Phrase \d{1,2} sur \d{1,2}\*\*\n\n\*\*« [^\n]+ »\*\*\s*$/.test(t)) return [{ nom: 'Lire la phrase', lire: true, fort: true }, { nom: 'Passer', dire: 'Passer' }, { nom: 'Arrêter', dire: 'Arrête le test' }];
  const m = /^Quand dois-je vous rappeler « (.{1,300}?) » \?/.exec(t);
  return m ? [['Dans 1 heure', 'dans 1 heure'], ['Ce soir à 19 h', 'ce soir à 19 h'], ['Demain à 9 h', 'demain à 9 h']].map(([nom, q]) => ({ nom, dire: `Rappelle-moi ${q} : ${m[1]}` })).concat({ nom: 'Autre moment', ecrire: `Rappelle-moi  : ${m[1]}`, place: 13 }) : [];
}
/** Boutons sous la réponse ; le style les cache dès qu'un message suit. */
export function poserChoix(li, texte, { dire, ecrire, lire, code }) {
  li.querySelector('.choix-action')?.remove(); const l = choixDe(texte); if (!l.length) return;
  const d = document.createElement('div'); d.className = 'choix-action'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Votre choix');
  for (const c of l) { const b = document.createElement('button'); b.type = 'button'; b.className = `btn${c.fort ? ' primary' : ''}`; b.textContent = c.nom; if (c.lire) b.dataset.lire = ''; b.onclick = () => c.lire ? lire() : c.code ? formulaireCode(d, code) : c.dire ? dire(c.dire) : ecrire(c.ecrire, c.place ?? c.ecrire.length); d.append(b); }
  li.querySelector('.body').after(d);
}
/** Le code remplace le bouton ; juste, la demande est relancée. `code(valeur)` lève une erreur lisible s'il est refusé. */
function formulaireCode(d, code) {
  d.innerHTML = '<form class="code-admin"><label for="codeAdmin">Code de votre application de sécurité</label><div class="row-gap"><input id="codeAdmin" class="input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required><button type="submit" class="btn primary">Valider</button></div><p role="alert" class="small"></p></form>';
  const f = d.querySelector('form'), champ = f.querySelector('input'), b = f.querySelector('button'); champ.focus();
  f.onsubmit = async (e) => { e.preventDefault(); b.disabled = true; try { await code(champ.value.trim()); } catch (x) { f.querySelector('[role="alert"]').textContent = x.message; b.disabled = false; champ.select(); } };
}

// Mode hors ligne (aucun serveur configuré ou pas de réseau) : outils locaux réellement utiles, sans IA.
// Chaque réponse l'indique clairement : il ne s'agit pas d'une réponse de l'intelligence artificielle.
export const OFFICIAL = [
  { n: 1, type: 'local', title: 'Service Public de Côte d’Ivoire — démarches des particuliers', url: 'https://servicepublic.gouv.ci/', publisher: 'Gouvernement de Côte d’Ivoire', snippet: 'Portail officiel des démarches administratives.' },
  { n: 2, type: 'local', title: 'CEPICI — guichet unique de création d’entreprise', url: 'https://cepici.ci/creation-entreprise', publisher: 'CEPICI', snippet: 'Création d’entreprise et formalités.' },
  { n: 3, type: 'local', title: 'Ministère de la Fonction publique', url: 'https://www.fonctionpublique.gouv.ci/', publisher: 'Gouvernement de Côte d’Ivoire', snippet: 'Concours, carrière et démarches des agents publics.' },
];
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(Math.round(n)).replace(/\u202f/g, ' ');
const today = () => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Africa/Abidjan' }).format(new Date());

export function demoModeOf(message, mode) {
  if (mode) return mode;
  const m = message.toLowerCase();
  if (/budget|d[ée]penses|revenus/.test(m) || budgetTable(message).length >= 2) return 'budget';
  if (/lettre|courrier|demande de|motivation/.test(m)) return 'courrier';
  if (/fiche de cours|le[çc]on|pr[ée]paration de cours/.test(m)) return 'cours';
  if (/panne|ne marche plus|ne d[ée]marre|fuite|court-circuit/.test(m)) return 'panne';
  if (/corrige|r[ée][ée]cri|reformule/.test(m)) return 'reecriture';
  if (/r[ée]sum/.test(m) || m.length > 700) return 'resume';
  if (/passeport|cni|acte de naissance|casier|cnps|imp[oô]t|entreprise|sarl|d[ée]marche|concours/.test(m)) return 'demarche';
  if (/html|site|page web|code|application/.test(m)) return 'code';
  return 'aide';
}

export function budgetTable(text) {
  const rows = [];
  for (const line of text.split(/\n|;/)) {
    const m = /^\s*[-•*]?\s*(.+?)\s*[:=]?\s*(-?\d[\d\s.,]*)\s*(f\s?cfa|fcfa|xof|f)?\s*$/i.exec(line);
    if (!m) continue;
    const label = m[1].replace(/[:\-–]+$/, '').trim();
    const amount = Number(m[2].replace(/[\s.]/g, '').replace(',', '.'));
    if (label && Number.isFinite(amount) && amount > 0) rows.push({ label, amount });
  }
  return rows;
}

export function extractiveSummary(text, max = 4) {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+/g) ?? [text];
  const stop = new Set('le la les de des du un une et en à au aux pour par sur dans que qui est sont a ont ce cette ces il elle ils elles nous vous on ne pas plus se sa son ses leur leurs avec comme mais ou donc or ni car'.split(' '));
  const freq = new Map();
  for (const w of text.toLowerCase().match(/\p{L}{3,}/gu) ?? []) if (!stop.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scored = sentences.map((s, i) => ({ s: s.trim(), i, score: (s.toLowerCase().match(/\p{L}{3,}/gu) ?? []).reduce((a, w) => a + (freq.get(w) ?? 0), 0) / Math.sqrt(s.length + 20) }));
  return scored.sort((a, b) => b.score - a.score).slice(0, max).sort((a, b) => a.i - b.i).map((x) => x.s);
}

export function frenchTypography(text) {
  return text.replace(/\s+/g, ' ').replace(/\s*([,.])/g, '$1').replace(/([,.])(?=\p{L})/gu, '$1 ').replace(/\s*([;:!?])/g, '\u00a0$1')
    .replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_m, p, c) => p + c.toUpperCase()).trim();
}

/** Réponse locale : { text, sources } — texte en Markdown. */
export const OFFLINE_HEADER = '> **Mode hors ligne** — réponse préparée sur votre appareil, sans intelligence artificielle ni recherche. Connectez Aura à son serveur pour des réponses complètes et sourcées.\n\n';
export function demoAnswer(message, mode, header = OFFLINE_HEADER) {
  const kind = demoModeOf(message, mode);
  const head = header;
  switch (kind) {
    case 'budget': {
      const rows = budgetTable(message);
      if (!rows.length) return { text: `${head}Écrivez une ligne par poste, par exemple :\n\n\`\`\`\nLoyer 75000\nTransport 30000\nNourriture 90000\nÉlectricité 15000\n\`\`\`\n\nJe calculerai le total et la part de chaque poste.`, sources: [] };
      const total = rows.reduce((a, r) => a + r.amount, 0);
      const sorted = [...rows].sort((a, b) => b.amount - a.amount);
      const table = `| Poste | Montant (FCFA) | Part |\n|---|---:|---:|\n${sorted.map((r) => `| ${r.label} | ${fmt(r.amount)} | ${((r.amount / total) * 100).toFixed(1).replace('.', ',')} % |`).join('\n')}\n| **Total** | **${fmt(total)}** | 100 % |`;
      const top = sorted[0];
      return { text: `${head}## Votre budget\n\n${table}\n\n**Premier poste :** ${top.label} (${((top.amount / total) * 100).toFixed(0)} % du total).\n\n**Pistes :**\n- Fixez un plafond mensuel pour « ${top.label} » et suivez-le chaque semaine.\n- Mettez de côté une somme fixe dès la réception du salaire (même 5 %).\n- Comparez au moins deux fournisseurs pour les dépenses récurrentes.`, sources: [] };
    }
    case 'courrier': {
      return { text: `${head}## Modèle de lettre\n\n**[Vos prénom et nom]**\n[Adresse] — [Téléphone] — [E-mail]\n\n**À l’attention de [Destinataire]**\n[Fonction — Structure]\n[Adresse]\n\n[Ville], le ${today()}\n\n**Objet : [Objet précis de la demande]**\n\nMadame, Monsieur,\n\nJ’ai l’honneur de solliciter auprès de votre haute bienveillance [votre demande, en une phrase].\n\nEn effet, [contexte : situation, dates, références utiles].\n\nÀ cet effet, vous trouverez ci-joint [pièces jointes].\n\nDans l’attente d’une suite favorable, je vous prie d’agréer, Madame, Monsieur, l’expression de ma haute considération.\n\n[Signature]\n[Prénom NOM]`, sources: [] };
    }
    case 'cours': {
      const topic = message.replace(/^(fais|pr[ée]pare|r[ée]dige)?\s*(une|la)?\s*fiche de cours\s*(sur|:)?/i, '').trim() || '[Titre de la leçon]';
      return { text: `${head}## Fiche de préparation — ${topic}\n\n| Rubrique | Contenu |\n|---|---|\n| Niveau / classe | [à préciser] |\n| Durée | 55 min |\n| Objectif général | À la fin de la séance, l’élève sera capable de [verbe d’action] |\n| Prérequis | [notions déjà vues] |\n| Matériel | Tableau, craies, manuel, [support] |\n\n**Déroulement**\n1. Mise en situation (5 min) — question-problème tirée de la vie quotidienne.\n2. Activité de découverte (15 min) — travail en petits groupes.\n3. Mise en commun et trace écrite (15 min).\n4. Exercice d’application (15 min) — correction collective.\n5. Évaluation rapide (5 min) — deux questions au tableau.\n\n**Prolongement :** exercice de maison et lien avec la prochaine leçon.`, sources: [] };
    }
    case 'panne': {
      return { text: `${head}## Diagnostic pas à pas\n\n**Sécurité d’abord :** coupez le courant au disjoncteur (ou le gaz) avant toute vérification à l’intérieur d’un appareil.\n\n1. **Alimentation** — la prise fonctionne-t-elle avec un autre appareil ? Le câble est-il abîmé ?\n2. **Protection** — un disjoncteur ou un fusible a-t-il sauté ? Réarmez une seule fois ; s’il saute encore, arrêtez.\n3. **Symptômes** — bruit, odeur de brûlé, voyant, code erreur : notez-les précisément.\n4. **Entretien simple** — filtre, grille, joint, niveau d’eau ou d’huile selon l’appareil.\n5. **Quand appeler un professionnel** — odeur de brûlé, étincelles, fuite de gaz, appareil sous garantie.\n\nDécrivez l’appareil, la marque et le symptôme : Aura connectée vous proposera des causes probables et un coût indicatif.`, sources: [] };
    }
    case 'reecriture': {
      const body = message.replace(/^(corrige|r[ée][ée]cris|reformule)[^:]*:?/i, '').trim();
      return { text: `${head}## Texte remis en forme\n\n${frenchTypography(body || message)}\n\n*Corrections appliquées : espaces, majuscules en début de phrase et typographie française (espace avant « ; : ! ? »). La correction grammaticale complète nécessite Aura connectée.*`, sources: [] };
    }
    case 'resume': {
      const pts = extractiveSummary(message);
      return { text: `${head}## Points principaux\n\n${pts.map((p) => `- ${p}`).join('\n')}\n\n*Résumé par extraction des phrases les plus représentatives.*`, sources: [] };
    }
    case 'demarche': {
      return { text: `${head}Pour cette démarche, consultez d’abord les portails officiels, qui donnent les pièces, coûts et délais à jour :\n\n- **Démarches des particuliers** (état civil, identité, justice, travail) [1]\n- **Création d’entreprise** au guichet unique [2]\n- **Fonction publique** (concours, carrière) [3]\n\nAvant de vous déplacer : vérifiez la liste des pièces, prévoyez des photocopies et gardez chaque reçu.`, sources: OFFICIAL };
    }
    case 'code': {
      const title = (message.match(/(?:page|site)\s+(?:pour|de)\s+([^.,\n]{3,40})/i)?.[1] ?? 'Ma page').trim();
      const safe = title.replace(/[<>&"]/g, '');
      return { text: `${head}Voici une page de départ complète, adaptée au mobile, à ouvrir dans l’Atelier :\n\n\`\`\`html\n<!doctype html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${safe}</title>\n  <style>\n    body { font-family: system-ui, sans-serif; margin: 0; color: #111; background: #f6f7fb; }\n    header { background: #1d4ed8; color: #fff; padding: 24px 16px; }\n    main { max-width: 720px; margin: auto; padding: 16px; }\n    .carte { background: #fff; border-radius: 12px; padding: 16px; margin-bottom: 12px; box-shadow: 0 1px 3px #0001; }\n    a.bouton { display: inline-block; background: #1d4ed8; color: #fff; padding: 12px 18px; border-radius: 10px; text-decoration: none; }\n  </style>\n</head>\n<body>\n  <header><h1>${safe}</h1><p>Présentez votre activité en une phrase.</p></header>\n  <main>\n    <section class="carte"><h2>Nos services</h2><p>Décrivez ce que vous proposez.</p></section>\n    <section class="carte"><h2>Contact</h2><p>Abidjan, Côte d’Ivoire</p><a class="bouton" href="tel:+2250000000000">Appeler</a></section>\n  </main>\n</body>\n</html>\n\`\`\``, sources: [] };
    }
    default:
      return { text: `${head}Je peux déjà, sur cet appareil :\n\n- calculer un **budget** (une ligne « poste montant » par dépense) ;\n- préparer un **modèle de lettre** ou une **fiche de cours** ;\n- guider un **diagnostic de panne** ;\n- **résumer** un long texte collé ici ;\n- remettre un texte en forme ;\n- donner les **portails officiels** d’une démarche ;\n- créer une **page web** de départ dans l’Atelier.\n\nVos projets, documents, rappels et mémoires sont enregistrés sur cet appareil uniquement.`, sources: [] };
  }
}

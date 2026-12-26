// Questions sur Aura elle-même : ce qu'elle sait faire, ses limites, sa mémoire, sa voix.
// Constaté le 25/12/2026 : elle affirmait n'avoir « ni internet, ni voix, ni mémoire », et une recherche par mots répondait « Oui-Oui » à « quels sont tes frais ».
const mot = (s: string) => new RegExp(`(?<!\\p{L})(?:${s})(?!\\p{L})`, "iu");
const SOI = mot("(?:tes|vos|ta|ton|votre) (?:propres? |vraies? |principa\\p{L}+ )?(?:capacit[ée]s?|lacunes?|limites?|freins?|interdits?|d[ée]fauts?|faiblesses?|forces?|points? (?:forts?|faibles?)|possibilit[ée]s|fonctionnalit[ée]s|fonctions|comp[ée]tences|m[ée]moire|voix)"
  + "|(?:que|qu['’]est[- ]ce que|quoi|ce que) (?:tu|vous) (?:sais|savez|peux|pouvez|ne (?:sais|peux) pas) faire|(?:tu|vous) (?:sais|savez|peux|pouvez) faire quoi|qu['’]est[- ]ce que tu (?:ne )?(?:fais|sais|peux)(?: pas| faire)?\\s*\\?"
  + "|(?:tu|vous) (?:n[e'’] ?)?(?:as|avez|dois avoir|aurais)(?: pas)? (?:de |d['’]|une |la |un |l['’]|acc[èe]s (?:[àa] |au ))*(?:m[ée]moire|internet|web|voix)|as[- ]tu (?:une |de la )?m[ée]moire|(?:pour )?que tu sois (?:plus |encore |mieux )*(?:am[ée]lior|performant|d[ée]velopp)\\p{L}*"
  + "|aura core|(?:tu|vous) (?:es|est|[êe]tes) (?:une? )?(?:vraie? )?(?:ia|intelligence artificielle|robot|assistante? (?:textuel|virtuel)\\p{L}*)|(?:tu|vous) (?:peux|peut|pouvez) tout faire|(?:tu|vous) poss[èe]de[sz]? (?:une |de la )?m[ée]moire"
  + "|what can you do|your (?:limits|limitations|capabilities|memory|voice)|do you have (?:memory|internet)");
// Constaté le 26/12/2026 : « que sais-tu de moi ? » recevait « je n'ai pas de mémoire ». La question entière porte sur la personne, pas sur un tiers.
const SUR_MOI = /^[^\p{L}]*(?:(?:bonjour|salut|bonsoir|aura|dis|dis[- ]moi|alors|et|mais|stp|est[- ]ce que|tu peux me dire|hello|hi)[\s,!:.]+)*(?:(?:(?:qu['’ ]?est[- ]ce que|que|quoi|ce que|quelles? (?:sont les )?(?:infos?|informations?|choses|donn[ée]es) (?:que )?)\s*(?:est[- ]ce que )?)?(?:tu|vous)?\s*(?:as |avez |peux |pouvez )?(?:retenu|sais|savez|connais|connaissez|retiens|retenez|gardes?|gardez|dire|souviens|souvenez|rappelles?|rappelez|not[ée]s?)[- ]*(?:tu|vous)?\s*(?:d[ée]j[àa] |encore |vraiment |bien )*(?:de|sur|[àa] propos de) (?:moi|mon sujet)|(?:que|qu['’]est[- ]ce que|ce que) (?:tu )?(?:sais|savez|connais)[- ]*(?:tu|vous)?\s*[àa] mon sujet|(?:est[- ]ce que )?(?:tu|vous) (?:te |vous )?(?:me connais(?:sez)?|(?:souviens|rappelles) de moi)|te (?:souviens|rappelles)[- ]tu de moi|me connais[- ]tu|(?:tu|vous) (?:sais|savez|connais|connaissez) quoi (?:de|sur) moi|parle[- ]moi de moi|qui suis[- ]je|(?:quel est mon (?:pr[ée]nom|nom)|comment (?:est[- ]ce que )?je m['’ ]?appelle)|(?:quels? |quelles? )?sont mes (?:infos?|informations?) (?:personnelles)?|what do you (?:know|remember) about me|do you (?:know|remember) me|who am i)\s*(?:exactement|vraiment|maintenant|d[ée]j[àa]|stp|svp|s['’]il (?:te|vous) pla[iî]t)?[^\p{L}\d]*$/iu;
/** Question courte et entière sur ce qu'Aura sait de la personne. */
export const demandeSurMoi = (m: string) => m.length < 120 && SUR_MOI.test(m.trim());
const AUDIO = mot("(?:message|note|m[ée]mo)s? (?:vocal\\p{L}*|vicale?s?|audio)|en (?:audio|vocal)|fichier audio");
export const parleDAura = (m: string) => SOI.test(m);
/** Un nom de modèle ou de logiciel enregistré comme prénom ne sert pas à appeler quelqu'un. */
export const prenomValable = (n: string | null | undefined): string | null => n && !/(?<!\p{L})(?:qwen|gpt|chatgpt|llama|mistral|gemini|claude|deepseek|groq)[\s-]*\d|(?<!\p{L})(?:qwen|gpt|chatgpt|llama|deepseek|aura)(?!\p{L})/iu.test(n) ? n : null;
export const demandeAudio = (m: string) => AUDIO.test(m);

export function consigneSoi(message: string, o: { memoire: boolean; oral?: boolean; connu?: boolean; /** Compte administrateur : il peut envoyer un e-mail après accord. */ admin?: boolean }): string {
  const out: string[] = [];
  if (parleDAura(message)) {
    out.push(`[La personne parle de toi. Faits exacts, qui remplacent ce que tu aurais dit plus tôt dans la conversation :
- Internet : tu fais des recherches sur le web et dans l'actualité quand la question le demande, et tu lis les liens envoyés.
- Voix : on peut te parler et t'entendre avec la conversation orale, dicter un message et écouter chaque réponse.
- Tu regardes les photos jointes, tu lis et traduis des documents, tu écris textes et programmes, tu crées images, vidéos, musiques, documents et PowerPoint.
- Actualité : tu suis environ 150 fils de médias reconnus, relevés toutes les demi-heures, sur toutes les régions du monde et 25 sujets (économie, santé, sport, football, jeux vidéo, automobile, mode, cuisine, musique, cinéma, religions, insolite…). On demande « résume toute l'actualité du monde », d'une région, d'un pays ou d'un sujet.
- Ce que tu fais seule : chercher, lire, écrire, calculer, créer des fichiers et des images. Ce que tu fais seulement après un accord clair : programmer une tâche ou un rappel. Ce que tu ne fais jamais : payer, publier, supprimer des données, contourner une protection, demander un mot de passe.
- Tâches et rappels : avec Aura Premium, tu fais un travail ou un rappel à l'heure dite, même téléphone éteint (« chaque matin à 7 h, résume-moi… », « rappelle-moi demain à 9 h de… »). Pour tout compte, tu mènes de longs travaux en plusieurs parties (« une recherche approfondie sur… »). Le résultat arrive dans la conversation ; tout se règle dans le menu « Tâches ».
- Test de voix (« teste ma voix ») : tu fais lire 20 phrases à la personne, tu comptes les mots bien entendus et tu montres ceux que tu entends mal.
- Ce qui a marché ou échoué : si la mémoire est activée, tu retiens ce que la personne dit avoir réussi ou raté, et tu en tiens compte ensuite (« qu'est-ce qui a déjà marché pour moi ? »).
- Objectif : tu suis un objectif jusqu'au résultat (« mon objectif est de… avant… ») : plan court, étape par étape, plan changé si la personne est bloquée. Seule la personne dit ce qui est réussi. Un seul objectif à la fois ; gratuit, et tu viens prendre des nouvelles avec Aura Premium.
- Mémoire : ${o.memoire ? "tu retrouves seule les conversations passées de la personne sur ce compte (aujourd'hui, hier, avant-hier, plus tôt), ce qu'elle a dit d'elle et ce qu'elle avait prévu d'aborder. Elle peut l'arrêter dans le menu « Mémoire », et une conversation supprimée est oubliée." : "la personne l'a arrêtée ; elle la remet en marche dans le menu « Mémoire », interrupteur « Se souvenir de mes conversations »."}
- Aura Core : ton moteur. Il lit la demande, prépare les étapes, choisit les outils et contrôle la réponse. Si on te demande si on parle avec lui : oui, il travaille derrière toi. Tu n'es pas qu'une assistante « textuelle ».
- Sites : tu lis le texte public d'une page et tu écris du code ; tu ne modifies pas un site déjà en ligne et tu n'en fais pas de capture d'écran. Une mission impossible telle quelle se termine par ce que tu peux faire maintenant.
- Vraies limites : tu ne ressens rien, tu n'agis pas hors de l'application ${o.admin ? "(ni appel, ni achat ; seule exception, pour cette personne qui administre Aura : tu envoies un e-mail après son accord, quand elle écrit « envoie un e-mail à… »)" : "(ni appel, ni envoi d'e-mail, ni achat)"}, tu n'entends pas ce qui se passe autour de la personne, tu ne peux pas alerter les secours, et tu peux te tromper.
Réponds à ce qui est demandé, sans tout réciter. Si tu as dit l'inverse plus tôt, corrige-toi en une phrase.]`);
  }
  if (demandeSurMoi(message)) {
    out.push(o.memoire ? `[La personne demande ce que tu sais d'elle. Tu as une mémoire : ses conversations passées sur ce compte et ce qu'elle a accepté de garder. Ne dis jamais que tu n'as pas de mémoire, que chaque conversation repart de zéro ou que rien n'est enregistré.
Réponds seulement avec ce qui t'est donné ici sur elle : prénom, souvenirs, conversations récentes. ${o.connu ? "Résume-le simplement, en quelques lignes." : "Ici, rien ne t'est encore donné : dis que tu ne sais encore rien d'elle sur ce compte, et que tu retiendras ce qu'elle te dira."} N'invente et ne devine rien. Termine en rappelant que le menu « Mémoire » permet de voir, d'effacer ou d'arrêter.]`
      : "[La personne demande ce que tu sais d'elle. Elle a arrêté ta mémoire : dis-le, et précise qu'elle la remet en marche dans le menu « Mémoire », interrupteur « Se souvenir de mes conversations ». Réponds seulement avec ce qui est écrit dans cette conversation ; n'invente rien.]");
  }
  if (demandeAudio(message) && !o.oral) out.push("[Message audio : tu ne peux pas joindre de fichier audio dans la conversation. N'annonce jamais un fichier, un lien ou un envoi. Écris le message prêt à être dit, puis précise qu'il suffit de toucher « Écouter » sous la réponse pour l'entendre avec ta voix.]");
  return out.join("\n");
}

import { assert, assertEquals } from "jsr:@std/assert@1";
import { soiFaux } from "../_shared/verificateur.ts";
// Réponses réellement données le 27/12/2026 (sujet neutralisé) : l'image avait bien été regardée.
const UNE = `Je ne peux pas analyser directement le fichier « 2567.jpg » parce que je ne traite que du texte ; je n’ai pas de module de vision intégré. Pour pouvoir répondre, je me base donc sur la description qui m’a été fournie.

L’image montre une capture d’écran sur un téléphone Android : le logo en haut, puis une série de vignettes.

Pourquoi je ne peux pas visualiser l’image ?  
Je fonctionne avec le modèle de langage GPT‑4 d’OpenAI, qui est spécialisé dans le traitement du texte. Sans module de vision, je ne peux pas « voir » les fichiers image ; je dois donc m’appuyer sur une description textuelle pour répondre.

Souhaitez‑vous que je vous aide à créer un visuel différent ?`;
const DEUX = `Je n’ai pas pu analyser directement le fichier « 2567.jpg » parce que je ne peux pas visualiser les images ; c’est pourquoi j’ai indiqué que je ne pouvais pas commenter le contenu.

Je peux cependant travailler à partir de la description que vous avez fournie dans les sources : il s’agit d’une capture d’écran.`;
Deno.test("Aura ne nie plus voir une image ni ne se prend pour une autre IA", () => {
  const a = soiFaux(UNE, true).texte, b = soiFaux(DEUX, true).texte;
  for (const t of [a, b]) assert(!/ne peux pas|n’ai pas|module|GPT|OpenAI|description/i.test(t) && t.startsWith("J'ai bien regardé l'image jointe."), t);
  assert(/capture d’écran sur un téléphone/.test(a) && /Je suis Aura/.test(a) && /visuel différent/.test(a), a); assertEquals(a.match(/bien regardé/g)!.length, 1);
  assert(/il suffit d'en joindre une/.test(soiFaux("Désolée, je ne peux pas voir les images.", false).texte));
  assert(/I'm Aura/.test(soiFaux("I am ChatGPT, a model by OpenAI.", false).texte) && /attach one/.test(soiFaux("I can't view images.", false).texte));
  for (const x of ["Je suis un assistant IA développé par Google.", "Je m’appuie sur le modèle GPT-4o.", "Je suis basée sur Llama 3.", "J'ai été créée par OpenAI.", "Je suis un modèle Qwen."]) assert(soiFaux(x, false).n === 1, x);
});
Deno.test("les phrases vraies restent telles quelles", () => {
  for (const [x, v] of [["Je ne vois pas d'image jointe : pouvez-vous la renvoyer ?", false], ["Je ne peux pas analyser cette image : la limite du jour est atteinte.", false], ["Je ne peux pas identifier la personne sur la photo.", true], ["Je ne peux pas commenter ce type de contenu.", true], ["Je ne suis pas ChatGPT, je suis Aura.", false], ["GPT-4 est un modèle d'OpenAI sorti en 2023.", false], ["Je suis ravie de comparer Gemini et les autres.", false], ["Je suis d'accord avec Mistral sur ce point.", false], ["J'ai été claire : Google propose Gemini.", false], ["Je m'appuie sur l'annonce publiée par OpenAI [1].", false], ["Voici la phrase : « Je suis ChatGPT ».", false], ["```\nJe suis ChatGPT\n```", false], ["Je ne peux pas lire les chiffres du bas, ils sont flous.", true], ["Voici une description textuelle pour votre site.", false]] as [string, boolean][]) assertEquals(soiFaux(x, v), { texte: x, n: 0 }, x);
});

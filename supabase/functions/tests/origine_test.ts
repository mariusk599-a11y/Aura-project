import { assert, assertEquals } from "jsr:@std/assert@1";
import { origineFausse, reponseOrigine, soiFaux } from "../_shared/verificateur.ts";
import { consigneSoi, demandeOrigine, homonymeDemande } from "../_shared/soi.ts";
// Réponses réellement données le 27/12/2026 (nom de la société inventée changé).
const UNE = "Aura est un chatbot intégré à **Novatek**, un projet de services numériques : il ne fait pas partie d’un projet distinct que vous auriez créé.\n- Il est déployé sur le site Novatek.";
const DEUX = "**Je ne vois pas Aura ** : elle apparaît uniquement sur la page d’accueil du site de Novatek, mais elle n’est pas visible [1].\n- **Où** : la section « Aura » du projet Novatek, accessible via le menu.";
Deno.test("un propriétaire d'Aura inventé est repéré", () => {
  for (const x of [UNE, DEUX, "Aura appartient à Novatek.", "Aura a été développée par la société Novatek.", "J'ai été créée par Novatek.", "Aura is a product of Novatek."]) assertEquals(origineFausse(x, "Aura appartient à un autre projet ?"), "Novatek", x);
});
Deno.test("une phrase vraie, un nom cité par la personne ou une source passent", () => {
  for (const x of ["Aura n'appartient à aucune société, ni à Google.", "Je suis Aura, une IA créée pour tout le monde.", "Aura Premium est un service de l'application Aura.", "Je suis ravie de découvrir votre projet de Boulangerie !", "Le logo « Aura » du projet utilise un bleu profond.", "Il aura un projet financé par la Banque mondiale.", "Je suis allée au fond du projet : le site de Paris coûte plus cher.", reponseOrigine("fr", true), reponseOrigine("en", false)]) assertEquals(origineFausse(x, "bonjour"), null, x);
  assertEquals(origineFausse("Aura est un produit de Novatek.", "Parle-moi de la bague Aura de Novatek"), null);
});
Deno.test("une question sur l'origine d'Aura apporte les faits", () => {
  for (const m of ["J’ai tester alors comme ca Aura appartien a un autre projet existant deja", "Aura est une IA tien compte de ca pour corriger ca et je parle de toi Aura", "Qui t'a créé ?", "Qui a créé Aura ?", "C'est quoi Aura ?", "à qui tu appartiens", "Tu fonctionnes avec quelle IA ?", "Who made you?", "Quel modèle tu utilises ?"]) {
    assert(demandeOrigine(m), m); assert(/projet indépendant/.test(consigneSoi(m, { memoire: true })), m);
  }
  for (const m of ["Il aura un projet demain", "Mon fils aura est-ce que tu crois son bac ?", "Qui a créé Facebook ?", "Elle aura été créée quand ?", "Trouve le slogan pour le logo", "Combien de temps fait une aura boréale ?", "On aura fait partie du groupe"]) assert(!demandeOrigine(m), m);
  assert(/c'est son projet/.test(consigneSoi("Qui a créé Aura ?", { memoire: true, admin: true })) && !/c'est son projet/.test(consigneSoi("Qui a créé Aura ?", { memoire: true })));
});
Deno.test("une page web sur un autre Aura ne sert que si la personne parle de cet autre Aura", () => {
  for (const m of ["Je le vois ou ?", "J’ai tester alors comme ca Aura appartien a un autre projet existant deja"]) assert(!homonymeDemande(m), m);
  assert(homonymeDemande("Parle-moi de la bague Aura"));
});
Deno.test("un nom d'IA écrit en gras est aussi corrigé", () => {
  for (const x of ["Je fonctionne avec **GPT-4**.", "Je suis basée sur **GPT‑4**, un modèle d'OpenAI.", "Je suis **ChatGPT**."]) assertEquals(soiFaux(x, false).n, 1, x);
});
Deno.test("Aura n'est ni homme ni femme : aucune consigne ni réponse toute faite n'accorde au féminin", async () => {
  const { systemConversation, systemPolitesse, distressAnswer } = await import("../aura-fiches/fiches.ts");
  for (const t of [systemConversation(), systemPolitesse()]) assert(/ni homme ni femme/.test(t) && !/parles de toi au féminin|une assistante|tu t'es trompée/.test(t), t.slice(0, 200));
  assert(!/je suis désolée?/i.test(distressAnswer().text) && /appelez/.test(distressAnswer().text));
});

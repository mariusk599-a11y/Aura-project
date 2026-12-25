import { assert, assertEquals } from "jsr:@std/assert@1";
import { consigneLien, liensUtiles, lireLien } from "../_shared/liens.ts";
import { consigneServices } from "../_shared/pages_services.ts";

const U = (content: string) => ({ role: "user", content }), A = (content: string) => ({ role: "assistant", content });
Deno.test("liens : « vérifie ce qui s'y trouve » reprend le lien d'avant", () => {
  const fil = [U("https://exemple.org/admin"), A("Comment vous aider ?")];
  for (const m of ["Vérifie ce qui s'y trouve", "ouvre ce lien", "Lis la page et résume", "what's in it?"]) assertEquals(liensUtiles(m, fil), ["https://exemple.org/admin"], m);
  for (const m of ["Merci beaucoup", "Quelle est la capitale du Japon ?"]) assertEquals(liensUtiles(m, fil), [], m);
  assertEquals(liensUtiles("lis cette page https://a.org", fil), ["https://a.org"]);
  assertEquals(liensUtiles("ouvre ce lien", [A("voir https://b.org")]), []);
});
Deno.test("liens : la raison exacte d'un échec, sans jamais dire « je ne vais pas sur le web »", async () => {
  const lire = (statut: number, corps = "", type = "text/html", u = "https://exemple.org/a") => lireLien(u, { resolve: () => Promise.resolve(["93.184.216.34"]), fetchImpl: (() => Promise.resolve(new Response(corps, { status: statut, headers: { "content-type": type } }))) as unknown as typeof fetch });
  const long = `<main><p>${"Un vrai texte à lire. ".repeat(80)}</p></main>`;
  assertEquals((await lire(401)).motif, "connexion"); assertEquals((await lire(404)).motif, "introuvable"); assertEquals((await lire(503)).motif, "panne");
  assertEquals((await lire(200, "x", "video/mp4")).motif, "format"); assertEquals((await lire(200, "<p>vide</p>")).motif, "vide");
  assertEquals((await lire(200, `<p>${"Entrez vos accès. ".repeat(10)}</p><input type="password">`)).motif, "connexion");
  assertEquals((await lire(200, "<div id=app></div>", "text/html", "https://exemple.org/admin")).motif, "connexion");
  assertEquals((await lire(200, long)).motif, null);
  assertEquals((await lire(200, long + '<input type="password">')).motif, null);   // un article avec un petit formulaire reste lisible
  assert(/ne dis jamais que tu ne peux pas ouvrir de lien/.test(consigneLien("https://a.org", "connexion")) && /mot de passe/.test(consigneLien("https://a.org", "connexion")));
});
Deno.test("services : l'adresse exacte d'une clé ou d'un réglage, seulement quand on la cherche", () => {
  assert(consigneServices("Où trouver ma clé API Groq ?").includes("https://console.groq.com/keys"));
  assert(consigneServices("donne moi le lien des secrets superbase").includes("functions/secrets"));
  assert(consigneServices("How do I get a Gemini API key?").includes("aistudio.google.com/apikey"));
  for (const m of ["Qui a créé Supabase ?", "Claude Monet, où trouver ses tableaux ?", "Comment ouvrir une clé de voiture ?", "raconte-moi l'histoire de GitHub"]) assertEquals(consigneServices(m), "", m);
});

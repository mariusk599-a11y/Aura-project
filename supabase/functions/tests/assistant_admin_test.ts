import { assert, assertEquals } from "jsr:@std/assert@1";
import { codeVerifie, DEMANDE_CODE, direPoint, direRetrouvees, lireDemandeAdmin } from "../_shared/assistant_admin.ts";
import { direCourriel } from "../_shared/actions_admin.ts";
import type { Store } from "../_shared/store.ts";
const jeton = (aal: string) => `x.${btoa(JSON.stringify({ aal })).replace(/=+$/, "")}.y`, ICI = new Date("2026-12-27T08:00:00Z"), O = { ici: ICI, zone: "Africa/Abidjan" };
const PERSO = { taches: [], rappels: [{ titre: "Appeler [Paul](http://x)", quand: "2026-12-28T09:00:00Z" }], objectif: null };
const C = { negatifs: 2, sansReponse: 0, inscrits: 1, sauvegarde: { fin: "2026-12-10T08:00:00Z", telechargee: null }, examens: [{ justes: 20, notees: 38, fin: "" }, { justes: 26, notees: 38, fin: "" }], fluxEnPanne: 0 };
Deno.test("assistant admin : comprend la demande, laisse passer le reste", () => {
  for (const m of ["Fais-moi le point", "Aura, fais-moi le point du jour.", "Qu'est-ce que j'ai à faire aujourd'hui ?", "Comment va Aura ?", "Donne-moi le résumé de ma console"]) assertEquals(lireDemandeAdmin(m)?.genre, "point", m);
  for (const m of ["C'est quoi l'examen de nuit ?", "Explique-moi Aura Verifier", "À quoi sert le journal de la console ?"]) assertEquals(lireDemandeAdmin(m)?.genre, "explique", m);
  const v = lireDemandeAdmin("Ouvre les réglages de la console") as { genre: string; texte: string }; assert(v.genre === "ouvre" && v.texte.includes("/admin#settings"));
  assertEquals(lireDemandeAdmin("Retrouve ma recherche sur le prix des panneaux solaires"), { genre: "retrouve", sujet: "prix des panneaux solaires" }); assertEquals(lireDemandeAdmin("Retrouve la conversation où on parlait de visa")?.genre, "retrouve");
  for (const m of ["C'est quoi un audit ?", "Explique-moi la photosynthèse", "Fais le point sur la guerre en Ukraine", "Où est Bouaké ?", "Comment va ta mère ?", "Cherche une recette de riz", "Quels sont mes paiements en retard ?", "Recherche sur le cacao"]) assertEquals(lireDemandeAdmin(m), null, m);
});
Deno.test("assistant admin : le point dit le vrai, et rien de la console sans le code", () => {
  const sans = direPoint(PERSO, null, O); assert(sans.endsWith(DEMANDE_CODE) && sans.includes("Rappel : Appeler Paul http") && !/avis|sauvegarde/.test(sans), sans);
  const r = direPoint(PERSO, C, O); for (const x of ["Relire 2 avis négatifs", "la dernière a 17 jours", "20 sur 38, moins bien que le précédent (26 sur 38)", "1 nouveau compte en 7 jours"]) assert(r.includes(x), `${x}\n${r}`);
  const bon = direPoint({ ...PERSO, rappels: [] }, { ...C, negatifs: 0, inscrits: 3, sauvegarde: { fin: "2026-12-27T01:00:00Z", telechargee: "x" }, examens: [C.examens[1]] }, O); assert(/rien d'urgent/.test(bon) && /3 nouveaux comptes/.test(bon) && /dernier examen : 26 sur 38/.test(bon), bon);
  assertEquals([codeVerifie(jeton("aal2")), codeVerifie(jeton("aal1")), codeVerifie("ok"), codeVerifie("")], [true, false, false, false]);
});
Deno.test("assistant admin : retrouve ses conversations, une ligne chacune", () => {
  const m = (conversation_id: string, content: string, role = "user", created_at = "2026-12-20T10:00:00Z") => ({ conversation_id, content, role, created_at });
  const r = direRetrouvees([m("a", "Quel est le prix des panneaux solaires ?"), m("a", "panneaux solaires moins chers"), m("b", "Recette de riz"), m("c", "Les panneaux solaires…", "assistant")], "panneaux solaires", ["panneaux", "solaires"], O.zone);
  assert(/cette conversation/.test(r) && r.includes("/#c=a)") && !r.includes("riz") && !r.includes("#c=c"), r); assert(/rien retrouvé/.test(direRetrouvees([], "visa", ["visa"], O.zone)));
});
Deno.test("assistant admin : réservé à l'administrateur, à l'écrit et à la voix ; un e-mail ne part pas à la voix", async () => {
  const { handleFiches } = await import("../aura-fiches/fiches.ts"), CID = "22222222-2222-4222-8222-222222222222"; let lus = 0, envoyes = 0; let fil: { role: string; content: string }[] = [];
  const dire = async (message: string, o: { admin?: boolean; aal?: string; voix?: boolean } = {}) => {
    const store = { userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: false }), isAdmin: async () => o.admin ?? true, rateOk: async () => true, conversation: async () => ({ id: CID, project_id: null }), project: async () => null, history: async () => [...fil], insertMessage: async () => "m", insertSources: async () => {}, finishMessage: async () => {}, memories: async () => [], profile: async () => null, safety: async () => {}, touchConversation: async () => {}, searchLocal: async () => [], matchNews: async () => [], matchChunks: async () => [], matchLocal: async () => [], searchNews: async () => [], search: async () => [], logUnanswered: async () => {}, unanswered: async () => {},
      pointPerso: async () => PERSO, pointConsole: async () => { lus++; return C; }, prendreAction: async () => { envoyes++; return null; }, actionEnAttente: async () => null, creerTache: async () => ({ id: "t" }) } as unknown as Store;
    return await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: `Bearer ${jeton(o.aal ?? "aal1")}`, "Content-Type": "application/json" }, body: JSON.stringify({ message, conversation_id: CID, tz: "Africa/Abidjan", lang: "french", ...(o.voix ? { voice: true } : {}) }) }), { store, allowedOrigin: "*" })).text();
  };
  assert((await dire("Fais-moi le point")).includes("6 chiffres")); assertEquals(lus, 0);
  assert((await dire("Fais-moi le point", { aal: "aal2", voix: true })).includes("Relire 2 avis")); assertEquals(lus, 1);
  const autre = await dire("Fais-moi le point", { admin: false, aal: "aal2" }); assert(!autre.includes("Relire") && !autre.includes("Appeler")); assertEquals(lus, 1);
  fil = [{ role: "assistant", content: direCourriel({ a: "a@b.fr", objet: "Réunion", texte: "Bonjour" }) }]; assert((await dire("Oui, envoie", { voix: true })).includes("ne part pas")); assertEquals(envoyes, 0);
});

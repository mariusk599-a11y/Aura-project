import { assert, assertEquals } from "jsr:@std/assert@1";
import { type Action, actionsDemandees, direCourriel, lireAccord, lireCourriel, OUTILS_ADMIN } from "../_shared/actions_admin.ts";
import { messageHtml } from "../_shared/courriel.ts";
import { ouvrir } from "../_shared/executeur.ts";
import type { Store } from "../_shared/store.ts";
import { lireRappel, lireTache, type Tache } from "../_shared/taches.ts";
import { faire } from "../aura-taches/passage.ts";

const ICI = new Date("2026-12-26T10:00:00Z"), ID = "33333333-3333-4333-8333-333333333333", CID = "22222222-2222-4222-8222-222222222222";
Deno.test("rappels : le moment est lu, ou demandé ; une question n'est pas un rappel", () => {
  const l = (m: string) => { const r = lireRappel(m, ICI, 6); return r && [r.quoi, r.quand && (r.quand.exact?.toISOString() ?? `${r.quand.cadence} ${r.quand.minutes}`)]; };
  assertEquals(l("Rappelle-moi demain à 9 h d'appeler Paul"), ["Appeler Paul", "une_fois 540"]);
  assertEquals(l("Rappelle-moi ce soir à 19h30 de payer la facture."), ["Payer la facture", "une_fois 1170"]);
  assertEquals(l("Rappelle-moi dans 20 minutes de sortir le gâteau"), ["Sortir le gâteau", "2026-12-26T10:20:00.000Z"]);
  assertEquals(l("Rappelle-moi d'appeler Awa à 15 h"), ["Appeler Awa", "une_fois 900"]);
  assertEquals(l("Rappelle-moi de prendre mon médicament chaque jour à 8 h"), ["Prendre mon médicament", "jour 480"]);
  assertEquals(l("Rappelle-moi d'acheter du pain"), ["Acheter du pain", null]);
  // Comme on le dit à voix haute.
  for (const [m, q] of [["demain à neuf heures", 540], ["demain à neuf heures et demie", 570], ["demain à huit heures du soir", 1200], ["demain à 8 h du matin", 480], ["demain à dix heures moins le quart", 585], ["demain à seize heures quarante-cinq", 1005], ["demain à midi et demi", 750], ["demain à vingt et une heures", 1260]] as const) assertEquals(l(`Rappelle-moi ${m} d'appeler Paul`), ["Appeler Paul", `une_fois ${q}`], m);
  for (const [m, q] of [["dans vingt minutes", "10:20"], ["dans une demi-heure", "10:30"], ["dans un quart d'heure", "10:15"], ["dans deux heures", "12:00"], ["dans vingt-cinq minutes", "10:25"]]) assertEquals(l(`Rappelle-moi ${m} de sortir le gâteau`), ["Sortir le gâteau", `2026-12-26T${q}:00.000Z`], m);
  assertEquals(l("Rappelle-moi demain à 9 h d'acheter deux pains et trente œufs"), ["Acheter deux pains et trente œufs", "une_fois 540"]);
  for (const m of ["Rappelle-moi la capitale du Ghana", "Rappelle-moi ce que tu as dit", "Tu te rappelles de moi ?", "Écris un rappel de cours sur les fractions"]) assertEquals(l(m), null, m);
  assertEquals(lireTache("Demain à 9 h, de payer"), null);
});
Deno.test("e-mail : demande d'envoi reconnue, simple rédaction laissée", () => {
  assertEquals(lireCourriel("Envoie un e-mail à Paul@Exemple.org pour lui dire que la réunion est lundi")?.a, ["paul@exemple.org"]);
  assertEquals(lireCourriel("Peux-tu envoyer un mail à mon patron ?")?.a, []); assertEquals(lireCourriel("Envoie bonjour à a@b.fr")?.a, ["a@b.fr"]);
  for (const m of ["Écris un e-mail à mon patron", "Comment envoyer un e-mail ?", "Envoie-moi un modèle d'e-mail", "Envoie une image de chat"]) assertEquals(lireCourriel(m), null, m);
  assertEquals([lireAccord("Oui !"), lireAccord("oui mais à 10 h"), lireAccord("Non merci."), lireAccord("bonjour")], ["oui", null, "non", null]);
});
Deno.test("les boutons de la conversation correspondent aux phrases du serveur", async () => {
  const { choixDe } = await import("../../../web/src/choix.js") as { choixDe: (t: string) => { nom: string; dire?: string }[] }, w = monde({ admin: true }), dits = async (m: string) => choixDe(await w.dire(m)).filter((c) => c.dire).map((c) => c.dire!);
  assertEquals((await dits("Envoie un e-mail à a@b.fr pour dire bonjour")).map(lireAccord), ["oui", "non"]); assertEquals((await dits("Rappelle-moi demain à 9 h de lire")).map(lireAccord), ["oui", "non"]);
  const q = await dits("Rappelle-moi d'acheter du pain"); assertEquals(q.length, 3); for (const m of q) { const r = lireRappel(m, ICI, 6); assertEquals(r?.quoi, "Acheter du pain", m); assert(r?.quand, m); }
  assertEquals(choixDe("Voici un e-mail pour votre patron."), []);
});
function monde(o: { admin?: boolean; premium?: boolean; envois?: number } = {}) {
  const actions: Action[] = [], crees: Record<string, unknown>[] = [];
  const store = { isAdmin: async () => Boolean(o.admin), premiumUntil: async () => o.premium ? "2030-01-01" : null, creerTache: async (_: string, l: Record<string, unknown>) => { crees.push(l); return { id: "t1" }; }, adresse: async () => "admin@exemple.org", courrielsDuJour: async () => o.envois ?? 0,
    proposerAction: async (user_id: string, conversation_id: string, genre: Action["genre"], contenu: Record<string, unknown>) => { actions.push({ id: ID, user_id, conversation_id, genre, contenu, etat: "proposee", preuve: null, created_at: "" }); return ID; },
    actionEnAttente: async () => actions.findLast((a) => a.etat === "proposee") ?? null, prendreAction: async () => { const a = actions.findLast((x) => x.etat === "proposee"); if (a) a.etat = "en_cours"; return a ?? null; },
    finirAction: async (_: string, etat: Action["etat"], preuve: string | null) => { Object.assign(actions.at(-1)!, { etat, preuve }); } } as unknown as Store;
  let dernier: string | null = null, modele = 0, vu = "";
  const dire = async (m: string, x: { anonyme?: boolean; ici?: Date; dernier?: string | null } = {}) => { const r = await actionsDemandees(m, { store, user: { id: "u", is_anonymous: Boolean(x.anonyme) }, conversation: CID, zone: "Africa/Abidjan", ici: x.ici ?? ICI, dernier: x.dernier === undefined ? dernier : x.dernier, prenom: null, ecrire: async (q) => { modele++; vu = q[1].content; return "OBJET : Réunion\n\nBonjour, à lundi."; } }); dernier = r; return r ?? ""; };
  return { store, actions, crees, dire, modele: () => modele, vu: () => vu };
}
Deno.test("rappel et tâche de l'administrateur : rien avant « oui », une seule fois après", async () => {
  const w = monde({ admin: true }), r = await w.dire("Rappelle-moi demain à 9 h d'appeler Paul");
  assert(/à confirmer/.test(r) && /27 décembre à 9 h/.test(r) && /encore programmé/.test(r), r); assertEquals(w.crees.length, 0);
  assert(/confirmé et enregistré/.test(await w.dire("Oui", { dernier: r }))); assertEquals(w.crees.length, 1); assertEquals([(w.crees[0].donnees as { rappel: boolean }).rappel, w.crees[0].prochaine], [true, "2026-12-27T09:00:00.000Z"]); assertEquals(w.actions[0].etat, "faite");
  assert(/n'attend plus/.test(await w.dire("oui", { dernier: r }))); assertEquals(w.crees.length, 1);
  assertEquals(await w.dire("oui", { dernier: "Aimez-vous le thé ?" }), "");
  const t = await w.dire("Chaque matin à 7h, résume-moi l'actualité du Ghana"); assert(/Tâche à confirmer/.test(t)); assert(/annulé/.test(await w.dire("non", { dernier: t }))); assertEquals(w.crees.length, 1);
  const p = await w.dire("Rappelle-moi aujourd'hui à 11 h de manger"); assert(/déjà passée/.test(await w.dire("oui", { dernier: p, ici: new Date("2026-12-26T12:00:00Z") }))); assertEquals(w.crees.length, 1);
});
Deno.test("programmer : compte et Premium demandés, mission longue ouverte à tous", async () => {
  const m = "Chaque matin à 7h, résume-moi l'actualité du Ghana", g = monde(), p = monde({ premium: true });
  assert(/Premium/.test(await g.dire(m)) && /Premium/.test(await g.dire("Rappelle-moi demain à 9 h de lire")) && /Premium/.test(await g.dire(m, { anonyme: true }))); assertEquals(g.crees.length, 0);
  assert(/C'est parti/.test(await g.dire("Fais une recherche approfondie sur le marché du cacao en Afrique de l'Ouest"))); assertEquals(g.crees.length, 1);
  assert(/C'est programmé/.test(await p.dire(m))); assert(/C'est noté/.test(await p.dire("Rappelle-moi demain à 9 h de lire"))); assertEquals((p.crees[1].donnees as { courriel?: boolean }).courriel, undefined);
  assert(/Quand/.test(await p.dire("Rappelle-moi d'acheter du pain"))); assertEquals(p.crees.length, 2);
  assertEquals(await p.dire("Envoie un e-mail à a@b.fr pour dire bonjour"), ""); assertEquals([p.modele(), p.actions.length], [0, 0]);
});
Deno.test("e-mail : préparé, corrigé et envoyé dans la conversation, une seule fois, résultat vrai", async () => {
  const vrai = globalThis.fetch, dns = Deno.resolveDns; Deno.resolveDns = ((_: string, t: string) => Promise.resolve(t === "A" ? ["1.1.1.1"] : [])) as typeof Deno.resolveDns;
  const partis: Record<string, unknown>[] = []; let reponse = () => Response.json({ messageId: "<abc@brevo>" }, { status: 201 });
  globalThis.fetch = ((_: unknown, i: RequestInit) => { partis.push(JSON.parse(String(i.body))); return Promise.resolve(reponse()); }) as typeof fetch;
  const avant = ["BREVO_API_KEY", "AURA_EMAIL_FROM"].map((k) => [k, Deno.env.get(k)] as const); Deno.env.set("BREVO_API_KEY", "xkeysib-" + "e".repeat(30)); Deno.env.set("AURA_EMAIL_FROM", "aura@exemple.org");
  try {
    const w = monde({ admin: true }), m = "Envoie un e-mail à a@b.fr pour dire que la réunion est lundi", r = await w.dire(m);
    assert(/pas encore envoyé/.test(r) && /a@b\.fr/.test(r) && /> Bonjour, à lundi/.test(r), r); assertEquals(partis.length, 0);
    assertEquals(await w.dire("Quelle heure est-il ?", { dernier: r }), ""); assertEquals(partis.length, 0);
    const v = await w.dire("Plus court, et ajoute merci", { dernier: r }); assert(/pas encore envoyé/.test(v) && /Changement demandé : Plus court/.test(w.vu())); assertEquals([partis.length, w.actions.length, w.actions[0].etat], [0, 2, "annulee"]);
    assert(/est parti\*\* vers a@b\.fr/.test(await w.dire("Oui", { dernier: v }))); assertEquals([w.actions[1].etat, w.actions[1].preuve, partis.length], ["faite", "<abc@brevo>", 1]); assert(!JSON.stringify(partis[0]).includes("admin@exemple.org"));
    assert(/n'attend plus/.test(await w.dire("oui", { dernier: v }))); assertEquals(partis.length, 1);
    await w.dire("avec réponses", { dernier: await w.dire(m) }); assertEquals((partis[1].replyTo as { email: string }).email, "admin@exemple.org");
    assert(/n'est pas envoyé/.test(await w.dire("non", { dernier: await w.dire(m) }))); assertEquals(partis.length, 2);
    reponse = () => new Response("non", { status: 400 }); assert(/n'est pas parti/.test(await w.dire("oui", { dernier: await w.dire(m) }))); assertEquals(w.actions.at(-1)!.etat, "echec");
    reponse = () => { throw new Error("coupure"); }; assert(/Je ne sais pas/.test(await w.dire("oui", { dernier: await w.dire(m) })));
    const plein = monde({ admin: true, envois: 20 }), n = partis.length; assert(/limite de 20/.test(await plein.dire("oui", { dernier: await plein.dire(m) }))); assertEquals(partis.length, n);
    assertEquals(await monde({ premium: true }).dire("oui", { dernier: r }), ""); assert(messageHtml("<b>Paul</b>").includes("&lt;b&gt;"));
    for (const c of [{ admin: false, confirme: true }, { admin: true }]) assertEquals((await ouvrir(OUTILS_ADMIN, { user: { id: "u", is_anonymous: false }, store: w.store, fichiers: false, ...c })("envoyer_courriel", { a: "a@b.fr", objet: "x", texte: "yy", repondre_a: null })).ok, false);
    assertEquals((await ouvrir(OUTILS_ADMIN, { user: { id: "u", is_anonymous: false }, store: w.store, fichiers: false, admin: true, confirme: true })("envoyer_courriel", { a: "a@b.fr", objet: "x", texte: "yy", repondre_a: null }, { origine: "modele" })).ok, false);
    // Le rappel à l'heure : déposé, puis e-mail à l'administrateur seulement.
    reponse = () => Response.json({ messageId: "m" }); partis.length = 0;
    const passer = async (o: { admin?: boolean; premium?: boolean }, donnees: Record<string, unknown>, coupe = false) => {
      const ecrits: string[] = [], modifs: Record<string, unknown>[] = [], s = Object.assign(monde(o).store, { insertMessage: async (x: { content: string }) => { ecrits.push(x.content); return "m"; }, touchConversation: async () => {} }); if (coupe) reponse = () => new Response("", { status: 500 });
      const t = { id: "t", user_id: "u", conversation_id: CID, genre: "programmee", titre: "Appeler Paul", consigne: "Appeler Paul", cadence: "une_fois", minutes: 540, jour_semaine: null, fuseau: "Africa/Abidjan", prochaine: "", etat: "active", donnees, essais: 0, created_at: "" } as unknown as Tache;
      return { r: await faire(t, { store: s, base: { modifier: async (_, c) => { modifs.push(c); }, encore: async () => true, personne: async () => ({ id: "u", is_anonymous: false, email: "admin@exemple.org" }) }, finA: Date.now() + 60_000 }), ecrits, modifs };
    };
    const a = await passer({ admin: true }, { offre: "admin", rappel: true, courriel: true }); assertEquals([a.r, partis.length, a.ecrits.length], ["rappel_courriel", 1, 1]); assert(/Appeler Paul/.test(a.ecrits[0]));
    assertEquals((await passer({ premium: true }, { offre: "premium", rappel: true, courriel: true })).r, "rappel"); assertEquals(partis.length, 1);
    const fini = await passer({}, { offre: "premium", rappel: true }); assertEquals([fini.r, fini.ecrits.length, fini.modifs[0].etat], ["sans_premium", 0, "pause"]);
    const e = await passer({ admin: true }, { offre: "admin", rappel: true, courriel: true }, true); assertEquals(e.r, "rappel_sans_courriel"); assert(/n'est pas parti/.test(String(e.modifs.at(-1)!.resultat)));
  } finally { globalThis.fetch = vrai; Deno.resolveDns = dns; for (const [k, v] of avant) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v); }
});
Deno.test("dans une vraie conversation : la confirmation arrive jusqu'à l'action", async () => {
  const { handleFiches } = await import("../aura-fiches/fiches.ts"), UID = "11111111-1111-4111-8111-111111111111", fil: { role: string; content: string }[] = [], w = monde({ admin: true });
  const store = Object.assign(w.store, { userFromJwt: async () => ({ id: UID, is_anonymous: false }), rateOk: async () => true, conversation: async () => ({ id: CID, project_id: null }), project: async () => null, history: async () => [...fil], insertMessage: async (r: { role: string; content: string }) => { fil.push({ role: r.role, content: r.content }); return "m"; }, updateMessage: async () => {}, insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], profile: async () => null });
  const dire = async (message: string) => { await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok", "Content-Type": "application/json" }, body: JSON.stringify({ message, conversation_id: CID, tz: "Africa/Abidjan" }) }), { store, allowedOrigin: "*" })).text(); return fil.at(-1)!.content; };
  assert(/Rappel à confirmer/.test(await dire("Rappelle-moi demain à 9 h d'appeler Paul"))); assertEquals(w.crees.length, 0);
  assert(/confirmé et enregistré/.test(await dire("Oui, je confirme")), fil.at(-1)!.content); assertEquals(w.crees.length, 1);
  assert(/À quelle adresse/.test(await dire("Envoie un e-mail à mon patron pour dire que je suis malade")));
  // Un e-mail déjà proposé : « Non, annule » et une correction sont compris, sans autre intermédiaire.
  await w.store.proposerAction!(UID, CID, "courriel", { a: "a@b.fr", objet: "Réunion", texte: "Bonjour" }); fil.push({ role: "assistant", content: direCourriel({ a: "a@b.fr", objet: "Réunion", texte: "Bonjour" }) });
  assert(/n'est pas envoyé/.test(await dire("Non, annule")), fil.at(-1)!.content);
});
Deno.test("à voix haute : rappel confirmé par « oui », rien sur une phrase mal entendue, jamais d'e-mail", async () => {
  const { handleFiches } = await import("../aura-fiches/fiches.ts"), UID = "11111111-1111-4111-8111-111111111111", fil: { role: string; content: string }[] = [], w = monde({ admin: true });
  const store = Object.assign(w.store, { userFromJwt: async () => ({ id: UID, is_anonymous: false }), rateOk: async () => true, conversation: async () => ({ id: CID, project_id: null }), project: async () => null, history: async () => [...fil], insertMessage: async (r: { role: string; content: string }) => { fil.push({ role: r.role, content: r.content }); return "m"; }, updateMessage: async () => {}, insertSources: async () => {}, profile: async () => null, memories: async () => [], retrieve: async () => [], touchConversation: async () => {} }) as unknown as Store;
  const dire = async (message: string, plus = {}) => { await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok", "Content-Type": "application/json" }, body: JSON.stringify({ message, conversation_id: CID, tz: "Africa/Abidjan", voice: true, lang: "français", ...plus }) }), { store, allowedOrigin: "*" })).text(); return fil.at(-1)!.content; };
  assert(/mal entendu/.test(await dire("Rappelle-moi demain à 9 heures d'appeler Paul", { mal_entendu: true })), fil.at(-1)!.content); assertEquals(w.actions.length, 0);
  assert(/Rappel à confirmer/.test(await dire("Rappelle-moi demain à neuf heures d'appeler Paul.")), fil.at(-1)!.content); assertEquals(w.crees.length, 0);
  assert(/confirmé et enregistré/.test(await dire("Oui, je confirme.")), fil.at(-1)!.content); assertEquals([w.crees.length, new Date(String(w.crees[0].prochaine)).getUTCHours()], [1, 9]);
  assert(/par écrit/.test(await dire("Envoie un e-mail à a@b.fr pour dire bonjour")), fil.at(-1)!.content); assertEquals(w.modele(), 0);
});

Deno.test("console : double authentification avant toute action, et chaque modification est inscrite au journal", async () => {
  const code = await Deno.readTextFile(new URL("../aura-admin/index.ts", import.meta.url));
  const garde = code.indexOf('if (jwtAal(jwt) !== "aal2")'), debut = code.indexOf('case "me": return'); assert(garde > 0 && garde < debut, "la double authentification doit précéder les actions");
  const actions = code.slice(debut).split(/\n {6}(?=case ")/), ecrit = /\.(insert|update|upsert|delete|remove)\(|deleteFactor|poser\(|createSignedUrl/;
  const oublis = actions.filter((a) => ecrit.test(a) && !/\blog\(/.test(a)).map((a) => /case "([a-z_]+)"/.exec(a)?.[1]);
  assert(actions.length > 60, String(actions.length)); assertEquals(oublis, []);
});

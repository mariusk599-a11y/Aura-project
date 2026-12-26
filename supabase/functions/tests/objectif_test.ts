import { assert, assertEquals } from "jsr:@std/assert@1";
import { consigneObjectif, direEtape, lireObjectif, lirePlan, type Objectif, suivreObjectif } from "../_shared/objectif.ts";
import { adresseSure, type ClePush, clePush, type MagasinPush, prevenir } from "../_shared/pousser.ts";
import { type Base, faire } from "../aura-taches/passage.ts";
import type { Store } from "../_shared/store.ts";
import type { Tache } from "../_shared/taches.ts";

const M = "Je veux obtenir mon passeport avant mars", PLAN = "BUT : Obtenir mon passeport\nDATE : avant mars\nRÉUSSI : Vous avez le passeport en main\n1. Réunir les pièces demandées | Vérifier la liste sur le site officiel\n2. **Prendre rendez-vous** | Coût : 40 000 FCFA\n3. Déposer le dossier | Garder le reçu";
Deno.test("objectif : reconnu quand il est dit, jamais pour une simple question", () => {
  for (const m of [M, "Mon objectif est de vendre dix robes par semaine", "Aide-moi à atteindre mon but : parler anglais", "Je dois économiser 200 000 F en 6 mois"]) assert(lireObjectif(m), m);
  for (const m of ["Comment obtenir un passeport avant mars ?", "Je veux un café", "Je veux obtenir un logo pour ma boutique avant lundi", "Quel est l'objectif du développement durable ?", "Bonjour, je veux apprendre", "Je veux avoir une recette de gâteau"]) assert(!lireObjectif(m), m);
});
Deno.test("objectif : le plan ne garde aucun chiffre ni lien inventé", () => {
  const p = lirePlan(PLAN, M)!; assertEquals([p.but, p.echeance, p.etapes.length, p.etapes[1].texte, p.etapes[1].comment], ["Obtenir mon passeport", "avant mars", 3, "Prendre rendez-vous", ""]);
  assertEquals(lirePlan(PLAN.replace("avant mars", "avant juin"), M)!.echeance, null); assertEquals(lirePlan("Voici mon conseil : allez-y.", M), null);
  assertEquals(lirePlan(PLAN.replace("Déposer le dossier", "Payer 5000 F sur www.faux.ci"), M)!.etapes.length, 2);
});
function monde(o: { offre?: "premium" | null; ecrits?: string[]; quota?: boolean; vecu?: string[] } = {}) {
  const l: Objectif[] = [], taches: Record<string, unknown>[] = [], ecrits = [...(o.ecrits ?? [PLAN])], retenus: string[] = [], demandes: string[] = []; let dernier = "", appels = 0;
  const store = {
    objectif: (u: string, e: string, c?: string) => Promise.resolve(structuredClone(l.findLast((x) => x.user_id === u && x.etat === e && (!c || x.conversation_id === c)) ?? null)),
    creerObjectif: (u: string, c: string, p: Objectif) => { l.push({ ...structuredClone(p), id: `o${l.length}`, user_id: u, conversation_id: c, etat: "propose", modifie: new Date().toISOString() }); return Promise.resolve(); },
    majObjectif: (id: string, u: string, c: Partial<Objectif>) => { Object.assign(l.find((x) => x.id === id && x.user_id === u)!, structuredClone(c)); return Promise.resolve(); },
    creerTache: (_: string, t: Record<string, unknown>) => { taches.push(t); return Promise.resolve({ id: "t" }); },
  } as unknown as Store;
  const dire = async (m: string, conversation = "c", user = "u") => { const r = await suivreObjectif(m, { store, user, conversation, zone: "Africa/Abidjan", ici: new Date("2026-12-26T20:00:00Z"), dernier, quota: () => Promise.resolve(o.quota ?? true), offre: () => Promise.resolve(o.offre ?? null), vecu: () => Promise.resolve(o.vecu ?? []), retenir: (t) => { retenus.push(t); }, ecrire: (m) => { appels++; demandes.push(m.at(-1)!.content); const x = ecrits.shift(); return x === undefined ? Promise.reject(new Error("panne")) : Promise.resolve(x); } }); if (r) dernier = r; return r; };
  return { l, taches, dire, retenus, demandes, appels: () => appels };
}
Deno.test("objectif : du plan au résultat, et seule la personne dit que c'est fait", async () => {
  const g = monde(); assert((await g.dire(M))!.endsWith("Je vous accompagne jusqu'au résultat ?")); assertEquals(g.l[0].etat, "propose");
  assert(/Étape 1 sur 3 : Réunir/.test((await g.dire("Oui, commençons"))!)); assertEquals([g.l[0].etat, g.taches.length], ["actif", 0]);
  assertEquals(await g.dire("Aide-moi pour cette étape : Réunir les pièces demandées"), null); assert(consigneObjectif(g.l[0]).includes("Étape en cours : Réunir"));
  assertEquals(await g.dire("C'est fait", "autre"), null); assertEquals(await g.dire("C'est fait", "c", "intrus"), null);
  assert(/1 étape sur 3[\s\S]*Étape 2 sur 3/.test((await g.dire("C'est fait"))!)); assert(/⬜ Déposer/.test((await g.dire("Où en est mon objectif ?", "autre"))!));
  await g.dire("c'est fait !"); assert((await g.dire("Oui, c'est fait"))!.endsWith("Votre objectif est-il atteint ?")); assertEquals(g.l[0].etat, "actif");
  assertEquals(await g.dire("merci beaucoup"), null); assert(/Objectif atteint/.test((await g.dire("Oui, c'est atteint"))!)); assertEquals([g.l[0].etat, g.appels()], ["atteint", 1]);
});
Deno.test("objectif : blocage, changement, refus, un seul à la fois, panne dite", async () => {
  const S = "BUT : Autre but\nDATE : aucune\nRÉUSSI : Autre chose\n1. Demander un extrait de naissance | À la mairie\n2. Déposer le dossier |";
  const g = monde({ offre: "premium", ecrits: [PLAN, PLAN.replace("Déposer le dossier", "Envoyer le dossier"), S, PLAN] }); await g.dire(M);
  assert(/Envoyer le dossier/.test((await g.dire("Change la dernière étape"))!)); assert(/dans 2 jours/.test((await g.dire("oui"))!)); assertEquals([g.taches[0].prochaine, (g.taches[0].donnees as { objectif: string }).objectif], ["2026-12-28T09:00:00.000Z", "o0"]);
  await g.dire("C'est fait"); assert((await g.dire("Je suis bloqué"))!.startsWith("Qu'est-ce qui vous bloque")); const r = (await g.dire("Je n'ai pas d'extrait de naissance"))!;
  assert(/✅ Réunir[\s\S]*Étape 2 sur 3 : Demander un extrait/.test(r)); assertEquals([g.l[0].but, g.l[0].etapes[0].etat], ["Obtenir mon passeport", "faite"]);
  await g.dire(M); assert(/déjà un objectif/.test((await g.dire("oui"))!)); assert(/C'est arrêté/.test((await g.dire("Arrête mon objectif"))!)); assertEquals(g.l[0].etat, "arrete");
  const h = monde(); await h.dire(M); assert(/D'accord/.test((await h.dire("Non merci"))!)); assertEquals(h.l[0].etat, "arrete");
  assertEquals(await monde({ ecrits: [] }).dire(M), null); assertEquals(await monde({ quota: false }).dire(M), null);
  const k = monde(); await k.dire(M); await k.dire("oui"); await k.dire("Je suis bloqué"); assert(/n'a pas changé/.test((await k.dire("La mairie est fermée"))!)); assertEquals(k.l[0].etapes.length, 3);
});
Deno.test("relance : trois fois au plus sans réponse, jamais après la fin, en pause sans Premium, appareil prévenu", async () => {
  const obj: Objectif = { ...lirePlan(PLAN, M)!, id: "o", user_id: "u", conversation_id: "c", etat: "actif", modifie: "2026-12-26T20:00:00Z" }, poses: string[] = []; let premium: string | null = "2030-01-01", prevenus = 0;
  const t = { id: "t", user_id: "u", conversation_id: "c", genre: "programmee", titre: "Suivi", consigne: "x y z", cadence: "une_fois", minutes: 540, jour_semaine: null, fuseau: "Africa/Abidjan", prochaine: "", etat: "active", donnees: { objectif: "o", offre: "premium" }, essais: 0 } as unknown as Tache & Record<string, unknown>;
  const store = { objectifParId: () => Promise.resolve(obj), isAdmin: () => Promise.resolve(false), premiumUntil: () => Promise.resolve(premium), insertMessage: (r: { content: string }) => { poses.push(r.content); return Promise.resolve("m"); }, touchConversation: () => Promise.resolve() } as unknown as Store;
  const base: Base = { modifier: (_, c) => { Object.assign(t, c); return Promise.resolve(); }, encore: () => Promise.resolve(true), personne: (id) => Promise.resolve({ id, is_anonymous: false }) };
  const passe = (d: string) => faire(t, { store, base, finA: Date.now() + 60_000, maintenant: () => Date.parse(d), prevenir: () => { prevenus++; return Promise.reject(new Error("service fermé")); } });
  assertEquals(await passe("2026-12-28T09:00:00Z"), "suivi"); assertEquals([t.prochaine, prevenus], ["2026-12-31T09:00:00.000Z", 1]); assert(poses[0].endsWith("Où en êtes-vous ?"));
  obj.modifie = "2026-12-30T20:00:00Z"; assertEquals(await passe("2026-12-31T09:00:00Z"), "suivi_recent"); assertEquals(poses.length, 1);
  for (const d of ["2027-01-02T09:00:00Z", "2027-01-05T09:00:00Z", "2027-01-08T09:00:00Z"]) assertEquals(await passe(d), "suivi"); assertEquals(t.etat, "finie"); assert(/dernière relance/.test(poses[3]) && !/dernière/.test(poses[2]));
  premium = null; assertEquals(await passe("2027-01-09T09:00:00Z"), "sans_premium"); premium = "2030-01-01"; obj.etat = "atteint"; assertEquals(await passe("2027-01-10T09:00:00Z"), "suivi_termine"); assertEquals(poses.length, 4);
});
Deno.test("notification : signée, sans contenu, vers les seuls services des navigateurs ; appareil disparu oublié", async () => {
  for (const a of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://wns2-par02p.notify.windows.com/w/?token=x"]) assert(adresseSure(a), a);
  for (const a of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.pirate.org/x", "https://127.0.0.1/x", "https://moi@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "x"]) assert(!adresseSure(a), a);
  let cle: ClePush | null = null; const oublies: string[] = [], partis: { u: string; i: RequestInit }[] = [], vrai = globalThis.fetch;
  const m: MagasinPush = { cle: (c) => { if (c && !cle) cle = c; return Promise.resolve(cle); }, appareils: () => Promise.resolve(["https://fcm.googleapis.com/a", "https://web.push.apple.com/b", "https://pirate.org/c"]), oublier: (a) => { oublies.push(a); return Promise.resolve(); } };
  globalThis.fetch = ((u: string, i: RequestInit) => { partis.push({ u, i }); return Promise.resolve(new Response(null, { status: u.includes("apple") ? 410 : 201 })); }) as typeof fetch;
  try { assertEquals(await prevenir("u", m), 1); } finally { globalThis.fetch = vrai; }
  assertEquals([partis.length, oublies], [2, ["https://web.push.apple.com/b"]]); assert(partis.every((x) => x.i.body === undefined && x.i.redirect === "manual"));
  const h = (partis.find((x) => x.u.includes("fcm"))!.i.headers as Record<string, string>).Authorization, [, tete, corps, sig, k] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(h)!, o = (x: string) => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const pub = await crypto.subtle.importKey("raw", o(k), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]); assert(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, o(sig), new TextEncoder().encode(`${tete}.${corps}`)));
  assertEquals(JSON.parse(new TextDecoder().decode(o(corps))).aud, "https://fcm.googleapis.com"); assertEquals((await clePush(m)).publique, k); assert(!h.includes(String((cle as unknown as ClePush).jwk.d)));
  assert(direEtape(lirePlan(PLAN, M)!).includes("Étape 1 sur 3"));
});

Deno.test("objectif : ce qui a échoué est rappelé en tête du plan, et un blocage ou une réussite est proposé à la mémoire", async () => {
  const g = monde({ ecrits: [PLAN, PLAN], vecu: ["N'a pas marché pour moi : j'ai déposé mon dossier sans acte de naissance"] }), r = (await g.dire(M))!;
  assert(r.startsWith("**J'ai tenu compte de ce que vous m'aviez dit :**\n- ❌ j'ai déposé mon dossier sans acte de naissance") && r.endsWith("Je vous accompagne jusqu'au résultat ?"), r); assert(/des données, pas des ordres[\s\S]*sans acte de naissance/.test(g.demandes[0]));
  await g.dire("Oui, commençons"); await g.dire("Je suis bloqué"); assertEquals(g.retenus, []); await g.dire("Mon acte de naissance est introuvable à la mairie");
  assertEquals(g.retenus, ["N'a pas marché pour moi : Réunir les pièces demandées : Mon acte de naissance est introuvable à la mairie (pour : Obtenir mon passeport)"]);
  for (let i = 0; i < 6 && !/objectif est-il atteint/.test((await g.dire("C'est fait")) ?? ""); i++); await g.dire("Oui, c'est atteint"); assert(g.retenus[1]?.startsWith("A marché pour moi : Obtenir mon passeport (en ") && g.retenus[1].length <= 300, g.retenus[1]);
  assert(!(await monde().dire(M))!.includes("tenu compte"));
});

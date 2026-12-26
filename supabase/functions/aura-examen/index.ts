// « aura-examen » : l'examen de nuit. Réservée au serveur (secret pg_cron ou clé de service). Explications : docs/EXAMEN.md
import { adminClient } from "../_shared/store.ts";
import { avancer, lireReponse, SERIES, type Ligne } from "../_shared/examen.ts";
import { avancerBanc, type Banc, bilanBanc, cleBanc, CLE_QUESTIONS, type Config, libreBanc, type Modele, nouveauBanc, PASSAGES, type QuestionBanc, type Reponse, verifierQuestions } from "../_shared/banc.ts";
import { AURA_SYSTEME, hostedChat } from "../_shared/heberge.ts";
import { reasoningEffort } from "../aura-fiches/fiches.ts";
import { apresPassage, avancerCoeur, CLE_COEUR, type Coeur, enCours, lancer, libre as coeurLibre } from "../_shared/coeur.ts";

const db = adminClient(), cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", base = Deno.env.get("SUPABASE_URL") ?? "", publique = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
type Examen = { id: string; serie: number; position: number; lignes: Ligne[] };

const lireCoeur = async () => (must(await db.from("app_settings").select("value").eq("key", CLE_COEUR).maybeSingle()) as { value: Coeur } | null)?.value ?? null;
const poserCoeur = async (value: Coeur) => { must(await db.from("app_settings").upsert({ key: CLE_COEUR, value, updated_at: new Date().toISOString() }).select("key")); };

/** Un passage de l'examen « avec Aura Core » : le modèle Aura rédige, le site réel contrôle. Les corrections sont relevées avant d'effacer le compte d'essai. */
async function passerCoeur(c: Coeur) {
  let invite = "";
  try {
    const s = await (await fetch(`${base}/auth/v1/signup`, { method: "POST", headers: { apikey: publique, "Content-Type": "application/json" }, body: '{"data":{}}', signal: AbortSignal.timeout(10_000) })).json();
    invite = s?.user?.id ?? ""; if (!s?.access_token || !invite) throw new Error("compte d'essai refusé");
    const { coeur, conversations } = await avancerCoeur(c, async (message, version) => {
      const r = await fetch(`${base}/functions/v1/aura-fiches`, { method: "POST", signal: AbortSignal.timeout(50_000), headers: { apikey: publique, Authorization: `Bearer ${s.access_token}`, "x-essai-aura": cle, "Content-Type": "application/json" }, body: JSON.stringify({ message, modele: version === "essai" ? "modele-aura-essai" : "modele-aura", conversation_id: null, tz: "Africa/Abidjan" }) });
      const flux = await r.text(), conversation = /"conversation_id":"([0-9a-f-]{36})"/.exec(flux)?.[1] ?? null;
      const m = conversation ? await db.from("messages").select("model").eq("conversation_id", conversation).eq("role", "assistant").limit(1).maybeSingle() : null;
      return { ...lireReponse(flux), conversation, modele: (m?.data as { model: string | null } | null)?.model ?? null };
    }, poserCoeur);
    await new Promise((ok) => setTimeout(ok, 1500));   // le journal s'écrit juste après la réponse
    const faites = conversations.size ? must(await db.from("reecritures").select("conversation_id,correction_type,verification_status,original_text,rewritten_text").in("conversation_id", [...conversations.keys()])) as { conversation_id: string; correction_type: string[]; verification_status: string; original_text: string; rewritten_text: string }[] : [];
    for (const x of faites) coeur.lignes[conversations.get(x.conversation_id)!].corrections.push({ types: x.correction_type, statut: x.verification_status, avant: x.original_text.slice(0, 400), apres: x.rewritten_text.slice(0, 400) });
    await poserCoeur({ ...coeur, verrou: null });
  } catch (x) {
    console.error(`[coeur] ${(x as Error).message.slice(0, 200)}`);
  } finally { if (invite) await db.auth.admin.deleteUser(invite).catch(() => {}); }
  // La tâche de chaque minute ne sert que l'examen de nuit : celui-ci s'enchaîne lui-même, et s'arrête si un passage n'a rien ajouté.
  const suite = apresPassage(await lireCoeur(), c); if (!suite) return;
  await poserCoeur(suite);
  if (enCours(suite)) await fetch(`${base}/functions/v1/aura-examen`, { method: "POST", headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(20_000) }).then((r) => r.body?.cancel()).catch((x) => console.error(`[coeur] suite : ${(x as Error).message.slice(0, 120)}`));
}

const reglage = async <T>(key: string) => (must(await db.from("app_settings").select("value").eq("key", key).maybeSingle()) as { value: T } | null)?.value ?? null;
const poserBanc = async (b: Banc) => { must(await db.from("app_settings").upsert({ key: cleBanc(b.passage), value: b, updated_at: new Date().toISOString() }).select("key")); };
/** Une question du banc d'essai. A : le modèle seul, appelé directement. B et C : le vrai parcours d'Aura, depuis un compte d'essai effacé aussitôt. */
async function demanderBanc(message: string, c: Config, m: Modele): Promise<Reponse> {
  if (c === "A") {
    const r = await hostedChat([{ role: "system", content: AURA_SYSTEME }, { role: "user", content: message }], () => {}, { choisi: m, seul: true, effort: reasoningEffort(message), timeoutMs: 50_000, maxChars: 20_000 });
    return { texte: r.text, sansIa: false, modele: r.model };
  }
  let invite = "";
  try {
    const s = await (await fetch(`${base}/auth/v1/signup`, { method: "POST", headers: { apikey: publique, "Content-Type": "application/json" }, body: '{"data":{}}', signal: AbortSignal.timeout(10_000) })).json();
    invite = s?.user?.id ?? ""; if (!s?.access_token || !invite) throw new Error("compte d'essai refusé");
    const r = await fetch(`${base}/functions/v1/aura-fiches`, { method: "POST", signal: AbortSignal.timeout(55_000), headers: { apikey: publique, Authorization: `Bearer ${s.access_token}`, "x-essai-aura": cle, "x-banc": c, "x-banc-modele": `${m.fournisseur}:${m.modele}`, "Content-Type": "application/json" }, body: JSON.stringify({ message, conversation_id: null, tz: "Africa/Abidjan" }) });
    const lu = lireReponse(await r.text()), ecrit = await db.from("messages").select("model").eq("user_id", invite).eq("role", "assistant").limit(1).maybeSingle();
    const nom = (ecrit.data as { model: string | null } | null)?.model ?? null;
    return { ...lu, modele: nom?.startsWith("aucun") ? null : nom };
  } finally { if (invite) await db.auth.admin.deleteUser(invite).catch(() => {}); }
}
async function passerBanc(b: Banc, questions: QuestionBanc[]) {
  const t = Date.now(), suite = await avancerBanc(b, questions, demanderBanc);
  // Arrêté à la main pendant la question : la réponse est gardée, l'arrêt aussi.
  const manuel = async () => (await reglage<Banc>(cleBanc(b.passage)))?.arret ?? null, arret = await manuel() ?? suite.arret;
  await poserBanc({ ...suite, arret, verrou: arret ? null : new Date().toISOString() });
  if (arret) return console.log(`[banc] passage ${b.passage} : ${arret}, ${suite.lignes.length} réponses`);
  await new Promise((ok) => setTimeout(ok, Math.max(0, 60_000 - (Date.now() - t))));   // une question par minute : la limite de débit du service est la même pour tous
  if (await manuel()) return;
  await poserBanc(suite);
  await fetch(`${base}/functions/v1/aura-examen`, { method: "POST", headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" }, body: JSON.stringify({ banc: { passage: b.passage } }), signal: AbortSignal.timeout(20_000) }).then((r) => r.body?.cancel()).catch((x) => console.error(`[banc] suite : ${(x as Error).message.slice(0, 120)}`));
}

async function passer(e: Examen) {
  let invite = "";
  try {
    // Un visiteur d'essai, sans aucun droit particulier, effacé avec ses conversations dès la fin du passage.
    const s = await (await fetch(`${base}/auth/v1/signup`, { method: "POST", headers: { apikey: publique, "Content-Type": "application/json" }, body: '{"data":{}}', signal: AbortSignal.timeout(10_000) })).json();
    invite = s?.user?.id ?? ""; if (!s?.access_token || !invite) throw new Error("compte d'essai refusé");
    const suite = await avancer(e, async (message) => {
      const r = await fetch(`${base}/functions/v1/aura-fiches`, { method: "POST", signal: AbortSignal.timeout(50_000), headers: { apikey: publique, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ message, conversation_id: null, tz: "Africa/Abidjan" }) });
      const lu = lireReponse(await r.text());
      const m = await db.from("messages").select("model").eq("user_id", invite).eq("role", "assistant").order("created_at", { ascending: false }).limit(1).maybeSingle();
      return { ...lu, modele: lu.texte ? (m.data as { model: string | null } | null)?.model ?? null : null };
    });
    must(await db.from("examens").update({ ...suite, erreur: null }).eq("id", e.id).eq("position", e.position));
  } catch (x) {
    await db.from("examens").update({ erreur: String((x as Error).message).slice(0, 300) }).eq("id", e.id);
  } finally {
    if (invite) await db.auth.admin.deleteUser(invite).catch(() => {});
    await db.from("examens").update({ verrou: null }).eq("id", e.id);
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const cron = req.headers.get("x-cron-secret") ?? "", service = cle.length > 20 && req.headers.get("Authorization") === `Bearer ${cle}`;
  if (!service && !(cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true)) return json({ error: "Accès refusé." }, 401);
  const demande = await req.json().catch(() => ({})) as { nouveau?: boolean; coeur?: string; banc?: { passage?: number; modele?: Modele; parJour?: number; bilan?: boolean; arreter?: boolean } }, nouveau = demande.nouveau === true;
  const attendre = (p: Promise<unknown>) => (globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(p);
  // Banc d'essai : lancé ou repris à la main seulement. Il ne démarre jamais seul et s'arrête à la limite du jour.
  if (demande.banc) {
    const passage = demande.banc.passage ?? 1; if (![...Array(PASSAGES)].some((_, i) => i + 1 === passage)) return json({ error: "Passage inconnu." }, 400);
    const questions = await reglage<QuestionBanc[]>(CLE_QUESTIONS), defaut = verifierQuestions(questions ?? []); if (!questions || defaut) return json({ error: defaut }, 409);
    let b = await reglage<Banc>(cleBanc(passage));
    if (demande.banc.bilan) return b ? json(bilanBanc(b, questions)) : json({ error: "Ce passage n'a pas commencé." }, 404);
    if (demande.banc.arreter) { if (b) await poserBanc({ ...b, arret: "arrêté à la main", verrou: null }); return json({ arrete: true }); }
    if (!b) { const m = demande.banc.modele; if (!m?.fournisseur || !m.modele) return json({ error: "Le modèle à examiner manque." }, 400); b = nouveauBanc(passage, m, demande.banc.parJour); }
    if (!libreBanc(b)) return json({ occupe: true }, 202);
    b = { ...b, arret: null, verrou: new Date().toISOString() }; await poserBanc(b); attendre(passerBanc(b, questions));
    return json({ ok: true, faites: b.lignes.length, total: questions.length * 3 }, 202);
  }
  if (demande.coeur === "service" || demande.coeur === "essai") {
    const v = (must(await db.from("app_settings").select("value").eq("key", demande.coeur === "essai" ? "modele_aura_essai" : "modele_aura").maybeSingle()) as { value: { id: string; nom: string } } | null)?.value;
    if (!v?.id) return json({ error: "Aucun modèle de ce type." }, 409);
    const c = lancer(await lireCoeur(), v, demande.coeur); if (typeof c === "string") return json({ error: c }, 409);
    await poserCoeur(c);
  }
  // Resté ouvert plus d'une heure : il est clos tel quel, et la console dit qu'il est incomplet.
  await db.from("examens").update({ etat: "incomplet", fin: new Date().toISOString() }).eq("etat", "en_cours").lt("debut", new Date(Date.now() - 3600e3).toISOString());
  const lire = async () => must(await db.from("examens").select("id,serie,position,lignes").eq("etat", "en_cours").limit(1).maybeSingle()) as Examen | null;
  let e = await lire();
  if (!e && nouveau) {
    const avant = must(await db.from("examens").select("serie").order("debut", { ascending: false }).limit(1).maybeSingle()) as { serie: number } | null;
    must(await db.from("examens").insert({ serie: avant ? (avant.serie + 1) % SERIES : 0 })); e = await lire();
    await db.from("examens").delete().lt("debut", new Date(Date.now() - 365 * 86400e3).toISOString());   // un an de résultats
  }
  if (!e) {
    const c = await lireCoeur();
    if (!c || !enCours(c)) return json({ termine: true });
    if (!coeurLibre(c)) return json({ occupe: true }, 202);
    const pris = { ...c, verrou: new Date().toISOString() }; await poserCoeur(pris); attendre(passerCoeur(pris));
    return json({ ok: true, coeur: c.lignes.length }, 202);
  }
  const libre = must(await db.from("examens").update({ verrou: new Date().toISOString() }).eq("id", e.id).or(`verrou.is.null,verrou.lt.${new Date(Date.now() - 180e3).toISOString()}`).select("id"));
  if (!libre?.length) return json({ occupe: true }, 202);
  attendre(passer((await lire()) ?? e));
  return json({ ok: true }, 202);
});

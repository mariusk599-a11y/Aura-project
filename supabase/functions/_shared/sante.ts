// Santé du système : vérification quotidienne de tout ce dont Aura dépend hors de son code
// (site, domaine et enregistrements e-mail, Brevo, réception des e-mails, vecteurs, bibliothèque, IA, recherche web).
// Chaque contrôle dit ce qui ne va pas ET quoi faire, en mots simples : la console d'administration l'affiche.
import { safeFetch } from "./ssrf.ts";

export type Niveau = "ok" | "attention" | "panne";
export interface Controle { id: string; nom: string; niveau: Niveau; detail: string; action?: string }
type Fetch = typeof fetch;

const env = (k: string) => (Deno.env.get(k) ?? "").trim();

/** Réponses DNS publiques (Google), sans dépendre du résolveur de la machine. */
export async function dns(name: string, type: "TXT" | "CNAME" | "MX" | "A", f?: Fetch): Promise<string[]> {
  const doFetch = f ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, ["dns.google"], undefined, 8000));
  const r = await doFetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, { headers: { Accept: "application/dns-json" } });
  if (!r.ok) throw new Error(`DNS HTTP ${r.status}`);
  const j = await r.json();
  const code = { TXT: 16, CNAME: 5, MX: 15, A: 1 }[type];
  return ((j?.Answer ?? []) as { type: number; data: string }[]).filter((a) => a.type === code).map((a) => String(a.data).replace(/^"|"$/g, ""));
}

export interface Contexte {
  site: string;
  domaine: string;                     // domaine de l'expéditeur (AURA_EMAIL_FROM)
  expediteur: string;
  brevoKey: string;
  vecteurs: { modele: string | null; restants: number | null; voyage: boolean };
  baseOctets: number;
  fileErreurs: number;
  sauvegarde?: string | null;          // fin de la dernière copie terminée ; absent : non vérifié
  ia: boolean;
  web: boolean;
  fetchImpl?: Fetch;
}

export async function controler(c: Contexte): Promise<Controle[]> {
  const out: Controle[] = [];
  const f = c.fetchImpl;
  const add = (x: Controle) => out.push(x);
  const safe = async (id: string, nom: string, fn: () => Promise<Controle | void>) => {
    try { const r = await fn(); if (r) add(r); } catch (e) { add({ id, nom, niveau: "attention", detail: `Vérification impossible (${e instanceof Error ? e.message.slice(0, 80) : "erreur"}).` }); }
  };

  await safe("site", "Site en ligne", async () => {
    const r = await (f ?? ((u: string | URL | Request, i?: RequestInit) => safeFetch(String(u), i ?? {}, [new URL(c.site).hostname], undefined, 10000)))(c.site, { redirect: "follow" });
    const ok = r.ok && /Aura/i.test(await r.text());
    return { id: "site", nom: "Site en ligne", niveau: ok ? "ok" : "panne", detail: ok ? c.site : `Le site répond HTTP ${r.status}.`, action: ok ? undefined : "Vérifier le dernier déploiement sur Vercel." };
  });

  if (!c.domaine) {
    add({ id: "email", nom: "E-mails d'Aura", niveau: "attention", detail: "Aucun expéditeur configuré (secret AURA_EMAIL_FROM).", action: "Ajouter AURA_EMAIL_FROM et BREVO_API_KEY dans les secrets Supabase." });
  } else {
    await safe("domaine", "Domaine", async () => {
      const ns = await dns(c.domaine, "TXT", f);
      const ok = ns.some((t) => /brevo-code:/.test(t));
      return { id: "domaine", nom: `Domaine ${c.domaine}`, niveau: ok ? "ok" : "panne", detail: ok ? "Le domaine répond et Brevo le reconnaît." : "Le domaine ne répond pas ou le code Brevo a disparu.", action: ok ? undefined : "Vérifier sur DigitalPlat que le domaine n'a pas expiré (renouvellement) et que l'enregistrement TXT brevo-code existe." };
    });
    const slug = c.domaine.replace(/\./g, "-");
    for (const n of [1, 2]) {
      await safe(`dkim${n}`, `Signature DKIM ${n}`, async () => {
        const v = await dns(`brevo${n}._domainkey.${c.domaine}`, "CNAME", f);
        const want = `b${n}.${slug}.dkim.brevo.com.`;
        const ok = v.some((x) => x === want || x === want.slice(0, -1));
        return { id: `dkim${n}`, nom: `Signature DKIM ${n}`, niveau: ok ? "ok" : "panne", detail: ok ? "Correcte." : `Trouvé : ${v.join(", ") || "rien"}.`, action: ok ? undefined : `Dans DigitalPlat, le CNAME brevo${n}._domainkey doit valoir ${want} (avec le point final).` };
      });
    }
    await safe("dmarc", "DMARC", async () => {
      const v = await dns(`_dmarc.${c.domaine}`, "TXT", f);
      const ok = v.some((t) => /^v=DMARC1/i.test(t));
      return { id: "dmarc", nom: "DMARC", niveau: ok ? "ok" : "attention", detail: ok ? "Présent." : "Absent : les e-mails risquent d'arriver en indésirables.", action: ok ? undefined : "Ajouter le TXT _dmarc donné par Brevo dans DigitalPlat." };
    });
    await safe("mx", "Réception des e-mails", async () => {
      const v = await dns(c.domaine, "MX", f);
      const ok = v.length > 0;
      return { id: "mx", nom: "Réception des e-mails", niveau: ok ? "ok" : "attention", detail: ok ? `Les e-mails envoyés à ${c.expediteur} sont reçus (${v.map((x) => x.split(" ").pop()).join(", ")}).` : `Personne ne reçoit les e-mails envoyés à ${c.expediteur} (réponses des utilisateurs, codes de vérification).`, action: ok ? undefined : "Configurer le transfert gratuit ImprovMX : 2 enregistrements MX (mx1/mx2.improvmx.com.) et le TXT SPF dans DigitalPlat." };
    });
    if (!c.brevoKey) {
      add({ id: "brevo", nom: "Brevo (envoi)", niveau: "panne", detail: "Clé BREVO_API_KEY absente : aucun e-mail du matin ne part.", action: "Ajouter BREVO_API_KEY dans les secrets Supabase." });
    } else {
      const brevo = (path: string) => (f ?? ((u: string | URL | Request, i?: RequestInit) => safeFetch(String(u), i ?? {}, ["api.brevo.com"], undefined, 10000)))(`https://api.brevo.com/v3/${path}`, { headers: { "api-key": c.brevoKey, Accept: "application/json" } });
      await safe("brevo", "Brevo (envoi)", async () => {
        const r = await brevo("account");
        if (!r.ok) return { id: "brevo", nom: "Brevo (envoi)", niveau: "panne", detail: `Brevo refuse la clé (HTTP ${r.status}).`, action: "Générer une nouvelle clé API Brevo et remplacer BREVO_API_KEY dans Supabase." };
        const j = await r.json();
        const credits = ((j?.plan ?? []) as { type?: string; credits?: number }[]).map((p) => p.credits).filter((x) => typeof x === "number");
        return { id: "brevo", nom: "Brevo (envoi)", niveau: "ok", detail: `Clé valide${credits.length ? ` ; crédits restants : ${credits.join(", ")}` : ""}.` };
      });
      await safe("expediteur", "Expéditeur vérifié", async () => {
        const r = await brevo("senders");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const list = ((await r.json())?.senders ?? []) as { email: string; active: boolean }[];
        const s = list.find((x) => x.email.toLowerCase() === c.expediteur.toLowerCase());
        const ok = Boolean(s?.active);
        return { id: "expediteur", nom: "Expéditeur vérifié", niveau: ok ? "ok" : "panne", detail: ok ? `${c.expediteur} est autorisé à envoyer.` : `${c.expediteur} ${s ? "attend sa vérification" : "n'est pas déclaré"} chez Brevo : les e-mails sont bloqués.`, action: ok ? undefined : "Brevo → Expéditeurs → vérifier l'expéditeur Aura (code reçu grâce au transfert ImprovMX)." };
      });
    }
  }

  add(c.vecteurs.modele === null
    ? { id: "vecteurs", nom: "Recherche par le sens", niveau: "attention", detail: "Aucun service de vecteurs : recherche par mots seulement.", action: "Ajouter VOYAGE_API_KEY dans les secrets Supabase." }
    : { id: "vecteurs", nom: "Recherche par le sens", niveau: (c.vecteurs.restants ?? 0) > 2000 && !c.vecteurs.voyage ? "attention" : "ok",
        detail: `Modèle ${c.vecteurs.modele}${c.vecteurs.restants != null ? ` ; passages à calculer : ${c.vecteurs.restants}` : ""}.`,
        action: c.vecteurs.voyage ? undefined : "Pour tout calculer en une heure : ajouter VOYAGE_API_KEY (Voyage, avec un moyen de paiement) dans Supabase." });

  const mo = Math.round(c.baseOctets / 1024 / 1024);
  add({ id: "base", nom: "Place dans la base", niveau: mo > 450 ? "panne" : mo > 400 ? "attention" : "ok", detail: `${mo} Mo utilisés sur 500 Mo (offre gratuite). Import de la bibliothèque arrêté automatiquement à 440 Mo.`, action: mo > 400 ? "Passer à l'offre Pro de Supabase (25 $/mois, 8 Go) pour agrandir la bibliothèque." : undefined });
  if (c.sauvegarde !== undefined) {
    const jours = c.sauvegarde ? Math.floor((Date.now() - Date.parse(c.sauvegarde)) / 864e5) : null, ok = jours !== null && jours <= 8;
    add({ id: "sauvegarde", nom: "Sauvegarde de la base", niveau: ok ? "ok" : "attention", detail: jours === null ? "Aucune copie terminée." : `Dernière copie il y a ${jours} jour(s).`, action: ok ? undefined : "Tableau de bord → Sauvegarde → « Sauvegarder maintenant »." });
  }
  if (c.fileErreurs > 20) add({ id: "file", nom: "Import de la bibliothèque", niveau: "attention", detail: `${c.fileErreurs} articles en erreur dans la file d'import.` });
  add({ id: "ia", nom: "Intelligence artificielle", niveau: c.ia ? "ok" : "panne", detail: c.ia ? "Au moins un fournisseur configuré." : "Aucun fournisseur : réponses sans IA.", action: c.ia ? undefined : "Ajouter une clé GROQ_API_KEY (gratuite) dans Supabase." });
  add({ id: "web", nom: "Recherche web", niveau: c.web ? "ok" : "attention", detail: c.web ? "Configurée." : "Absente : pas d'actualité ni de recherche en ligne.", action: c.web ? undefined : "Ajouter TAVILY_API_KEY dans Supabase." });
  return out;
}

/** Contexte réel (secrets du serveur) à compléter par les chiffres de la base. */
export function contexteServeur(): Pick<Contexte, "site" | "domaine" | "expediteur" | "brevoKey"> {
  const from = env("AURA_EMAIL_FROM");
  return { site: (env("AURA_SITE_URL") || "https://aura-v12-autoheberge-mobile.vercel.app").replace(/\/$/, "") + "/", domaine: from.split("@")[1] ?? "", expediteur: from, brevoKey: env("BREVO_API_KEY") };
}

/** Rassemble les chiffres de la base, lance tous les contrôles et garde le résultat (app_settings « sante_systeme »). */
// deno-lint-ignore no-explicit-any
export async function verifierEtEnregistrer(db: any): Promise<{ verifie_le: string; controles: Controle[] }> {
  const { embedModel, staleFilter } = await import("./vecteurs.ts");
  const { hostedAvailable } = await import("./heberge.ts");
  const { webSearchAvailable } = await import("./web.ts");
  const modele = embedModel();
  const stale = staleFilter();
  const [restants, taille, erreurs, copie] = await Promise.all([
    db.from("knowledge_chunks").select("id", { count: "exact", head: true }).or(stale),
    db.rpc("aura_db_size"),
    db.from("library_queue").select("id", { count: "exact", head: true }).eq("status", "erreur"),
    db.from("sauvegardes").select("fin").eq("etat", "terminee").order("fin", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const controles = await controler({
    ...contexteServeur(),
    vecteurs: { modele, restants: restants.count ?? null, voyage: modele === "voyage-4-lite" },
    baseOctets: Number(taille.data ?? 0), fileErreurs: erreurs.count ?? 0, ia: hostedAvailable(), web: webSearchAvailable(),
    sauvegarde: copie.error ? undefined : copie.data?.fin ?? null,
  });
  const res = { verifie_le: new Date().toISOString(), controles };
  await db.from("app_settings").upsert({ key: "sante_systeme", value: res, updated_at: res.verifie_le });
  return res;
}

// AURA — alimente la base de connaissances locale vérifiée à partir des fiches Markdown de knowledge/.
// À lancer sur le poste de l'équipe (jamais dans le navigateur) :
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… VOYAGE_API_KEY=… deno run -A scripts/ingest-knowledge.ts [--publier] [--essai]
// Sans --publier, les fiches entrent en « brouillon » : Aura ne les utilise qu'après relecture et publication.
// --essai : vérifie et découpe les fiches sans rien écrire (aucune clé nécessaire).
import { createClient } from "npm:@supabase/supabase-js@2";
import { chunkSheet, chunkText } from "../supabase/functions/_shared/chunk.ts";
import { embed, toPgVector } from "../supabase/functions/_shared/search.ts";

const CATEGORIES = ["demarche", "travail", "ohada", "fiscalite", "entreprise", "education", "sante", "autre"];
const publish = Deno.args.includes("--publier");
const dryRun = Deno.args.includes("--essai");

interface Sheet { file: string; meta: Record<string, string>; body: string }
function parse(file: string, text: string): Sheet {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text.replace(/\r\n/g, "\n"));
  if (!m) throw new Error(`${file} : en-tête --- manquant`);
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) { const kv = /^(\w+):\s*(.*)$/.exec(line); if (kv) meta[kv[1]] = kv[2].trim().replace(/^"|"$/g, ""); }
  for (const k of ["titre", "editeur", "categorie", "confiance", "verifie_le"]) if (!meta[k]) throw new Error(`${file} : champ « ${k} » obligatoire`);
  if (!CATEGORIES.includes(meta.categorie)) throw new Error(`${file} : catégorie inconnue « ${meta.categorie} »`);
  if (meta.url && !/^https:\/\//.test(meta.url)) throw new Error(`${file} : l'adresse doit commencer par https://`);
  const trust = Number(meta.confiance);
  if (!(trust >= 1 && trust <= 5)) throw new Error(`${file} : confiance entre 1 et 5`);
  return { file, meta, body: m[2].trim() };
}

const dir = new URL("../knowledge/", import.meta.url);
const sheets: Sheet[] = [];
for await (const e of Deno.readDir(dir)) if (e.isFile && e.name.endsWith(".md") && !e.name.startsWith("_")) sheets.push(parse(e.name, await Deno.readTextFile(new URL(e.name, dir))));
sheets.sort((a, b) => a.file.localeCompare(b.file));
console.log(`${sheets.length} fiche(s) lue(s).`);

if (dryRun) {
  for (const s of sheets) console.log(`- ${s.file} : « ${s.meta.titre} » (${s.meta.categorie}, confiance ${s.meta.confiance}) → ${chunkText(s.body).length} passage(s)`);
  Deno.exit(0);
}

const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !key) { console.error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont nécessaires (variables d'environnement du poste, jamais dans le code)."); Deno.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });
const voyage = Deno.env.get("VOYAGE_API_KEY") ?? "";
if (!voyage) console.warn("VOYAGE_API_KEY absente : passages enregistrés sans vecteur (recherche plein texte uniquement).");

for (const s of sheets) {
  const { data: existing } = await db.from("knowledge_sources").select("id").eq("title", s.meta.titre).eq("publisher", s.meta.editeur).maybeSingle();
  const row = {
    title: s.meta.titre, publisher: s.meta.editeur, canonical_url: s.meta.url || null, category: s.meta.categorie,
    trust_level: Number(s.meta.confiance), reviewed_at: s.meta.verifie_le, valid_until: s.meta.valable_jusqu_au || null,
    license_note: s.meta.licence || null, body: s.body, status: publish ? "published" : "draft",
  };
  const sourceId = existing?.id ?? (await db.from("knowledge_sources").insert(row).select("id").single()).data?.id;
  if (existing) await db.from("knowledge_sources").update(row).eq("id", sourceId);
  if (!sourceId) { console.error(`Échec : ${s.file}`); continue; }
  await db.from("knowledge_chunks").delete().eq("source_id", sourceId);
  const chunks = chunkSheet(s.body);
  const vectors = voyage ? await embed(voyage, chunks.map((c) => `${s.meta.titre}. ${c.heading ?? ""}\n${c.content}`), "document") : null;
  const { error } = await db.from("knowledge_chunks").insert(chunks.map((c, i) => ({ source_id: sourceId, chunk_index: i, heading: c.heading, content: c.content, embedding: toPgVector(vectors?.[i]), token_count: Math.ceil(c.content.length / 4) })));
  console.log(error ? `✗ ${s.file} : ${error.message}` : `✓ ${s.file} : ${chunks.length} passage(s) — ${row.status === "published" ? "publiée" : "brouillon"}`);
}

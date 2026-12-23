// AURA — import d'un fichier privé : contrôle, extraction du texte, découpage, vectorisation.
// Le navigateur dépose d'abord le fichier dans le compartiment privé « aura-files » sous <user_id>/<file_id>/<nom>,
// puis appelle cette fonction. Secrets : VOYAGE_API_KEY (facultatif : sans lui, la recherche plein texte reste active).
import { z } from "npm:zod@4.6.7";
import { loadConfig } from "../_shared/config.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { adminClient } from "../_shared/store.ts";
import { embed as embedCf, embeddingsAvailable, embedModel, toPgVector as toPgCf } from "../_shared/vecteurs.ts";
/** Par lots de 40 (limite de Cloudflare ; Voyage en accepte davantage). */
const embedAll = async (texts: string[]) => { const out: number[][] = []; for (let i = 0; i < texts.length; i += 40) out.push(...await embedCf(texts.slice(i, i + 40))); return out; };
import { ALLOWED_MIME, chunkText, extractFileText, MAX_BYTES, mimeFromName, sniffOk } from "../_shared/extract.ts";

const config = loadConfig();
const db = adminClient();
const cors = corsHeaders(config.allowedOrigin);
const Body = z.object({ file_id: z.string().uuid(), name: z.string().trim().min(1).max(200), project_id: z.string().uuid().nullish() });
const LIMITS = { anonymous: 3, member: 50 };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await db.auth.getUser(jwt) : { data: null };
  const user = who?.user;
  if (!user) return json({ error: "Session expirée." }, 401, cors);

  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch { return json({ error: "Requête invalide." }, 400, cors); }
  const safeName = body.name.replace(/[\\/\u0000-\u001f]/g, "_");
  const path = `${user.id}/${body.file_id}/${safeName}`;

  const isAnon = Boolean((user as { is_anonymous?: boolean }).is_anonymous);
  const { count } = await db.from("files").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= (isAnon ? LIMITS.anonymous : LIMITS.member)) {
    await db.storage.from("aura-files").remove([path]);
    return json({ error: isAnon ? "Créez un compte pour importer plus de 3 fichiers." : "Limite de 50 fichiers atteinte : supprimez-en avant d'en ajouter." }, 409, cors);
  }
  if (body.project_id) {
    const { data: p } = await db.from("projects").select("id").eq("id", body.project_id).eq("user_id", user.id).maybeSingle();
    if (!p) return json({ error: "Projet introuvable." }, 404, cors);
  }

  const { data: blob, error: dlErr } = await db.storage.from("aura-files").download(path);
  if (dlErr || !blob) return json({ error: "Fichier introuvable dans votre espace. Réessayez l'envoi." }, 404, cors);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const mime = mimeFromName(safeName, blob.type || "application/octet-stream");
  if (!ALLOWED_MIME.has(mime) || bytes.length === 0 || bytes.length > MAX_BYTES || !sniffOk(bytes, mime)) {
    await db.storage.from("aura-files").remove([path]);
    return json({ error: "Format non accepté. Formats possibles : PDF, Word (.docx), texte, Markdown, CSV, JSON, HTML — 10 Mo maximum." }, 415, cors);
  }

  const { data: row, error: insErr } = await db.from("files").insert({
    id: body.file_id, user_id: user.id, project_id: body.project_id ?? null, name: safeName, mime_type: mime, size_bytes: bytes.length, storage_path: path, status: "processing",
  }).select("id").single();
  if (insErr || !row) return json({ error: "Ce fichier a déjà été importé." }, 409, cors);

  try {
    const text = await extractFileText(bytes, mime);
    if (text.length < 20) throw new Error("Aucun texte lisible (document scanné ? La reconnaissance de texte sur image n'est pas encore disponible).");
    const chunks = chunkText(text);
    const vectors: (number[] | null)[] = [];
    for (let i = 0; i < chunks.length; i += 64) {
      const batch = chunks.slice(i, i + 64);
      // Vecteurs de sens : même service que la bibliothèque (Voyage si configuré, sinon Cloudflare).
      const v = embeddingsAvailable() ? await embedAll(batch).catch(() => null) : null;
      batch.forEach((_, k) => vectors.push(v?.[k] ?? null));
    }
    const rows = chunks.map((content, i) => ({ file_id: body.file_id, user_id: user.id, chunk_index: i, content, embedding: vectors[i] ? toPgCf(vectors[i]!) : null, embedding_model: vectors[i] ? embedModel() : null }));
    for (let i = 0; i < rows.length; i += 100) {
      const { error } = await db.from("file_chunks").insert(rows.slice(i, i + 100));
      if (error) throw new Error(error.message);
    }
    await db.from("files").update({ status: "ready", char_count: text.length, chunk_count: chunks.length }).eq("id", body.file_id);
    return json({ ok: true, file_id: body.file_id, chunks: chunks.length, chars: text.length, semantic: vectors.some(Boolean) }, 200, cors);
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 300) : "Erreur d'extraction.";
    await db.from("files").update({ status: "failed", error: msg }).eq("id", body.file_id);
    return json({ error: msg }, 422, cors);
  }
});

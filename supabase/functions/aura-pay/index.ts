// AURA — achat de crédits par Mobile Money (Orange Money, MTN MoMo, Moov Money, Wave) via CinetPay.
// Secrets : CINETPAY_APIKEY, CINETPAY_SITE_ID, AURA_SITE_URL. Sans eux, la fonction répond « non configuré ».
// Le crédit n'est JAMAIS accordé sur la foi du navigateur : seule la vérification serveur auprès de CinetPay déclenche aura_confirm_payment.
import { z } from "npm:zod@4.6.7";
import { corsHeaders, json } from "../_shared/sse.ts";
import { adminClient } from "../_shared/store.ts";

const API = "https://api-checkout.cinetpay.com/v2";
const APIKEY = Deno.env.get("CINETPAY_APIKEY") ?? "", SITE_ID = Deno.env.get("CINETPAY_SITE_ID") ?? "";
const SITE_URL = (Deno.env.get("AURA_SITE_URL") ?? "").replace(/\/$/, "");
const SUPA_URL = Deno.env.get("SUPABASE_URL") ?? "";
const configured = () => Boolean(APIKEY && SITE_ID && SITE_URL);
const db = adminClient();
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const REF = /^AURA-[A-Z0-9-]{8,40}$/;

async function verify(ref: string) {
  const { data: p } = await db.from("payments").select("id,amount_xof,status").eq("provider_reference", ref).maybeSingle();
  if (!p) return json({ ok: false, error: "inconnu" }, 404, cors);
  if (p.status === "paid") return json({ ok: true, already: true }, 200, cors);
  const r = await fetch(`${API}/payment/check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apikey: APIKEY, site_id: SITE_ID, transaction_id: ref }) });
  const res = await r.json().catch(() => null);
  const d = res?.data ?? {};
  if (res?.code === "00" && d.status === "ACCEPTED") {
    if (Number(d.amount) !== Number(p.amount_xof) || (d.currency && d.currency !== "XOF")) return json({ ok: false, error: "montant" }, 409, cors);
    const { error } = await db.rpc("aura_confirm_payment", { p_reference: ref, p_amount: p.amount_xof, p_operator_ref: String(d.operator_id ?? ref) });
    if (error) return json({ ok: false, error: error.message }, 500, cors);
    return json({ ok: true, paid: true }, 200, cors);
  }
  if (d.status === "REFUSED" || d.status === "CANCELED") await db.from("payments").update({ status: "failed" }).eq("id", p.id).neq("status", "paid");
  return json({ ok: true, status: d.status ?? null }, 200, cors);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(req.url);
  const back = url.searchParams.get("retour");
  if (back !== null) return new Response(null, { status: 303, headers: { Location: configured() && REF.test(back) ? `${SITE_URL}#paiement=${back}` : SITE_URL || "about:blank" } });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);

  // Notification serveur à serveur de CinetPay (formulaire) : on revérifie toujours auprès de l'API.
  if ((req.headers.get("content-type") ?? "").includes("form")) {
    const form = await req.formData().catch(() => null);
    const ref = String(form?.get("cpm_trans_id") ?? "");
    if (!configured() || String(form?.get("cpm_site_id") ?? "") !== SITE_ID || !REF.test(ref)) return json({ ok: false }, 400, cors);
    return verify(ref);
  }

  const body = await req.json().catch(() => ({}));
  if (body?.action === "status") return json({ configured: configured() }, 200, cors);
  if (body?.action === "check" && typeof body.reference === "string" && REF.test(body.reference)) return configured() ? verify(body.reference) : json({ ok: false }, 503, cors);
  if (body?.action !== "init") return json({ error: "Action inconnue." }, 400, cors);
  if (!configured()) return json({ error: "Le paiement Mobile Money n'est pas encore activé sur ce service." }, 503, cors);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await db.auth.getUser(jwt) : { data: null };
  const user = who?.user;
  if (!user) return json({ error: "Session expirée." }, 401, cors);
  if ((user as { is_anonymous?: boolean }).is_anonymous) return json({ error: "Créez votre compte (e-mail) avant d'acheter des crédits, pour ne pas les perdre." }, 403, cors);

  const parsed = z.object({ plan_code: z.string().max(40), phone: z.string().max(20).optional() }).safeParse(body);
  if (!parsed.success) return json({ error: "Requête invalide." }, 400, cors);
  const { data: plan } = await db.from("plans").select("code,name,price_xof,active").eq("code", parsed.data.plan_code).maybeSingle();
  if (!plan?.active) return json({ error: "Offre indisponible." }, 404, cors);

  const ref = `AURA-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const { error: insErr } = await db.from("payments").insert({ user_id: user.id, plan_code: plan.code, amount_xof: plan.price_xof, provider_reference: ref, status: "initiated" });
  if (insErr) return json({ error: "Impossible de créer le paiement." }, 500, cors);

  const self = `${SUPA_URL}/functions/v1/aura-pay`;
  const r = await fetch(`${API}/payment`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    apikey: APIKEY, site_id: SITE_ID, transaction_id: ref, amount: plan.price_xof, currency: "XOF",
    description: `Aura ${plan.name}`.replace(/[^\w\s-]/g, "").slice(0, 100), notify_url: self, return_url: `${self}?retour=${ref}`,
    channels: "MOBILE_MONEY", lang: "FR", metadata: user.id,
    customer_phone_number: (parsed.data.phone ?? "").replace(/[^\d+]/g, ""),
  }) });
  const res = await r.json().catch(() => null);
  if (res?.code !== "201" || !res?.data?.payment_url) {
    await db.from("payments").update({ status: "failed" }).eq("provider_reference", ref);
    return json({ error: "Le service de paiement n'a pas répondu. Réessayez plus tard." }, 502, cors);
  }
  await db.from("payments").update({ status: "pending" }).eq("provider_reference", ref);
  return json({ payment_url: res.data.payment_url, reference: ref }, 200, cors);
});

// « aura-abonnement » : Aura Premium.
//  - POST {action:"statut"}  (session) : Premium jusqu'à quand, moyens de paiement disponibles, limites ;
//  - POST {action:"carte"}   (session, compte e-mail) : lien de paiement par carte (Lemon Squeezy) rattaché au compte ;
//  - POST signé par Lemon Squeezy (en-tête X-Signature) : création, renouvellement, résiliation, expiration.
// Secrets : LEMONSQUEEZY_WEBHOOK_SECRET ; réglage public : LEMONSQUEEZY_CHECKOUT_URL (lien « Buy » du produit).
// L'abonnement n'est JAMAIS activé sur la foi du navigateur : seule une notification à la signature vérifiée l'active.
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { cardStatus, LIMITS, limitFor, validSignature } from "../_shared/premium.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const SECRET = Deno.env.get("LEMONSQUEEZY_WEBHOOK_SECRET") ?? "";
const CHECKOUT = (Deno.env.get("LEMONSQUEEZY_CHECKOUT_URL") ?? "").trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const checkoutOk = () => /^https:\/\/[a-z0-9-]+\.lemonsqueezy\.com\/(checkout\/)?buy\/[\w-]+/i.test(CHECKOUT) && SECRET.length >= 6;

async function webhook(req: Request) {
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("X-Signature") ?? "", SECRET))) return json({ ok: false }, 401, cors);
  let evt: { meta?: { event_name?: string; custom_data?: { user_id?: string } }; data?: { id?: string; type?: string; attributes?: Record<string, unknown> } };
  try { evt = JSON.parse(raw); } catch { return json({ ok: false }, 400, cors); }
  const name = evt.meta?.event_name ?? "";
  if (!name.startsWith("subscription_") || evt.data?.type !== "subscriptions") return json({ ok: true, ignored: name }, 200, cors);
  const userId = String(evt.meta?.custom_data?.user_id ?? "");
  if (!UUID.test(userId)) return json({ ok: false, error: "compte inconnu" }, 422, cors);
  const a = evt.data.attributes ?? {};
  const st = cardStatus(String(a.status ?? ""), (a.renews_at as string | null) ?? null, (a.ends_at as string | null) ?? null);
  const { error } = await store.db.rpc("aura_card_subscription", { p_user: userId, p_ref: String(evt.data.id ?? ""), p_status: st.status, p_end: st.end });
  if (error) { console.error("aura-abonnement", error.message); return json({ ok: false }, 500, cors); }
  return json({ ok: true }, 200, cors);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  if (req.headers.has("X-Signature")) return webhook(req);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await store.db.auth.getUser(jwt) : { data: null };
  const user = who?.user;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  const body = await req.json().catch(() => ({}));

  if (body?.action === "statut") {
    const until = await store.premiumUntil(user.id);
    const { data: sub } = await store.db.from("subscriptions").select("provider,status").eq("user_id", user.id).gt("current_period_end", new Date().toISOString()).order("current_period_end", { ascending: false }).limit(1).maybeSingle();
    const limits = Object.fromEntries(Object.keys(LIMITS).map((k) => { const l = limitFor(k as keyof typeof LIMITS); return [k, { free: l.free, premium: l.premium }]; }));
    return json({
      premium_until: until, provider: sub ? (sub.provider === "lemonsqueezy" ? "carte" : "mobile_money") : null, cancelled: sub?.status === "cancelled",
      card: checkoutOk(), portal: checkoutOk() ? `${new URL(CHECKOUT).origin}/billing` : null, limits,
    }, 200, cors);
  }

  if (body?.action === "carte") {
    if (!checkoutOk()) return json({ error: "Le paiement par carte n'est pas encore activé sur ce service." }, 503, cors);
    if ((user as { is_anonymous?: boolean }).is_anonymous) return json({ error: "Créez votre compte (Réglages → Compte) avant de vous abonner, pour garder Premium sur tous vos appareils." }, 403, cors);
    const u = new URL(CHECKOUT);
    u.searchParams.set("checkout[custom][user_id]", user.id);
    if (user.email) u.searchParams.set("checkout[email]", user.email);
    return json({ url: u.toString() }, 200, cors);
  }
  return json({ error: "Action inconnue." }, 400, cors);
});

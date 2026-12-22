// E-mail du matin : résumé (nouvelles offres, rappels du jour, candidatures à relancer), envoyé par Brevo.
// Secrets : BREVO_API_KEY et AURA_EMAIL_FROM (expéditeur vérifié chez Brevo). Sans eux, rien n'est envoyé.
import { safeFetch } from "./ssrf.ts";

export const SITE = () => (Deno.env.get("AURA_SITE_URL") || "https://aura-v12-autoheberge-mobile.vercel.app").replace(/\/$/, "");
export const emailAvailable = () => /^xkeysib-[A-Za-z0-9-]{20,}$/.test((Deno.env.get("BREVO_API_KEY") ?? "").trim()) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(Deno.env.get("AURA_EMAIL_FROM") ?? "");

const h = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeUrl = (u: string) => (/^https:\/\//.test(u) ? h(u) : "#");

export interface Digest { prenom: string | null; offres: { title: string; company: string | null; location: string | null; url: string }[]; rappels: { title: string; due_at: string }[]; relances: { title: string; company: string | null }[] }

/** Le résumé contient-il quelque chose ? (jamais d'e-mail vide) */
export const hasContent = (d: Digest) => d.offres.length + d.rappels.length + d.relances.length > 0;

export function digestSubject(d: Digest) {
  const parts = [d.offres.length && `${d.offres.length} nouvelle${d.offres.length > 1 ? "s" : ""} offre${d.offres.length > 1 ? "s" : ""}`, d.rappels.length && `${d.rappels.length} rappel${d.rappels.length > 1 ? "s" : ""}`, d.relances.length && `${d.relances.length} relance${d.relances.length > 1 ? "s" : ""}`].filter(Boolean);
  return `Votre matin avec Aura : ${parts.join(", ")}`;
}

export function digestHtml(d: Digest, unsubscribeUrl: string) {
  const site = SITE();
  const sec = (titre: string, items: string[]) => items.length ? `<h2 style="font-size:17px;margin:24px 0 8px">${titre}</h2>${items.join("")}` : "";
  const card = (inner: string) => `<div style="padding:12px 14px;margin:0 0 8px;border:1px solid #dde3ee;border-radius:12px">${inner}</div>`;
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#0e1422">
<div style="max-width:560px;margin:0 auto;padding:24px 18px;background:#ffffff">
<p style="font-size:22px;font-weight:bold;margin:0 0 4px">Bonjour${d.prenom ? ` ${h(d.prenom)}` : ""} ☀️</p>
<p style="color:#4f5b70;margin:0">Voici votre matin avec Aura.</p>
${sec("💼 Nouvelles offres d'emploi", d.offres.slice(0, 10).map((o) => card(`<a href="${safeUrl(o.url)}" style="color:#1d4ed8;font-weight:bold;text-decoration:none">${h(o.title)}</a><br><span style="color:#4f5b70;font-size:14px">${h([o.company, o.location].filter(Boolean).join(" · "))}</span>`)))}
${d.offres.length > 10 ? `<p style="font-size:14px;color:#4f5b70">… et ${d.offres.length - 10} autre(s) dans Aura.</p>` : ""}
${sec("⏰ Vos rappels", d.rappels.map((r) => card(`<strong>${h(r.title)}</strong><br><span style="color:#4f5b70;font-size:14px">${h(new Date(r.due_at).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</span>`)))}
${sec("📨 Candidatures à relancer", d.relances.map((r) => card(`<strong>${h(r.title)}</strong>${r.company ? ` — ${h(r.company)}` : ""}<br><span style="color:#4f5b70;font-size:14px">Pas de réponse depuis une semaine : Aura peut rédiger la relance.</span>`)))}
<p style="margin:28px 0"><a href="${h(site)}" style="display:inline-block;padding:12px 22px;background:#2563eb;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:bold">Ouvrir Aura</a></p>
<p style="font-size:12px;color:#6b7280;line-height:1.5">Vous recevez cet e-mail parce que vous avez activé le résumé du matin dans Aura. Ne payez jamais pour postuler à une offre.<br>
<a href="${h(unsubscribeUrl)}" style="color:#6b7280">Ne plus recevoir ces e-mails</a></p>
</div></body></html>`;
}

export async function sendEmail(to: string, subject: string, html: string, unsubscribeUrl: string) {
  const res = await safeFetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": (Deno.env.get("BREVO_API_KEY") ?? "").trim(), "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: Deno.env.get("AURA_EMAIL_FROM_NAME") || "Aura", email: Deno.env.get("AURA_EMAIL_FROM") },
      to: [{ email: to }], subject: subject.slice(0, 180), htmlContent: html,
      headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }),
  }, ["api.brevo.com"], undefined, 20_000);
  if (!res.ok) { const t = await res.text().catch(() => ""); throw new Error(`Brevo HTTP ${res.status} ${t.slice(0, 160)}`); }
}

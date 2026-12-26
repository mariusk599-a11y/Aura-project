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
  // Style « terminal » d'Aura, identique aux e-mails de connexion : fond nuit, police de code, accents verts.
  const site = SITE();
  const M = "font-family:'Courier New',Menlo,monospace";
  const dateFr = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Abidjan" });
  const sec = (tag: string, titre: string, items: string[]) => items.length
    ? `<p style="margin:30px 0 4px;${M};font-size:12px;letter-spacing:2px;color:#7ee2b8">[ ${tag} ]</p><h2 style="margin:0 0 12px;font-size:18px;color:#e8e9ec">${titre}</h2>${items.join("")}` : "";
  const card = (inner: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;background:#15171b;border:1px solid #24272d;border-radius:8px"><tr><td style="padding:13px 16px;font-size:15px;line-height:1.5;color:#e8e9ec">${inner}</td></tr></table>`;
  const sub = (t: string) => `<br><span style="color:#9a9ea8;font-size:13px">${t}</span>`;
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:0;background:#0b0c0e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0c0e"><tr><td align="center" style="padding:36px 18px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:Arial,Helvetica,sans-serif;color:#e8e9ec"><tr><td>
<p style="margin:0 0 30px;${M};font-size:17px;color:#e8e9ec"><span style="color:#7ee2b8">&gt;</span> aura<span style="color:#7ee2b8">_</span></p>
<h1 style="margin:0 0 8px;font-size:24px;font-weight:bold;letter-spacing:-.3px;color:#e8e9ec">Bonjour${d.prenom ? ` ${h(d.prenom)}` : ""}.</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#9a9ea8">Voici votre point du ${h(dateFr)}.</p>
${sec("EMPLOI", "Nouvelles offres", d.offres.slice(0, 10).map((o) => card(`<a href="${safeUrl(o.url)}" style="color:#e8e9ec;font-weight:bold;text-decoration:none">${h(o.title)}</a>${sub(h([o.company, o.location].filter(Boolean).join(" · ")))}`)))}
${d.offres.length > 10 ? `<p style="margin:6px 0 0;font-size:13px;color:#9a9ea8">… et ${d.offres.length - 10} autre(s) dans Aura.</p>` : ""}
${sec("RAPPELS", "Aujourd'hui", d.rappels.map((r) => card(`<strong>${h(r.title)}</strong>${sub(h(new Date(r.due_at).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })))}`)))}
${sec("RELANCES", "Candidatures à relancer", d.relances.map((r) => card(`<strong>${h(r.title)}</strong>${r.company ? ` — ${h(r.company)}` : ""}${sub("Pas de réponse depuis une semaine : Aura peut rédiger la relance.")}`)))}
<p style="margin:32px 0 0"><a href="${h(site)}" style="display:inline-block;padding:13px 22px;background:#e8e9ec;color:#0b0c0e;font-size:15px;font-weight:bold;text-decoration:none;border-radius:6px">Ouvrir Aura</a></p>
<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #1f2126;font-size:12px;line-height:1.6;color:#6b6f78">Vous recevez cet e-mail parce que vous avez activé le résumé du matin dans Aura. Ne payez jamais pour postuler à une offre d'emploi.<br>
<a href="${h(unsubscribeUrl)}" style="color:#9a9ea8">Ne plus recevoir ces e-mails</a></p>
</td></tr></table>
</td></tr></table>
</body></html>`;
}

/** Message simple, écrit pour une personne : du texte, sans mise en page publicitaire. */
export const messageHtml = (texte: string) => `<!doctype html><html><body style="margin:0;padding:24px 18px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1b1c1f"><div style="max-width:600px">${texte.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${h(p).replace(/\n/g, "<br>")}</p>`).join("")}</div></body></html>`;

/** `unsubscribeUrl` : pour les envois réguliers seulement. Rend la référence donnée par le service d'envoi : la preuve que le message est accepté. */
export async function sendEmail(to: string, subject: string, html: string, unsubscribeUrl: string | null, replyTo: string | null = null): Promise<string> {
  const res = await safeFetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": (Deno.env.get("BREVO_API_KEY") ?? "").trim(), "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: Deno.env.get("AURA_EMAIL_FROM_NAME") || "Aura", email: Deno.env.get("AURA_EMAIL_FROM") },
      to: [{ email: to }], subject: subject.slice(0, 180), htmlContent: html,
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      ...(unsubscribeUrl ? { headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
    }),
  }, ["api.brevo.com"], undefined, 20_000);
  if (!res.ok) { const t = await res.text().catch(() => ""); throw new Error(`Brevo HTTP ${res.status} ${t.slice(0, 160)}`); }
  return String(((await res.json().catch(() => ({}))) as { messageId?: string }).messageId ?? "accepté").slice(0, 200);
}

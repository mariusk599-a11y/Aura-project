// Réponse longue arrêtée par la limite du service (constaté le 25/12/2026 : un prompt coupé au milieu d'une phrase) : Aura la termine seule.
const cloture = (t: string) => (t.match(/^```/gm) ?? []).length % 2 === 1;
/** La dernière ligne, inachevée, est réécrite en entier : aucun mot coupé ni répété. */
export function pointDeReprise(texte: string): { garde: string; ligne: string } {
  const i = texte.lastIndexOf("\n");
  return i < 0 || texte.length - i > 1500 ? { garde: texte, ligne: "" } : { garde: texte.slice(0, i + 1), ligne: texte.slice(i + 1) };
}
export const consigneSuite = (ligne: string, ouvert: boolean) => `[Ta réponse a été arrêtée avant la fin. ${ligne.trim() ? `Recommence au début de cette ligne, que tu écris en entier : « ${ligne.trim().slice(0, 300)} », puis termine la réponse.` : "Continue exactement où tu t'es arrêtée et termine la réponse."}${ouvert ? " Tu es à l'intérieur d'un bloc de code : continue-le sans le rouvrir, puis ferme-le." : ""} N'écris ni introduction, ni excuse, ni rappel de ce qui précède.]`;
export function joindreSuite(garde: string, suite: string): string {
  let b = suite;
  if (cloture(garde)) b = b.replace(/^\s*```[\w+#.-]*\n/, "");
  for (let n = Math.min(400, b.length, garde.length); n >= 12; n--) if (garde.endsWith(b.slice(0, n))) return garde + b.slice(n);
  return garde + (garde.endsWith("\n") || !garde ? b.replace(/^\n+/, "") : /^[\s.,;:!?)]/.test(b) ? b : ` ${b}`);
}
export const estOuvert = cloture;
export const NOTE_SUITE = "*La réponse est très longue : écrivez « continue » pour avoir la suite.*";
export const inacheve = (t: string) => `${t.trimEnd()}${cloture(t) ? "\n```" : ""}\n\n${NOTE_SUITE}`;
/** « Résume toute notre conversation » : la discussion en cours entière est relue, pas seulement ses derniers messages. */
export const demandeResume = (m: string) => m.length < 700 && /(?<!\p{L})(r[ée]sum\p{L}*|r[ée]cap\p{L}*|compte[- ]rendu|synth[èée]\p{L}*|bilan)(?!\p{L}).{0,60}(?<!\p{L})(conversations?|discussions?|[ée]changes?|tout ce qu['’]on (a|s['’]est) dit)(?!\p{L})/iu.test(m) && /(?<!\p{L})(notre|nos|cette|la|toute|on|nous)(?!\p{L})/iu.test(m);
/** Tous les messages, chacun raccourci pour que l'ensemble tienne dans la limite du service. */
export function toutLeFil<T extends { content: string }>(h: T[], budget = 11_000): T[] { const n = Math.max(140, Math.min(1500, Math.floor(budget / Math.max(1, h.length)))); return h.map((m) => ({ ...m, content: m.content.slice(0, n) })); }

/** Services gratuits saturés pour quelques secondes : on attend le délai qu'ils annoncent, puis on réessaie (l'attente totale est bornée). */
export async function patienter<T>(essai: () => Promise<T>, o: { budgetMs: number; signal?: AbortSignal; dormir?: (ms: number) => Promise<void> }): Promise<T | null> {
  const dormir = o.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let reste = o.budgetMs, n = 0; n < 4 && !o.signal?.aborted; n++) {
    try { return await essai(); } catch (e) {
      const attente = (e as { waitMs?: number })?.waitMs;
      if (!attente || attente + 500 > reste) return null;
      reste -= attente + 500; await dormir(attente + 500);
    }
  }
  return null;
}

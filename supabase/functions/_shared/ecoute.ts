// Écoute d'une phrase courte : choisir la bonne langue et ne pas prendre un bruit pour des mots.
// La transcription devine la langue d'après le son : sur un ou deux mots elle se trompe souvent (« oui » devient « Sí. »).
// Les mots écrits passent avant la langue devinée : « Bonjour » reste du français, même sur un téléphone en anglais.
// Règle : une phrase assez longue et nette fixe la langue ; dans le doute, on réécoute dans la langue habituelle de la personne.

import { langueMessage } from "./langue.ts";

export type Ecoute = { text: string; code: string | null; language: string | null; confiance: number; silence: number; duree: number; repetition: number };

const CODES: Record<string, string> = { french: "fr", english: "en", spanish: "es", portuguese: "pt", german: "de", italian: "it", arabic: "ar", swahili: "sw", russian: "ru", turkish: "tr", chinese: "zh", vietnamese: "vi", dutch: "nl", polish: "pl", japanese: "ja", korean: "ko", hindi: "hi", indonesian: "id", malay: "ms", romanian: "ro", greek: "el", ukrainian: "uk", hebrew: "he", persian: "fa", urdu: "ur", bengali: "bn", tamil: "ta", thai: "th", czech: "cs", swedish: "sv", danish: "da", norwegian: "no", finnish: "fi", hungarian: "hu", catalan: "ca", lingala: "ln", yoruba: "yo", hausa: "ha", amharic: "am", somali: "so", shona: "sn", malagasy: "mg", afrikaans: "af", telugu: "te", gujarati: "gu", kannada: "kn", malayalam: "ml", marathi: "mr", nepali: "ne", sinhala: "si", bulgarian: "bg", slovak: "sk" };
const NOMS = Object.fromEntries(Object.entries(CODES).map(([n, c]) => [c, n]));

export const mots = (t: string) => {
  const sansEspaces = (t.match(/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/g) ?? []).length;
  return sansEspaces ? Math.ceil(sansEspaces / 2) : (t.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) ?? []).length;
};

/** Le service écrit parfois « t‡aider » ou « m‡s dit » : ce signe remplace toujours une apostrophe. */
export const apostrophes = (t: string) => t.replace(/\u2021/g, "'");
/** « ¿ » et « ¡ » n'existent qu'en espagnol : retirés d'une phrase entendue dans une autre langue. */
export const sansEspagnol = (t: string, code: string | null) => code && code !== "es" ? t.replace(/[¿¡]\s*/g, "") : t;
/** Résumé d'une transcription détaillée (verbose_json). */
// deno-lint-ignore no-explicit-any
export function lireEcoute(out: any): Ecoute {
  // Cloudflare range la langue et la durée dans « transcription_info ».
  const info = out?.transcription_info ?? {};
  const seg: { avg_logprob?: number; no_speech_prob?: number; compression_ratio?: number; start?: number; end?: number }[] = Array.isArray(out?.segments) ? out.segments : [];
  const moyenne = (f: (s: typeof seg[number]) => number) => { let p = 0, t = 0; for (const s of seg) { const d = Math.max(0.1, (s.end ?? 0) - (s.start ?? 0)); p += d; t += f(s) * d; } return p ? t / p : 0; };
  const l = String(out?.language ?? info.language ?? "").toLowerCase().trim().slice(0, 30), code = CODES[l] ?? (NOMS[l] ? l : null);
  return { text: apostrophes(String(out?.text ?? "")).trim(), code, language: code ? NOMS[code] : l || null, confiance: moyenne((s) => s.avg_logprob ?? 0), silence: moyenne((s) => s.no_speech_prob ?? 0), duree: Number(out?.duration ?? info.duration) || 0, repetition: Math.max(0, ...seg.map((s) => s.compression_ratio ?? 0)) };
}

const INVENTE = /^[\s"«(\[]*(sous-titr|merci d['’]avoir regard|thanks? (you )?for watching|gracias por ver|subt[ií]tulos|untertitel|ご視聴ありがとう|amara\.org|♪|\.+$)/i;
const DOUTEUX = /^(merci|thank you|thanks|you|so|bye|s[ií]|gracias|obrigado|ok|okay|hm+|mm+|uh|euh|ah|oh)(?![\p{L}\p{N}])[\s.!?…]*$/iu;
/** Un silence ou un bruit est souvent « transcrit » en mots tout faits : ils sont écartés. */
export function estBruit(e: Ecoute): boolean {
  if (!mots(e.text) || INVENTE.test(e.text)) return true;
  if (e.silence > 0.6 || e.confiance < -1.2 || e.repetition > 2.4) return true;
  if (DOUTEUX.test(e.text)) return e.silence > 0.2 || e.confiance < -0.6;
  return mots(e.text) <= 2 && e.silence > 0.35 && e.confiance < -0.5;
}

const plat = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Derniers mots de la conversation, donnés à la transcription pour bien écrire les noms : texte simple et court. */
export const contexteEcoute = (t: string) => t.replace(/[\p{Cc}<>{}\[\]|`*_#]+/gu, " ").replace(/\s+/g, " ").trim().slice(-400);
/**
 * Noms que la transcription ne connaît pas bien : donnés en exemple quand la personne parle français.
 * Mesure du 24/12/2026 : « Bouaké » écrit « Boisquet », « boicier », « Boiquet » sans cette liste ; juste 3 fois sur 3 avec elle.
 */
export const NOMS_LOCAUX = "Abidjan, Yopougon, Cocody, Bouaké, Yamoussoukro, Daloa, Korhogo, San-Pédro, attiéké, francs CFA.";
export const amorceEcoute = (contexte: string, principale?: string) => `${principale === "fr" ? `${NOMS_LOCAUX} ` : ""}${contexte}`.trim();
/** Sur un bruit, la transcription peut recopier ce contexte au lieu d'écouter. */
export const repeteContexte = (e: Ecoute, contexte: string) => mots(e.text) >= 3 && ` ${plat(contexte)} `.includes(` ${plat(e.text)} `) && (e.silence > 0.1 || e.confiance < -0.35);
/** Phrase gardée, mais mal entendue : Aura doit faire confirmer au lieu de deviner. */
export const incertaine = (e: Ecoute) => e.confiance < -0.55;

/**
 * Phrase peu nette, entendue par deux modèles : la plus sûre est gardée, l'autre accompagne la question pour qu'Aura comprenne d'après les deux.
 * `autre` est vide quand les deux disent la même chose, ou quand la seconde écoute n'est qu'un bruit.
 */
export function deuxEcoutes<T extends Ecoute>(a: T, b: Ecoute | null): T & { autre: string } {
  if (!b || estBruit(b) || plat(a.text) === plat(b.text)) return { ...a, autre: "" };
  return b.confiance > a.confiance + 0.1 ? { ...a, text: b.text, confiance: b.confiance, silence: b.silence, autre: a.text } : { ...a, autre: b.text };
}

/** La phrase suffit-elle à elle seule pour affirmer que la langue a changé ? */
export const langueClaire = (e: Ecoute, usuelles: string[]) => Boolean(e.language) && e.confiance > -0.55 && e.silence < 0.4 && mots(e.text) >= (e.code && usuelles.includes(e.code) ? 3 : 4);

const NOMS_FR: Record<string, string> = { français: "french", anglais: "english", espagnol: "spanish", portugais: "portuguese", allemand: "german", italien: "italian", néerlandais: "dutch", swahili: "swahili", arabe: "arabic", russe: "russian", chinois: "chinese", japonais: "japanese", coréen: "korean" };
const SALUTATION = /^[\s¡]*(bonjour|bonsoir|salut|coucou|hello|good (morning|evening|afternoon)|buenos d[ií]as|buenas tardes|bom dia|boa (tarde|noite)|guten (tag|morgen|abend)|buongiorno|buonasera)(?![\p{L}])/iu;
/** Langue des mots eux-mêmes (nom anglais), quand elle ne fait aucun doute. */
export const langueMots = (t: string) => mots(t) >= 2 || SALUTATION.test(t) ? NOMS_FR[langueMessage(t) ?? ""] ?? null : null;
/** Langues qui s'écrivent avec les mêmes lettres : l'écriture seule ne corrige pas l'étiquette donnée par le son. */
const MEME_ECRITURE: Record<string, string[]> = { arabic: ["persian", "urdu"], russian: ["ukrainian", "bulgarian"] };
/** Étiquette corrigée d'après les mots. */
const etiqueter = <T extends Ecoute>(e: T): T => { const l = langueMots(e.text); return l && l !== e.language && !MEME_ECRITURE[l]?.includes(e.language ?? "") ? { ...e, language: l, code: CODES[l] } : e; };

/**
 * Transcrit une phrase. `usuelles` : langues de la personne, la principale en premier.
 * `sure` dit si la langue peut être retenue pour la suite de la conversation.
 */
export async function ecouter(transcrire: (langue?: string) => Promise<Ecoute>, usuelles: string[]): Promise<Ecoute & { sure: boolean }> {
  const libre = etiqueter(await transcrire()), principale = usuelles[0];
  if (!principale || libre.code === principale) return { ...libre, sure: libre.code === principale };
  const usuelle = libre.code !== null && usuelles.includes(libre.code);
  // Une autre de ses langues, reconnue au son et aux mots : pas de seconde écoute (réponse plus rapide).
  if (langueClaire(libre, usuelles) && (usuelle || libre.confiance > -0.4) || usuelle && langueMots(libre.text) === libre.language && libre.confiance > -0.5 && libre.silence < 0.4) return { ...libre, sure: true };
  const dirigee = await transcrire(principale).catch(() => null);
  if (dirigee && !estBruit(dirigee)) {
    const marge = libre.code && usuelles.includes(libre.code) ? 0.2 : 0.45;   // la langue habituelle gagne, sauf si l'autre est nettement plus sûre
    if (estBruit(libre) || dirigee.confiance >= libre.confiance - marge) return { ...etiqueter({ ...dirigee, code: principale, language: NOMS[principale] ?? dirigee.language }), sure: true };
  }
  // Un ou deux mots mal entendus dans une autre langue (« You saw? » pour une phrase en français, fiabilité -0,73) : on fait répéter.
  if (mots(libre.text) <= 3 && libre.confiance < -0.6 && !SALUTATION.test(libre.text)) return { ...libre, text: "", sure: false };
  // Petit mot tout fait dans une autre langue (« Thank you. », fiabilité -0,59) : presque toujours une phrase mal entendue.
  if (DOUTEUX.test(libre.text) && libre.confiance < -0.4) return { ...libre, text: "", sure: false };
  // Ni sa langue habituelle, ni une autre langue entendue nettement : mieux vaut faire répéter que répondre à une phrase inventée.
  return libre.confiance < (SALUTATION.test(libre.text) && libre.code && usuelles.includes(libre.code) ? -0.9 : -0.6) ? { ...libre, text: "", sure: false } : { ...libre, sure: false };
}

/** Confusions de transcription déjà rencontrées, sans autre sens possible. Tout le reste est laissé tel quel. */
export const malEntendus = (t: string) => t.replace(/\bla th[èe]mes? dynamiques?/gi, "la thermodynamique")
  .replace(/premier pr[ée]sident (?=de (?:la )?thermodynamique)/gi, "premier principe ").replace(/\bphotos? synth[èe]se/gi, "photosynthèse");

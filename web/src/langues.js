// Langues : celles de la personne, et langue probable d'un texte (pour le lire avec la bonne voix).
import { voixTelChoisie } from './voix-choix.js';
import { courte } from './voix.js';

/** Langues du téléphone (codes à 2 lettres), la principale en premier ; `actuelle` : langue de la conversation en cours. */
export function languesUsuelles(actuelle = '', nav = typeof navigator !== 'undefined' ? navigator : {}) {
  const l = [actuelle, ...(nav.languages?.length ? [...nav.languages].slice(0, 6) : [nav.language || 'fr'])].map((x) => String(x || '').slice(0, 2).toLowerCase()).filter((x) => /^[a-z]{2}$/.test(x));
  // Le site est en français : cette langue est toujours attendue, même sur un téléphone réglé en anglais.
  const u = [...new Set(l)].slice(0, 4); if (!u.includes('fr')) u.splice(Math.min(u.length, 3), 1, 'fr');
  return u;
}

const MOTS = {
  french: 'le la les est je tu vous nous de des et un une pour que qui mon ma comment dans avec pas sur ça suis bonjour merci oui',
  english: 'the you your is are what how can i my to and of for with please this that it do have good hello thank yes',
  spanish: 'el los las es yo usted por para que como una mi qué cómo gracias hola está muy pero con buenos días',
  portuguese: 'o os as é eu você para que como uma meu obrigado olá não está muito com bom dia',
  german: 'der die das ist ich du sie und nicht wie was mein bitte danke ein eine mit guten tag',
  italian: 'il lo gli è io tu che come una mio grazie ciao non sono di per con buongiorno questo',
  dutch: 'de het een is ik jij je en niet hoe wat mijn dank met van voor goede dag',
  swahili: 'na ya wa kwa ni habari asante mimi wewe sana jambo nini karibu hii',
  turkish: 've bir bu ne ben sen için çok nasıl teşekkür merhaba var değil',
  polish: 'i nie to jest się na co jak dziękuję proszę dzień dobry mam ty',
  afrikaans: 'nie ek jy hy sy dié vir baie dankie goeie ons hulle kan sal hoekom',
  romanian: 'și este sunt nu că ce cum pentru care din mulțumesc bună ziua mai foarte în aceasta',
  swedish: 'och är jag inte det att som för hur vad tack hej från på min här',
  norwegian: 'og jeg ikke å som hvordan hva takk hei fra på dette er min',
  danish: 'og jeg ikke at som hvordan hvad tak hej fra dette er min',
  finnish: 'ja ei että minä sinä mitä miten kiitos hei tämä ovat olen hyvää',
  hungarian: 'és nem hogy egy az én köszönöm szia jó napot vagyok ez',
  czech: 'není že jsem jsme jak děkuji dobrý den prosím také jsou který při je můj',
  slovak: 'nie že som ako čo ďakujem dobrý deň prosím tiež sú ktorý pri je môj',
  catalan: 'és què gràcies hola amb però molt els les estic són aquesta sóc soc meva',
  vietnamese: 'là và của tôi bạn không có được một những xin chào cảm ơn này với đây',
};
const LISTES = Object.entries(MOTS).map(([l, m]) => [l, new Set(m.split(' '))]);
const ECRITURES = [['japanese', /[\u3040-\u30ff\u4e00-\u9fff](?=[\s\S]*[\u3040-\u30ff])|[\u3040-\u30ff]/g], ['chinese', /[\u4e00-\u9fff]/g], ['korean', /[\uac00-\ud7af]/g], ['arabic', /[\u0600-\u06ff]/g], ['russian', /[\u0400-\u04ff]/g], ['greek', /[\u0370-\u03ff\u1f00-\u1fff]/g], ['hebrew', /[\u0590-\u05ff]/g], ['thai', /[\u0e00-\u0e7f]/g],
  ['hindi', /[\u0900-\u097f]/g], ['bengali', /[\u0980-\u09ff]/g], ['gujarati', /[\u0a80-\u0aff]/g], ['tamil', /[\u0b80-\u0bff]/g], ['telugu', /[\u0c00-\u0c7f]/g], ['kannada', /[\u0c80-\u0cff]/g], ['malayalam', /[\u0d00-\u0d7f]/g], ['sinhala', /[\u0d80-\u0dff]/g]];
/** Langues qui partagent une écriture : les lettres ou les mots que seule l'une d'elles emploie. */
const VOISINES = {
  arabic: [['urdu', /[ٹڈڑےں]/], ['persian', /[پچژگ]|(^|\s)(است|این|برای|را|من)(\s|$)/]],
  russian: [['ukrainian', /[іїєґ]/i], ['bulgarian', /(^|\s)(съм|това|ще|като|която|който|са|си|се|от|за|на)(?=\s)(?![\s\S]*[ыэё])[\s\S]*ъ|ъ[^\p{L}]*\p{L}+[\s\S]*(^|\s)(съм|това|са|се)(\s|$)/iu]],
  hindi: [['marathi', /ळ|(^|\s)(आहे|आणि|मी|नाही|आहेत|हा)(?=[\s।.,?!]|$)/], ['nepali', /(^|\s)(छ|हो|छन्|हुँ|हुन्छ|तपाईं|गर्न|मेरो)(?=[\s।.,?!]|$)/]],
};
/** Langue d'un texte, ou null si ce n'est pas net. */
export function langueTexte(texte) {
  const t = String(texte ?? '');
  for (const [l, r] of ECRITURES) if ((t.match(r)?.length ?? 0) > t.length * 0.3) return VOISINES[l]?.find(([, propre]) => propre.test(t))?.[0] ?? l;
  const mots = t.toLowerCase().match(/\p{L}+/gu) ?? [];
  const [a, b] = LISTES.map(([l, s]) => [l, mots.filter((m) => s.has(m)).length]).sort((x, y) => y[1] - x[1]);
  return a[1] >= 2 && a[1] - b[1] >= 2 || (mots.length <= 4 && a[1] >= 2 && b[1] === 0) ? a[0] : null;
}
/** Voix du téléphone pour un code de langue (« fr-FR »), la plus naturelle d'abord. */
export function voixTelephone(code) {
  const v = speechSynthesis.getVoices(), choix = voixTelChoisie(code, v); if (choix) return choix;
  const c = (x) => String(x.lang ?? '').replace('_', '-'), belle = /natural|neural|google|premium|enhanced/i;
  return v.find((x) => c(x) === code && belle.test(x.name)) || v.find((x) => c(x) === code) || v.find((x) => courte(c(x)) === courte(code)) || null;
}
const SUITE = new Set('et ou mais que de du des le les un une pour avec dans sur à au aux par sans chez parce donc comme quand mon ma mes ta tes ses euh heu and or the to of with because my your pero los una para con porque mas um uma com el pouvoir devoir vouloir faire être avoir veux peux voudrais aimerais doit dois peut sont suis tellement assez très'.split(' '));
const AMORCE = /^(((ah|oh|bon|ben|bah|euh|alors|donc|en fait|déjà|écoute|voilà|et|mais|là|tu sais|tu vois|je veux dire|well|so|you know)[\s,.…]*)+)$/i;
/** Début de phrase qui ne demande encore rien (« ah, tu sais… », « déjà… ») : il n'y a rien à répondre, seulement à attendre. */
export const amorce = (t) => AMORCE.test(String(t ?? '').trim());
/** Phrase coupée par une hésitation (« je voudrais aller à… ») : la personne n'a pas fini. */
export function inachevee(t) {
  const s = String(t ?? '').trim(); if (/[?!？！。]$/.test(s)) return false;
  const m = s.toLowerCase().match(/[\p{L}'’]+/gu) ?? [];
  if (m.length === 1 && /(\.\.\.|…|,)$/.test(s) || amorce(s)) return true;
  return m.length >= 2 && (/(\.\.\.|…|,)$/.test(s) || !/-\p{L}+[\s.]*$/u.test(s) && SUITE.has(m.at(-1)));
}
/** Réunit deux morceaux d'une même phrase. */
export const recoller = (a, b) => `${a.replace(/[\s.…,]+$/, '')} ${b.replace(/^[\s.…,]+/, '')}`;
/** Phrases d'un texte ; « 3.5 » et « 10.000 » ne sont pas coupés. */
/** Phrases à lire une par une. Un point d'abréviation (« M. Koné », « ex. mardi ») ne coupe pas la phrase. */
export const phrases = (t) => (String(t).match(/[\s\S]+?(?:[.!?…]+(?=\s|$)|[。！？]+|$)/g) ?? []).map((p) => p.trim()).filter(Boolean)
  .reduce((l, p) => { if (l.length && /(^|[\s(«])(M|MM|Mme|Mlle|Mr|Mrs|Dr|Pr|ex|env|cf|St|Ste|av|apr|n°)\.$/i.test(l.at(-1))) l[l.length - 1] += ` ${p}`; else l.push(p); return l; }, []);

/** Texte prêt à être dit en français : « 2 000 FCFA » → « 2000 francs CFA », « M. Koné » → « Monsieur Koné ». L'affichage, lui, ne change pas. */
export const prononcer = (t) => String(t)
  .replace(/(^|[^\d.,])(\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?!\d)/g, (_, a, n) => a + n.replace(/\D/g, ''))
  .replace(/(^|[^\d.,])(\d{1,3}(?:\.\d{3})+)(?=\s*(?:F\s?CFA|XOF|XAF|francs|€|euros))/gi, (_, a, n) => a + n.replace(/\D/g, ''))
  .replace(/(\d)\s*(?:F\s?CFA|XOF|XAF)(?![a-z])/gi, '$1 francs CFA').replace(/(^|[^a-z])F\s?CFA(?![a-z])/gi, '$1francs CFA')
  .replace(/(\d)\s*€/g, '$1 euros').replace(/(\d)\s*%/g, '$1 pour cent').replace(/(\d)\s*°C/g, '$1 degrés')
  .replace(/(^|[\s(«])(MM|M|Mme|Mlle|Dr|Pr)\.?(?=\s+\p{Lu}\p{L})/gu, (_, a, x) => `${a}${{ MM: 'Messieurs', M: 'Monsieur', Mme: 'Madame', Mlle: 'Mademoiselle', Dr: 'Docteur', Pr: 'Professeur' }[x]}`)
  .replace(/(^|[\s(«])etc\.?(?=$|[\s,;)])/gi, '$1et cetera').replace(/(^|[\s(«])(?:p\. ?)?ex\.(?=\s)/gi, '$1par exemple');

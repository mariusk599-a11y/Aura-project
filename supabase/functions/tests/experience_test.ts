import { parExperience, type Vecu } from "../_shared/experience.ts";
import type { Juge } from "../_shared/jugement.ts";
const p = (h: string, niveau: string, rang: string) => ({ url: `https://www.${h}/x`, niveau, classe: { rang, raison: "" } }) as unknown as Juge;
const v = (hote: string, lues: number, refus: number, citees: number): Vecu => ({ hote, lues, refus, citees });
const suite = (l: Juge[]) => l.map((x) => new URL(x.url).hostname.replace("www.", "")).join(" ");
const egal = (a: string, b: string, m: string) => { if (a !== b) throw new Error(`${m} : ${a}`); };

Deno.test("l'expérience range les pages à ouvrir sans jamais toucher à la confiance", () => {
  const l = [p("etat.example", "officiel", "A"), p("un.example", "autre", "C"), p("deux.example", "autre", "C"), p("blog.example", "autre", "D")];
  egal(suite(parExperience(l, [])), "etat.example un.example deux.example blog.example", "sans expérience, rien ne change");
  egal(suite(parExperience(l, [v("un.example", 10, 0, 1), v("deux.example", 10, 0, 9)])), "etat.example deux.example un.example blog.example", "à valeur égale, le plus utile passe devant");
  egal(suite(parExperience(l, [v("blog.example", 90, 0, 90), v("etat.example", 9, 0, 0)])), "etat.example un.example deux.example blog.example", "un blog très cité ne dépasse jamais un meilleur classement");
  egal(suite(parExperience(l, [v("deux.example", 4, 0, 4)])), "etat.example un.example deux.example blog.example", "quatre lectures ne suffisent pas");
  egal(suite(parExperience(l, [v("un.example", 0, 3, 0)])), "etat.example deux.example blog.example", "un site qui refuse toujours n'est plus ouvert");
  egal(suite(parExperience(l, [v("un.example", 1, 30, 0)])), "etat.example un.example deux.example blog.example", "un site déjà lu reste ouvert");
});

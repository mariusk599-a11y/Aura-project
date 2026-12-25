// Pages exactes où l'on trouve une clé ou un réglage. Adresses vérifiées le 25 décembre 2026 ; à relire deux fois par an.
type Page = { nom: RegExp; titre: string; url: string; geste: string };
const mot = (s: string) => new RegExp(`(?<!\\p{L})(?:${s})(?!\\p{L})`, "iu");
const PAGES: Page[] = [
  { nom: mot("groq"), titre: "Groq, clés API", url: "https://console.groq.com/keys", geste: "se connecter, puis « Create API Key »" },
  { nom: mot("g[ée]mini|google ai studio|ai studio"), titre: "Google AI Studio, clés API Gemini", url: "https://aistudio.google.com/apikey", geste: "se connecter avec son compte Google, puis créer une clé" },
  { nom: mot("open ?ai|chat ?gpt"), titre: "OpenAI, clés API", url: "https://platform.openai.com/api-keys", geste: "se connecter, puis créer une clé (l'usage est payant)" },
  { nom: mot("claude|anthropic"), titre: "Claude, clés API", url: "https://platform.claude.com/settings/keys", geste: "se connecter, puis créer une clé (l'usage est payant)" },
  { nom: mot("open ?router"), titre: "OpenRouter, clés API", url: "https://openrouter.ai/settings/keys", geste: "se connecter, puis créer une clé" },
  { nom: mot("cloud ?flare"), titre: "Cloudflare, jetons API", url: "https://dash.cloudflare.com/profile/api-tokens", geste: "se connecter, puis créer un jeton limité au strict nécessaire" },
  { nom: mot("git ?hub"), titre: "GitHub, jetons d'accès", url: "https://github.com/settings/tokens", geste: "se connecter, puis créer un jeton avec le moins de droits possible" },
  { nom: mot("hugging ?face"), titre: "Hugging Face, jetons d'accès", url: "https://huggingface.co/settings/tokens", geste: "se connecter, puis créer un jeton" },
  { nom: mot("(?:supa|super) ?base"), titre: "Supabase, clés API du projet", url: "https://supabase.com/dashboard/project/_/settings/api-keys", geste: "se connecter et choisir le projet" },
  { nom: mot("(?:supa|super) ?base"), titre: "Supabase, secrets des fonctions", url: "https://supabase.com/dashboard/project/_/functions/secrets", geste: "choisir le projet, puis ajouter le nom et la valeur du secret" },
  { nom: mot("vercel"), titre: "Vercel, jetons d'accès", url: "https://vercel.com/account/settings/tokens", geste: "se connecter, puis créer un jeton" },
  { nom: mot("brevo"), titre: "Brevo, clés API", url: "https://app.brevo.com/settings/keys/api", geste: "se connecter, puis générer une clé" },
  { nom: mot("pixabay"), titre: "Pixabay, clé API", url: "https://pixabay.com/api/docs/", geste: "se connecter : la clé s'affiche dans la page, rubrique des paramètres" },
  { nom: mot("tavily"), titre: "Tavily, clé API", url: "https://app.tavily.com/home", geste: "se connecter : la clé est sur l'accueil" },
  { nom: mot("stripe"), titre: "Stripe, clés API", url: "https://dashboard.stripe.com/apikeys", geste: "se connecter ; commencer avec les clés de test" },
  { nom: mot("kaggle"), titre: "Kaggle, réglages du compte", url: "https://www.kaggle.com/settings", geste: "se connecter, puis rubrique API" },
  { nom: mot("search console"), titre: "Google Search Console", url: "https://search.google.com/search-console", geste: "se connecter, puis ajouter son site" },
  { nom: mot("gmail|compte google"), titre: "Google, mots de passe d'application", url: "https://myaccount.google.com/apppasswords", geste: "la validation en deux étapes doit être activée" },
];
const REGLAGE = mot("cl[ée]s?|key|keys|api|tokens?|jetons?|secrets?|mots? de passe d['’]application|r[ée]glages?|param[èe]tres?|settings?");
const CHERCHE = mot("o[ùu]|comment|lien|liens|page|pages|trouver?|trouve|obtenir|avoir|cr[ée]er|g[ée]n[ée]rer|ajouter|r[ée]cup[ée]rer|ouvrir|acc[ée]der|donne|envoie|where|how|get|find|link|create");

/** Consigne avec les adresses exactes, quand la personne cherche une clé ou un réglage d'un service connu ; sinon vide. */
export function consigneServices(message: string): string {
  const direct = /search console/i.test(message);
  if (!CHERCHE.test(message) || !(direct || REGLAGE.test(message))) return "";
  const pages = PAGES.filter((p) => p.nom.test(message)).slice(0, 4);
  if (!pages.length) return "";
  return `[Adresses exactes, vérifiées :\n${pages.map((p) => `- ${p.titre} : ${p.url} (${p.geste})`).join("\n")}\nDonne seulement celles qui servent, en lien cliquable, puis les gestes un par un. N'invente aucune autre adresse. Rappelle qu'une clé reste secrète : elle ne s'envoie pas dans la conversation.]`;
}

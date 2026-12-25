
import { REALISATEUR_SYSTEM as REALISATEUR, SCENARIO_SYSTEM as SCENARIO } from "../_shared/production.ts";
Deno.test("vidéo : aucun prénom inventé d'office, ni dans l'entretien ni dans le scénario", () => {
  if (!/N'invente AUCUN prénom/.test(SCENARIO("realiste", "français", 4)) || !/Ne propose jamais de prénoms/.test(REALISATEUR("français", 1))) throw new Error("consigne absente");
});

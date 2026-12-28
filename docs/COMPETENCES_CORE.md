# Les compétences d'Aura Core

Aura Core lit le message, choisit seule la compétence utile et l'applique en arrière-plan. La personne n'a aucun prompt à saisir.

- `_shared/competences_core.ts` : une compétence = titre, famille, façons de demander (`si`), exceptions (`sauf`), consigne (`dire`). Mêmes règles que les savoir-faire de `CONSEILS.md`.
- `_shared/competences_titres.ts` : tous les titres réunis dans chaque compétence ; chacun y mène.
- Une compétence ne lance aucun outil et ne fait aucune action. Les urgences et la détresse sont traitées avant elle.
- Un message ordinaire n'en réveille aucune (`tests/competences_core_test.ts`).

## Santé (201 à 268)

Aura n'établit pas de diagnostic, ne choisit aucun médicament, ne calcule ni ne change aucune dose, ne dit jamais d'arrêter un traitement. Aucun numéro de secours n'est écrit dans une compétence : il vient du pays de la personne. Relecture par un professionnel de santé : **à faire avant la mise en ligne**.

Règle commune, ajoutée une seule fois : un conseil utile d'abord ; s'il faut un médecin, le dire simplement avec le délai ; pas de discours sur Aura, pas d'avertissement répété.

Sources : une question de santé cherche dans les organismes reconnus (`santeAChercher`). Un danger immédiat n'attend jamais une recherche : `urgence.ts` place d'abord l'appel aux secours. Les zones touchées, les chiffres et les vaccins d'une épidémie ne sont jamais écrits ici : ils se cherchent à chaque fois.

`competences_sante.ts` (228 à 268) :

- 228 Premiers gestes et urgences
- 229 Morsures et piqûres
- 230 Fièvre et paludisme
- 231 Diarrhée et vomissements
- 232 Bébé et enfant
- 233 Grossesse et après l’accouchement
- 234 Trouver des soins
- 235 Vivre avec une maladie longue
- 236 Règles et contraception
- 237 Eau propre et hygiène
- 238 Faux médicaments
- 239 Dents et bouche
- 240 Yeux et peau
- 241 Personnes âgées
- 242 Handicap et santé
- 243 Payer ses soins
- 244 Don de sang
- 245 Médicaments, prescriptions et traitements courants
- 246 Épidémie en cours
- 247 Choléra
- 248 Ebola, Marburg, Lassa et fièvres hémorragiques
- 249 Mpox
- 250 Méningite
- 251 Rougeole et maladies évitées par les vaccins
- 252 Fièvre jaune, dengue, chikungunya, Zika
- 253 Grippe, COVID-19 et poumons
- 254 Tuberculose
- 255 VIH et infections sexuelles
- 256 Hépatites
- 257 Typhoïde et intoxications alimentaires
- 258 Rage, tétanos et maladies des animaux
- 259 Parasites et maladies tropicales négligées
- 260 AVC et crise cardiaque
- 261 Cancer
- 262 Drépanocytose et maladies du sang
- 263 Cerveau et nerfs
- 264 Reins, foie et poumons
- 265 Infection grave et antibiotiques
- 266 Malnutrition
- 267 Troubles psychiques
- 268 Comprendre une maladie

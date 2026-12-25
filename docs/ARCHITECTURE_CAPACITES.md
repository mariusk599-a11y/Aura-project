# Aura : architecture des capacités à ajouter

25 décembre 2026. Principe : **on complète Aura, on ne la remplace pas.** Une réécriture ferait perdre ce qui marche déjà.

## 1. Où en est Aura

| N° | Capacité demandée | Aujourd'hui | Ce qui manque |
|---|---|---|---|
| 1 | Mémoire durable | Existe, activée par la personne | Retrouver les conversations passées : écrit, en cours de publication |
| 2 | Données en direct | Recherche web et actualités | Météo : écrite, en cours de publication. Puis taux de change |
| 3 | Images et sons | Photos regardées, paroles transcrites | Sons d'alarme, gestes : à l'étude |
| 4 | Voix | Écoute et parole en plusieurs langues | Mieux reconnaître les phrases très courtes |
| 5 | Actions | Rappels, e-mail du matin | Envoyer un e-mail après accord ; maison connectée |
| 6 | Écoute des émotions | Détresse écrite repérée, réponse adaptée | Tester davantage de formulations |
| 7 | Gestes et robot | Rien | Demande un robot : plus tard |
| 8 | Aide pour gagner de l'argent | Factures, devis, présentations, offres d'emploi | Un parcours guidé, de l'idée au premier client |

## 2. Les étages

```
Site (texte, voix, photos)
   ↓
Sécurité : détresse, demandes dangereuses, limites d'usage
   ↓
Orchestrateur : comprend la demande et choisit les modules
   ↓
Mémoire · Données en direct · Images et sons · Voix · Actions · Entreprise
   ↓
Modèle de conversation → vérification → réponse
```

L'orchestrateur existe déjà dans `aura-fiches`. LangChain ou LlamaIndex ajouteraient une couche sans rien apporter ici.

## 3. Outil retenu pour chaque module

| Module | Choix | Pourquoi | Coût |
|---|---|---|---|
| Mémoire | PostgreSQL et pgvector (Supabase) | Déjà en place ; ni MongoDB ni Pinecone nécessaires | Inclus |
| Météo | Open-Meteo | Sans clé, 10 000 appels par jour | Gratuit en usage non commercial seulement |
| Recherche web | Service actuel | Déjà relié, résultats gardés pour économiser | Quota gratuit |
| Écoute | Whisper | Déjà en place | Quota gratuit |
| Voix | Voix actuelles du site | Déjà en place ; ElevenLabs est payant | Gratuit |
| Sons d'alarme | YAMNet, sur l'appareil | Reconnaît des familles de sons, dont les cris ; le son ne quitte pas le téléphone | Gratuit |
| Gestes | MediaPipe, sur l'appareil | Fonctionne dans le navigateur | Gratuit |
| Maison connectée | Home Assistant | Libre, relie de nombreuses marques | Matériel à acheter |
| Robot | ROS 2, LeRobot | Projets libres de référence | Robot à acheter |
| E-mail | Brevo | Déjà relié | Quota gratuit |

## 4. Protection des personnes

- **Mémoire** : désactivée au départ, visible, effaçable. Santé, religion, argent et mots de passe ne sont jamais retenus.
- **Actions** : liste fermée, confirmation à chaque fois, journal. Aucun achat automatique.
- **Son et caméra** : seulement après accord, avec un signe visible, analysés sur l'appareil.
- **Émotions** : Aura réagit à ce que la personne dit. Elle ne déduit pas ses émotions de son visage : c'est peu fiable et encadré par la loi dans plusieurs pays.
- **Urgence** : Aura oriente vers les secours, elle ne les appelle pas. Un cri manqué ou une fausse alerte mettrait quelqu'un en danger.
- **Contenus reçus** : une page web ou un document est une donnée, jamais un ordre.

## 5. Ce qui n'est pas promis

- De vraies sensations ou une conscience : aucune IA n'en a.
- Une compréhension parfaite de toutes les langues.
- Des revenus garantis : Aura aide à calculer et à vendre, elle ne crée pas d'argent seule.

## 6. Ordre de réalisation

1. **Maintenant** : météo, souvenir des conversations, réponses exactes sur ses capacités.
2. **Ensuite** : parcours « Gagner de l'argent » (idée, coût, prix, seuil de rentabilité, offre, premiers clients, facture).
3. **Puis** : e-mail préparé par Aura et envoyé après accord ; taux de change.
4. **Plus tard, à l'essai** : sons d'alarme sur l'appareil, maison connectée.
5. **Avec du matériel** : gestes et robot.

Une étape n'est ouverte que si les contrôles existants passent toujours.

## 7. Exemples en Python

`exemples/capacites.py` contient des exemples pour la mémoire, la météo, la détresse, les actions confirmées, le seuil de rentabilité et l'orchestrateur. Sans installation ni clé :

```
python3 exemples/capacites.py
```

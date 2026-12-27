#!/bin/bash
# Tout l'entraînement en une commande, dans un notebook Kaggle (GPU T4 x2, internet activé, secret HF_TOKEN) :
#   !rm -rf aura && git clone -q --depth 1 https://github.com/mariusk599-a11y/Aura-project aura && bash aura/modele/kaggle.sh
# « preparer » en argument : prépare et vérifie les exemples sans lancer l'entraînement (5 minutes, sans carte graphique).
set -euo pipefail
cd "$(dirname "$0")"
ENTREE="${ENTREE:-/kaggle/input}"; TRAVAIL="${TRAVAIL:-/kaggle/working}"
BIBLIO=$(find "$ENTREE" -name '*.jsonl' -path '*ibliotheque*' | head -1)
[ -n "$BIBLIO" ] || { echo "ARRÊT : bibliotheque.jsonl est introuvable. Ajoutez-le avec « Add Input » puis « Upload »."; exit 1; }
echo "1/4 Bibliothèque : $(grep -c . "$BIBLIO") passages"
echo "2/4 Textes officiels et exemples de raisonnement…"
python3 collecter.py --sortie "$TRAVAIL/textes.jsonl" --raisonnement "$TRAVAIL/raisonnement.jsonl"
echo "2/4 bis Traductions dans les langues du monde et problèmes résolus pas à pas…"
python3 exercices.py --sortie "$TRAVAIL/exercices.jsonl"
python3 enrichir_donnees.py "$BIBLIO" --general "$TRAVAIL/exercices.jsonl" --plus "$TRAVAIL/textes.jsonl" --raisonnement "$TRAVAIL/raisonnement.jsonl" --sortie "$TRAVAIL/donnees"
if [ "${1:-}" = "preparer" ]; then echo "PRÉPARATION RÉUSSIE"; exit 0; fi
command -v nvidia-smi >/dev/null && nvidia-smi -L || { echo "ARRÊT : aucune carte graphique. Settings → Accelerator → GPU T4 x2."; exit 1; }
echo "3/4 Installation des outils…"
pip install -q "transformers>=4.46" "trl>=0.12" "peft>=0.13" "bitsandbytes>=0.44" "accelerate>=1.0" datasets
echo "4/4 Entraînement (neuf heures environ, arrêt propre à 10 h 30)…"
python3 entrainer.py --donnees "$TRAVAIL/donnees" --sortie "$TRAVAIL/aura-lora" --epoques 1
echo "TERMINÉ : téléchargez les deux fichiers du dossier aura-lora"

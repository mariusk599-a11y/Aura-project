"""entrainer.py — entraîne la couche « Aura » (LoRA) sur Mistral 7B, sur une carte graphique gratuite Kaggle.

Sur Kaggle : Nouveau notebook → Paramètres → Accélérateur « GPU T4 x2 » (ou P100) → Internet activé.
Ajouter le jeu « entrainement.jsonl » et « validation.jsonl » comme données du notebook, puis dans une cellule :

    !pip install -q "transformers>=4.46" "trl>=0.12" "peft>=0.13" "bitsandbytes>=0.44" "accelerate>=1.0" datasets
    !python entrainer.py --donnees /kaggle/input/<votre-jeu> --sortie /kaggle/working/aura-lora

Le modèle de base demande d'accepter ses conditions sur huggingface.co (gratuit) : ajoutez votre jeton
Hugging Face dans les « Secrets » Kaggle sous le nom HF_TOKEN. Il n'est jamais écrit dans ce fichier.

Résultat : un dossier aura-lora/ avec adapter_config.json et adapter_model.safetensors, prêts pour
Cloudflare Workers AI (rang 16, modèle de base non quantifié, moins de 300 Mo).
"""
from __future__ import annotations

import argparse
import json
import math
import os
from pathlib import Path

MODELE_BASE = "mistralai/Mistral-7B-Instruct-v0.2"   # le modèle que Cloudflare accepte avec une couche LoRA
RANG = 16                                             # Cloudflare : 32 au plus. 16 depuis la version 3 : beaucoup plus de choses à apprendre
CIBLES = ["q_proj", "v_proj"]
VALIDATION = 400                                      # exemples relus à chaque contrôle : assez pour juger, sans y passer des heures


def vers_prompt_completion(exemple: dict) -> dict:
    """Le modèle de base n'accepte pas de rôle « system » : les consignes sont placées au début du message de la personne.
    Format « prompt / completion » : l'apprentissage ne porte que sur la réponse d'Aura."""
    msgs = exemple["messages"]
    systeme = "\n".join(m["content"] for m in msgs if m["role"] == "system")
    reste = [m for m in msgs if m["role"] != "system"]
    *avant, reponse = reste
    if systeme and avant and avant[0]["role"] == "user":
        avant[0] = {"role": "user", "content": f"{systeme}\n\n{avant[0]['content']}"}
    return {"prompt": avant, "completion": [reponse]}


def lire(chemin: Path) -> list[dict]:
    return [vers_prompt_completion(json.loads(l)) for l in chemin.read_text(encoding="utf-8").split("\n") if l.strip()]


def config_compatible(classe, **voulu):
    """Construit la configuration d'entraînement quelle que soit la version des outils installés :
    les noms de réglages changent d'une version à l'autre (max_length / max_seq_length, eval_strategy /
    evaluation_strategy…) ; un réglage inconnu de la version installée est traduit ou ignoré."""
    import dataclasses
    import inspect
    connus = {f.name for f in dataclasses.fields(classe)} if dataclasses.is_dataclass(classe) else set(inspect.signature(classe).parameters)
    anciens_noms = {"max_length": "max_seq_length", "eval_strategy": "evaluation_strategy"}
    retenu, ignores = {}, []
    for cle, valeur in voulu.items():
        if cle in connus:
            retenu[cle] = valeur
        elif anciens_noms.get(cle) in connus:
            retenu[anciens_noms[cle]] = valeur
        else:
            ignores.append(cle)
    if ignores:
        print("Réglages ignorés par cette version des outils :", ", ".join(ignores))
    return classe(**retenu)


def temps_ecoule(debut: float, maintenant: float, heures: float) -> bool:
    return maintenant - debut >= heures * 3600


def gardien_du_temps(classe, heures: float, horloge=None):
    """Kaggle coupe une session trop longue et tout est perdu : on contrôle, on enregistre et on s'arrête avant."""
    import time
    horloge = horloge or time.monotonic
    debut = horloge()

    class Gardien(classe):
        def on_step_end(self, args, state, control, **kw):
            if temps_ecoule(debut, horloge(), heures):
                print(f"Temps prévu atteint ({heures} h) : dernier contrôle, puis enregistrement.")
                control.should_evaluate = control.should_save = control.should_training_stop = True
            return control
    return Gardien()


def preparer_pour_cloudflare(dossier: Path) -> None:
    """Cloudflare exige model_type dans adapter_config.json et des fichiers aux noms exacts, de moins de 300 Mo."""
    cfg_path = dossier / "adapter_config.json"
    cfg = json.loads(cfg_path.read_text())
    cfg["model_type"] = "mistral"
    cfg_path.write_text(json.dumps(cfg, indent=2))
    poids = dossier / "adapter_model.safetensors"
    assert poids.exists(), "adapter_model.safetensors manquant"
    assert poids.stat().st_size < 300 * 1024 * 1024, "couche trop lourde pour Cloudflare (300 Mo au plus)"
    assert cfg.get("r", RANG) <= 32, "rang trop élevé pour Cloudflare"
    for f in dossier.iterdir():   # ne garder que les deux fichiers attendus
        if f.name not in {"adapter_config.json", "adapter_model.safetensors"}:
            f.unlink() if f.is_file() else None


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--donnees", type=Path, required=True)
    a.add_argument("--sortie", type=Path, default=Path("aura-lora"))
    a.add_argument("--heures", type=float, default=10.5, help="arrêt propre après ce temps d'entraînement")
    a.add_argument("--epoques", type=float, default=2.0, help="un plafond : l'entraînement s'arrête seul quand la validation ne progresse plus")
    a.add_argument("--patience", type=int, default=3, help="nombre de contrôles sans progrès avant l'arrêt")
    args = a.parse_args()

    # Une seule carte graphique, choisie avant le chargement de torch : réparti sur deux cartes, le modèle fait échouer
    # le calcul accéléré de l'erreur de TRL (« Pointer argument cannot be accessed from Triton »). En 4 bits, il tient sur une carte.
    os.environ["CUDA_VISIBLE_DEVICES"] = "0"
    os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

    import torch
    from datasets import Dataset
    from peft import LoraConfig, prepare_model_for_kbit_training
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig, EarlyStoppingCallback, TrainerCallback
    from trl import SFTConfig, SFTTrainer

    if not torch.cuda.is_available() and not os.environ.get("AURA_SANS_GPU"):   # AURA_SANS_GPU : essais avec un modèle miniature
        raise SystemExit("Aucune carte graphique : dans Kaggle, Session options → Accelerator → GPU T4 x2, puis relancez Save Version.")

    jeton = os.environ.get("HF_TOKEN")
    if not jeton:
        try:
            from kaggle_secrets import UserSecretsClient   # secrets Kaggle
            jeton = UserSecretsClient().get_secret("HF_TOKEN")
        except Exception:
            jeton = None

    entrainement = Dataset.from_list(lire(args.donnees / "entrainement.jsonl"))
    validation = Dataset.from_list(lire(args.donnees / "validation.jsonl")[:VALIDATION])     # déjà mélangée

    tok = AutoTokenizer.from_pretrained(MODELE_BASE, token=jeton)
    tok.pad_token = tok.pad_token or tok.eos_token
    # Entraînement en 4 bits pour tenir sur une carte de 16 Go ; la couche produite reste en 16 bits (ce que Cloudflare attend).
    modele = AutoModelForCausalLM.from_pretrained(
        MODELE_BASE, token=jeton, device_map={"": 0} if torch.cuda.is_available() else "auto",
        quantization_config=BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=torch.float16),
    )
    modele = prepare_model_for_kbit_training(modele)

    # Montée en douceur sur les 3 premiers pour cent des pas (en nombre de pas : accepté par toutes les versions).
    pas = math.ceil(len(entrainement) / (2 * 8) * args.epoques)
    controle = max(1, pas // 6)                  # six contrôles sur des documents jamais vus
    config = config_compatible(
        SFTConfig,
        output_dir=str(args.sortie / "travail"), num_train_epochs=args.epoques,
        per_device_train_batch_size=2, per_device_eval_batch_size=2, eval_on_start=True, gradient_accumulation_steps=8, learning_rate=2e-4, lr_scheduler_type="cosine",
        warmup_steps=max(1, round(pas * 0.03)), max_length=2048, fp16=True, gradient_checkpointing=True,
        logging_steps=10, eval_strategy="steps", eval_steps=controle, report_to="none",
        # Le meilleur point est gardé, pas le dernier : trop d'entraînement fait réciter les exemples au lieu de comprendre.
        save_strategy="steps", save_steps=controle, save_total_limit=2, load_best_model_at_end=True, metric_for_best_model="eval_loss", greater_is_better=False,
    )
    lora = LoraConfig(r=RANG, lora_alpha=2 * RANG, lora_dropout=0.05, target_modules=CIBLES, task_type="CAUSAL_LM")
    import inspect
    # Le tokenizer s'appelle processing_class dans les versions récentes, tokenizer dans les anciennes.
    nom_tok = "processing_class" if "processing_class" in inspect.signature(SFTTrainer.__init__).parameters else "tokenizer"
    entraineur = SFTTrainer(model=modele, args=config, train_dataset=entrainement, eval_dataset=validation, peft_config=lora, callbacks=[EarlyStoppingCallback(early_stopping_patience=args.patience), gardien_du_temps(TrainerCallback, args.heures)], **{nom_tok: tok})
    entraineur.train()

    # La couche est enregistrée tout de suite : un problème dans la suite ne doit pas faire perdre des heures de calcul.
    args.sortie.mkdir(parents=True, exist_ok=True)
    entraineur.model.save_pretrained(str(args.sortie))
    preparer_pour_cloudflare(args.sortie)
    notes = [(h["step"], round(h["eval_loss"], 4)) for h in entraineur.state.log_history if "eval_loss" in h]
    print("Erreur sur des documents jamais vus (plus bas = mieux) :", notes, "→ meilleur point gardé :", entraineur.state.best_model_checkpoint)

    try:
        print("Évaluation finale :", entraineur.evaluate())
        # Trois réponses d'essai, pour juger à l'œil avant d'envoyer la couche à Cloudflare.
        modele = entraineur.model
        modele.eval()
        for ex in list(validation)[:3]:
            entree = tok.apply_chat_template(ex["prompt"], add_generation_prompt=True, return_tensors="pt", return_dict=True).to(modele.device)
            with torch.no_grad():
                sortie = modele.generate(**entree, max_new_tokens=200, do_sample=False)
            print("\n--- Question :", ex["prompt"][-1]["content"][-200:])
            print("--- Aura :", tok.decode(sortie[0][entree["input_ids"].shape[1]:], skip_special_tokens=True))
    except Exception as e:
        print("Essai non réalisé (la couche est bien enregistrée) :", e)
    print(f"\nCouche prête : {args.sortie}/adapter_config.json et adapter_model.safetensors")


if __name__ == "__main__":
    main()

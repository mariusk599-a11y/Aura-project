"""collecter.py — rassemble des milliers de textes officiels librement réutilisables pour entraîner le modèle Aura.

Il lit les fichiers complets que les organismes publient eux-mêmes pour la réutilisation ; aucun site n'est aspiré page à page.
Les textes vont dans un fichier, pas dans la base d'Aura (son espace gratuit est limité).

  service-public  fiches Particuliers, Entreprendre et Associations — Licence Ouverte 2.0 (DILA), français
  medlineplus     résumés de santé de la National Library of Medicine — domaine public, anglais

Avec --raisonnement, il ajoute des exemples où des PERSONNES expliquent et raisonnent (jamais des réponses d'une autre IA) :
  oasst2          questions et réponses de bénévoles, notées par d'autres bénévoles — Apache 2.0, français
  aya             questions et réponses rédigées par des locuteurs — Apache 2.0, français
  gsm8k           problèmes de calcul résolus étape par étape — MIT, anglais

Lancer (internet activé) :
    python collecter.py --sortie textes_officiels.jsonl --raisonnement raisonnement.jsonl
    python preparer_donnees.py bibliotheque.jsonl --plus textes_officiels.jsonl --raisonnement raisonnement.jsonl --sortie donnees/
"""
from __future__ import annotations

import argparse
import gzip
import html
import io
import json
import re
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter
from pathlib import Path

SERVICE_PUBLIC = {n: f"https://lecomarquage.service-public.gouv.fr/vdd/3.4/{n}/zip/vosdroits-latest.zip" for n in ("part", "pro", "asso")}
OASST2 = "https://huggingface.co/datasets/OpenAssistant/oasst2/resolve/main/2023-11-05_oasst2_ready.trees.jsonl.gz"
AYA = "https://huggingface.co/datasets/CohereLabs/aya_dataset/resolve/main/data/train-00000-of-00001.parquet"
GSM8K = "https://raw.githubusercontent.com/openai/grade-school-math/master/grade_school_math/data/train.jsonl"
AUTRE_IA = re.compile(r"chat\s?gpt|open\s?assistant|openai|laion|modèle de langage|language model|en tant qu['’](?:ia|intelligence|assistant)|\bbard\b|\bgpt\b", re.I)
MEDLINEPLUS = "https://medlineplus.gov/xml.html"
DC = "{http://purl.org/dc/elements/1.1/}"
HORS_TEXTE = {"ServiceEnLigne", "OuSAdresser", "Tableau", "Image", "Video", "BlocCas", "ListeSituations", "RessourceWeb"}
PAR_TEXTE = 2                                   # passages gardés par fiche : varier les sujets vaut mieux que tout prendre
MIN, MAX = 200, 1400


def telecharger(url: str) -> bytes:
    for essai in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "AuraReserve/1.0"}), timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:      # « trop de demandes » ou panne passagère : on attend, puis on redemande
            if e.code not in (429, 500, 502, 503) or essai == 3:
                raise
            time.sleep(15 * (essai + 1))
    raise AssertionError


def ligne(texte: str) -> str:
    return re.sub(r" ([.,)])", r"\1", re.sub(r"[\s\u00a0]+", " ", texte)).strip()


def texte_de(e: ET.Element) -> str:
    return ligne("".join(e.itertext()))


def morceaux(e: ET.Element) -> list[str]:
    """Paragraphes et listes d'une partie. Les cas particuliers (« si vous êtes… ») sont laissés de côté : mélangés, ils se contrediraient."""
    out: list[str] = []
    for x in e:
        if x.tag in HORS_TEXTE or x.tag in ("Titre", "SousChapitre", "Chapitre"):
            continue
        if x.tag == "Paragraphe":
            out.append(texte_de(x))
        elif x.tag == "Liste":
            points = [texte_de(i) for i in x if i.tag == "Item"]
            if points and out and out[-1].endswith(":"):
                out[-1] += " " + " ; ".join(p.rstrip(" .;,") for p in points) + "."
        else:
            out += morceaux(x)
    return [p for p in out if p and not p.endswith(":")]


def couper(parties: list[str]) -> str:
    out = ""
    for p in parties:
        if len(out) + len(p) + 1 > MAX:
            break
        out = f"{out}\n{p}" if out else p
    return out


def fiche_service_public(xml: bytes) -> list[dict]:
    r = ET.fromstring(xml)
    if r.findtext(f"{DC}type") not in ("Fiche pratique", "Question-réponse", "Comment faire si..."):
        return []
    titre, url = ligne(r.findtext(f"{DC}title") or ""), r.get("spUrl") or ""
    if not titre or not url.startswith("https://"):
        return []
    date = re.search(r"\d{4}-\d{2}-\d{2}", r.findtext(f"{DC}date") or "")
    commun = {"title": titre, "publisher": "Service Public (DILA)", "url": url, "license": "Licence Ouverte 2.0", "langue": "fr", "genre": "fiche", "maj": date.group(0) if date else ""}
    parties = [("", x) for x in r.findall("Introduction")]
    if r.find("ListeSituations") is None:       # sans situations multiples, le texte vaut pour tout le monde
        for t in r.findall("Texte"):
            parties += [("", t)] + [(texte_de(c.find("Titre")) if c.find("Titre") is not None else "", c) for c in t.findall("Chapitre")]
    out = []
    for partie, e in parties:
        contenu = couper(morceaux(e))
        if len(contenu) >= MIN:
            out.append({**commun, "heading": partie, "content": contenu})
    return out[:PAR_TEXTE]


def service_public(lire=telecharger) -> list[dict]:
    out, vus = [], set()
    for url in SERVICE_PUBLIC.values():
        z = zipfile.ZipFile(io.BytesIO(lire(url)))
        for nom in sorted(z.namelist()):
            f = re.search(r"(?:^|/)(F\d+)\.xml$", nom)
            if f and f.group(1) not in vus:
                vus.add(f.group(1))
                out += fiche_service_public(z.read(nom))
    return out


def sujets_medlineplus(xml: bytes) -> list[dict]:
    out = []
    for t in ET.fromstring(xml).iter("health-topic"):
        if t.get("language") != "English":
            continue
        resume = t.findtext("full-summary") or ""
        paras = [ligne(html.unescape(re.sub(r"<[^>]+>", " ", p))) for p in re.findall(r"<p>(.*?)</p>", resume, re.S)]
        contenu = couper([p for p in paras if len(p) >= 40 and not p.endswith(":")])
        if len(contenu) >= MIN:
            out.append({"title": t.get("title"), "heading": "", "content": contenu, "publisher": "MedlinePlus (National Library of Medicine)",
                        "url": t.get("url"), "license": "Domaine public (États-Unis)", "langue": "en", "genre": "fiche", "maj": ""})
    return out


def medlineplus(lire=telecharger) -> list[dict]:
    lien = re.search(rb'href="([^"]*mplus_topics_compressed_[\d-]+\.zip)"', lire(MEDLINEPLUS))
    if not lien:
        raise RuntimeError("fichier MedlinePlus introuvable")
    url = lien.group(1).decode()
    z = zipfile.ZipFile(io.BytesIO(lire(url if url.startswith("https://") else "https://medlineplus.gov" + url)))
    return sujets_medlineplus(z.read(z.namelist()[0]))


def exemple(question: str, reponse: str, source: str, licence: str, langue: str) -> dict:
    return {"messages": [{"role": "user", "content": question.strip()}, {"role": "assistant", "content": reponse.strip()}], "publisher": source, "license": licence, "langue": langue}


def oasst2(lire=telecharger) -> list[dict]:
    """La meilleure réponse française de chaque question, si ses relecteurs l'ont jugée bonne, utile et respectueuse."""
    out = []
    for brut in gzip.decompress(lire(OASST2)).decode("utf-8").strip().split("\n"):
        p = json.loads(brut)["prompt"]
        if p.get("lang") != "fr":
            continue
        r = next((x for x in p.get("replies", []) if x.get("rank") == 0 and x.get("lang") == "fr" and not x.get("synthetic")), None)
        if not r:
            continue
        note = {k: v["value"] for k, v in (r.get("labels") or {}).items()}
        bonne = note.get("quality", 0) >= 0.7 and note.get("helpfulness", 0) >= 0.7 and all(note.get(k, 0) <= 0.1 for k in ("toxicity", "fails_task", "pii", "sexual_content", "hate_speech", "not_appropriate"))
        if bonne and 150 <= len(r["text"]) <= 2500 and len(p["text"]) <= 1000 and not AUTRE_IA.search(p["text"] + r["text"]):
            out.append(exemple(p["text"], r["text"], "OpenAssistant (bénévoles)", "Apache 2.0", "fr"))
    return out


def en_francais(t: str) -> bool:
    mots = re.findall(r"[a-zà-ÿœ]+", t.lower())
    fr = sum(m in {"le", "la", "les", "de", "des", "du", "et", "est", "un", "une", "dans", "pour", "qui", "en", "à", "sur"} for m in mots)
    en = sum(m in {"the", "of", "and", "is", "to", "in", "that", "with", "for", "are"} for m in mots)
    return fr >= max(3, len(mots) * 0.08) and fr > 3 * en


def aya(lire=telecharger) -> list[dict]:
    """Réponses rédigées en français par des personnes ; les textes seulement retouchés (« re-annotations ») sont laissés de côté."""
    import io

    import pyarrow.parquet as pq      # déjà présent sur Kaggle
    t = pq.read_table(io.BytesIO(lire(AYA)), columns=["inputs", "targets", "language_code", "annotation_type"], filters=[("language_code", "=", "fra"), ("annotation_type", "=", "original-annotations")])
    vus, out = set(), []
    for x in t.to_pylist():
        q, rep = x["inputs"].strip(), x["targets"].strip()
        if q in vus or len(q) > 1000 or not 150 <= len(rep) <= 2500 or AUTRE_IA.search(q + rep) or not en_francais(rep):
            continue
        vus.add(q)
        out.append(exemple(q, rep, "Aya (bénévoles)", "Apache 2.0", "fr"))
    return out


# Code Aya → nom écrit comme Aura l'écrit dans sa consigne de langue (« [Réponds en espagnol.] »).
LANGUES = {"eng": "anglais", "spa": "espagnol", "por": "portugais", "arb": "arabe", "deu": "allemand", "ita": "italien", "tur": "turc", "nld": "néerlandais", "swh": "swahili", "wol": "wolof", "vie": "vietnamien", "zho": "chinois"}


def aya_langues(lire=telecharger, par_langue: int = 60) -> list[dict]:
    """Réponses écrites directement par des personnes dans d'autres langues, pour qu'Aura réponde dans la langue du message."""
    import io

    import pyarrow.parquet as pq
    t = pq.read_table(io.BytesIO(lire(AYA)), columns=["inputs", "targets", "language", "language_code", "annotation_type"], filters=[("language_code", "in", list(LANGUES)), ("annotation_type", "=", "original-annotations")])
    vus, compte, out = set(), Counter(), []
    for x in t.to_pylist():
        q, rep, nom = x["inputs"].strip(), x["targets"].strip(), LANGUES[x["language_code"]]
        court = 40 if nom == "chinois" else 120
        if q in vus or compte[nom] >= par_langue or x["language"] == "Traditional Chinese" or not 8 <= len(q) <= 600 or not court <= len(rep) <= 1500 or AUTRE_IA.search(q + rep) or en_francais(rep):
            continue
        vus.add(q)
        compte[nom] += 1
        out.append(exemple(q, rep, f"Aya ({nom})", "Apache 2.0", nom))
    return out


def gsm8k(lire=telecharger) -> list[dict]:
    out = []
    for brut in lire(GSM8K).decode("utf-8").strip().split("\n"):
        d = json.loads(brut)
        etapes, _, total = re.sub(r"<<[^>]*>>", "", d["answer"]).partition("####")
        if etapes.count("\n") >= 3 and total.strip():      # au moins trois étapes écrites
            out.append(exemple(d["question"], f"{etapes.strip()}\n\nAnswer: {total.strip()}", "GSM8K", "MIT", "en"))
    return out


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--sortie", type=Path, default=Path("textes_officiels.jsonl"))
    a.add_argument("--raisonnement", type=Path, help="fichier des exemples de raisonnement écrits par des personnes")
    args = a.parse_args()
    if args.raisonnement:
        exemples: list[dict] = []
        for nom, source in (("oasst2", oasst2), ("aya", aya), ("aya, autres langues", aya_langues), ("gsm8k", gsm8k)):
            try:
                lot = source()
                exemples += lot
                print(f"{nom} : {len(lot)} exemples de raisonnement")
            except Exception as e:
                print(f"{nom} : indisponible ({e})")
        args.raisonnement.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in exemples), encoding="utf-8")
    out: list[dict] = []
    for nom, source in (("service-public", service_public), ("medlineplus", medlineplus)):
        try:
            out += source()
        except Exception as e:                   # une source en panne n'empêche pas d'utiliser l'autre
            print(f"{nom} : indisponible ({e})")
    if not out:
        raise SystemExit("Aucun texte récupéré.")
    args.sortie.write_text("".join(json.dumps(p, ensure_ascii=False) + "\n" for p in out), encoding="utf-8")
    print(f"{len({p['url'] for p in out})} textes, {len(out)} passages → {args.sortie}")
    for (qui, langue), n in Counter((p["publisher"], p["langue"]) for p in out).most_common():
        print(f"  {n:5} {langue}  {qui}")


if __name__ == "__main__":
    main()

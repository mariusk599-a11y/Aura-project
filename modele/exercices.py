"""exercices.py — les exercices du modèle Aura : traductions dans les langues du monde et problèmes résolus pas à pas (problemes.py).

Traductions faites par des PERSONNES, jamais par une autre IA, librement réutilisables :
  tatoeba   phrases écrites et traduites par des bénévoles, reliées au français — CC BY 2.0 (tatoeba.org)
  smol      traductions de professionnels et de bénévoles pour des langues peu dotées, reliées à l'anglais — CC BY 4.0 (google/smol) ;
            quand une langue n'a pas de phrases, ce sont des mots et des expressions
La liste des langues est dans langues.json. Une langue sans source libre n'est pas inventée : elle manque, et le compte rendu le dit.

Lancer (internet activé) : python exercices.py --sortie exercices.jsonl        (puis enrichir_donnees.py --general exercices.jsonl)
"""
from __future__ import annotations

import argparse
import bz2
import json
import os
import random
import re
import time
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import problemes

ICI = Path(__file__).resolve().parent
TATOEBA = "https://downloads.tatoeba.org/exports/per_language"
SMOL = "https://huggingface.co/datasets/google/smol/resolve/main"
# Exercices par langue : davantage pour les plus parlées et pour l'Afrique de l'Ouest et centrale, où les grands modèles sont faibles.
GRANDES = {"anglais": 160, "espagnol": 90, "arabe": 80, "portugais": 70, "allemand": 70, "italien": 60, "chinois": 60, "russe": 60, "japonais": 45, "néerlandais": 45, "turc": 45, "vietnamien": 45,
           "coréen": 40, "polonais": 40, "ukrainien": 40, "roumain": 40, "grec": 40, "hébreu": 30, "persan": 40, "indonésien": 40, "hindi": 45, "bengali": 40, "ourdou": 40, "swahili": 60}
AFRIQUE = {"bambara", "dioula", "baoulé", "wolof", "fon", "éwé", "moré", "peul", "haoussa", "yoruba", "igbo", "lingala", "akan", "soussou", "zarma", "sango", "kongo", "kikongo", "kinyarwanda", "roundi", "amharique", "malgache", "somali", "zoulou", "xhosa", "ga"}
PHRASES, MOTS = 16, 8
CRU = re.compile(r"\b(merde|putain|put(?:e|es)|salop\w*|conn(?:ard|asse)\w*|encul\w*|bais\w+|sex\w*|nichon\w*|bite|chier|foutre|viol(?:er?|ée?s?|eur)|suicid\w*|nazis?|hitler|n[èe]gre\w*|tuer|fuck\w*|shit\w*|kill\w*|nude|rap(?:e|ed|ist)|bitch\w*|porn\w*)\b", re.I)


def jeton() -> str:
    if os.environ.get("HF_TOKEN"):
        return os.environ["HF_TOKEN"]
    try:
        from kaggle_secrets import UserSecretsClient
        return UserSecretsClient().get_secret("HF_TOKEN") or ""
    except Exception:
        return ""


def telecharger(url: str) -> bytes:
    for essai in range(5):
        r = urllib.request.Request(url, headers={"User-Agent": "AuraReserve/1.0"})
        if url.startswith("https://huggingface.co/") and JETON:
            r.add_unredirected_header("Authorization", f"Bearer {JETON}")      # jamais transmis à une autre adresse
        try:
            with urllib.request.urlopen(r, timeout=120) as x:
                return x.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503) or essai == 4:
                raise
        except (urllib.error.URLError, TimeoutError):
            if essai == 4:
                raise
        time.sleep(20 * (essai + 1))
    raise AssertionError


JETON = ""


def quota(langue: str, phrases: bool = True) -> int:
    return GRANDES.get(langue) or (40 if langue in AFRIQUE else PHRASES if phrases else MOTS)


def propre(t: str, mini: int = 3, maxi: int = 24) -> bool:
    return mini <= len(t.split()) <= maxi and len(t) <= 180 and not CRU.search(t) and not re.search(r"[\n«»\[\]<>|]|https?:", t)


def de(langue: str) -> str:
    return f"de l'{langue}" if re.match(r"[aeéèiouyhâîAEIOU]", langue) and not langue.startswith(("ha", "hi", "hu", "hon", "ya", "yi", "yo")) else f"du {langue}"


def demande(vers: str, texte: str, depuis: str, h: random.Random) -> str:
    return h.choice([f"Traduis en {vers} : « {texte} »", f"Comment dit-on en {vers} : « {texte} » ?", f"Donne la traduction en {vers} de « {texte} »", f"Mets cette phrase en {vers} : « {texte} »",
                     f"Traduis {de(depuis)} en {vers} : {texte}" if depuis else f"{texte}\n\nTraduis ce texte en {vers}."])


def ligne(question: str, reponse: str, licence: str, source: str, langue: str) -> dict:
    return {"messages": [{"role": "user", "content": f"{question}\n\n[Réponds en français.]"}, {"role": "assistant", "content": reponse}], "license": licence, "source": source, "langue": langue}


def interdits(racine: Path = ICI.parent) -> set[str]:
    """Phrases citées dans l'examen : jamais à l'entraînement."""
    out = set()
    for f in (racine / "eval").glob("*"):
        if f.suffix in (".mjs", ".json"):
            out |= {norme(x) for x in re.findall(r"«\s*([^»]{8,})\s*»", f.read_text(encoding="utf-8"))}
    return out


def norme(t: str) -> str:
    return " ".join(re.findall(r"\w+", t.lower()))


def lire_tsv(brut: bytes) -> list[list[str]]:
    return [l.split("\t") for l in bz2.decompress(brut).decode("utf-8").split("\n") if "\t" in l]


def tatoeba(langues: dict[str, str], lire=telecharger, graine: int = 41, exclus: set[str] = frozenset()) -> list[dict]:
    francais = {x[0]: x[2].strip() for x in lire_tsv(lire(f"{TATOEBA}/fra/fra_sentences.tsv.bz2")) if len(x) >= 3}
    francais = {i: t for i, t in francais.items() if propre(t) and norme(t) not in exclus}

    def une(paire):
        code, nom = paire
        h, voulu = random.Random(f"{graine}{code}"), quota(nom)
        try:
            liens = [x[:2] for x in lire_tsv(lire(f"{TATOEBA}/fra/fra-{code}_links.tsv.bz2")) if x[0] in francais]
            h.shuffle(liens)
            liens = liens[:voulu * 4]
            cherches = {b for _, b in liens}
            textes = {x[0]: x[2].strip() for x in lire_tsv(lire(f"{TATOEBA}/{code}/{code}_sentences.tsv.bz2")) if x[0] in cherches and len(x) >= 3}
        except Exception as e:
            print(f"  tatoeba {nom} : indisponible ({e})")
            return []
        out, vus = [], set()
        for a, b in liens:
            t, f = textes.get(b, ""), francais[a]
            if len(out) >= voulu or not t or a in vus or b in vus or not propre(t, 1) or norme(t) in exclus or norme(t) == norme(f):
                continue
            vus |= {a, b}
            vers_fr = h.random() < 0.35
            q, r = (demande("français", t, nom, h), f) if vers_fr else (demande(nom, f, "", h), t)
            out.append(ligne(q, r, "CC BY 2.0", f"tatoeba:{a}", nom))
        return out
    with ThreadPoolExecutor(4) as p:
        return [e for lot in p.map(une, langues.items()) for e in lot]


def smol(langues: dict[str, list], lire=telecharger, graine: int = 43) -> list[dict]:
    def une(paire):
        code, (nom, sorte) = paire
        h, voulu = random.Random(f"{graine}{code}"), quota(nom, sorte == "s")
        try:
            brut = lire(f"{SMOL}/{'smolsent' if sorte == 's' else 'gatitos'}/en_{code}.jsonl").decode("utf-8")
        except Exception as e:
            print(f"  smol {nom} : indisponible ({e})")
            return []
        lignes = [json.loads(l) for l in brut.split("\n") if l.strip()]
        h.shuffle(lignes)
        out = []
        for x in lignes:
            a, b = x["src"].strip(), (x["trg"] if sorte == "s" else (x["trgs"] or [""])[0]).strip()
            if len(out) >= voulu or not b or norme(a) == norme(b) or not propre(a, 3 if sorte == "s" else 1) or not propre(b, 1, 40) or (sorte == "g" and len(a) < 4):
                continue
            if sorte == "g":
                q, r = f"Comment dit-on « {a} » (en anglais) en {nom} ?", b
            elif h.random() < 0.35:
                q, r = demande("anglais", b, nom, h), a
            else:
                q, r = demande(nom, a, "", h), b
            out.append(ligne(q, r, "CC BY 4.0", f"smol:{norme(a)[:60]}", nom))
        return out
    with ThreadPoolExecutor(4) as p:
        return [e for lot in p.map(une, langues.items()) for e in lot]


def equilibrer(lots: list[dict]) -> list[dict]:
    """Une langue présente dans les deux sources ne dépasse pas son quota de moitié."""
    compte, out = Counter(), []
    for e in lots:
        if compte[e["langue"]] < quota(e["langue"]) * 3 // 2:
            compte[e["langue"]] += 1
            out.append(e)
    return out


def main() -> None:
    global JETON
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--sortie", type=Path, default=Path("exercices.jsonl"))
    a.add_argument("--structures", type=int, default=4000)
    a.add_argument("--enigmes", type=int, default=800)
    a.add_argument("--minimum", type=int, default=100, help="arrêt si moins de langues que ce nombre ont pu être chargées")
    args = a.parse_args()
    JETON = jeton()
    table = json.loads((ICI / "langues.json").read_text(encoding="utf-8"))
    trad = equilibrer(smol(table["smol"]) + tatoeba(table["tatoeba"], exclus=interdits()))
    langues = Counter(e["langue"] for e in trad)
    prob = problemes.generer(args.structures, args.enigmes)
    if len(langues) < args.minimum:
        raise SystemExit(f"ARRÊT : {len(langues)} langues seulement ont pu être chargées. Relancez dans quelques minutes.")
    args.sortie.write_text("".join(json.dumps(e, ensure_ascii=False) + "\n" for e in trad + prob), encoding="utf-8")
    print(f"{len(trad)} traductions dans {len(langues)} langues ou écritures, {len(prob)} problèmes résolus pas à pas → {args.sortie}")
    prevues = set(table["tatoeba"].values()) | {v[0] for v in table["smol"].values()}
    print("Sans aucun exemple :", ", ".join(sorted(prevues - set(langues))) or "aucune")


if __name__ == "__main__":
    main()

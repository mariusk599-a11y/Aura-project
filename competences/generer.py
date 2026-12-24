"""generer.py — assemble les 6 000 compétences d'Aura (domaine × méthode) dans competences.json.
Lancer : python3 competences/generer.py            Vérifier sans écrire : python3 competences/generer.py --verifier"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from donnees import FAMILLES  # noqa: E402
from donnees_plus import CONTROLES, DOMAINES, METHODES  # noqa: E402

TOTAL = 6000

SORTIE = ICI / "competences.json"


def plat(t: str) -> str:
    t = "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", t.replace("œ", "oe"))).strip()


def majuscule(t: str) -> str:
    return t[:1].upper() + t[1:]


def assembler() -> list[dict]:
    out = []
    for fam, f in FAMILLES.items():
        for d_id, d_nom, d_mots, regles, pieges, limite in f["domaines"] + DOMAINES[fam]:
            for m_id, m_titre, m_mots, etapes in f["methodes"] + METHODES[fam]:
                fiche = [f"Méthode — {m_titre} ({d_nom}) :", etapes, f"Règles du domaine : {regles}.", f"À éviter : {pieges}."]
                if limite:
                    fiche.append(f"Limite : {limite}")
                fiche.append(f"Contrôle avant de répondre : {CONTROLES[fam]}.")
                out.append({
                    "id": f"{fam}-{d_id}-{m_id}", "famille": fam, "domaine": d_nom, "titre": f"{majuscule(d_nom)} : {m_titre}",
                    "mots_domaine": d_mots.split(";"), "mots_methode": m_mots.split(";"), "fiche": "\n".join(fiche),
                })
    return out


def verifier(cs: list[dict]) -> list[str]:
    e = []
    if len(cs) != TOTAL: e.append(f"{len(cs)} compétences au lieu de {TOTAL}")
    for champ in ("id", "titre", "fiche"):
        if len({c[champ] for c in cs}) != len(cs): e.append(f"{champ} en double")
    for c in cs:
        if not re.fullmatch(r"[a-z]+(-[a-z]+){2}", c["id"]): e.append(f"{c['id']} : identifiant invalide")
        if not 250 <= len(c["fiche"]) <= 1400: e.append(f"{c['id']} : fiche de {len(c['fiche'])} caractères")
        for mot in c["mots_domaine"] + c["mots_methode"]:
            if mot != plat(mot) or len(mot) < 2: e.append(f"{c['id']} : mot « {mot} » mal écrit")
        if re.search(r"\.\.|  |\bTODO\b|<|>", c["fiche"]): e.append(f"{c['id']} : fiche mal formée")
    return e


if __name__ == "__main__":
    cs = assembler()
    if err := verifier(cs):
        raise SystemExit("\n".join(sorted(set(err))[:20]))
    texte = json.dumps(cs, ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--verifier" in sys.argv:
        if not SORTIE.exists() or SORTIE.read_text(encoding="utf-8") != texte:
            raise SystemExit("competences.json n'est pas à jour : relancer python3 competences/generer.py")
    else:
        SORTIE.write_text(texte, encoding="utf-8")
    print(f"{len(cs)} compétences correctes, {len(texte.encode()) / 1e6:.2f} Mo")

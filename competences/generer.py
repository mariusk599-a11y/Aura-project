"""generer.py — contrôle les 16 813 compétences d'Aura (412 domaines croisés avec les méthodes de leur famille) et écrit le savoir
intégré au serveur : supabase/functions/_shared/competences_donnees.ts.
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
import donnees_complement as y  # noqa: E402
import donnees_expert as x  # noqa: E402
from donnees_mots import MOTS  # noqa: E402
from donnees_plus import CONTROLES, DOMAINES, METHODES  # noqa: E402

TOTAL = 16813

SORTIE = ICI.parent / "supabase/functions/_shared/competences_donnees.ts"


def plat(t: str) -> str:
    t = "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", t.replace("œ", "oe"))).strip()


def majuscule(t: str) -> str:
    return t[:1].upper() + t[1:]


def savoir() -> dict:
    """Le savoir compact : pour chaque famille, son contrôle final, ses domaines (d) et ses méthodes (m)."""
    connus = {f"{fam}-{d[0]}" for fam, f in FAMILLES.items() for d in [*f["domaines"], *DOMAINES[fam], *x.DOMAINES[fam], *y.DOMAINES.get(fam, [])]}
    if inconnus := set(MOTS) - connus:
        raise SystemExit(f"Vocabulaire pour des domaines inconnus : {sorted(inconnus)}")
    out = {}
    for fam, f in FAMILLES.items():
        d = [*f["domaines"], *DOMAINES[fam], *x.DOMAINES[fam], *y.DOMAINES.get(fam, [])]
        m = [*f["methodes"], *METHODES[fam], *x.METHODES[fam], *y.METHODES.get(fam, [])]
        out[fam] = {"nom": f["nom"], "controle": CONTROLES[fam],
                    "d": [[a, b, list(dict.fromkeys([*c.split(";"), *MOTS.get(f"{fam}-{a}", [])])), r, p, l] for a, b, c, r, p, l in d], "m": [[a, b, c.split(";"), e] for a, b, c, e in m]}
    return out


def assembler() -> list[dict]:
    out = []
    for fam, f in savoir().items():
        for d_id, d_nom, d_mots, regles, pieges, limite in f["d"]:
            for m_id, m_titre, m_mots, etapes in f["m"]:
                fiche = [f"Méthode — {m_titre} ({d_nom}) :", etapes, f"Règles du domaine : {regles}.", f"À éviter : {pieges}."]
                if limite:
                    fiche.append(f"Limite : {limite}")
                fiche.append(f"Contrôle avant de répondre : {f['controle']}.")
                out.append({"id": f"{fam}-{d_id}-{m_id}", "famille": fam, "domaine": d_nom, "titre": f"{majuscule(d_nom)} : {m_titre}",
                            "mots_domaine": d_mots, "mots_methode": m_mots, "fiche": "\n".join(fiche)})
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
        if re.search(r"\.\.|  |\bTODO\b|<|>| \.|,,|;;| ;\.|\b(?!faire faire)(\w{4,}) \1\b", c["fiche"]): e.append(f"{c['id']} : fiche mal formée")
    return e


if __name__ == "__main__":
    cs = assembler()
    if err := verifier(cs):
        raise SystemExit("\n".join(sorted(set(err))[:20]))
    brut = json.dumps(savoir(), ensure_ascii=False, separators=(",", ":"))
    texte = ("// Fichier fabriqué par competences/generer.py : ne pas modifier à la main.\n"
             "// Le savoir voyage avec le programme : les compétences sont prêtes dès le démarrage, même sans la base.\n"
             "import type { Savoir } from \"./competences.ts\";\n\n"
             f"export const SAVOIR: Savoir = JSON.parse({json.dumps(brut, ensure_ascii=False)});\n")
    if "--verifier" in sys.argv:
        if not SORTIE.exists() or SORTIE.read_text(encoding="utf-8") != texte:
            raise SystemExit("competences_donnees.ts n'est pas à jour : relancer python3 competences/generer.py")
    else:
        SORTIE.write_text(texte, encoding="utf-8")
    print(f"{len(cs)} compétences correctes, savoir intégré : {len(texte.encode()) / 1e3:.0f} Ko")

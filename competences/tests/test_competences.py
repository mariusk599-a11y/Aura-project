"""Contrôles des compétences : nombre, unicité, qualité des fiches, limites de sécurité, fichier à jour."""
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import generer as g  # noqa: E402

CS = g.assembler()


def test_toutes_les_competences_valides():
    assert g.verifier(CS) == []


def test_nombre_par_famille():
    assert Counter(c["famille"] for c in CS) == {"metiers": 3321, "etudes": 3200, "administration": 3612, "creation": 3320, "quotidien": 3360}


def test_domaines_sensibles_ont_une_limite():
    for d in ("soignant", "electricien", "maçon", "comptable", "droit", "études de santé", "divorce et séparation", "parentalité", "sport et remise en forme", "alimentation équilibrée", "chimie", "premiers secours", "grossesse au quotidien", "soins du bébé", "stress et émotions", "psychologie", "cybersécurité", "soudeur et ferronnier", "installateur solaire", "terrain et foncier", "violences et protection", "deuil", "convocation au tribunal", "préparateur en pharmacie", "cuisine et allergies", "fraude bancaire"):
        fiches = [c["fiche"] for c in CS if c["domaine"] in (d, "électricien" if d == "electricien" else d)]
        assert len(fiches) >= 40 and all("Limite :" in f for f in fiches), d


def test_deux_domaines_ne_partagent_pas_tous_leurs_mots():
    par = {}
    for c in CS:
        par[c["id"].rsplit("-", 1)[0]] = set(c["mots_domaine"])
    ds = list(par.items())
    for i, (a, x) in enumerate(ds):
        for b, y in ds[i + 1:]:
            assert len(x & y) <= 1, (a, b, x & y)


def test_verifier_detecte_les_fautes():
    faux = [dict(c) for c in CS]; faux[0]["fiche"] = "trop court"; faux[1]["id"] = faux[2]["id"]
    e = " ".join(g.verifier(faux))
    assert "caractères" in e and "double" in e


def test_fichier_a_jour():
    import subprocess
    r = subprocess.run([sys.executable, str(g.ICI / "generer.py"), "--verifier"], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr


def test_pas_de_promesse_ni_de_dose():
    """Aucune fiche ne promet un résultat certain et aucune ne donne une dose de médicament."""
    import re
    for c in CS:
        assert not re.search(r"\b\d+\s*(mg|ml|comprimés)\b|100 % (sûr|garanti)|toujours gagnant", c["fiche"], re.I), c["id"]


def test_chaque_fiche_finit_par_un_controle():
    assert all("Contrôle avant de répondre :" in c["fiche"] for c in CS)


def test_methodes_et_domaines_differents():
    """Deux méthodes d'une même famille n'ont ni les mêmes étapes, ni les mêmes mots."""
    for fam in {c["famille"] for c in CS}:
        m = {c["id"].rsplit("-", 1)[1]: (tuple(c["mots_methode"]), c["fiche"].split("\n")[1]) for c in CS if c["famille"] == fam}
        assert len(m) >= 40 and len({x[0] for x in m.values()}) == len(m) and len({x[1] for x in m.values()}) == len(m)

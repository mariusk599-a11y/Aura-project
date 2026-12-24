"""Contrôles des compétences : nombre, unicité, qualité des fiches, limites de sécurité, fichier à jour."""
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import generer as g  # noqa: E402

CS = g.assembler()


def test_mille_competences_valides():
    assert g.verifier(CS) == []


def test_deux_cents_par_famille():
    assert set(Counter(c["famille"] for c in CS).values()) == {200} and len({c["famille"] for c in CS}) == 5


def test_domaines_sensibles_ont_une_limite():
    for d in ("soignant", "electricien", "maçon", "comptable", "droit", "études de santé", "divorce et séparation", "parentalité", "sport et remise en forme", "alimentation équilibrée", "chimie"):
        fiches = [c["fiche"] for c in CS if c["domaine"] in (d, "électricien" if d == "electricien" else d)]
        assert len(fiches) == 10 and all("Limite :" in f for f in fiches), d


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
    import json
    assert json.loads(g.SORTIE.read_text(encoding="utf-8")) == CS

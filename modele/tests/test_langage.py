"""Langage courant : calculs justes, façon neutre de parler, aucune capacité niée dans une réponse apprise."""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import enrichir_donnees as en  # noqa: E402
import langage_courant as lc  # noqa: E402

LOT = lc.generer("S")


def test_varie_et_bien_forme():
    assert len(LOT) >= 200 and len({str(e["messages"]) for e in LOT}) == len(LOT)
    for e in LOT:
        assert [m["role"] for m in e["messages"]][1:] == ["user", "assistant"] * ((len(e["messages"]) - 1) // 2) and en.verifier(e) == [], e


def test_neutre_et_sans_fausse_negation():
    for e in LOT:
        r = e["messages"][-1]["content"]
        assert not re.search(r"\b(désolée?|prête?|ravie?|contente?|heureu(?:se|x))\b", r, re.I), r
    niees = [c for faits, r in lc.CAPACITES for c in [r] if not r.startswith("Oui")]
    assert not niees and all(r.startswith("Non") for _, r in lc.LIMITES)


def test_calculs_refaits():
    vus = 0
    for e in LOT:
        q, r = e["messages"][-2]["content"], re.sub(r"(?<=\d) (?=\d{3})", "", e["messages"][-1]["content"])
        for a, op, b, c in re.findall(r"(\d+) ([×÷]) (\d+) = (\d+)", r):
            vus += 1; assert (int(a) * int(b) if op == "×" else int(a) / int(b)) == int(c), r
        for p, n, c in re.findall(r"^(\d+) % de (\d+) font (\d+)", r):
            vus += 1; assert int(n) * int(p) / 100 == int(c) and n in q, r
    assert vus >= 40


def test_present_dans_les_donnees_du_prochain_modele():
    jeux, rapport = en.enrichir([], [], en.ICI.parent, n_comportement=60)
    assert rapport["types_entrainement"]["langage"] >= 30

"""Exercices ajoutés d'après les fautes du modèle en service : chaque réponse est recalculée autrement que par le générateur."""
import random
import re
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ICI))

import enrichir_donnees as en2  # noqa: E402
import exemples_comportement as co  # noqa: E402


def tirages(f, n=300):
    h = random.Random(5)
    return [f(h) for _ in range(n)]


def entiers(t):
    return [int(x) for x in re.findall(r"\d+", t)]


def test_logique_recalculee_par_essais():
    for q, r in tirages(co._rebours):
        perdus, reste = entiers(q)
        assert f"= {next(n for n in range(0, 200, 2) if n // 2 - perdus == reste)} jetons" in r
    for q, r in tirages(co._ensembles):
        total, a, b, deux = entiers(q)
        groupe = [(i < a, a - deux <= i < a - deux + b) for i in range(total)]   # chaque personne, une par une
        assert sum(x and y for x, y in groupe) == deux and entiers(r)[-1] == sum(not x and not y for x, y in groupe)
    for q, r in tirages(co._tiroir):
        c, k = entiers(q)
        n = 1
        while -(-n // c) < k: n += 1
        assert entiers(r)[-1] == n
    for q, r in tirages(co._somme_future):
        a, b, s = entiers(q)
        assert entiers(r)[-1] == next(n for n in range(100) if a + n + b + n == s)


def test_traductions_dans_la_langue_demandee():
    for q, r in tirages(co._traduire_date) + tirages(co._traduire_phrase):
        assert entiers(q) == entiers(r) and "«" not in r
        if "en français" in q: assert r.startswith("J'ai ")
        elif "anglais" in q: assert re.search(r"day |^I have|^We want", r)
        else: assert re.search(r" de |^Tengo|^Queremos", r)
    assert all(len(v) == 12 for v in co.MOIS_L.values()) and all(len(v) == 7 for v in co.JOURS_L.values())


def test_exercices_melanges_loin_de_l_examen():
    lot = co.generer("S")
    assert sum(1 for e in lot if re.match(r"Traduis|Comment dit-on|Mets cette phrase", e["messages"][-2]["content"])) >= 20
    ref = [en2.formes(q) for q in en2.questions_examen(ICI.parent)]
    assert ref and max(en2.jaccard(en2.formes(en2.question_de(e)), r) for e in lot for r in ref) < 0.5

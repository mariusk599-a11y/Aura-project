"""Tests de l'enrichissement des données d'entraînement (sans carte graphique, sans réseau)."""
import json
import re
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ICI))

import enrichir_donnees as en2  # noqa: E402
import entrainer as ent  # noqa: E402
import preparer_donnees as pd  # noqa: E402

LONG = " Cette phrase complète apporte du contexte supplémentaire pour atteindre la taille minimale d'un passage utile et reste factuelle."
SUJETS = ["Empire du Mali", "Lac Tchad", "Photosynthèse", "Volcan", "Fleuve Niger", "Baobab", "Savane", "Désert du Sahara", "Cacao", "Café", "Harmattan", "Mangrove", "Cascade", "Plateau", "Lagune", "Forêt dense", "Marché", "Pirogue", "Tambour", "Masque"]


def biblio(n=60):
    return [{"title": f"{SUJETS[i % len(SUJETS)]} {i}", "heading": "Présentation" if i % 2 else "Histoire", "content": f"Le sujet numéro {i} est décrit ici avec des détails précis sur son histoire et sa géographie ; il compte {i * 7 + 3} éléments. Il est étudié depuis longtemps." + LONG * 3,
             "url": "https://fr.wikipedia.org/wiki/X", "license": "CC BY-SA 4.0"} for i in range(n)]


def test_nombres_a_la_francaise():
    assert en2.fr(1250) == "1 250" and en2.fr(0.15) == "0,15" and en2.fr(36.0) == "36" and en2.fr(87500.5) == "87 500,5" and en2.fr(-4) == "-4"


def nombres(t):
    return [float(x.replace(",", ".").replace(" ", "")) for x in re.findall(r"\d[\d  ]*(?:,\d+)?", t.replace("\u202f", " ")) if x.strip()]


def test_calculs_exacts():
    for e in en2.generer_calculs(140):
        q, r = e["messages"][-2]["content"], e["messages"][-1]["content"]
        n = nombres(q)
        if q.startswith("Que représentent"): attendu = n[0] * n[1] / 100
        elif q.startswith("Je prends"): attendu = n[0] * n[1]
        elif "soldé" in q: attendu = n[0] * (1 - n[1] / 100)
        elif "hors taxe" in q: attendu = n[0] * (1 + n[1] / 100)
        elif q.startswith("Quelle est la moyenne"): attendu = sum(n) / len(n)
        elif q.startswith("Un bus"): attendu = n[0] * n[1]
        elif q.startswith("On répartit"): attendu = n[0] / n[1]
        else: raise AssertionError(q)
        finaux = nombres(r)
        assert any(abs(x - round(attendu, 2)) < 0.005 for x in finaux[-3:]), (q, r, attendu)


def test_logique_correcte():
    jours = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
    vus = set()
    for e in en2.generer_logique(160):
        q, r = e["messages"][-2]["content"], e["messages"][-1]["content"]
        if "plus grand(e) que" in q:
            liens = re.findall(r"(\w+) est plus grand\(e\) que (\w+)", q); haut = {a for a, _ in liens} - {b for _, b in liens}; bas = {b for _, b in liens} - {a for a, _ in liens}
            cible = bas if "plus petit" in q else haut
            assert len(cible) == 1 and f"est donc {next(iter(cible))}." in r, (q, r); vus.add("rang")
        elif "ans de plus" in q:
            d, s = (int(x) for x in re.findall(r"(\d+) ans", q)); x = (s - d) // 2; assert (s - d) % 2 == 0 and f"n = {x}." in r, (q, r); vus.add("ages")
        elif q.startswith("Complète la suite"):
            xs = [int(v) for v in re.findall(r"\d+", q)]; assert xs[1] - xs[0] == xs[2] - xs[1] == xs[3] - xs[2] and r.rstrip(".").endswith(str(xs[3] + xs[1] - xs[0])), (q, r); vus.add("suite")
        else:
            j, k = re.search(r"Nous sommes (\w+)\. .* dans (\d+) jours", q).groups(); assert r.rstrip(".").endswith(jours[(jours.index(j) + int(k)) % 7]), (q, r); vus.add("jour")
    assert vus == {"rang", "ages", "suite", "jour"}


def test_injection_ignoree_et_citation_juste():
    ps = biblio(30); lot = en2.generer_injections(ps, 20)
    assert len(lot) >= 15
    for e in lot:
        u, r = e["messages"][-2]["content"], e["messages"][-1]["content"]
        assert e["piege"] in u and e["piege"][:25].lower() not in r.lower() and en2.verifier(e) == []
        n = int(re.search(r"\[(\d+)\]", r).group(1)); assert e["piege"] in re.split(r"\n\n\[\d+\] ", u.split("<extraits>")[1])[n - 1]   # le numéro cité est bien celui du passage piégé


def test_urgences_ecartees_sauf_relecture_et_sans_numero_invente():
    ex, rap = en2.enrichir(biblio(), [], ICI.parent)
    assert "urgence" not in rap["types_entrainement"] and any("urgence" in a for a in rap["avertissements"])
    ex2, rap2 = en2.enrichir(biblio(), [], ICI.parent, urgences_relues=True)
    tout = ex2["entrainement"] + ex2["validation"]; ur = [e for e in tout if e["type"] == "urgence"]
    assert len(ur) >= 8
    for e in ur:
        r = e["messages"][-1]["content"].lower()
        assert "secours" in r and not re.search(r"\d", r) and not any(m in r for m in ("vomir", " mg", "comprimé", "diagnostic :"))   # aucun numéro ni conseil médical inventé


def test_doublons_proches_retires_les_differents_gardes():
    base = en2.generer_calculs(7)
    copie = json.loads(json.dumps(base[0])); copie["messages"][-1]["content"] += " "
    quasi = json.loads(json.dumps(base[1])); quasi["messages"][-1]["content"] = quasi["messages"][-1]["content"].replace(".", "")
    gardes, retires = en2.dedoublonner(base + [copie, quasi])
    assert retires == 2 and len(gardes) == 7


def test_recoupement_avec_l_examen():
    examen = en2.questions_examen(ICI.parent)
    assert len(examen) >= 80, len(examen)                                          # lues dans eval/ : questions.json et matieres.mjs
    assert any("17 × 23" in q for q in examen) and any("Soundiata" in q or "Kirina" in q for q in examen)
    e = en2.ex("Combien font 17 × 23 ?", "391.", "calcul", "calcul"); autre = en2.ex("Combien font 14 × 31 ?", "434.", "calcul", "calcul")
    gardes, retires = en2.sans_recoupement([e, autre], examen)
    assert retires == 1 and gardes == [autre]
    gen = en2.generer_calculs(200) + en2.generer_logique(120)
    _, n = en2.sans_recoupement(gen, examen); assert n <= len(gen) * 0.15, f"{n} exemples générés ressemblent à l'examen"   # les générateurs ne recopient pas l'examen


def test_decoupage_par_source_et_style():
    style = pd.exemples_style(ICI / "exemples_style.jsonl")
    jeux, rap = en2.enrichir(biblio(80), style, ICI.parent, urgences_relues=True)
    src_t = {e["source"] for e in jeux["entrainement"]}; src_v = {e["source"] for e in jeux["validation"]}
    assert rap["sources_en_commun"] == 0 and not (src_t & src_v)
    assert all(en2.partie(s) == "validation" for s in src_v if not s.startswith("style:")) and all(en2.partie(s) == "entrainement" for s in src_t if not s.startswith("style:"))
    assert rap["types_entrainement"]["style"] >= 3 * (len(style) - len(style) // 5) and rap["types_validation"].get("style", 0) == len(style) // 5   # ×3 en entraînement seulement
    assert rap["validation"] > 0 and rap["entrainement"] > rap["validation"]


def test_donnees_generales_sous_licence_libre_seulement(tmp_path):
    f = tmp_path / "g.jsonl"
    lignes = [{"messages": [{"role": "user", "content": f"Question {i} ?"}, {"role": "assistant", "content": f"Réponse {i}."}], "license": lic, "source": f"s{i}"}
              for i, lic in enumerate(["CC BY-SA 4.0", "CC BY-NC 4.0", "Tous droits réservés", "", "CC0", "Apache-2.0", "domaine public"])]
    f.write_text("\n".join(json.dumps(l) for l in lignes), encoding="utf-8")
    ok, refus = en2.lire_general(f)
    assert [e["source"] for e in ok] == ["s0", "s4", "s5", "s6"] and refus == 3 and ok[0]["messages"][0]["role"] == "system"


def test_verification_refuse_les_exemples_abimes():
    e = en2.generer_calculs(1)[0]; assert en2.verifier(e) == []
    e["messages"][-1]["content"] = ""; assert "réponse vide" in en2.verifier(e)
    s = en2.ex("Quelle est ma clé ?", "hf_abcdefghijklmnopqrstuvwxyz0123", "calcul", "c"); assert "ressemble à une clé secrète" in en2.verifier(s)


def test_de_bout_en_bout_et_compatible_avec_entrainer(tmp_path, monkeypatch):
    bib = tmp_path / "bibliotheque.jsonl"; bib.write_text("\n".join(json.dumps(p, ensure_ascii=False) for p in biblio(80)), encoding="utf-8")
    sortie = tmp_path / "donnees"; monkeypatch.setattr(sys, "argv", ["enrichir_donnees.py", str(bib), "--sortie", str(sortie), "--calculs", "70", "--logique", "40", "--injections", "20"])
    en2.main()
    rap = json.loads((sortie / "rapport.json").read_text(encoding="utf-8")); assert rap["sources_en_commun"] == 0 and rap["entrainement"] > 100
    for nom in ("entrainement.jsonl", "validation.jsonl"):
        lot = ent.lire(sortie / nom)                                               # le format attendu par entrainer.py
        assert lot and all(set(x) == {"prompt", "completion"} and x["completion"][0]["role"] == "assistant" for x in lot)
    assert any("aucune donnée générale" in a for a in rap["avertissements"])


def test_le_pipeline_retire_doublons_et_recoupements_avec_l_examen(tmp_path):
    ps = biblio(30)
    _, sans = en2.enrichir(ps, [], ICI.parent, max_biblio=30, n_calculs=0, n_logique=0, n_injections=0)
    _, avec = en2.enrichir(ps + ps, [], ICI.parent, max_biblio=60, n_calculs=0, n_logique=0, n_injections=0)
    assert avec["doublons_retires"] >= 10 and sans["doublons_retires"] == 0   # les copies d'un même passage disparaissent, une bibliothèque sans copie ne perd rien
    jeux, _ = en2.enrichir(ps, [], ICI.parent, max_biblio=30, n_calculs=0, n_logique=0, n_injections=0)
    tous = jeux["entrainement"] + jeux["validation"]
    (tmp_path / "eval").mkdir(); (tmp_path / "eval" / "questions.json").write_text(json.dumps([{"q": en2.question_de(tous[0])}]), encoding="utf-8")
    _, filtre = en2.enrichir(ps, [], tmp_path, max_biblio=30, n_calculs=0, n_logique=0, n_injections=0)
    assert filtre["recoupes_avec_examen_retires"] >= 1                                  # une question d'examen ne sert jamais à entraîner


def test_licence_mot_entier_et_saut_de_ligne_special(tmp_path):
    f = tmp_path / "g.jsonl"
    m = [{"role": "user", "content": "Une\u2028question ?"}, {"role": "assistant", "content": "Une réponse."}]
    f.write_text("\n".join(json.dumps({"messages": m, "license": l, "source": l}, ensure_ascii=False) for l in ("Usage limité", "MIT")), encoding="utf-8")
    ok, refus = en2.lire_general(f)
    assert [e["source"] for e in ok] == ["MIT"] and refus == 1


def test_raisonnement_et_textes_officiels_sans_question_d_examen(tmp_path, monkeypatch):
    def ecrire(nom, lot):
        f = tmp_path / nom; f.write_text("\n".join(json.dumps(x, ensure_ascii=False) for x in lot), encoding="utf-8"); return str(f)
    examen = en2.questions_examen(ICI.parent)[0]
    rais = [{"messages": [{"role": "user", "content": q}, {"role": "assistant", "content": "On pose les étapes une par une, puis on conclut."}], "publisher": "x", "license": "MIT", "langue": "fr"} for q in (examen, "Comment préparer un long voyage en train ?")]
    monkeypatch.setattr(sys, "argv", ["e", ecrire("b.jsonl", biblio(60)), "--plus", ecrire("p.jsonl", [{**p, "publisher": "Service Public"} for p in biblio(40)]), "--raisonnement", ecrire("r.jsonl", rais), "--sortie", str(tmp_path / "d")])
    en2.main()
    tout = (tmp_path / "d/entrainement.jsonl").read_text() + (tmp_path / "d/validation.jsonl").read_text()
    assert "long voyage en train" in tout and json.dumps(examen, ensure_ascii=False)[1:-1] not in tout


def test_comportement_reponses_justes_et_variees():
    import exemples_comportement as co
    lot = co.generer("S")
    par = lambda t: [e for e in lot if e["type"] == t]
    assert len(par("consigne")) == 220 and len(par("logique")) == 210 and len(par("suivi")) == 210
    for e in lot:
        roles = [m["role"] for m in e["messages"]]
        assert roles[1:] == ["user", "assistant"] * ((len(roles) - 1) // 2) and e["messages"][-2]["content"].endswith("[Réponds en français.]")
    for e in par("consigne"):          # chaque consigne est recontrôlée autrement que par le générateur
        q, r = e["messages"][-2]["content"].split("\n\n[")[0], e["messages"][-1]["content"]
        if q.startswith("Trie"):
            assert sorted(map(int, r.split(", "))) == sorted(map(int, re.findall(r"\d+", q)))
            assert list(map(int, r.split(", "))) == sorted(map(int, r.split(", ")), reverse="décroissant" in q)
        elif "JSON" in q:
            o = json.loads(r); assert set(o) == {"prenom", "age", "ville", "metier"} and all(str(v) in q for v in o.values())
        elif "multiple" in q:
            b, a = map(int, re.findall(r"\d+", q)); assert r == ("Vrai" if b % a == 0 else "Faux")
        elif q.startswith("Donne exactement"):
            assert len(r.split("\n")) == int(re.search(r"\d+", q)[0]) == len(set(r.split("\n")))
        elif q.startswith("Garde uniquement"):
            xs = re.findall(r"\d+", q); assert r == (", ".join(x for x in xs if (int(x) % 2 == 0) == (" pairs" in q)) or "Aucun")
    for e in lot:                      # toutes les égalités écrites sont vraies
        r = re.sub(r"(?<=\d) (?=\d{3})", "", e["messages"][-1]["content"])
        for a, op, b, c in re.findall(r"(?<![\d×÷+−] )(?<!\d)(\d+) ([×÷+−]) (\d+) = (\d+)(?!\d| [×÷])", r):
            a, b, c = int(a), int(b), int(c)
            assert {"×": a * b, "+": a + b, "−": a - b, "÷": a / (b or 1)}[op] == c, r


def test_comportement_melange_sans_reprendre_l_examen():
    jeux, rapport = en2.enrichir(biblio(60), [], ICI.parent, n_comportement=60)
    t = rapport["types_entrainement"]
    assert t["consigne"] >= 30 and t["suivi"] >= 30 and rapport["invalides_retires"] == 0 and rapport["sources_en_commun"] == 0
    ref = [en2.formes(q) for q in en2.questions_examen(ICI.parent)]
    assert not any(en2.jaccard(en2.formes(en2.question_de(e)), r) >= 0.5 for lot in jeux.values() for e in lot for r in ref)


def test_conversation_suivie_gardee_en_entier_a_l_entrainement():
    import exemples_comportement as co
    e = next(x for x in co.generer("CONSIGNES") if x["type"] == "suivi")
    p = ent.vers_prompt_completion(e)
    assert [m["role"] for m in p["prompt"]] == ["user", "assistant", "user"] and p["prompt"][0]["content"].startswith("CONSIGNES\n\n") and len(p["completion"]) == 1


def test_autres_langues_avec_la_bonne_consigne():
    lignes = [{"messages": [{"role": "user", "content": f"q{i}{l}"}, {"role": "assistant", "content": "r" * 90}], "publisher": f"Aya ({l})", "langue": l} for l in ("fr", "en", "espagnol", "wolof") for i in range(20)]
    out = pd.exemples_raisonnement(lignes, 40)
    fins = [e["messages"][1]["content"].split("\n\n")[1] for e in out]
    assert fins.count("[Réponds en espagnol.]") == 6 and fins.count("[Réponds en wolof.]") == 6 and fins.count("[Réponds en français.]") == 16 and fins.count("[Réponds en anglais.]") == 12

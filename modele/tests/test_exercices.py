"""Problèmes par milliers et traductions : l'énoncé est relu et résolu à part, sans passer par le générateur (sans réseau)."""
import bz2
import json
import re
import sys
from collections import Counter
from fractions import Fraction
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ICI))

import enrichir_donnees as en2  # noqa: E402
import entrainer as ent  # noqa: E402
import exercices as ex  # noqa: E402
import problemes as pb  # noqa: E402

LOT = pb.generer()
PROBLEMES = [e for e in LOT if e["source"].startswith("probleme:")]
ENIGMES = [e for e in LOT if e["source"].startswith("enigme:")]
PARTS = {"la moitié": 2, "le tiers": 3, "le quart": 4, "le cinquième": 5}


def coller(t):
    return re.sub(r"(?<=\d)[ \u202f\u00a0](?=\d{3}(?!\d))", "", t)


def qr(e):
    return coller(e["messages"][0]["content"].split("\n\n[")[0]), coller(e["messages"][1]["content"])


REGLES = [(r"en reçoit (\d+) par jour", None), (r"en reçoit (\d+)\.", lambda x, k: x + k), (r"en perd (\d+)\.", lambda x, k: x - k), (r"multiplie sa réserve par (\d+)", lambda x, k: x * k),
          (r"en (\d+) parts égales", lambda x, k: x / k), (r"augmente de (\d+) %", lambda x, k: x + x * k / 100), (r"baisse de (\d+) %", lambda x, k: x - x * k / 100),
          (r"donne (\d+) à chacune des (\d+)", lambda x, k, g: x - k * g), (r"achète (\d+) boîtes de (\d+)", lambda x, b, k: x + b * k), (r"chaque lot de (\d+) contre (\d+)", lambda x, a, b: x / a * b),
          (r"en égare (\d+), puis en retrouve la moitié", lambda x, k: x - k / 2), (r"voisin, qui en a (\d+) de plus", lambda x, k: 2 * x + k)]


def appliquer(phrase, x, cache=None):
    """Lit une phrase de l'énoncé et rend la nouvelle quantité ; `cache` remplace la quantité non dite."""
    if m := re.search(r"Pendant (\d+) jours, \w+ en reçoit (?:(\d+) par jour|le même nombre)", phrase):
        return x + int(m[1]) * (int(m[2]) if m[2] else cache)
    if "en reçoit quelques-uns" in phrase: return x + cache
    if "en perd quelques-uns" in phrase: return x - cache
    if m := re.search(r"en donne le même nombre à chacune des (\d+)", phrase): return x - cache * int(m[1])
    if m := re.search(r"donne (la moitié|le tiers|le quart|le cinquième) de ce", phrase): return x - x / PARTS[m[1]]
    for motif, f in REGLES[1:]:
        if m := re.search(motif, phrase): return f(x, *map(int, m.groups()))
    return None


def parcourir(phrases, x, cache=None):
    for p in phrases:
        y = appliquer(p, x, cache)
        if y is not None:
            assert y > 0 and Fraction(y).denominator == 1, (p, x, y)
            x = y
    return x


def test_des_milliers_de_structures_toutes_differentes():
    assert len(PROBLEMES) == 4000 and len(ENIGMES) == 800 and len(pb.structures()) > 100000
    # Vu de l'énoncé seul (nombres, objets et personnages retirés), il reste des milliers de formes.
    formes = {re.sub(r"\d+", "#", re.sub(r"^\S+ \S+|\b(elle|il|" + "|".join(pb.OBJETS) + r")\b", "", qr(e)[0], flags=re.I)) for e in PROBLEMES}
    assert len(formes) > 3500, len(formes)


def test_problemes_resolus_a_part_depuis_l_enonce():
    vus = Counter()
    for e in PROBLEMES:
        q, r = qr(e)
        phrases = re.findall(r"[^.?]+[.?]", q)
        fin, n = r.split("\n\n")[-1], [int(x) for x in re.findall(r"\d+", r.split("\n\n")[-1])]
        d = Fraction(int(re.search(r"\d+", q)[0]))
        if "certaine quantité" in q:
            assert parcourir(phrases[1:], Fraction(n[0])) == int(re.search(r"À la fin, \w+ en a (\d+)", q)[1]), (q, r); vus["depart"] += 1; continue
        if "À la fin," in q:
            assert parcourir(phrases[1:], d, n[0]) == int(re.search(r"À la fin, \w+ en a (\d+)", q)[1]), (q, r); vus["inconnue"] += 1; continue
        x = int(parcourir(phrases[1:], d))
        if "à la fin ?" in q and "valent" not in q: attendu = [x]; vus["fin"] += 1
        elif "manque-t-il" in q: attendu = [int(re.search(r"pour en avoir (\d+)", q)[1]) - x]; vus["manque"] += 1
        elif "caisses" in q:
            g = int(re.search(r"dans (\d+) caisses", q)[1]); attendu = [x // g] + ([x % g] if x % g else []); vus["partage"] += 1
        elif "plus ou moins" in q: attendu = [abs(x - d)]; assert ("de plus" in fin) == (x > d); vus["ecart"] += 1
        elif "valent" in q: attendu = [x * int(re.search(r"vaut (\d+) F", q)[1])]; vus["valeur"] += 1
        else: attendu = [-(-x // int(re.search(r"en contient (\d+)", q)[1]))]; vus["cartons"] += 1
        assert n == attendu, (q, r, attendu)
    assert sum(vus.values()) == 4000 and set(vus) == set(pb.QUESTIONS) and min(vus.values()) > 150, vus


def test_toutes_les_egalites_ecrites_sont_vraies():
    vues = 0
    for e in LOT:
        r = qr(e)[1]
        assert "{" not in r + qr(e)[0]
        for gauche, c in re.findall(r"((?<![\d/])\d+(?: [×÷+−] \d+)+) = (\d+)(?![\d/])", r):
            assert Fraction(eval(gauche.replace("×", "*").replace("÷", "/").replace("−", "-"))).limit_denominator(1000) == int(c), (gauche, c, r); vues += 1
    assert vues > 15000


def test_enigmes_verifiees_par_essais():
    vus = Counter()
    for e in ENIGMES:
        q, r = qr(e); n = [int(x) for x in re.findall(r"\d+", q)]; f = [int(x) for x in re.findall(r"\d+", r)]
        if "habitant dit toujours" in q:
            dit = {"tous les deux": lambda a, b: not a and not b, "Au moins": lambda a, b: not a or not b, "même sorte": lambda a, b: a == b}[next(k for k in ("Au moins", "même sorte", "tous les deux") if k in q)]
            mondes = [(a, b) for a in (0, 1) for b in (0, 1) if bool(a) == bool(dit(a, b))]
            assert mondes == ([(0, 1)] if "tous les deux" in q else [(1, 0)] if "Au moins" in q else [(0, 1), (1, 1)])
            y = re.search(r"« (?:Au moins l'un de nous deux, )?([\wï]+) (?:et moi|ou moi)", q)[1]
            assert (f"c'est donc {y} qui ment" in r) if "Au moins" in q else (f"{y} dit la vérité" in r or f"{y} dit toujours la vérité" in r), (q, r); vus["menteur"] += 1
        elif "robinet" in q:
            assert Fraction(f[-1], n[0]) + Fraction(f[-1], n[1]) == 1, (q, r); vus["robinets"] += 1
        elif "têtes" in q:
            assert [(p, n[0] - p) for p in range(n[0] + 1) if 2 * p + 4 * (n[0] - p) == n[1]] == [(f[-1], n[0] - f[-1])]; vus["pattes"] += 1
        elif "poignées" in q:
            assert f[-1] == sum(1 for i in range(n[0]) for j in range(i)); vus["poignees"] += 1
        elif "repasse toutes" in q:
            assert f[-1] == next(t for t in range(1, 10000) if t % n[0] == 0 and t % n[1] == 0); vus["bus"] += 1
        elif "horloge" in q:
            h, m = n[0], n[1] if len(n) > 1 else 0; a = abs(h % 12 * 30 + m / 2 - 6 * m); assert f[-1] == min(a, 360 - a), (q, r); vus["horloge"] += 1
        elif "bissextile" in q:
            import calendar
            assert ("oui" in r.lower().split() or "Oui," in r or "donc oui," in r) == calendar.isleap(n[0]) and ("n'est pas bissextile" in r) != calendar.isleap(n[0]), (q, r); vus["bissextile"] += 1
        elif "deux soient rouges" in q:
            t = [1] * n[0] + [0] * n[1]; paires = [(i, j) for i in range(len(t)) for j in range(len(t)) if i != j]
            assert Fraction(sum(t[i] and t[j] for i, j in paires), len(paires)) == Fraction(re.search(r"soit (\S+)\.$", r)[1]); vus["tirages"] += 1
        elif "Je regarde vers" in q:
            pts = ["nord", "est", "sud", "ouest"]; i = pts.index(re.search(r"vers (?:l'|le )(\w+)", q)[1])
            for t in re.findall(r"à (droite|gauche)", q): i = (i + (1 if t == "droite" else 3)) % 4
            assert r.endswith(f"{pts[i]}."), (q, r); vus["direction"] += 1
        elif "arrive en" in q:
            liens = [(a, b) if s == "avant" else (b, a) for a, s, b in re.findall(r"([\wï]+) arrive (avant|après) ([\wï]+)", q)]
            import itertools
            ordres = [o for o in itertools.permutations({x for l in liens for x in l}) if all(o.index(a) < o.index(b) for a, b in liens)]
            assert len(ordres) == 1 and f"{ordres[0][['premier', 'deuxième', 'troisième', 'dernier'].index(re.search(r'arrive en (premier|deuxième|troisième|dernier) [?]', q)[1])]} arrive en" in r, (q, r); vus["course"] += 1
        elif "sera-t-il le" in q:
            k = {"double": 2, "triple": 3, "quadruple": 4}[re.search(r"sera-t-il le (\w+)", q)[1]]; assert n[0] + f[-1] == k * (n[1] + f[-1]); vus["ages"] += 1
        elif "nombre suivant" in q:
            m, c = int(re.search(r"est (\d+) fois", r)[1]), int(re.search(r"plus (\d+)", r)[1]); assert all(a * m + c == b for a, b in zip([*n], [*n[1:], f[-1]])), (q, r); vus["suite"] += 1
        elif "Quelle note" in q:
            notes = [int(x) for x in re.search(r"sont ([\d, ]+)\.", q)[1].split(", ")]; assert sum(notes) + f[-1] == n[-1] * (len(notes) + 1); vus["note"] += 1
        elif "l'une vers l'autre" in q:
            km, v1, v2 = n; assert v1 * f[-1] + v2 * f[-1] == km; vus["rencontre"] += 1
        elif "la rattrape" in q:
            v1, avance, v2 = n; assert v2 * f[-1] == v1 * f[-1] + avance, (q, r); vus["rattrapage"] += 1
        elif "sachets identiques" in q:
            s = max(d for d in range(1, 1000) if n[0] % d == 0 and n[1] % d == 0); assert f[-1] == s and f"= {n[0] // s} biscuits" in r and f"= {n[1] // s} bonbons" in r; vus["paquets"] += 1
        elif "tenues" in q:
            assert f[-1] == sum(1 for _ in range(n[0]) for _ in range(n[1]) for _ in range(n[2])); vus["tenues"] += 1
        elif "On en tire une" in q:
            sac = "r" * n[0] + "v" * n[1] + "b" * n[2]; proba = Fraction(sac.count("r"), len(sac))
            assert {Fraction(x) for x in re.findall(r"\d+/\d+|(?<=soit )\d+", r)} == {proba}, (q, r); vus["tirage"] += 1
        elif "Combien de pages" in q:
            assert f[-1] == len(range(n[0], n[1] + 1)); vus["pages"] += 1
        elif "Quel nombre vient après" in q:
            assert n[1] - n[0] == n[3] - n[2] == n[5] - n[4] and n[2] - n[1] == n[4] - n[3] == f[-1] - n[5], (q, r); vus["alternee"] += 1
        elif "se partagent" in q:
            recu = [int(x) for x in re.findall(r"= (\d+) F(?= et|\.$)", r)]; assert sum(recu) == n[0] and recu[0] * n[2] == recu[1] * n[1], (q, r); vus["partage"] += 1
        elif "Un prix de" in q:
            reel = Fraction(n[0]) * (100 + n[1]) / 100 * (100 - n[2]) / 100; assert r.startswith("Non") and n[1] == n[2] and n[0] - f[-1] == reel; vus["prix"] += 1
        elif "clôture" in q:
            a, b = n; assert f"= {sum([a, b, a, b])} m." in r and f"= {sum(a for _ in range(b))} m²" in r; vus["surface"] += 1
        elif "Une recette" in q:
            assert Fraction(f[-1], n[2]) == Fraction(n[1], n[0]); vus["recette"] += 1
        elif "Je pense à deux nombres" in q:
            assert [(x, n[0] - x) for x in range(n[0] // 2 + 1) if n[0] - 2 * x == n[1]] == [(f[-3], f[-2])], (q, r); vus["deux nombres"] += 1
        elif "billets adultes" in q:
            t, total, g, p = n; assert [(x, t - x) for x in range(t + 1) if x * g + (t - x) * p == total] == [(int(re.search(r"= (\d+) billets adultes", r)[1]), int(re.search(r"= (\d+) billets enfants", r)[1]))]; vus["billets"] += 1
        elif "Que peut-on conclure sur les" in q or "Est-ce forcément" in q:
            # Trois objets, toutes les façons d'être A, B, C : la conclusion n'est sûre que si elle tient partout.
            import itertools
            mondes = [m for m in itertools.product(itertools.product((0, 1), repeat=3), repeat=3) if all(b or not a for a, b, _ in m)]
            if "conclure" in q:
                assert all(c for m in mondes if all(c or not b for _, b, c in m) for a, _, c in m if a) and not r.startswith("Non")
                x, y, z = re.search(r"les ([\wê]+) sont des ([\wéê]+)\. \w+ les [\wéê]+ sont ([^.]+)\.", q).groups()
                assert r.endswith(f"les {x} sont {z}."), (q, r)
            else:
                assert any(b and not a for m in mondes for a, b, _ in m) and r.startswith("Non")
            vus["syllogisme"] += 1
        else:
            raise AssertionError(f"énigme non vérifiée : {q}")
    assert sum(vus.values()) == len(ENIGMES) == 800 and len(vus) == len(pb.ENIGMES) == 27, vus


def test_loin_de_l_examen_et_accepte_par_l_enrichissement(tmp_path):
    f = tmp_path / "g.jsonl"; f.write_text("".join(json.dumps(e, ensure_ascii=False) + "\n" for e in LOT[::8]), encoding="utf-8")
    lot, refus = en2.lire_general(f)
    assert refus == 0 and len(lot) == len(LOT[::8]) and all(en2.verifier(e) == [] for e in lot)
    gardes, retires = en2.sans_recoupement(lot, en2.questions_examen(ICI.parent)); assert retires == 0


# ---------------------------------------------------------------------------------------------- traductions
def tsv(*lignes):
    return bz2.compress("".join("\t".join(l) + "\n" for l in lignes).encode())


def faux_reseau(url):
    if url.endswith("fra/fra_sentences.tsv.bz2"):
        return tsv(("1", "fra", "Le bus part à midi."), ("2", "fra", "Je voudrais prendre rendez-vous demain matin."), ("3", "fra", "Va te faire foutre, idiot !"), ("4", "fra", "Il pleut depuis ce matin."))
    if url.endswith("fra-spa_links.tsv.bz2"): return tsv(("1", "11"), ("2", "12"), ("3", "13"), ("4", "14"), ("9", "19"))
    if url.endswith("spa_sentences.tsv.bz2"): return tsv(("11", "spa", "El autobús sale a mediodía."), ("12", "spa", "Quisiera pedir cita mañana."), ("13", "spa", "Vete."), ("14", "spa", "Llueve desde esta mañana."))
    if url.endswith("smolsent/en_bm.jsonl"): return json.dumps({"src": "The water is cold today.", "trg": "Ji ka suma bi."}).encode()
    if url.endswith("gatitos/en_ban.jsonl"): return "\n".join(json.dumps(x) for x in ({"src": "water", "trgs": ["yeh"]}, {"src": "a", "trgs": ["x"]}, {"src": "radio", "trgs": ["radio"]})).encode()
    raise OSError("absent")


def test_traductions_humaines_propres_et_sans_l_examen():
    assert ex.norme("Je voudrais prendre rendez-vous demain matin.") in ex.interdits()
    lot = ex.tatoeba({"spa": "espagnol", "zzz": "inconnue"}, faux_reseau, exclus=ex.interdits())
    assert sorted(e["source"] for e in lot) == ["tatoeba:1", "tatoeba:4"]        # ni la phrase d'examen, ni la phrase grossière, ni la langue absente
    for e in lot:
        q, r = e["messages"][0]["content"], e["messages"][1]["content"]
        assert ("en français" in q.split("\n\n[")[0]) == r.startswith(("Le bus", "Il pleut")) and e["license"] == "CC BY 2.0"
    lot = ex.smol({"bm": ["bambara", "s"], "ban": ["balinais", "g"]}, faux_reseau)
    assert len(lot) == 2 and lot[1]["messages"][0]["content"].startswith("Comment dit-on « water » (en anglais) en balinais ?") and lot[1]["messages"][1]["content"] == "yeh"
    assert all(en2.LICENCES_LIBRES.search(e["license"].lower()) for e in lot)


def test_table_des_langues():
    t = json.loads((ICI / "langues.json").read_text(encoding="utf-8"))
    noms = set(t["tatoeba"].values()) | {v[0] for v in t["smol"].values()}
    assert len(noms) > 300 and set(ex.GRANDES) <= noms and {"bambara", "baoulé", "dioula", "wolof", "fon", "quechua", "maori", "tibétain", "inuktitut"} <= noms
    assert not noms & {"klingon", None, ""} and ex.quota("espagnol") > ex.quota("bambara") > ex.quota("breton") > ex.quota("balinais", False)
    assert ex.de("espagnol") == "de l'espagnol" and ex.de("haoussa") == "du haoussa" and ex.de("yoruba") == "du yoruba"


def test_jeton_reserve_a_hugging_face(monkeypatch):
    vus = []
    class R:
        def __enter__(self): return self
        def __exit__(self, *a): pass
        def read(self): return b"ok"
    monkeypatch.setattr(ex, "JETON", "secret"); monkeypatch.setattr(ex.urllib.request, "urlopen", lambda r, timeout: vus.append(r) or R())
    ex.telecharger("https://huggingface.co/x"); ex.telecharger("https://downloads.tatoeba.org/x")
    assert vus[0].unredirected_hdrs.get("Authorization") == "Bearer secret" and "Authorization" not in vus[0].headers and not vus[1].has_header("Authorization")


# ---------------------------------------------------------------------------------------------- arrêt avant la coupure de Kaggle
def test_arret_propre_avant_la_coupure():
    from types import SimpleNamespace as N
    t = [0.0]; g = ent.gardien_du_temps(object, 2, lambda: t[0]); c = N(should_evaluate=False, should_save=False, should_training_stop=False)
    t[0] = 7199; g.on_step_end(None, None, c); assert not c.should_training_stop
    t[0] = 7200; g.on_step_end(None, None, c); assert c.should_training_stop and c.should_save and c.should_evaluate
    assert ent.RANG <= 32

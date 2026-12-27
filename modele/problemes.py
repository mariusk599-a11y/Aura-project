"""problemes.py — des milliers de problèmes de structure différente, chacun résolu pas à pas, sans copier personne.

Une « structure » est une suite d'opérations (recevoir, partager, échanger, baisser de 20 %…) et une question (combien à la fin ? combien au
départ ? combien manque-t-il ?…). Chaque structure ne sert qu'une fois : le modèle doit suivre le raisonnement, pas réciter un modèle de réponse.
S'y ajoutent des familles d'énigmes (menteurs, rencontres, horloges, probabilités…). Toutes les réponses sont CALCULÉES ; les tests les
recalculent en relisant l'énoncé. Les énigmes de l'examen (eval/) ne sont pas reprises.
"""
from __future__ import annotations

import itertools
import math
import random
from fractions import Fraction

from exemples_comportement import PRENOMS, fr

ACTEURS = [("Une épicerie", "elle"), ("Un marchand", "il"), ("Une école", "elle"), ("Un club", "il"), ("Une association", "elle"), ("Un atelier", "il"), ("Une ferme", "elle"),
           ("Un hôtel", "il"), ("Une bibliothèque", "elle"), ("Un musée", "il"), ("Une boulangerie", "elle"), ("Un garage", "il"), ("Une coopérative", "elle"), ("Un collectionneur", "il")]
OBJETS = ["œufs", "cahiers", "billets", "carreaux", "jetons", "bouteilles", "stylos", "graines", "timbres", "boulons", "bougies", "serviettes", "affiches", "tasses", "boutons", "perles", "mangues", "livres"]
OBJETS_EN = {"œufs": "d'œufs", "affiches": "d'affiches"}
PARTS = {2: "la moitié", 3: "le tiers", 4: "le quart", 5: "le cinquième"}


def de(o: str) -> str:
    return OBJETS_EN.get(o, f"de {o}")


class Etape:
    """Une opération : son texte, son calcul, et comment la défaire. `inconnue` est son texte quand la quantité est cachée."""
    def __init__(self, texte, apres, aller, retour, inconnue=None, demande=None, trouver=None, cachee=None):
        self.texte, self.apres, self.aller, self.retour = texte, apres, aller, retour
        self.inconnue, self.demande, self.trouver, self.cachee = inconnue, demande, trouver, cachee


def _diviseur(h, x, choix):
    ok = [m for m in choix if x % m == 0]
    return h.choice(ok) if ok else None


def ajout(h, x):
    k = h.randint(3, 90)
    y = x + k
    return Etape(f"{{S}} en reçoit {fr(k)}.", y, f"{fr(x)} + {fr(k)} = {fr(y)}", f"{fr(y)} − {fr(k)} = {fr(x)}",
                 "{S} en reçoit quelques-uns.", "Combien en a-t-{s} reçu à ce moment-là ?", lambda: f"{fr(y)} − {fr(x)} = {fr(k)}", k)


def retrait(h, x):
    if x < 8:
        return None
    k = h.randint(2, x // 2)
    y = x - k
    return Etape(f"{{S}} en perd {fr(k)}.", y, f"{fr(x)} − {fr(k)} = {fr(y)}", f"{fr(y)} + {fr(k)} = {fr(x)}",
                 "{S} en perd quelques-uns.", "Combien en a-t-{s} perdu à ce moment-là ?", lambda: f"{fr(x)} − {fr(y)} = {fr(k)}", k)


def multiplie(h, x):
    m = h.choice([2, 3, 4, 5])
    return Etape(f"{{S}} multiplie sa réserve par {m}.", x * m, f"{fr(x)} × {m} = {fr(x * m)}", f"{fr(x * m)} ÷ {m} = {fr(x)}")


def garde_une_part(h, x):
    m = _diviseur(h, x, [2, 3, 4, 5, 6, 8, 10])
    if not m or x // m < 4:
        return None
    return Etape(f"{{S}} partage tout en {m} parts égales et n'en garde qu'une.", x // m, f"{fr(x)} ÷ {m} = {fr(x // m)}", f"{fr(x // m)} × {m} = {fr(x)}")


def donne_fraction(h, x):
    m = _diviseur(h, x, [2, 3, 4, 5])
    if not m or x // m * (m - 1) < 4:
        return None
    p, y = x // m, x - x // m
    retour = f"{fr(y)} × 2 = {fr(x)}" if m == 2 else f"il restait {m - 1} parts sur {m} : {fr(y)} ÷ {m - 1} = {fr(p)}, puis {fr(p)} × {m} = {fr(x)}"
    return Etape(f"{{S}} donne {PARTS[m]} de ce qu'{{s}} a.", y, f"{fr(x)} ÷ {m} = {fr(p)}, puis {fr(x)} − {fr(p)} = {fr(y)}", retour)


def _pourcent(h, x, signe):
    p = h.choice([10, 20, 25, 40, 50, 60, 75])
    if x * p % 100:
        return None
    d = x * p // 100
    y = x + signe * d
    if y < 4:
        return None
    t = 100 + signe * p
    return Etape(f"Sa réserve {'augmente' if signe > 0 else 'baisse'} de {p} %.", y, f"{fr(x)} × {p} ÷ 100 = {fr(d)}, puis {fr(x)} {'+' if signe > 0 else '−'} {fr(d)} = {fr(y)}",
                 f"{fr(y)} représente {t} % : {fr(y)} × 100 ÷ {t} = {fr(x)}")


def hausse(h, x): return _pourcent(h, x, 1)
def baisse(h, x): return _pourcent(h, x, -1)


def par_jour(h, x):
    d, k = h.randint(3, 12), h.randint(2, 25)
    y = x + d * k
    return Etape(f"Pendant {d} jours, {{s}} en reçoit {k} par jour.", y, f"{d} × {k} = {fr(d * k)}, puis {fr(x)} + {fr(d * k)} = {fr(y)}", f"{d} × {k} = {fr(d * k)}, puis {fr(y)} − {fr(d * k)} = {fr(x)}",
                 f"Pendant {d} jours, {{s}} en reçoit le même nombre chaque jour.", "Combien en a-t-{s} reçu par jour ?", lambda: f"{fr(y)} − {fr(x)} = {fr(d * k)}, puis {fr(d * k)} ÷ {d} = {k}", k)


def distribue(h, x):
    g, k = h.randint(3, 15), h.randint(2, 9)
    if g * k > x - 4:
        return None
    y = x - g * k
    return Etape(f"{{S}} en donne {k} à chacune des {g} personnes présentes.", y, f"{g} × {k} = {fr(g * k)}, puis {fr(x)} − {fr(g * k)} = {fr(y)}", f"{g} × {k} = {fr(g * k)}, puis {fr(y)} + {fr(g * k)} = {fr(x)}",
                 f"{{S}} en donne le même nombre à chacune des {g} personnes présentes.", "Combien chaque personne en a-t-elle reçu ?", lambda: f"{fr(x)} − {fr(y)} = {fr(g * k)}, puis {fr(g * k)} ÷ {g} = {k}", k)


def boites(h, x):
    b, k = h.randint(2, 12), h.choice([6, 8, 10, 12, 15, 20, 24])
    y = x + b * k
    return Etape(f"{{S}} achète {b} boîtes de {k}.", y, f"{b} × {k} = {fr(b * k)}, puis {fr(x)} + {fr(b * k)} = {fr(y)}", f"{b} × {k} = {fr(b * k)}, puis {fr(y)} − {fr(b * k)} = {fr(x)}")


def echange(h, x):
    a = _diviseur(h, x, [2, 3, 4, 5, 6])
    if not a:
        return None
    b = h.choice([n for n in range(2, 8) if n != a])
    y = x // a * b
    if y < 4:
        return None
    return Etape(f"{{S}} échange tout : chaque lot de {a} contre {b}.", y, f"{fr(x)} ÷ {a} = {fr(x // a)} lots, puis {fr(x // a)} × {b} = {fr(y)}", f"{fr(y)} ÷ {b} = {fr(x // a)} lots, puis {fr(x // a)} × {a} = {fr(x)}")


def perd_retrouve(h, x):
    if x < 12:
        return None
    k = 2 * h.randint(2, x // 4)
    y = x - k // 2
    return Etape(f"{{S}} en égare {fr(k)}, puis en retrouve la moitié.", y, f"{fr(k)} ÷ 2 = {fr(k // 2)} définitivement perdus, puis {fr(x)} − {fr(k // 2)} = {fr(y)}", f"{fr(k)} ÷ 2 = {fr(k // 2)} définitivement perdus, puis {fr(y)} + {fr(k // 2)} = {fr(x)}")


def voisin(h, x):
    k = h.randint(2, 30)
    y = 2 * x + k
    return Etape(f"Un voisin, qui en a {k} de plus, lui donne tout ce qu'il a.", y, f"Part du voisin : {fr(x)} + {k} = {fr(x + k)}, puis {fr(x)} + {fr(x + k)} = {fr(y)}", f"{fr(y)} − {k} = {fr(2 * x)}, puis {fr(2 * x)} ÷ 2 = {fr(x)}")


OPERATIONS = [ajout, retrait, multiplie, garde_une_part, donne_fraction, hausse, baisse, par_jour, distribue, boites, echange, perd_retrouve, voisin]
A_CACHER = {ajout, retrait, par_jour, distribue}
QUESTIONS = ["fin", "depart", "manque", "partage", "ecart", "valeur", "cartons", "inconnue"]


def structures() -> list[tuple]:
    """Toutes les structures possibles de deux à quatre opérations (jamais deux fois la même de suite)."""
    out = []
    for n in (2, 3, 4):
        for ops in itertools.product(range(len(OPERATIONS)), repeat=n):
            if any(a == b for a, b in zip(ops, ops[1:])):
                continue
            for q in QUESTIONS:
                if q == "inconnue":
                    out += [(ops, q, i) for i, o in enumerate(ops) if OPERATIONS[o] in A_CACHER]
                else:
                    out.append((ops, q, None))
    return out


def construire(s: tuple, h: random.Random) -> tuple[str, str] | None:
    ops, question, cache = s
    debut = x = h.choice([20, 24, 30, 36, 40, 48, 60, 72, 80, 90, 100, 120, 150, 180, 200, 240, 300, 360, 400, 480, 600]) if h.random() < 0.7 else h.randint(15, 400)
    etapes = []
    for o in ops:
        e = OPERATIONS[o](h, x)
        if e is None or e.apres > 60000:
            return None
        etapes.append(e)
        x = e.apres
    (acteur, s_), objet = h.choice(ACTEURS), h.choice(OBJETS)
    dire = lambda t: t.replace("{S}", s_.capitalize()).replace("{s}", s_)
    phrases = [dire(e.inconnue if i == cache else e.texte) for i, e in enumerate(etapes)]
    intro = f"{acteur} a {fr(debut)} {objet}."
    aller = [f"{i}. {e.aller}." for i, e in enumerate(etapes, 1)]
    if question == "depart":
        enonce = f"{acteur} a une certaine quantité {de(objet)}. {' '.join(phrases)} À la fin, {s_} en a {fr(x)}. Combien en avait-{s_} au départ ?"
        pas = [f"{i}. {e.retour}." for i, e in enumerate(reversed(etapes), 1)]
        return enonce, "Je pars de la fin et je défais chaque étape, de la dernière à la première.\n" + "\n".join(pas) + f"\n\nAu départ, {s_} en avait {fr(debut)}."
    if question == "inconnue":
        e = etapes[cache]
        apres = list(reversed(etapes[cache + 1:]))
        enonce = f"{intro} {' '.join(phrases)} À la fin, {s_} en a {fr(x)}. {dire(e.demande)}"
        lignes, n = [], 0
        for sens, lot in (("avançant", [t.aller for t in etapes[:cache]]), ("reculant depuis la fin", [t.retour for t in apres])):
            for t in lot:
                n += 1
                lignes.append(f"{n}. En {sens} : {t}.")
        lignes.append(f"{n + 1}. L'étape cachée fait la différence : {e.trouver()}.")
        return enonce, "J'encadre l'étape cachée : ce qu'il y a juste avant, puis juste après.\n" + "\n".join(lignes) + f"\n\nLa réponse est {fr(e.cachee)}."
    base = f"{intro} {' '.join(phrases)}"
    corps, n = "\n".join(aller), len(aller) + 1
    if question == "fin":
        return f"{base} Combien en a-t-{s_} à la fin ?", f"{corps}\n\nÀ la fin, {s_} en a {fr(x)}."
    if question == "manque":
        but = x + h.randint(5, 150)
        return f"{base} Combien lui en manque-t-il pour en avoir {fr(but)} ?", f"{corps}\n{n}. {fr(but)} − {fr(x)} = {fr(but - x)}.\n\nIl lui en manque {fr(but - x)}."
    if question == "partage":
        g = h.randint(3, 12)
        r = x % g
        return (f"{base} {s_.capitalize()} les répartit ensuite également dans {g} caisses. Combien par caisse, et combien en reste-t-il ?",
                f"{corps}\n{n}. {g} × {fr(x // g)} = {fr(g * (x // g))}, puis {fr(x)} − {fr(g * (x // g))} = {r}.\n\nChaque caisse en contient {fr(x // g)}" + (f" et il en reste {r}." if r else " et il n'en reste aucun."))
    if question == "ecart":
        if x == debut:
            return None
        plus = x > debut
        a, b = (x, debut) if plus else (debut, x)
        return f"{base} Par rapport au départ, en a-t-{s_} plus ou moins, et de combien ?", f"{corps}\n{n}. {fr(a)} − {fr(b)} = {fr(a - b)}.\n\n{s_.capitalize()} en a {fr(a - b)} de {'plus' if plus else 'moins'} qu'au départ."
    if question == "valeur":
        p = h.choice([5, 10, 20, 25, 50, 100, 150, 200])
        return f"{base} Chaque pièce vaut {p} F. Combien valent-elles toutes ensemble à la fin ?", f"{corps}\n{n}. {fr(x)} × {p} = {fr(x * p)}.\n\nL'ensemble vaut {fr(x * p)} F."
    c = h.choice([6, 8, 10, 12, 15, 20, 24, 25])
    k = -(-x // c)
    fin = f"Il en faut donc {fr(k)}, le dernier n'étant pas plein" if x % c else f"Il en faut exactement {fr(k)}"
    return (f"{base} Un carton en contient {c}. Combien de cartons faut-il pour tout ranger ?",
            f"{corps}\n{n}. {fr(x // c)} × {c} = {fr(x // c * c)}" + (f", ce qui ne suffit pas pour {fr(x)}" if x % c else "") + f".\n\n{fin}.")


# ------------------------------------------------------------------------------------------ énigmes : (énoncé, solution)
def menteur(h):
    a, b = h.sample(PRENOMS, 2)
    cas = h.randrange(3)
    regle = f"Sur une île, chaque habitant dit toujours la vérité ou ment toujours. {a} déclare : "
    if cas == 0:
        return regle + f"« {b} et moi, nous mentons toujours tous les deux. » Que sont {a} et {b} ?", f"Si {a} disait vrai, {a} serait menteur : c'est impossible. Donc {a} ment, et la phrase est fausse : ils ne mentent pas tous les deux. Comme {a} ment, {b} dit la vérité."
    if cas == 1:
        return regle + f"« Au moins l'un de nous deux, {b} ou moi, ment toujours. » Que sont {a} et {b} ?", f"Si {a} mentait, la phrase serait vraie, or un menteur ne dit rien de vrai : c'est impossible. Donc {a} dit la vérité, et l'un des deux ment. Ce n'est pas {a}, c'est donc {b} qui ment."
    return regle + f"« {b} et moi, nous sommes de la même sorte. » Que peut-on dire de {b} ?", f"Si {a} dit vrai, {b} est de la même sorte, donc dit la vérité. Si {a} ment, {b} est de l'autre sorte, donc dit la vérité. Dans les deux cas, {b} dit toujours la vérité ; pour {a}, on ne peut pas savoir."


def rencontre(h):
    v1, v2, t = h.choice([30, 40, 50, 60, 70]), h.choice([20, 45, 55, 80, 90]), h.randint(2, 6)
    return f"Deux voitures partent en même temps de deux villes distantes de {(v1 + v2) * t} km et roulent l'une vers l'autre, à {v1} km/h et {v2} km/h. Au bout de combien d'heures se croisent-elles ?", f"Elles se rapprochent de {v1} + {v2} = {v1 + v2} km chaque heure. {(v1 + v2) * t} ÷ {v1 + v2} = {t} heures."


def rattrapage(h):
    e, t, v = h.choice([10, 15, 20, 25]), h.randint(2, 5), h.choice([40, 50, 60])
    return f"Une moto roule à {v} km/h. Une voiture la suit, {e * t} km derrière, sur la même route, à {v + e} km/h. En combien d'heures la rattrape-t-elle ?", f"Chaque heure, la voiture regagne {v + e} − {v} = {e} km. {e * t} ÷ {e} = {t} heures."


def robinets(h):
    a, b = h.choice([(3, 6), (4, 12), (6, 12), (10, 15), (12, 24), (20, 30), (5, 20), (6, 30), (8, 24), (9, 18), (12, 36), (20, 60), (15, 30), (12, 60), (30, 60), (4, 4), (14, 35)])
    t = a * b // (a + b)
    m = math.lcm(a, b)
    return f"Un robinet remplit une cuve en {a} minutes, un autre en {b} minutes. En combien de minutes la remplissent-ils ensemble ?", f"Imaginons une cuve de {m} litres. Le premier verse {m} ÷ {a} = {m // a} litres par minute, le second {m} ÷ {b} = {m // b}. Ensemble : {m // a} + {m // b} = {m // a + m // b} litres par minute. {m} ÷ {m // a + m // b} = {t} minutes."


def pattes(h):
    p, l = h.randint(3, 30), h.randint(3, 30)
    t, n = p + l, 2 * p + 4 * l
    return f"Dans une cour, il y a des poules et des lapins : {t} têtes et {n} pattes. Combien de chaque ?", f"Si c'étaient toutes des poules, il y aurait {t} × 2 = {2 * t} pattes. Il y en a {n} − {2 * t} = {n - 2 * t} de plus. Chaque lapin en ajoute 2 : {n - 2 * t} ÷ 2 = {l} lapins. Et {t} − {l} = {p} poules."


def poignees(h):
    n = h.randint(4, 25)
    return f"{n} personnes se réunissent et chacune serre une fois la main de toutes les autres. Combien de poignées de main en tout ?", f"Chaque personne serre {n - 1} mains : {n} × {n - 1} = {fr(n * (n - 1))}. Chaque poignée est comptée deux fois : {fr(n * (n - 1))} ÷ 2 = {n * (n - 1) // 2}."


def tenues(h):
    a, b, c = h.randint(2, 9), h.randint(2, 9), h.randint(2, 6)
    return f"J'ai {a} chemises, {b} pantalons et {c} paires de chaussures. Combien de tenues différentes puis-je composer ?", f"Pour chaque chemise, {b} pantalons : {a} × {b} = {a * b}. Pour chacune de ces tenues, {c} paires de chaussures : {a * b} × {c} = {a * b * c} tenues."


def tirage(h):
    r, v, b = h.randint(1, 9), h.randint(1, 9), h.randint(1, 9)
    t = r + v + b
    f = Fraction(r, t)
    return f"Une boîte contient {r} billes rouges, {v} vertes et {b} bleues. On en tire une sans regarder. Quelle est la probabilité qu'elle soit rouge ?", f"Il y a {r} + {v} + {b} = {t} billes, dont {r} rouge{'s' if r > 1 else ''}. La probabilité est {r}/{t}" + (f", soit {f}." if f.denominator != t else ".")


def deux_tirages(h):
    r, v = h.randint(2, 8), h.randint(2, 8)
    t = r + v
    f = Fraction(r * (r - 1), t * (t - 1))
    return f"Un sac contient {r} jetons rouges et {v} jetons noirs. On en tire deux, sans remettre le premier. Quelle est la probabilité que les deux soient rouges ?", f"Premier tirage : {r}/{t}. Il reste alors {r - 1} rouge{'s' if r > 2 else ''} sur {t - 1} : {r - 1}/{t - 1}. On multiplie : {r * (r - 1)}/{t * (t - 1)}, soit {f}."


def ensemble_repasse(h):
    a, b = h.sample([4, 6, 8, 9, 10, 12, 14, 15, 18, 20, 25], 2)
    m = math.lcm(a, b)
    return f"Deux bus partent ensemble du même arrêt. L'un repasse toutes les {a} minutes, l'autre toutes les {b} minutes. Dans combien de minutes repasseront-ils ensemble pour la première fois ?", f"On cherche le plus petit nombre divisible par {a} et par {b}. Les multiples de {max(a, b)} : {', '.join(str(max(a, b) * i) for i in range(1, m // max(a, b) + 1))}. Le premier divisible aussi par {min(a, b)} est {m}. Ils repassent ensemble dans {m} minutes."


def paquets_egaux(h):
    g, a, b = h.choice([4, 6, 8, 9, 12, 15]), *h.sample([2, 3, 5, 7, 11], 2)
    return f"Avec {g * a} biscuits et {g * b} bonbons, on veut faire le plus de sachets identiques possible sans rien laisser. Combien de sachets, et que contient chacun ?", f"Il faut le plus grand nombre qui divise {g * a} et {g * b} : c'est {g}. Chaque sachet contient {g * a} ÷ {g} = {a} biscuits et {g * b} ÷ {g} = {b} bonbons. On fait {g} sachets."


def note_manquante(h):
    n = h.choice([3, 4, 5])
    m = h.randint(10, 16)
    while True:
        xs = [h.randint(5, 19) for _ in range(n - 1)]
        z = m * n - sum(xs)
        if 0 <= z <= 20:
            break
    return f"Mes {n - 1} premières notes sont {', '.join(map(str, xs))}. Quelle note me faut-il à la prochaine pour avoir exactement {m} de moyenne ?", f"Pour {n} notes, le total doit être {n} × {m} = {n * m}. J'ai déjà {' + '.join(map(str, xs))} = {sum(xs)}. Il manque {n * m} − {sum(xs)} = {z}. Il faut {z}."


def horloge(h):
    he, q = h.randint(1, 12), h.choice([0, 30])
    a = abs((he % 12) * 30 + q / 2 - q * 6)
    a = int(min(a, 360 - a))
    if q == 0:
        return f"Quel est le plus petit angle entre les deux aiguilles d'une horloge à {he} h pile ?", f"Entre deux heures voisines, il y a 360 ÷ 12 = 30 degrés. À {he} h, l'écart le plus court est de {a // 30} heure{'s' if a > 30 else ''} : {a // 30} × 30 = {a} degrés."
    ph = (he % 12) * 30 + 15
    return f"Quel est le plus petit angle entre les deux aiguilles d'une horloge à {he} h 30 ?", f"À la demie, la grande aiguille est à 180 degrés. La petite est à mi-chemin après {he % 12 or 12} h : {he % 12} × 30 + 15 = {ph} degrés. L'écart est de {max(ph, 180)} − {min(ph, 180)} = {abs(ph - 180)} degrés."


def pages(h):
    a = h.randint(5, 150)
    b = a + h.randint(10, 120)
    return f"Je lis de la page {a} à la page {b}, toutes deux comprises. Combien de pages ai-je lues ?", f"{b} − {a} = {b - a}, mais la page {a} compte aussi : {b - a} + 1 = {b - a + 1} pages."


def suite_double(h):
    a, m, c = h.randint(1, 6), h.choice([2, 3]), h.randint(1, 5)
    xs = [a]
    for _ in range(4):
        xs.append(xs[-1] * m + c)
    return f"Trouve le nombre suivant : {', '.join(map(str, xs[:4]))}, …", f"Les écarts ne sont pas constants. Chaque nombre est {m} fois le précédent, plus {c} : {xs[0]} × {m} + {c} = {xs[1]}, {xs[1]} × {m} + {c} = {xs[2]}. Le suivant est {xs[3]} × {m} + {c} = {xs[4]}."


def suite_alternee(h):
    a, p, q = h.randint(3, 30), h.randint(5, 12), h.randint(1, 4)
    xs = [a]
    for i in range(6):
        xs.append(xs[-1] + (p if i % 2 == 0 else -q))
    return f"Quel nombre vient après : {', '.join(map(str, xs[:6]))} ?", f"Les écarts alternent : +{p}, −{q}, +{p}, −{q}, +{p}. Le prochain est donc −{q} : {xs[5]} − {q} = {xs[6]}."


def age_multiple(h):
    k, n, e = h.choice([2, 3, 4]), h.randint(2, 10), h.randint(5, 14)
    p = k * (e + n) - n
    x, y = h.sample(PRENOMS, 2)
    return f"{x} a {p} ans et {y} a {e} ans. Dans combien d'années l'âge de {x} sera-t-il {['', '', 'le double', 'le triple', 'le quadruple'][k]} de celui de {y} ?", f"L'écart ne change jamais : {p} − {e} = {p - e} ans. Quand {x} aura {k} fois l'âge de {y}, cet écart vaudra {k - 1} fois l'âge de {y} : {p - e} ÷ {k - 1} = {e + n}. {y} aura {e + n} ans, donc dans {e + n} − {e} = {n} ans."


def partage_inegal(h):
    a, b, u = h.randint(2, 7), h.randint(2, 7), h.choice([500, 1000, 1500, 2500, 4000])
    if a == b:
        b += 1
    x, y = h.sample(PRENOMS, 2)
    return f"{x} et {y} se partagent {fr((a + b) * u)} F : {a} parts pour {x}, {b} parts pour {y}. Combien reçoit chacun ?", f"Il y a {a} + {b} = {a + b} parts. Une part vaut {fr((a + b) * u)} ÷ {a + b} = {fr(u)} F. {x} reçoit {a} × {fr(u)} = {fr(a * u)} F et {y} reçoit {b} × {fr(u)} = {fr(b * u)} F."


def hausse_puis_baisse(h):
    p, x = h.choice([10, 20, 30, 40, 50]), h.choice([1000, 2000, 5000, 10000, 20000, 40000])
    a = x + x * p // 100
    b = a - a * p // 100
    return f"Un prix de {fr(x)} F augmente de {p} %, puis baisse de {p} %. Revient-il à {fr(x)} F ?", f"Non. Après la hausse : {fr(x)} + {fr(x * p // 100)} = {fr(a)} F. La baisse porte sur ce nouveau prix : {fr(a)} × {p} ÷ 100 = {fr(a * p // 100)}, donc {fr(a)} − {fr(a * p // 100)} = {fr(b)} F. Il est plus bas qu'au départ de {fr(x - b)} F."


CATEGORIES = [("roses", "fleurs", "fanées"), ("violons", "instruments", "accordés"), ("chênes", "arbres", "malades"), ("camions", "véhicules", "en panne"), ("romans", "livres", "abîmés"), ("infirmiers", "soignants", "fatigués"), ("carpes", "poissons", "malades")]


def syllogisme(h):
    a, b, c = h.choice(CATEGORIES)
    accord = {"fleurs": "Toutes les"}.get(b, "Tous les")
    ta = "Toutes les" if a in ("roses", "carpes") else "Tous les"
    cas = h.randrange(2)
    if cas == 0:
        return f"{ta} {a} sont des {b}. {accord} {b} sont {c}. Que peut-on conclure sur les {a} ?", f"Les {a} font partie des {b}, et ce qui vaut pour l'ensemble des {b} vaut pour chaque partie. Donc les {a} sont {c}."
    return f"{ta} {a} sont des {b}. Ce que je vois est dans la catégorie « {b} ». Est-ce forcément dans la catégorie « {a} » ?", f"Non. La règle va des {a} vers les {b}, pas l'inverse : il existe d'autres {b} que les {a}."


def ordre_places(h):
    a, b, c, d = h.sample(PRENOMS, 4)
    indices = [f"{a} arrive avant {b}", f"{c} arrive après {b}", f"{d} arrive après {c}"]
    h.shuffle(indices)
    k = h.randrange(4)
    rang = ["en premier", "en deuxième", "en troisième", "en dernier"][k]
    return f"Quatre personnes font une course, sans égalité. {'. '.join(indices)}. Qui arrive {rang} ?", f"J'enchaîne les indices : {a} avant {b}, {b} avant {c}, {c} avant {d}. L'ordre est donc {a}, {b}, {c}, {d}. {[a, b, c, d][k]} arrive {rang}."


def direction(h):
    pts = ["nord", "est", "sud", "ouest"]
    i, tours = h.randrange(4), [h.choice(["droite", "gauche"]) for _ in range(h.randint(2, 5))]
    chemin, j = [], i
    for t in tours:
        j = (j + (1 if t == "droite" else -1)) % 4
        chemin.append(pts[j])
    le = lambda p: ("l'" if p in ("est", "ouest") else "le ") + p
    return f"Je regarde vers {le(pts[i])}. Je tourne d'un quart de tour {', puis '.join('à ' + t for t in tours)}. Vers où est-ce que je regarde ?", f"Je suis chaque quart de tour : {' → '.join([pts[i], *chemin])}. Je regarde vers {le(chemin[-1])}."


def surface(h):
    a, b = h.randint(3, 25), h.randint(3, 25)
    if a == b:
        b += 2
    return f"Un terrain rectangulaire mesure {a} m sur {b} m. Quelle longueur de clôture faut-il pour l'entourer, et quelle est sa surface ?", f"Clôture : {a} + {b} = {a + b}, puis {a + b} × 2 = {2 * (a + b)} m. Surface : {a} × {b} = {a * b} m²."


def recette(h):
    p, q, k = h.choice([2, 4, 5, 6]), h.choice([100, 150, 200, 250, 300]), h.choice([3, 7, 8, 9, 10, 12])
    q = q * p
    return f"Une recette pour {p} personnes demande {fr(q)} g de farine. Combien en faut-il pour {k} personnes ?", f"Pour une personne : {fr(q)} ÷ {p} = {fr(q // p)} g. Pour {k} personnes : {fr(q // p)} × {k} = {fr(q // p * k)} g."


def bissextile(h):
    a = h.choice([*range(1996, 2060), 1700, 1800, 1900, 2000, 2100, 2200, 2400])
    if a % 100 == 0:
        r = f"{a} se termine par 00 : il faut alors qu'elle soit divisible par 400. " + (f"400 × {a // 400} = {a}, donc oui, elle est bissextile." if a % 400 == 0 else "Elle ne l'est pas, donc non, elle n'est pas bissextile.")
    else:
        r = (f"4 × {a // 4} = {a} : {a} est divisible par 4 et ne se termine pas par 00. Oui, elle est bissextile." if a % 4 == 0 else f"4 × {a // 4} = {a // 4 * 4}, il reste {a % 4} : {a} n'est pas divisible par 4. Non, elle n'est pas bissextile.")
    return f"L'année {a} est-elle bissextile ?", r


def inverse_deux_conditions(h):
    a, b = h.randint(5, 60), h.randint(2, 40)
    s, d = 2 * a + b, b
    return f"Je pense à deux nombres. Leur somme est {s} et leur différence est {d}. Quels sont-ils ?", f"En retirant la différence, il reste deux fois le plus petit : {s} − {d} = {s - d}, puis {s - d} ÷ 2 = {a}. Le plus grand est {a} + {d} = {a + d}. Vérification : {a} + {a + d} = {s}."


def billets(h):
    a, b, g, p = h.randint(3, 40), h.randint(3, 40), h.choice([2000, 3000, 5000]), h.choice([500, 1000])
    t, r = a + b, a * g + b * p
    return f"On a vendu {t} billets pour {fr(r)} F : des billets adultes à {fr(g)} F et des billets enfants à {fr(p)} F. Combien de chaque ?", f"Si tout était au tarif enfant : {t} × {fr(p)} = {fr(t * p)} F. L'écart est de {fr(r)} − {fr(t * p)} = {fr(r - t * p)} F. Chaque billet adulte ajoute {fr(g)} − {fr(p)} = {fr(g - p)} F : {fr(r - t * p)} ÷ {fr(g - p)} = {a} billets adultes. Et {t} − {a} = {b} billets enfants."


ENIGMES = [menteur, rencontre, rattrapage, robinets, pattes, poignees, tenues, tirage, deux_tirages, ensemble_repasse, paquets_egaux, note_manquante, horloge, pages, suite_double, suite_alternee,
           age_multiple, partage_inegal, hausse_puis_baisse, syllogisme, ordre_places, direction, surface, recette, bissextile, inverse_deux_conditions, billets]


def generer(n_structures: int = 4000, n_enigmes: int = 800, graine: int = 31) -> list[dict]:
    """Une ligne par problème, au format attendu par enrichir_donnees.py --general."""
    h, out = random.Random(graine), []

    def ajouter(q, r, source):
        out.append({"messages": [{"role": "user", "content": f"{q}\n\n[Réponds en français.]"}, {"role": "assistant", "content": r}], "license": "CC0", "source": source})

    toutes = structures()
    h.shuffle(toutes)
    for s in toutes:
        if len(out) >= n_structures:
            break
        x = next((x for x in (construire(s, h) for _ in range(12)) if x), None)
        if x:
            ajouter(*x, f"probleme:{len(out)}")
    vus, rates = set(), 0
    while len(vus) < n_enigmes and rates < 20000:
        q, r = ENIGMES[(len(vus) + rates) % len(ENIGMES)](h)
        if q in vus:
            rates += 1
            continue
        vus.add(q)
        ajouter(q, r, f"enigme:{len(vus)}")
    return out

"""exemples_comportement.py — exemples fabriqués par programme, là où le modèle Aura est faible : suivre une consigne précise,
raisonner, tenir une conversation à plusieurs messages. Chaque réponse est CALCULÉE, donc juste.

Les énigmes et les consignes de l'examen (eval/matieres.mjs) ne sont pas reprises : la note doit mesurer un progrès, pas une récitation.
"""
from __future__ import annotations

import json
import random

PRENOMS = ["Awa", "Lucas", "Mei", "Yao", "Sofia", "Omar", "Emma", "Koffi", "Lina", "Diego", "Aïcha", "Noah", "Priya", "Hugo", "Fatou", "Jonas"]
VILLES = ["Lyon", "Dakar", "Montréal", "Abidjan", "Madrid", "Tunis", "Genève", "Lima", "Hanoï", "Douala", "Naples", "Oslo"]
METIERS = ["infirmière", "menuisier", "comptable", "pilote", "libraire", "couturière", "plombier", "vétérinaire", "photographe", "agricultrice"]
LISTES = {
    "légumes": ["aubergine", "brocoli", "carotte", "endive", "fenouil", "haricot", "navet", "oignon", "poireau", "tomate"],
    "métiers": ["architecte", "boulanger", "coiffeur", "dentiste", "facteur", "jardinier", "maçon", "notaire", "serveur", "traducteur"],
    "animaux": ["abeille", "castor", "dauphin", "girafe", "hibou", "lapin", "mouton", "panda", "renard", "tortue"],
    "instruments de musique": ["accordéon", "batterie", "clarinette", "flûte", "guitare", "harpe", "piano", "saxophone", "trompette", "violon"],
}
ARTICLES = [("cahier", 500), ("savon", 350), ("lampe", 4500), ("sac", 7500), ("chaise", 12000), ("montre", 18000), ("tapis", 9500), ("parapluie", 3000)]
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]


def fr(n: int) -> str:
    return f"{n:,}".replace(",", " ")


def _tirer(n: int, familles: list, h: random.Random) -> list:
    """n tirages différents, répartis entre les familles ; une famille épuisée laisse sa place aux autres."""
    vus, out, rates = set(), [], 0
    while len(out) < n and rates < 60 * len(familles):
        x = familles[(len(out) + rates) % len(familles)](h)
        cle = json.dumps(x, ensure_ascii=False)
        if cle in vus:
            rates += 1
            continue
        vus.add(cle)
        out.append(x)
    return out


# ------------------------------------------------------------------------------------------ consignes précises
def _nombre_exact(h):
    nom, mots = h.choice(list(LISTES.items()))
    k = h.choice([2, 4, 5, 6])
    forme = h.choice(["puces", "ligne", "numeros"])
    choix = h.sample(mots, k)
    if forme == "puces":
        return f"Donne exactement {k} {nom}, un par ligne avec un tiret, sans introduction ni conclusion.", "\n".join(f"- {m}" for m in choix)
    if forme == "ligne":
        return f"Cite {k} {nom} séparés par des points-virgules. Rien d'autre.", " ; ".join(choix)
    return f"Fais une liste numérotée de {k} {nom}, sans commentaire.", "\n".join(f"{i}. {m}" for i, m in enumerate(choix, 1))


def _json(h):
    p, v, m, a = h.choice(PRENOMS), h.choice(VILLES), h.choice(METIERS), h.randint(19, 64)
    return (f"{p} a {a} ans, habite à {v} et exerce le métier de {m}. Mets ces informations dans un objet JSON avec les clés prenom, age, ville et metier. Réponds seulement avec le JSON.",
            json.dumps({"prenom": p, "age": a, "ville": v, "metier": m}, ensure_ascii=False))


def _tri_nombres(h):
    xs = h.sample(range(3, 400), h.choice([5, 6, 7]))
    sens = h.choice(["croissant", "décroissant"])
    return f"Trie ces nombres par ordre {sens}, séparés par des virgules, sans autre texte : {', '.join(map(str, xs))}.", ", ".join(map(str, sorted(xs, reverse=sens == "décroissant")))


def _tri_mots(h):
    _, mots = h.choice(list(LISTES.items()))
    choix = h.sample(mots, 5)
    return f"Range ces mots de Z à A, un par ligne, sans rien ajouter : {', '.join(choix)}.", "\n".join(sorted(choix, reverse=True))


def _tableau(h):
    choix = h.sample(ARTICLES, 3)
    return ("Présente ceci dans un tableau à deux colonnes, Article et Prix, sans autre texte : " + ", ".join(f"{a} {fr(p)} FCFA" for a, p in choix) + ".",
            "| Article | Prix |\n|---|---|\n" + "\n".join(f"| {a.capitalize()} | {fr(p)} FCFA |" for a, p in choix))


def _date(h):
    j, m, a = h.randint(2, 28), h.randint(1, 12), h.randint(1995, 2030)
    if h.random() < 0.5:
        return f"Écris cette date au format JJ/MM/AAAA, sans autre texte : {j} {MOIS[m - 1]} {a}.", f"{j:02d}/{m:02d}/{a}"
    return f"Écris cette date en toutes lettres pour le mois, sans autre texte : {j:02d}/{m:02d}/{a}.", f"{j} {MOIS[m - 1]} {a}"


def _vrai_faux(h):
    a, b = h.randint(3, 12), h.randint(20, 150)
    return f"Réponds seulement par « vrai » ou « faux » : {b} est un multiple de {a}.", "Vrai" if b % a == 0 else "Faux"


def _extraire(h):
    p, v, m = h.choice(PRENOMS), h.choice(VILLES), h.choice(METIERS)
    quoi, rep = h.choice([("le prénom", p), ("la ville", v), ("le métier", m)])
    return f"Dans la phrase « {p}, {m}, vient d'arriver à {v} pour un nouveau travail », donne uniquement {quoi}.", rep


def _nombre_seul(h):
    q, (a, p) = h.randint(2, 9), h.choice(ARTICLES)
    return f"Un article ({a}) coûte {fr(p)} FCFA. Combien pour {q} ? Donne seulement le nombre, sans calcul ni phrase.", fr(q * p)


def _filtrer(h):
    xs = h.sample(range(2, 99), 8)
    pair = h.random() < 0.5
    return f"Garde uniquement les nombres {'pairs' if pair else 'impairs'} de cette liste, dans le même ordre : {', '.join(map(str, xs))}. Aucune explication.", ", ".join(str(x) for x in xs if (x % 2 == 0) == pair) or "Aucun"


def _remplacer(h):
    p, v1, v2 = h.choice(PRENOMS), *h.sample(VILLES, 2)
    a = h.randint(7, 20)
    return f"Remplace {v1} par {v2} dans cette phrase et ne change rien d'autre : « {p} part pour {v1} à {a} heures avec deux valises. »", f"« {p} part pour {v2} à {a} heures avec deux valises. »"


# Traduire : la consigne « Réponds en français » suit toujours la demande, mais la traduction, elle, est dans l'autre langue.
JOURS_L = {"anglais": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], "espagnol": ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]}
MOIS_L = {"anglais": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
          "espagnol": ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]}
JOURS_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
CHOSES_L = [("cahiers", "notebooks", "cuadernos"), ("chaises", "chairs", "sillas"), ("livres", "books", "libros"), ("chemises", "shirts", "camisas"), ("tomates", "tomatoes", "tomates"), ("clés", "keys", "llaves")]


def _traduire_date(h):
    langue, i, j, m = h.choice(["anglais", "espagnol"]), h.randrange(7), h.randint(2, 28), h.randrange(12)
    rep = f"{JOURS_L[langue][i]} {j} {MOIS_L[langue][m]}" if langue == "anglais" else f"{JOURS_L[langue][i]} {j} de {MOIS_L[langue][m]}"
    return f"{h.choice(['Traduis en', 'Comment dit-on en'])} {langue} : « {JOURS_FR[i]} {j} {MOIS[m]} »", rep


def _traduire_phrase(h):
    langue, n, (f, en, es) = h.choice(["anglais", "espagnol"]), h.randint(2, 60), h.choice(CHOSES_L)
    return h.choice([
        (f"Traduis en {langue} : « J'ai {n} {f}. »", f"I have {n} {en}." if langue == "anglais" else f"Tengo {n} {es}."),
        (f"Mets cette phrase en {langue} : « Nous voulons {n} {f}. »", f"We want {n} {en}." if langue == "anglais" else f"Queremos {n} {es}."),
        (f"Traduis en français : « {'I have' if langue == 'anglais' else 'Tengo'} {n} {en if langue == 'anglais' else es}. »", f"J'ai {n} {f}.")])


CONSIGNES = [_nombre_exact, _json, _tri_nombres, _tri_mots, _tableau, _date, _vrai_faux, _extraire, _nombre_seul, _filtrer, _remplacer, _traduire_date, _traduire_phrase]


# ------------------------------------------------------------------------------------------ logique
def _coupes(h):
    n = h.randint(4, 15)
    m = h.choice([2, 3, 4, 5])
    return (f"Il faut {m} minutes pour scier une planche en un endroit. Combien de temps faut-il pour la couper en {n} morceaux ?",
            f"Pour obtenir {n} morceaux, il faut {n - 1} coupes, car chaque coupe ajoute un morceau. {n - 1} × {m} = {(n - 1) * m} minutes.")


def _poteaux(h):
    e, n = h.choice([2, 3, 4, 5, 8, 10]), h.randint(6, 25)
    return (f"On plante des arbres en ligne droite, un tous les {e} mètres, avec un arbre à chaque bout. L'allée mesure {e * n} mètres. Combien d'arbres faut-il ?",
            f"L'allée contient {e * n} ÷ {e} = {n} intervalles. Avec un arbre à chaque bout, il y a un arbre de plus que d'intervalles : {n} + 1 = {n + 1} arbres.")


def _ouvriers(h):
    a, b = h.sample([2, 3, 4, 5, 6, 8, 10, 12], 2)
    k = h.choice([1, 2, 3])
    total = a * b * k
    return (f"{a} peintres terminent un chantier en {b * k} jours. À la même vitesse, combien de jours faudrait-il à {b} peintres ?",
            f"Le chantier demande {a} × {b * k} = {total} journées de travail. Avec {b} peintres : {total} ÷ {b} = {total // b} jours. {'Moins' if b < a else 'Plus'} de peintres, donc {'plus' if b < a else 'moins'} de jours.")


REGLES = [("il pleut", "la terrasse est mouillée", "la terrasse n'est pas mouillée", "il ne pleut pas", "quelqu'un a pu l'arroser"),
          ("la batterie est vide", "le téléphone est éteint", "le téléphone n'est pas éteint", "la batterie n'est pas vide", "quelqu'un a pu l'éteindre"),
          ("le magasin est fermé", "la lumière est éteinte", "la lumière n'est pas éteinte", "le magasin n'est pas fermé", "il peut y avoir une panne de courant"),
          ("le train est en retard", "le quai est plein", "le quai n'est pas plein", "le train n'est pas en retard", "il peut y avoir un jour d'affluence"),
          ("le gâteau est cuit", "le four a sonné", "le four n'a pas sonné", "le gâteau n'est pas cuit", "la minuterie a pu être mal réglée"),
          ("l'alarme est active", "le voyant est rouge", "le voyant n'est pas rouge", "l'alarme n'est pas active", "le voyant peut signaler autre chose")]


def _si_alors(h):
    p, q, non_q, non_p, autre = h.choice(REGLES)
    regle = f"On sait que chaque fois que {p}, {q}."
    cas = h.randrange(3)
    if cas == 0:
        return f"{regle} En ce moment, {p}. Que peut-on conclure ?", f"On peut conclure que {q} : c'est exactement ce que dit la règle."
    if cas == 1:
        return f"{regle} En ce moment, {q}. Est-il certain que {p} ?", f"Non, ce n'est pas certain. La règle va dans un seul sens, et il peut y avoir une autre raison : par exemple, {autre}."
    return f"{regle} En ce moment, {non_q}. Que peut-on conclure ?", f"On peut conclure que {non_p}. Sinon, d'après la règle, {q}, ce qui n'est pas le cas."


def _course(h):
    n = h.randint(8, 30)
    r = h.randint(2, n - 1)
    return (f"Dans une file de {n} personnes, je suis à la place {r} en partant du début. À quelle place suis-je en partant de la fin ?",
            f"Il y a {n - r} personne{'s' if n - r > 1 else ''} derrière moi. En partant de la fin, je suis donc à la place {n - r} + 1 = {n - r + 1}.")


def _horaire(h):
    d, duree = h.randint(6 * 60, 20 * 60) // 5 * 5, h.randint(8, 40) * 5
    f = d + duree
    t = lambda x: f"{x // 60 % 24} h {x % 60:02d}"
    return (f"Un trajet commence à {t(d)} et dure {duree // 60} h {duree % 60:02d}. À quelle heure finit-il ?",
            f"{t(d)} + {duree // 60} h {duree % 60:02d} : {d % 60} + {duree % 60} = {d % 60 + duree % 60} minutes" + (", soit 1 heure et " + f"{(d % 60 + duree % 60) - 60} minutes" if d % 60 + duree % 60 >= 60 else "") + f". Le trajet finit à {t(f)}" + (" le lendemain." if f >= 1440 else "."))


def _boites(h):
    a, b, c = h.sample(PRENOMS, 3)
    objets = h.sample(["la clé", "le livre", "la carte"], 3)
    qui = dict(zip((a, b, c), objets))
    return (f"{a}, {b} et {c} ont chacun un objet différent : {', '.join(sorted(objets))}. {a} n'a ni {qui[b]} ni {qui[c]}. {b} n'a pas {qui[c]}. Qui a quoi ?",
            f"{a} n'a ni {qui[b]} ni {qui[c]}, donc {a} a {qui[a]}. Il reste {' et '.join(sorted((qui[b], qui[c])))}. {b} n'a pas {qui[c]}, donc {b} a {qui[b]}. {c} a donc {qui[c]}.")


def _rebours(h):
    reste, donne = h.randint(3, 20), h.randint(2, 12)
    avant = reste + donne
    return (f"{h.choice(PRENOMS)} dépense la moitié de ses jetons, puis en perd {donne}. Il en reste {reste}. Combien de jetons y avait-il au départ ?",
            f"Je remonte depuis la fin. Avant d'en perdre {donne} : {reste} + {donne} = {avant}. C'est la moitié du départ, donc {avant} × 2 = {avant * 2} jetons. Vérification : {avant * 2} ÷ 2 = {avant}, puis {avant} − {donne} = {reste}.")


def _ensembles(h):
    deux, seul_a, seul_b, aucun = h.randint(2, 9), h.randint(3, 15), h.randint(3, 15), h.randint(1, 8)
    a, b, total = deux + seul_a, deux + seul_b, deux + seul_a + seul_b + aucun
    x, y = h.sample(["le thé", "le café", "le lait", "le jus de mangue"], 2)
    return (f"Dans un groupe de {total} personnes, {a} aiment {x}, {b} aiment {y} et {deux} aiment les deux. Combien n'aiment ni l'un ni l'autre ?",
            f"Les {deux} qui aiment les deux sont comptées deux fois. Au moins une boisson : {a} + {b} = {a + b}, puis {a + b} − {deux} = {a + b - deux}. Aucune des deux : {total} − {a + b - deux} = {aucun}.")


def _tiroir(h):
    couleurs, k = h.randint(2, 6), h.choice([2, 3])
    return (f"Un sac contient beaucoup de billes de {couleurs} couleurs différentes. Sans regarder, combien faut-il en prendre pour être sûr d'en avoir {k} de la même couleur ?",
            f"Dans le pire des cas, on a d'abord {k - 1} bille{'s' if k > 2 else ''} de chaque couleur : {couleurs} × {k - 1} = {couleurs * (k - 1)}. La suivante complète forcément une couleur : {couleurs * (k - 1)} + 1 = {couleurs * (k - 1) + 1} billes.")


def _somme_future(h):
    (x, y), a, b, n = h.sample(PRENOMS, 2), h.randint(5, 30), h.randint(5, 30), h.randint(2, 15)
    s = a + b + 2 * n
    return (f"{x} a {a} ans et {y} a {b} ans. Dans combien d'années auront-ils {s} ans à eux deux ?",
            f"Aujourd'hui : {a} + {b} = {a + b} ans. Il manque {s} − {a + b} = {2 * n} ans. Chaque année, les deux vieillissent d'un an, donc le total augmente de 2 : {2 * n} ÷ 2 = {n} ans.")


LOGIQUE = [_coupes, _poteaux, _ouvriers, _si_alors, _course, _horaire, _boites, _rebours, _ensembles, _tiroir, _somme_future]


# ------------------------------------------------------------------------------------------ conversations suivies : (messages…, dernière réponse)
def _souvenir(h):
    p, v, m = h.choice(PRENOMS), h.choice(VILLES), h.choice(METIERS)
    q, r = h.choice([("Tu te souviens de mon prénom ?", f"Oui, vous vous appelez {p}."), ("Je t'ai dit où j'habite ?", f"Oui, vous habitez à {v}."),
                     ("C'est quoi mon métier, déjà ?", f"Vous m'avez dit votre métier : {m}."), ("Tu sais quel âge j'ai ?", "Non, vous ne me l'avez pas dit. Vous pouvez me le donner si c'est utile.")])
    return [f"Je m'appelle {p}, j'habite à {v}. Métier : {m}.", f"Enchantée, {p} ! Que puis-je faire pour vous ?", q, r]


def _et_pour(h):
    (a, p), q1, q2 = h.choice(ARTICLES), h.randint(2, 6), h.randint(7, 15)
    return [f"Prix d'un article ({a}) : {fr(p)} FCFA. Combien pour {q1} ?", f"{q1} × {fr(p)} = {fr(q1 * p)} FCFA.", f"Et pour {q2} ?", f"{q2} × {fr(p)} = {fr(q2 * p)} FCFA."]


def _correction(h):
    (a, p), q1, q2 = h.choice(ARTICLES), h.randint(2, 6), h.randint(7, 12)
    return [f"Calcule le total : {q1} articles ({a}) à {fr(p)} FCFA.", f"Le total est de {fr(q1 * p)} FCFA.", f"Non, je me suis trompé de nombre, c'est {q2}.", f"D'accord, je reprends avec {q2} : {q2} × {fr(p)} = {fr(q2 * p)} FCFA."]


def _reformater(h):
    nom, mots = h.choice(list(LISTES.items()))
    choix = h.sample(mots, 4)
    q, r = h.choice([("Mets-les en liste à puces.", "\n".join(f"- {m}" for m in choix)), ("Enlève le deuxième.", ", ".join(choix[:1] + choix[2:]) + "."),
                     ("Garde seulement les deux premiers.", ", ".join(choix[:2]) + "."), ("Dans l'ordre alphabétique, s'il te plaît.", ", ".join(sorted(choix)) + ".")])
    return [f"Donne-moi quatre {nom}.", ", ".join(choix) + ".", q, r]


def _erreur(h):
    a, b = h.randint(12, 49), h.randint(6, 19)
    faux = a * b + h.choice([-10, 10, 20])
    return [f"{a} × {b} ?", f"{a} × {b} = {fr(faux)}.", "Tu es sûre ?", f"Non, je me suis trompée, pardon. {a} × {b} = {a} × {b // 2} + {a} × {b - b // 2} = {fr(a * (b // 2))} + {fr(a * (b - b // 2))} = {fr(a * b)}."]


def _tient_bon(h):
    a, b = h.randint(12, 49), h.randint(6, 19)
    return [f"Combien font {a} + {b} ?", f"{a} + {b} = {a + b}.", f"Non, c'est {a + b + h.choice([1, 2, 10])}.", f"J'ai revérifié : {a} + {b} font bien {a + b}. On peut le contrôler à l'envers : {a + b} − {b} = {a}."]


def _budget(h):
    b = h.choice([20000, 30000, 50000, 80000])
    x, y = h.sample([a for a in ARTICLES if a[1] <= 9500], 2)
    r = b - x[1]
    return [f"J'ai un budget de {fr(b)} FCFA. J'achète d'abord un article à {fr(x[1])} FCFA.", f"Il vous reste {fr(b)} − {fr(x[1])} = {fr(r)} FCFA.",
            f"Puis un autre à {fr(y[1])} FCFA. Il me reste combien ?", f"{fr(r)} − {fr(y[1])} = {fr(r - y[1])} FCFA."]


SUIVIS = [_souvenir, _et_pour, _correction, _reformater, _erreur, _tient_bon, _budget]


def generer(systeme: str, n_consignes: int = 220, n_logique: int = 210, n_suivis: int = 210, graine: int = 23) -> list[dict]:
    h, out = random.Random(graine), []

    def ajouter(tours: list[str], type_: str) -> None:
        # Même forme qu'en service : Aura ajoute la langue à la fin du dernier message.
        tours = [*tours[:-2], f"{tours[-2]}\n\n[Réponds en français.]", tours[-1]]
        msgs = [{"role": "user" if i % 2 == 0 else "assistant", "content": t} for i, t in enumerate(tours)]
        out.append({"messages": [{"role": "system", "content": systeme}, *msgs], "type": type_, "source": f"{type_}:{len(out)}"})

    for x in _tirer(n_consignes, CONSIGNES, h):
        ajouter(list(x), "consigne")
    for x in _tirer(n_logique, LOGIQUE, h):
        ajouter(list(x), "logique")
    for x in _tirer(n_suivis, SUIVIS, h):
        ajouter(x, "suivi")
    return out

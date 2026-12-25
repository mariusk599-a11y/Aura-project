"""preparer_donnees.py — fabrique les exemples d'entraînement du modèle Aura.

Entrée : bibliotheque.jsonl, exporté depuis la console d'administration d'Aura (une ligne par passage :
title, heading, content, url, license). Seuls des textes sous licence libre (CC BY-SA, domaine public,
réutilisation autorisée de l'Union européenne) y figurent.
Sortie : entrainement.jsonl et validation.jsonl, au format « messages » (une conversation par ligne).

Le modèle apprend trois choses :
  1. répondre à partir des extraits fournis et citer le bon numéro [n] ;
  2. dire honnêtement que les sources ne contiennent pas la réponse, sans inventer ;
  3. le style d'Aura (exemples écrits à la main dans exemples_style.jsonl) ;
  4. raisonner étape par étape (exemples écrits par des personnes, --raisonnement).

Les textes arrivés depuis le dernier entraînement passent en premier (--depuis 2026-12-25).

Lancer : python preparer_donnees.py bibliotheque.jsonl --sortie donnees/
"""
from __future__ import annotations

import argparse
import json
import random
import re
from pathlib import Path

ICI = Path(__file__).resolve().parent
SYSTEME = (ICI / "systeme_aura.txt").read_text(encoding="utf-8").strip()
CONSIGNE_CITATION = "(Si tu t'appuies sur ces sources, cite leur numéro entre crochets.)"
INTRODUCTIONS = {"", "introduction", "résumé", "presentation", "présentation", "généralités"}

QUESTIONS_SUJET = [
    "Qu'est-ce que {titre} ?",
    "Présente-moi {titre} en quelques phrases.",
    "Que sais-tu de {titre} ?",
    "Explique-moi simplement ce qu'est {titre}.",
]
QUESTIONS_PARTIE = [
    "Que sait-on de {titre}, côté {partie} ?",
    "Parle-moi de {titre} : {partie}.",
    "{titre} — que peux-tu me dire sur « {partie} » ?",
    "J'aimerais en savoir plus sur {titre}, en particulier « {partie} ».",
]
QUESTIONS_COMMUNIQUE = {
    "fr": ["Que dit {source} à propos de « {titre} » ?", "Résume-moi ce texte de {source} : « {titre} »."],
    "en": ["What does {source} say about \"{titre}\"?", "Can you sum up this text from {source}: \"{titre}\"?"],
}
QUESTIONS_FICHE = {
    "fr": ["Explique-moi simplement : {titre}.", "Que faut-il savoir sur ce sujet : {titre} ?", "J'ai besoin d'informations : {titre}."],
    "en": ["Can you explain this simply: {titre}?", "What should I know about {titre}?", "Tell me about {titre}."],
}
REFUS_EN = ["I could not find reliable information on this in my sources: they are about {autre}, not {titre}. I would rather not make something up. Would you like me to look at it another way?"]
REFUS = [
    "Je n'ai pas trouvé d'information fiable sur ce point dans mes sources : elles parlent de {autre}, pas de {titre}. Je préfère ne pas inventer. Voulez-vous que je cherche autrement ?",
    "Mes sources ne disent rien sur {titre} : elles portent sur {autre}. Plutôt que de deviner, je vous propose de reformuler la question ou de préciser ce qui vous intéresse.",
]


def nettoyer(texte: str) -> str:
    """Retire les balises qui pourraient sortir du cadre <sources>, les renvois [12] de Wikipédia et les espaces en trop."""
    texte = re.sub(r"</?\s*(sources?|extraits?|source|instructions?|system|systeme)\b[^>]*>", "", texte, flags=re.I)
    texte = re.sub(r"\[\d+\]|\[réf\. nécessaire\]", "", texte)
    return re.sub(r"\s+", " ", texte).strip()


def phrases(texte: str) -> list[str]:
    morceaux = re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ«\"(])", nettoyer(texte))
    return [m.strip() for m in morceaux if len(m.strip()) >= 25]


def resume_extractif(texte: str, max_car: int = 650) -> str:
    """Les premières phrases complètes du passage, sans dépasser max_car caractères."""
    out: list[str] = []
    for p in phrases(texte):
        if out and len(" ".join(out + [p])) > max_car:
            break
        out.append(p)
        if len(out) >= 4:
            break
    return " ".join(out)


def bloc_sources(passages: list[dict]) -> str:
    """Même forme que les extraits envoyés par Aura : liste numérotée, puis extraits, dans des balises."""
    liste = "\n".join(f'<source id="{i}">{nettoyer(p["title"])} — {p.get("publisher") or "bibliothèque d’Aura"}</source>' for i, p in enumerate(passages, 1))
    corps = "\n\n".join(f"[{i}] {nettoyer(p.get('heading') or p['title'])}\n{nettoyer(p['content'])[:1500]}" for i, p in enumerate(passages, 1))
    return f"<sources>\n{liste}\n<extraits>\n{corps}\n</extraits>\n</sources>"


def message_utilisateur(passages: list[dict], question: str, langue: str = "fr") -> str:
    return f"{bloc_sources(passages)}\n{CONSIGNE_CITATION}\n\n{question}\n\n[Réponds en {'anglais' if langue == 'en' else 'français'}.]"


def question_pour(p: dict, hasard: random.Random) -> str:
    if p.get("genre") == "communique":   # textes de la réserve d'apprentissage, dans leur langue
        return hasard.choice(QUESTIONS_COMMUNIQUE[p.get("langue", "fr")]).format(titre=nettoyer(p["title"]), source=p.get("publisher") or "cette source")
    if p.get("genre") == "fiche":        # grands fichiers officiels (collecter.py) ; beaucoup de titres sont déjà des questions
        titre, partie, langue = nettoyer(p["title"]), nettoyer(p.get("heading") or "").rstrip(" ?."), p.get("langue", "fr")
        question = titre if titre.endswith("?") else hasard.choice(QUESTIONS_FICHE[langue]).format(titre=titre)
        return f"{question} Je m'intéresse à ceci : {partie}." if partie else question
    titre, partie = nettoyer(p["title"]), nettoyer(p.get("heading") or "")
    if partie.lower() in INTRODUCTIONS or partie.lower() == titre.lower():
        return hasard.choice(QUESTIONS_SUJET).format(titre=titre)
    return hasard.choice(QUESTIONS_PARTIE).format(titre=titre, partie=partie)


def citer(resume: str, n: int) -> str:
    """Place la citation [n] après la première phrase et à la fin (comme Aura le fait)."""
    ps = phrases(resume)
    if len(ps) <= 1:
        return f"{resume} [{n}]"
    return f"{ps[0]} [{n}] " + " ".join(ps[1:]) + f" [{n}]"


def exemple_appuye(p: dict, intrus: dict, hasard: random.Random) -> dict | None:
    """Question sur p ; les sources contiennent p et un passage hors sujet, dans un ordre au hasard."""
    resume = resume_extractif(p["content"])
    if len(resume) < 80:
        return None
    passages = [p, intrus]
    hasard.shuffle(passages)
    n = passages.index(p) + 1
    return {"messages": [
        {"role": "system", "content": SYSTEME},
        {"role": "user", "content": message_utilisateur(passages, question_pour(p, hasard), p.get("langue", "fr"))},
        {"role": "assistant", "content": citer(resume, n)},
    ], "type": "appuye"}


def exemple_sans_reponse(p: dict, autre: dict, hasard: random.Random) -> dict:
    """Question sur p, mais seul un passage d'un autre sujet est fourni : Aura doit le dire, sans inventer ni citer."""
    return {"messages": [
        {"role": "system", "content": SYSTEME},
        {"role": "user", "content": message_utilisateur([autre], question_pour(p, hasard), p.get("langue", "fr"))},
        {"role": "assistant", "content": hasard.choice(REFUS_EN if p.get("langue") == "en" else REFUS).format(titre=nettoyer(p["title"]), autre=nettoyer(autre["title"]))},
    ], "type": "sans_reponse"}


def exemples_style(chemin: Path) -> list[dict]:
    out = []
    for ligne in chemin.read_text(encoding="utf-8").split("\n"):
        if ligne.strip():
            e = json.loads(ligne)
            out.append({"messages": [{"role": "system", "content": SYSTEME}, *e["messages"]], "type": "style"})
    return out


def lire_bibliotheque(chemin: Path) -> list[dict]:
    passages = []
    for ligne in chemin.read_text(encoding="utf-8").split("\n"):
        if not ligne.strip():
            continue
        p = json.loads(ligne)
        if p.get("title") and len(nettoyer(p.get("content", ""))) >= 200:
            passages.append(p)
    return passages


def construire(passages: list[dict], style: list[dict], graine: int = 2027, part_sans_reponse: float = 0.2, max_exemples: int = 3000, depuis: str = "") -> list[dict]:
    hasard = random.Random(graine)
    if len(passages) < 2:
        raise ValueError("Il faut au moins deux passages de bibliothèque.")
    choisis = passages[:]
    hasard.shuffle(choisis)
    if depuis:   # tri stable : les nouveautés d'abord (moitié au plus), le reste garde l'ordre au hasard pour ne rien désapprendre
        neufs = [p for p in choisis if str(p.get("ajoute_le", "")) >= depuis][: max_exemples // 2]
        pris = {id(p) for p in neufs}
        choisis = neufs + [p for p in choisis if id(p) not in pris]
    out: list[dict] = []
    for p in choisis[:max_exemples]:
        autre = hasard.choice([q for q in (hasard.choice(passages) for _ in range(5)) if q["title"] != p["title"]] or [passages[0] if passages[0]["title"] != p["title"] else passages[1]])
        if hasard.random() < part_sans_reponse:
            out.append(exemple_sans_reponse(p, autre, hasard))
        else:
            e = exemple_appuye(p, autre, hasard)
            if e:
                out.append(e)
    # Le style compte plus que sa petite taille ne le laisse croire : chaque exemple écrit à la main est répété trois fois.
    out += style * 3
    hasard.shuffle(out)
    return out


def equilibrer(plus: list[dict], place: int, graine: int = 2027) -> list[dict]:
    """Partage la place entre les organismes, pour qu'aucun gros fichier n'écrase les autres."""
    hasard = random.Random(graine)
    par_source: dict[str, list[dict]] = {}
    for p in plus:
        par_source.setdefault(p.get("publisher") or "", []).append(p)
    out: list[dict] = []
    restantes = sorted(par_source.values(), key=len)
    while restantes:
        lot = restantes.pop(0)
        part = (place - len(out)) // (len(restantes) + 1)
        out += hasard.sample(lot, min(len(lot), part))
    return out


def exemples_raisonnement(lignes: list[dict], place: int, graine: int = 2027) -> list[dict]:
    """Le français d'abord, l'anglais (calculs) pour trois dixièmes au plus, avec la consigne de langue qu'Aura ajoute toujours."""
    # « [0] » dans un bout de code passerait pour une citation de source : ces exemples sont écartés.
    bons = [x for x in lignes if not re.search(r"\[\d+\]", x["messages"][1]["content"])]
    anglais = equilibrer([x for x in bons if x.get("langue") == "en"], place * 3 // 10, graine)
    autres = equilibrer([x for x in bons if x.get("langue") not in ("fr", "en")], place * 3 // 10, graine)
    choisis = equilibrer([x for x in bons if x.get("langue") == "fr"], place - len(anglais) - len(autres), graine) + anglais + autres
    out = []
    for x in choisis:
        q, r = (m["content"] for m in x["messages"])
        out.append({"messages": [{"role": "system", "content": SYSTEME},
                                 {"role": "user", "content": f"{q}\n\n[Réponds en {({'en': 'anglais', 'fr': 'français'}.get(x.get('langue'), x.get('langue')))}.]"},
                                 {"role": "assistant", "content": r}], "type": "raisonnement"})
    return out


def verifier(exemple: dict) -> list[str]:
    """Contrôles de qualité : rôles dans l'ordre, citations qui existent, aucun refus ne cite de source."""
    erreurs = []
    roles = [m["role"] for m in exemple["messages"]]
    if roles[0] != "system" or roles[-1] != "assistant" or "user" not in roles:
        erreurs.append("rôles dans le désordre")
    reponse = exemple["messages"][-1]["content"]
    question = exemple["messages"][-2]["content"]
    nb = len(re.findall(r'<source id="\d+">', question))
    for n in re.findall(r"\[(\d+)\]", reponse):
        if not 1 <= int(n) <= nb:
            erreurs.append(f"citation [{n}] sans source")
    if exemple.get("type") == "sans_reponse" and re.search(r"\[\d+\]", reponse):
        erreurs.append("un refus ne doit citer aucune source")
    if exemple.get("type") == "appuye" and not re.search(r"\[\d+\]", reponse):
        erreurs.append("réponse appuyée sans citation")
    return erreurs


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("bibliotheque", type=Path)
    a.add_argument("--sortie", type=Path, default=ICI / "donnees")
    a.add_argument("--max", type=int, default=3000)
    a.add_argument("--depuis", default="", help="date du dernier entraînement (AAAA-MM-JJ) : les textes plus récents passent d'abord")
    a.add_argument("--plus", type=Path, action="append", default=[], help="autres textes (collecter.py) : la moitié des exemples au plus")
    a.add_argument("--raisonnement", type=Path, help="exemples de raisonnement (collecter.py) : un tiers des exemples au plus")
    args = a.parse_args()
    raisonne: list[dict] = []
    if args.raisonnement:
        raisonne = exemples_raisonnement([json.loads(x) for x in args.raisonnement.read_text(encoding="utf-8").split("\n") if x.strip()], args.max // 3)
        args.max -= len(raisonne)
    passages = lire_bibliotheque(args.bibliotheque)
    plus = equilibrer([p for f in args.plus for p in lire_bibliotheque(f)], args.max // 2)
    if plus:                                     # le reste de la place revient à la bibliothèque d'Aura et à sa réserve
        random.Random(2027).shuffle(passages)
        passages.sort(key=lambda p: not (args.depuis and str(p.get("ajoute_le", "")) >= args.depuis))
        passages = passages[: args.max - len(plus)] + plus
    exemples = construire(passages, exemples_style(ICI / "exemples_style.jsonl"), max_exemples=args.max, depuis=args.depuis) + raisonne
    random.Random(2027).shuffle(exemples)
    mauvais = [(i, e) for i, e in enumerate(exemples) if verifier(e)]
    if mauvais:
        raise SystemExit(f"{len(mauvais)} exemple(s) invalide(s), par exemple n°{mauvais[0][0]} : {verifier(mauvais[0][1])}")
    coupe = max(1, len(exemples) // 20)          # 5 % gardés pour vérifier que le modèle généralise
    args.sortie.mkdir(parents=True, exist_ok=True)
    for nom, lot in (("validation.jsonl", exemples[:coupe]), ("entrainement.jsonl", exemples[coupe:])):
        with open(args.sortie / nom, "w", encoding="utf-8") as f:
            for e in lot:
                f.write(json.dumps({"messages": e["messages"]}, ensure_ascii=False) + "\n")
    print(f"{len(exemples) - coupe} exemples d'entraînement, {coupe} de validation → {args.sortie}")


if __name__ == "__main__":
    main()

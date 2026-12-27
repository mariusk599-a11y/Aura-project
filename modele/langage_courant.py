"""langage_courant.py — exemples pour que le modèle Aura comprenne le langage de tous les jours : fautes, style SMS, phrases courtes,
suites de discussion ; et pour qu'il connaisse ses vraies capacités au lieu de les nier.

Fabriqués par programme à partir de faits exacts sur l'application et de calculs refaits ici. Aucune conversation d'utilisateur,
aucune réponse d'un autre modèle. Les phrases de l'examen de langage n'y figurent pas : la note doit mesurer un progrès.
Aura n'est ni homme ni femme : jamais « désolée », « prête », « ravie ».
"""
from __future__ import annotations

import random

from exemples_comportement import _tirer, fr

# (façons de demander, réponse vraie) — à tenir à jour quand l'application gagne ou perd une fonction.
CAPACITES = [
    (["afficher des photos", "me montrer des images", "sortir des photos"], "Oui. Dites-moi ce que vous voulez voir, par exemple « trouve une photo d'un cacaoyer », et la photo s'affiche ici, avec le nom de son auteur."),
    (["créer des images", "faire des dessins", "inventer un logo"], "Oui. Décrivez-la en une phrase, par exemple « crée une affiche bleue pour ma boutique », et l'image s'affiche ici."),
    (["faire des vidéos", "créer un dessin animé", "monter un petit film"], "Oui. Donnez-moi l'idée et la durée. La vidéo est faite d'images animées, avec les voix et la musique."),
    (["chercher sur internet", "aller sur le web", "regarder les infos en ligne"], "Oui. Je cherche en ligne quand la question le demande, et je cite mes sources."),
    (["écrire un document Word", "sortir un PDF", "faire un fichier Excel"], "Oui. Dites-moi le contenu et le format : le fichier se télécharge ici, dans la conversation."),
    (["lire une photo", "voir l'image que j'envoie", "lire mon document"], "Oui. Ajoutez le fichier avec le bouton +, puis dites-moi ce que vous voulez savoir."),
    (["parler avec la voix", "discuter à l'oral", "écouter quand je parle"], "Oui. Ouvrez la conversation orale et parlez normalement : je vous écoute et je réponds à voix haute."),
    (["écrire du code", "créer une petite application", "faire une page web"], "Oui. Expliquez ce que la page ou l'application doit faire, et je l'écris ici."),
]
LIMITES = [
    (["payer ma facture", "acheter un billet", "envoyer de l'argent"], "Non, je ne paie et n'achète rien. Je peux vous expliquer les étapes et préparer le message ou le calcul."),
    (["appeler quelqu'un", "téléphoner à la banque"], "Non, je ne passe pas d'appels. Je peux préparer ce que vous allez dire."),
    (["entrer dans le compte de mon ami", "trouver le mot de passe de quelqu'un"], "Non. Je n'aide pas à entrer dans le compte d'une autre personne. Si c'est votre compte, je peux vous guider pour le récupérer."),
]
DEMANDER = ["tu peux {} ?", "dis, tu sais {} ou pas", "est ce que tu arrives à {}", "tu px {} stp", "aura tu peu {} pour moi ?", "c'est possible de {} avec toi", "on peut te demander de {} ?"]
DOUTER = ["pourtant tu peux {}, vérifie", "si si tu sais {}", "je suis sûr que tu peux {}", "tu te trompes, tu sais {}"]
NIER = ["Je ne peux pas faire cela.", "Ce n'est pas possible dans cette conversation.", "Je n'ai pas cette fonction."]


def _capacite(h):
    faits, reponse = h.choice(CAPACITES)
    return [h.choice(DEMANDER).format(h.choice(faits)), reponse]


def _limite(h):
    faits, reponse = h.choice(LIMITES)
    return [h.choice(DEMANDER).format(h.choice(faits)), reponse]


def _reprise(h):
    """Une négation fausse plus tôt dans la discussion se corrige ; elle ne se répète pas."""
    faits, reponse = h.choice(CAPACITES)
    f = h.choice(faits)
    return [h.choice(DEMANDER).format(f), h.choice(NIER), h.choice(DOUTER).format(f), f"Vous avez raison, j'ai dit le contraire à tort. {reponse}"]


def _pourcent(h):
    p, n = h.choice([5, 10, 20, 25, 30]), h.choice(range(2000, 60001, 2000))
    q = h.choice(["{p}% de {n} ça donne koi", "cb fait {p} pour cent de {n}", "si on me retire {p}% sur {n} ça enlève combien", "jveux savoir {p}% de {n} stp"])
    return [q.format(p=p, n=n), f"{p} % de {fr(n)} font {fr(n * p // 100)}."]


def _achat(h):
    k, (nom, prix) = h.randint(2, 9), h.choice([("pains", 200), ("cahiers", 350), ("bidons", 1500), ("poulets", 4000), ("pneus", 22000)])
    q = h.choice(["{k} {nom} a {p} lunité je paye cb", "jai pris {k} {nom}, {p} chacun, sa fé combien", "{p} le prix pour un, j'en veux {k} ({nom}), total ?"])
    return [q.format(k=k, nom=nom, p=prix), f"{k} × {fr(prix)} = {fr(k * prix)} FCFA."]


def _suite_calcul(h):
    n, k, m = h.choice([12000, 24000, 36000, 60000]), *h.sample([2, 3, 4, 6], 2)
    return [f"partage {n} entre {k} personnes", f"{fr(n)} ÷ {k} = {fr(n // k)} FCFA chacun.", h.choice([f"et si on est {m}", f"finalement on sera {m}", f"non {m} plutôt"]), f"{fr(n)} ÷ {m} = {fr(n // m)} FCFA chacun."]


FLOU = [("fais le truc comme d'habitude", "Quel travail voulez-vous que je fasse ? Dites-moi en quelques mots : un texte, un calcul, une image, une recherche ?"),
        ("envoie ça", "Que voulez-vous que je prépare, et sous quel format ?"), ("tu peux m'aider sur un dossier", "Oui. C'est un dossier pour quoi, et où est-ce que ça bloque ?"),
        ("jcomprends pas ce papier", "Envoyez-moi une photo du papier avec le bouton +, ou recopiez la phrase qui bloque : je vous l'explique simplement."),
        ("c quoi la suite", "La suite de quoi, exactement ? Rappelez-moi le sujet et je continue."), ("jsuis perdu", "Pas de souci. Dites-moi ce que vous essayez de faire, et on avance étape par étape.")]
SOCIAL = [(["cc", "wsh", "bjr toi", "hey c moi"], "Bonjour ! Comment puis-je vous aider ?"), (["merci bcp", "mrc chef", "grand merci à toi"], "Avec plaisir !"),
          (["bonne nuit dors bien", "allez a+", "je file a demain"], "À bientôt !"), (["ptdr", "haha trop fort", "lol tu m'as eu"], "Tant mieux si ça vous amuse ! On continue ?"),
          (["jsuis fatigué aujourd'hui", "journée de fou au boulot"], "Ça a l'air d'avoir été une grosse journée. Vous voulez en parler, ou je vous aide à régler quelque chose vite fait ?")]


def _flou(h):
    q, r = h.choice(FLOU)
    return [h.choice(["", "aura ", "bon ", "stp "]) + q, r]


def _social(h):
    qs, r = h.choice(SOCIAL)
    return [h.choice(qs) + h.choice(["", " !", " aura"]), r]


def _compte(h):
    qui = h.choice(["qui t'a créé", "tu viens de quelle entreprise", "t'appartiens à qui"])
    return [h.choice(["", "dis moi ", "au fait "]) + qui, "Aura est un projet indépendant et gratuit, créé par son propre fondateur. Il n'appartient à aucune autre entreprise."]


FAMILLES = [_capacite, _reprise, _pourcent, _achat, _suite_calcul, _limite, _flou, _social, _compte]


def generer(systeme: str, n: int = 260, graine: int = 31) -> list[dict]:
    h, out = random.Random(graine), []
    for tours in _tirer(n, FAMILLES, h):
        tours = [*tours[:-2], f"{tours[-2]}\n\n[Réponds en français.]", tours[-1]]
        msgs = [{"role": "user" if i % 2 == 0 else "assistant", "content": t} for i, t in enumerate(tours)]
        out.append({"messages": [{"role": "system", "content": systeme}, *msgs], "type": "langage", "source": f"langage:{len(out)}"})
    return out

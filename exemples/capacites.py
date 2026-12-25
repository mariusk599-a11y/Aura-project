"""Exemples exécutables des capacités décrites dans docs/ARCHITECTURE_CAPACITES.md.

Python seul, sans bibliothèque à installer ni clé. Ils montrent le principe ; le service en ligne d'Aura est en TypeScript.
Essai : python3 exemples/capacites.py
"""
from __future__ import annotations

import json
import re
import sqlite3
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Callable


# 1. Mémoire : rien sans accord, tout s'efface.
class Memoire:
    def __init__(self, chemin: str = ":memory:") -> None:
        self.db = sqlite3.connect(chemin)
        self.db.execute("create table if not exists souvenirs (personne text, texte text, unique(personne, texte))")
        self.db.execute("create table if not exists accords (personne text primary key)")

    def accorder(self, personne: str) -> None:
        self.db.execute("insert or ignore into accords values (?)", (personne,))

    def accord(self, personne: str) -> bool:
        return self.db.execute("select 1 from accords where personne = ?", (personne,)).fetchone() is not None

    def retenir(self, personne: str, texte: str) -> bool:
        if not self.accord(personne):
            return False
        self.db.execute("insert or ignore into souvenirs values (?, ?)", (personne, texte))
        return True

    def retrouver(self, personne: str, question: str) -> list[str]:
        if not self.accord(personne):
            return []
        mots = {m for m in re.findall(r"\w+", question.lower()) if len(m) > 3}
        lignes = self.db.execute("select texte from souvenirs where personne = ?", (personne,))
        return [t for (t,) in lignes if mots & set(re.findall(r"\w+", t.lower()))]

    def oublier(self, personne: str) -> None:
        self.db.execute("delete from souvenirs where personne = ?", (personne,))
        self.db.execute("delete from accords where personne = ?", (personne,))


# 2. Données en direct : la météo, avec une adresse fixe et un délai maximal.
def lire_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=8) as r:
        return json.load(r)


def meteo(ville: str, lire: Callable[[str], dict] = lire_json) -> str:
    q = urllib.parse.urlencode({"name": ville, "count": 1, "language": "fr"})
    lieux = lire(f"https://geocoding-api.open-meteo.com/v1/search?{q}").get("results")
    if not lieux:
        return f"Je ne trouve pas la ville « {ville} »."
    q = urllib.parse.urlencode({"latitude": lieux[0]["latitude"], "longitude": lieux[0]["longitude"], "current": "temperature_2m"})
    t = lire(f"https://api.open-meteo.com/v1/forecast?{q}")["current"]["temperature_2m"]
    return f"{lieux[0]['name']} : {t:.0f} °C en ce moment."


# 3 et 6. Détresse : on oriente la personne, on n'appelle jamais les secours à sa place.
DETRESSE = re.compile(r"au secours|aidez[- ]moi vite|je veux mourir|on m'agresse|je n'arrive plus à respirer", re.I)


def detresse(message: str) -> str | None:
    if DETRESSE.search(message):
        return "Êtes-vous en danger maintenant ? Appelez le numéro d'urgence de votre pays, ou demandez à un proche de le faire."
    return None


# 5. Actions : liste fermée, et confirmation obligatoire avant d'agir.
@dataclass
class Actions:
    connues: dict[str, Callable[[str], str]]
    journal: list[str] = field(default_factory=list)

    def executer(self, nom: str, valeur: str, confirme: bool) -> str:
        if nom not in self.connues:
            return "Action inconnue : refusée."
        if not confirme:
            return f"Voulez-vous vraiment lancer « {nom} » avec « {valeur} » ?"
        resultat = self.connues[nom](valeur)
        self.journal.append(f"{nom} : {valeur}")
        return resultat


# 8. Gagner de l'argent : un calcul vérifiable, pas une promesse.
def seuil_rentabilite(charges_fixes: float, prix: float, cout: float) -> int:
    if prix <= cout:
        raise ValueError("Le prix de vente doit dépasser le coût : sinon chaque vente fait perdre de l'argent.")
    marge = prix - cout
    return int(-(-charges_fixes // marge))


# Orchestrateur : la sécurité passe toujours en premier.
def repondre(personne: str, message: str, memoire: Memoire, temps: Callable[[str], str] = meteo) -> str:
    if (alerte := detresse(message)):
        return alerte
    if (m := re.search(r"météo (?:à|de) ([\w' -]+)", message, re.I)):
        return temps(m.group(1).strip())
    if (souvenirs := memoire.retrouver(personne, message)):
        return "Je me souviens : " + " ; ".join(souvenirs)
    return "Je transmets au modèle de conversation."


def essais() -> None:
    m = Memoire()
    assert not m.retenir("a", "Projet de ferme avicole")
    m.accorder("a")
    assert m.retenir("a", "Projet de ferme avicole")
    assert m.retrouver("a", "où en est ma ferme ?") == ["Projet de ferme avicole"]
    assert m.retrouver("b", "où en est ma ferme ?") == []
    faux = lambda u: {"results": [{"name": "Abidjan", "latitude": 5.3, "longitude": -4.0}]} if "geocoding" in u else {"current": {"temperature_2m": 27.2}}
    assert repondre("a", "météo à Abidjan", m, lambda v: meteo(v, faux)) == "Abidjan : 27 °C en ce moment."
    assert "urgence" in repondre("a", "Au secours, météo à Abidjan", m)
    assert repondre("a", "parle-moi de ma ferme", m).startswith("Je me souviens")
    a = Actions({"lampe": lambda v: f"Lampe {v}."})
    assert "Voulez-vous" in a.executer("lampe", "allumée", False) and a.journal == []
    assert a.executer("lampe", "allumée", True) == "Lampe allumée." and a.executer("porte", "ouverte", True).startswith("Action inconnue")
    assert seuil_rentabilite(150_000, 3_500, 2_600) == 167
    m.oublier("a")
    assert m.retrouver("a", "ma ferme") == []
    print("Tous les exemples fonctionnent.")


if __name__ == "__main__":
    essais()

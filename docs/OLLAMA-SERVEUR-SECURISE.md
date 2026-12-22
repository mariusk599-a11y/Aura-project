# Serveur de modèles (Ollama) sécurisé

Objectif : Ollama n'écoute que sur la machine (127.0.0.1). Seul nginx est joignable depuis Internet, en HTTPS, avec un jeton.

1. **Verrouiller Ollama sur la machine** : `sudo systemctl edit ollama.service`, ajouter
   `Environment="OLLAMA_HOST=127.0.0.1:11434"`, puis `sudo systemctl daemon-reload && sudo systemctl restart ollama`.
   Contrôle : `ss -tlnp | grep 11434` doit afficher `127.0.0.1:11434`.
2. **Pare-feu** : `sudo ufw default deny incoming && sudo ufw allow 22 && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable`.
3. **Jeton** : `openssl rand -hex 32`. Il se saisit dans la console Aura (Modèles d'IA → Serveur), qui le range dans le coffre-fort Vault.
4. **Certificat et nginx** : `sudo certbot certonly --nginx -d modeles.votredomaine.com`, puis un bloc nginx qui refuse toute requête sans `Authorization: Bearer <jeton>` et ne relaie que `/api/version`, `/api/tags`, `/api/chat`, `/api/pull`, `/api/delete` vers `127.0.0.1:11434` (sans mise en mémoire tampon, pour la réponse en flux).
5. **Vérifications** : sans jeton → 401 ; mauvais jeton → 401 ; bon jeton sur `/api/tags` → 200 ; `http://` → redirection vers https ; `http://<IP>:11434` → fermé.

## Côté Aura (déjà en place)

- Tout appel vers le serveur passe par `_shared/ssrf.ts` : https et port 443 seulement, aucun identifiant dans l'adresse,
  résolution DNS puis refus de toute adresse interne (y compris les formes déguisées comme `2130706433`), aucune redirection suivie.
  Le contrôle est refait à chaque appel, pas seulement à l'enregistrement.
- Hôtes autorisés : la variable `OLLAMA_ALLOWED_HOSTS` si elle est définie (secret de fonction), sinon le seul hôte enregistré dans la console.
- Rotation : changez le jeton tous les 90 jours, ou immédiatement après un départ ou une fuite.

# Football AI Predictor – backend de collecte

## Architecture
```
GitHub Actions (cron 06:00 UTC) ──► collector.mjs ──► API-Football (clé secrète)
                                         │
                                         ▼
                                  data/today.json  (commit dans le dépôt)
                                         │
              GitHub Pages ──► index.html lit ./data/today.json (même origine)
```
La clé API n'est **jamais** dans la page : elle reste dans les « secrets » GitHub.

## Mise en place (≈ 10 min)
1. Créez un compte sur api-football.com et copiez votre clé API.
2. Créez un dépôt GitHub et envoyez-y : `collector.mjs`, `index.html`, `.github/workflows/collecte.yml`.
3. Dépôt → Settings → Secrets and variables → Actions → New secret : `API_FOOTBALL_KEY`.
4. Settings → Pages → Deploy from a branch → `main` / racine.
5. Onglet Actions → « collecte-quotidienne » → Run workflow (premier test). Ensuite c'est automatique.
6. Ouvrez `https://VOTRE-COMPTE.github.io/VOTRE-DEPOT/`.

Test local : `API_FOOTBALL_KEY=xxx node collector.mjs` puis `npx serve .`

## Ce que fait le collecteur
- 1 requête : les matchs du jour (et 1 pour les résultats d'hier, utilisés pour vérifier vos pronostics verrouillés).
- 1 requête par championnat du jour : tous les matchs terminés de la saison, d'où sont extraits les **10 derniers matchs de chaque équipe** avec buts par mi-temps (championnat uniquement, pas les coupes).
- Budget de sécurité `MAX_REQUESTS` (90 par défaut) : si un championnat ne passe pas, il est listé dans « ignorés » et ses matchs n'apparaissent pas.

## Limites à connaître
- Offre gratuite : 100 requêtes/jour, et les saisons accessibles y sont limitées. Vérifiez avec votre clé que la saison en cours est incluse ; sinon l'erreur apparaît dans « ignorés » et un abonnement payant sera nécessaire.
- Blessures, compositions, confrontations directes : non collectées (requêtes supplémentaires). L'application affiche « Donnée indisponible ».
- Les pages Pages d'un dépôt public sont publiques, donc `today.json` aussi.

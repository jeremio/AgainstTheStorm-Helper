# Scripts de vérification

Outils pour vérifier qu'un changement (typage, montée de Vue ou d'une dépendance,
refactorisation) ne modifie pas le comportement du site.

| Script | Description | Commande |
| --- | --- | --- |
| `snapshot.mts` | Instantané du calcul : 122 configurations déterministes passées à `calculateOptimalBlueprint`, résultats écrits en JSON | `node scripts/snapshot.mts <sortie.json>` |
| `ui-check.mjs` | Scénario d'interface dans Chrome headless : chargement des données, biome, 3 espèces, filtre des bâtiments exclusifs, calcul, erreurs console | `node scripts/ui-check.mjs <port> <url>` |

## Procédure avant / après

1. Avant le changement, sur une copie de travail propre :
   `node scripts/snapshot.mts /tmp/avant.json`
2. Après le changement : `node scripts/snapshot.mts /tmp/apres.json`, puis
   `cmp /tmp/avant.json /tmp/apres.json`. Aucune sortie : le calcul est identique à
   l'octet près. Sinon, comparer les fichiers pour expliquer chaque écart.
3. Interface, sur le build de chaque version :

   ```bash
   pnpm build
   pnpm exec vite preview --host 127.0.0.1 --port 4399 --strictPort &
   google-chrome --headless=new --remote-debugging-port=9334 --user-data-dir=/tmp/chrome-ats about:blank &
   node scripts/ui-check.mjs 9334 http://127.0.0.1:4399/AgainstTheStorm-Helper/
   ```

   `--host 127.0.0.1` est nécessaire : sans lui, `vite preview` n'écoute que sur
   `localhost` en IPv6.

Node 26 exécute `snapshot.mts` directement (types effacés à la volée).

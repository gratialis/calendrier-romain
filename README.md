# Calendrier romain

Quel jour l'Église célèbre-t-elle ? Ce dépôt répond pour le **Missel actuel**, en français.

## Ce qu'on y trouve

- **33 calendriers** : la France, 27 diocèses, le sanctuaire de Lourdes, la Belgique, le Luxembourg, la Suisse et l'Europe.
- **10 ans** : de 2026 à 2035.
- Pour chaque jour : le nom, le rang, la couleur, le temps, l'année des lectures, la semaine du psautier et les mémoires facultatives.

Il n'y a aucun texte de messe ni de prière.

## Utiliser les données

Rien à installer : un fichier par calendrier et par année, dans `donnees/`.

```json
// donnees/vannes/2026.json
"2026-05-21": {
  "nom": "Saint Patern, évêque de Vannes, patron du diocèse",
  "rang": "fête",
  "couleurs": ["blanc"],
  "temps": "Temps pascal",
  "propre": true
}
```

(Extrait : certains champs sont retirés.)

| Champ | Sens |
|---|---|
| `nom` | La célébration du jour |
| `rang` | solennité, fête, mémoire, dimanche, férie ou triduum |
| `couleurs` | La couleur, ou les couleurs possibles |
| `temps`, `semaine` | Le temps liturgique et sa semaine (0 : sans objet) |
| `annee` | L'année des lectures du dimanche : A, B ou C |
| `psautier` | La semaine du psautier, de 1 à 4 (0 : sans objet) |
| `propre` | Vrai si la célébration est propre au diocèse ou au pays |
| `facultatives` | Les mémoires facultatives du jour, et la dédicace des églises dont la date est inconnue. En Carême, on ne peut en prendre que la prière d'ouverture |

## Utiliser le moteur

Il faut Node 24.

```sh
pnpm install
pnpm test
pnpm generer --de 2026 --a 2035
```

```ts
import { CALENDRIERS, joursDe } from "./src/index.ts";

const lyon = CALENDRIERS.find((c) => c.id === "lyon");
const jours = await joursDe(lyon, [2026]);
```

## Ajouter un diocèse

Son Propre se saisit dans un tableau : voir `propres/vannes.csv`. Chaque ligne dit d'où elle vient (`source`) et si elle est sûre (`statut`).

## D'où viennent les données

- Le calcul vient de [romcal](https://github.com/romcal/romcal), version 3.0.0-dev.140.
- Nous le corrigeons dans `src/correctifs-romcal.ts` (fêtes perdues) et `src/noms.ts` (fautes dans les noms).
- Vannes vient de son Propre de 1984. Saint Iltud (7 novembre) reste à vérifier.

Ce n'est pas une publication officielle de l'Église. En cas de doute, l'ordo du diocèse fait foi.

## Licence

MIT. Celle de romcal est dans `LICENCES-TIERS.md`.

# Simulateur d'impact nucléaire

**Projet d'équipe** · C++, Qt, SQLite et JavaScript

Outil éducatif qui montre sur une carte les effets d'une détonation nucléaire. On choisit un engin historique, on clique sur la carte, et l'application affiche les zones d'effet et une estimation des conséquences humaines.

Projet réalisé par une équipe de cinq à l'UQAM, à l'été 2026.

> Les résultats sont des ordres de grandeur, avec une marge de ± 50 %. Ce ne sont pas des prédictions, et l'outil n'a aucune vocation militaire.

![Maquette de l'écran de résultats](docs/maquettes/resultats.png)

*Maquette de l'écran de résultats.*

## Fonctionnalités

- Placer un point d'impact en cliquant sur la carte ou en cherchant une ville.
- Choisir parmi six engins historiques, à partir de données publiques.
- Voir quatre zones : boule de feu, surpression, rayonnement et effets thermiques.
- Estimer la population touchée selon la densité.
- Sauvegarder, comparer et exporter un scénario en HTML ou en JSON.
- Consulter un glossaire qui explique les termes.

## Architecture

| Dossier | Contenu |
|---|---|
| `src/core` | Moteur de calcul en C++17, d'après les modèles publics de Glasstone et Dolan |
| `src/persistence` | Lecture du catalogue d'engins dans SQLite |
| `src/demo` | Démonstration dans le terminal |
| `app` | Application de bureau Qt 6, qui relie la carte au moteur C++ |
| `web` | Carte 2D avec Leaflet |
| `web-3d` | Version 3D avec MapLibre et Three.js |
| `tests` | Tests unitaires (GoogleTest) et tests dans le navigateur (Playwright) |
| `docs/decisions` | Décisions d'architecture et leurs raisons |

## Essayer la carte

Il faut Node.js et une connexion Internet pour les fonds de carte.

```bash
node tools/static-server.js 8123 web      # carte 2D
node tools/static-server.js 8124 web-3d   # carte 3D
```

Ouvrez ensuite `http://localhost:8123` ou `http://localhost:8124`.

## Compiler le moteur et lancer les tests

Il faut CMake 3.20 ou plus et un compilateur C++17.

```bash
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
```

Pour l'application de bureau et les tests dans le navigateur, voir [BUILD.md](BUILD.md).

## Sources et bibliothèques

Les cartes viennent d'OpenStreetMap et de ses contributeurs. Le projet utilise aussi Leaflet, MapLibre GL JS, Three.js, nlohmann/json, SQLite et GoogleTest, chacun sous sa propre licence.

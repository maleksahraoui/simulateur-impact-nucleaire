# ADR-001 — Choix de la pile technique

- **Statut :** Accepté (révisé mai 2026, semaine 1)
- **Date :** mai 2026 (semaine 1)
- **Auteurs :** équipe du projet

---

## Contexte

Le projet doit livrer trois prototypes opérationnels en quinze semaines avec une équipe de cinq personnes. Le langage principal pour le moteur est imposé par l'orientation pédagogique : **C++**. La directive du professeur précise que les livrables de codage sont des prototypes pour démonstration, et non un système complet de bout en bout.

Le projet vise un outil interactif de simulation cartographique : à partir d'un **point d'impact** fictif (coordonnées géographiques + niveau de puissance théorique), le moteur génère des zones de risque concentriques, et le front cartographique en présente la visualisation. La progression sur trois sprints est :

1. Carte interactive, point d'impact, zones, distance Haversine, risque au clic.
2. Multi-points, sauvegarde et chargement, exports JSON / CSV, rapport synthèse, import CSV.
3. Statistiques globales, heatmap, infrastructures via Overpass, panneau de contrôle, mode temps réel.

Le choix des composants doit minimiser la courbe d'apprentissage tout en garantissant la qualité documentaire et la cohérence avec les exigences académiques (ConOps + OpsCon, gestion de projet INF6150).

---

## Décision

### Couches retenues

| Couche | Technologie retenue | Alternative écartée | Raison principale |
|--------|--------------------|--------------------|---------------------|
| Moteur de calcul | C++17 | C++20 | Compatibilité compilateur, périmètre pédagogique |
| Cartographie | Leaflet.js + OpenStreetMap | Qt + QGeoView, Mapbox | Vitesse de livraison, rendu mature, données libres |
| Front interactif | HTML + CSS + JavaScript | Qt Widgets, framework SPA lourd | Prototype rapide, cohérence avec Leaflet |
| Calcul géographique | Formule de Haversine (implémentation directe) | GDAL / PROJ | Simplicité, suffisant aux sprints 1 et 2 |
| Persistance (sprint 2) | Fichier local, puis SQLite si requis | PostgreSQL | Zéro configuration, parfait pour démos |
| Sérialisation (sprint 2) | JSON via nlohmann/json + CSV | XML, formats binaires | Lisibilité, interopérabilité |
| Statistiques avancées (sprint 3) | Plugin Leaflet Heatmap, Overpass API | Solutions propriétaires | Open source, complémentaire à OSM |
| Panneau de contrôle (sprint 3) | Bootstrap (ou framework CSS léger) | Qt Widgets | Cohérence avec la stack web |
| Tests unitaires | GoogleTest | Catch2 | Standard industriel, intégration CMake |
| Tests bout-en-bout | Playwright (TypeScript) | Selenium | Maîtrise existante dans l'équipe |
| Build | CMake + vcpkg | Bazel, Meson | Portable, attendu en C++ |
| Intégration continue | GitLab CI | — | Pipeline natif intégré au dépôt, zéro configuration externe |

### Architecture cible

L'architecture s'organise autour de deux composants principaux :

1. **Moteur** (C++) : reçoit un point d'impact, calcule les zones, gère les distances et la classification des niveaux de risque, produit des résultats sérialisables (JSON / CSV).
2. **Front** (HTML / CSS / JS + Leaflet) : présente la carte, capture les interactions de l'utilisateur, affiche les zones générées et les statistiques.

**Le mécanisme d'échange entre le moteur et le front reste à trancher** au sprint 1 dans **ADR-002**. Quatre options envisagées :

- **A.** Le moteur écrit des fichiers JSON ; le front les lit. Simple, impose un cycle save/reload pour chaque interaction.
- **B.** Le moteur expose un mini-serveur HTTP local (bibliothèque C++ légère) ; le front consomme via fetch. Interactivité plus fluide, mais dépendance externe à intégrer.
- **C.** Le moteur est compilé vers WebAssembly via Emscripten ; tout s'exécute dans le navigateur. Pas de processus séparé.
- **D.** Le moteur est un exécutable invoqué par le front, retournant des résultats sur stdout. Léger mais peu interactif.

La décision sera prise lors de la mise en place du sprint 1, en fonction de la maîtrise de l'équipe et du budget de temps disponible.

---

## Conséquences

### Positives

- Découplage clair entre moteur et front : chaque couche est testable indépendamment.
- Leaflet + OpenStreetMap permet une démonstration cartographique rapide avec des données ouvertes.
- L'usage de Playwright capitalise sur les compétences existantes côté tests bout-en-bout.
- L'architecture supporte une montée en charge progressive sur les trois sprints sans réécriture majeure.
- L'absence de serveur HTTP imposé dès le sprint 1 simplifie la mise en route si l'option A ou C est retenue pour ADR-002.

### Négatives

- Le choix HTML/Leaflet plutôt que Qt diminue le « volume C++ » apparent ; la documentation devra justifier que la complexité réelle réside dans le moteur (calculs, gestion des scénarios, exports).
- Si l'option B (mini-serveur HTTP) est retenue pour ADR-002, une dépendance externe légère devient nécessaire, à évaluer au sprint 1.
- SQLite (sprint 2 si retenu) limite les scénarios multi-utilisateurs concurrents ; acceptable pour le périmètre académique.

### Compromis assumés

- Pas d'utilisation de GDAL ou PROJ pour les calculs géographiques aux sprints 1 et 2 ; implémentation directe de Haversine. Réévaluation au sprint 3 si nécessaire.
- Pas d'authentification réelle ; l'application est mono-utilisateur local.
- Le niveau de puissance reste théorique ; aucun lien avec une grandeur physique normalisée.

---

## Suivi

Cette décision sera révisée :

- Lors de la mise en place du sprint 1, pour trancher ADR-002 (mécanisme d'échange C++ / front).
- Si le professeur demande explicitement une visualisation native (Qt) lors de la présentation de l'idée du projet (semaine 1-2).
- Si l'évaluation à mi-parcours révèle un déséquilibre majeur entre code C++ et code web.

Toute révision passe par un nouvel ADR (`ADR-NNN`) avec statut `Remplace ADR-001`.

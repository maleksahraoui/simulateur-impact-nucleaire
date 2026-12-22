# ADR-002 — Mécanisme d'intégration moteur C++ / présentation

- **Statut :** Accepté
- **Date :** mai 2026 (semaine 2)
- **Auteurs :** équipe du projet
- **Lien :** précise et remplace partiellement la section « Architecture cible » d'ADR-001

---

## Contexte

ADR-001 a laissé ouvert le mécanisme d'échange entre le moteur C++ et la
couche de présentation, avec quatre options (A : fichiers JSON ; B :
mini-serveur HTTP local ; C : WebAssembly ; D : exécutable + stdout).

Deux éléments nouveaux cadrent désormais la décision :

1. **Orientation vers une application bureau (desktop).** Tant que ce
   choix n'est pas formellement entériné, il oriente déjà l'analyse. Il
   rend l'option C (WebAssembly, exécution intégrale dans un navigateur)
   incohérente avec une distribution bureau, et fait apparaître une
   cinquième voie : un pont direct entre le moteur natif et une vue
   cartographique encapsulée.
2. **Analyse de sensibilité plateforme des cas d'utilisation.** Le cœur
   de calcul C++ est strictement neutre. Le point structurant n'est pas
   « web ou bureau » mais, en cas de bureau, le choix de la pile
   cartographique : conserver la couche carte web dans une vue intégrée
   (aucune réécriture des UC carte) ou adopter un composant
   cartographique natif (réécriture des neuf UC charnière).

La décision doit minimiser la courbe d'apprentissage d'une équipe de
cinq, préserver le découplage moteur / présentation, et tenir le budget
de quinze semaines sur trois sprints (prototypes de démonstration, pas
système complet).

---

## Options considérées

Les options sont réévaluées à la lumière de l'orientation bureau.

### Option A — Fichiers JSON (moteur écrit, présentation lit)

- **Principe :** le moteur sérialise les scénarios en JSON ; la
  présentation les recharge.
- **Coût :** très faible. Déjà prototypé (binaire utilitaire produisant
  un JSON consommable).
- **Limite :** cycle écriture/relecture à chaque interaction ;
  interactivité réduite. Acceptable au sprint 1, frein au sprint 3
  (mode temps réel UC-25).
- **Compatibilité bureau :** totale ; l'écriture fichier locale est
  même plus simple en bureau qu'en web.

### Option B — Mini-serveur HTTP local en C++

- **Principe :** le moteur expose un service HTTP local ; la
  présentation consomme via des requêtes.
- **Coût :** moyen. Dépendance externe légère à intégrer (bibliothèque
  HTTP C++), à maintenir sur trois plateformes si bureau cross-OS.
- **Limite :** un processus serveur à démarrer/arrêter avec
  l'application bureau ; complexité de cycle de vie.
- **Compatibilité bureau :** bonne, mais ajoute une surface réseau
  locale et un coût de packaging.

### Option D — Exécutable invoqué, retour sur sortie standard

- **Principe :** la présentation invoque le moteur en sous-processus et
  lit le résultat.
- **Coût :** faible.
- **Limite :** peu interactif, sérialisation à chaque appel, gestion de
  processus fragile en cross-plateforme.
- **Compatibilité bureau :** moyenne.

### Option E — Pont direct moteur natif / vue cartographique intégrée *(nouveau)*

- **Principe :** application bureau qui embarque la couche
  cartographique web existante dans une vue intégrée, avec un canal
  d'appel direct (objets exposés des deux côtés) entre le moteur C++ et
  la couche carte. Aucun fichier intermédiaire, aucun serveur.
- **Coût :** moyen à l'amorçage (mise en place du conteneur bureau et du
  canal), faible ensuite. Réutilise intégralement la couche carte
  prototypée : zéro réécriture des neuf UC charnière.
- **Limite :** dépendance à un cadre applicatif bureau capable
  d'embarquer une vue web ; courbe d'apprentissage initiale portée
  surtout par l'intégrateur, pas par toute l'équipe.
- **Compatibilité bureau :** native ; tranche aussi le point fichiers
  (UC-13/14/16/17/18/19) qui devient trivial.

---

## Comparatif chiffré (estimation en jours-personne, prototype)

| Critère | A (JSON) | B (HTTP local) | D (exec/stdout) | E (pont natif/vue) |
|---------|----------|----------------|-----------------|---------------------|
| Amorçage initial | 0,5 | 3 | 1 | 4 |
| Interactivité (sprint 3, UC-25) | faible | bonne | faible | bonne |
| Réécriture UC carte si bureau natif | s.o. | s.o. | s.o. | **0 (vue web réutilisée)** |
| Coût packaging cross-OS (Win/macOS) | 1 | 3 | 2 | 3 |
| Surface de maintenance | minime | serveur local | processus | conteneur bureau |
| Dépendance externe | nulle | bibliothèque HTTP | nulle | cadre applicatif bureau |
| Alignement directive du professeur (prototype) | fort | moyen | fort | fort |

> Les estimations supposent un intégrateur prenant en charge l'amorçage,
> le reste de l'équipe travaillant sur le moteur et la couche carte.
> Le coût packaging cross-OS est un poste récurrent sur les trois
> sprints, à ne pas sous-estimer.

---

## Décision

L'équipe retient une **application bureau (desktop) encapsulant la
couche cartographique web existante** — option E.

Concrètement :

- **Coquille bureau** : application native qui embarque une vue web
  (moteur de rendu de type Chromium intégré) chargeant la couche
  cartographique déjà prototypée (`web/` : carte, scénario, styles).
- **Moteur** : `projetpilote::core` en C++ inchangé, conforme à
  ADR-001 (Haversine, génération de zones, classification, sérialisation
  nlohmann/json).
- **Canal d'échange** : pont d'appel direct entre l'objet C++ exposé et
  le JavaScript de la vue (appels de méthodes dans les deux sens,
  charges utiles en JSON). Ni fichier intermédiaire, ni serveur HTTP.
- **Cluster fichiers** (sauvegarde, chargement, exports, import,
  rapport) : traité côté C++ avec accès système natif, ce que le bureau
  rend trivial.
- **Repli sprint 1** : si l'amorçage de la coquille déborde le budget,
  l'option A (fichiers JSON) reste un socle de démonstration sans rien
  jeter, le format JSON étant commun aux deux.

Le moteur C++ et son format de sérialisation ne changent pas : la
décision porte uniquement sur la frontière présentation, conformément au
constat de neutralité du cœur. Les options A, B, C et D sont écartées
pour la cible finale (A conservée comme repli transitoire uniquement) :
C est incohérente avec une distribution bureau, B et D ajoutent une
surface de processus sans bénéfice par rapport à E.

---

## Conséquences

### Positives

- Le moteur C++ et la sérialisation JSON sont stables quelle que soit la
  branche : aucun travail jeté.
- L'option E, si bureau, maximise la réutilisation de l'existant et
  réduit le périmètre à adapter au seul cluster fichiers, là où le
  bureau est de toute façon plus simple.
- La décision est tracée séparément d'ADR-001, sans réécrire une
  décision déjà actée (cohérence méthodologique).

### Négatives

- L'option E introduit une dépendance à un cadre applicatif bureau et un
  coût d'amorçage porté par un intégrateur ; risque de goulot si cette
  charge n'est pas répartie.
- Le packaging cross-OS (Windows/macOS) est un coût récurrent sur les
  trois sprints, indépendant de l'option retenue dès lors que le bureau
  est choisi.

### Compromis assumés

- Au sprint 1, l'option A peut servir de socle même si la cible finale
  est l'option E : démarrer simple, durcir ensuite, sans réécriture du
  moteur.
- L'interactivité temps réel (UC-25, sprint 3) n'est pleinement servie
  que par les options B ou E ; l'option A seule y est insuffisante, ce
  qui est acceptable jusqu'au sprint 3.

---

## Suivi

Décision entérinée par l'équipe (cible : application bureau, option E).
Points ouverts à traiter au sprint 1, sans rouvrir la décision :

- Choix précis du cadre applicatif bureau (famille Qt avec vue web
  intégrée pressentie) : à confirmer dès la mise en place, puis figé.
- Mise en place de la matrice d'intégration continue Windows + macOS et
  du packaging associé, dès le sprint 1 (coût récurrent assumé).
- Révisable par un ADR ultérieur uniquement si le cadre applicatif
  retenu s'avère inadapté à la contrainte cross-OS.

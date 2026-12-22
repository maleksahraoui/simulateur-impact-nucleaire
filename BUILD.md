# Compilation et exécution

## Prérequis

- **CMake ≥ 3.20** et un générateur (**Ninja** recommandé).
- Un compilateur **C++17** : MSVC 2019+, GCC 11+ ou Clang 14+.
- **Connexion réseau au premier build** : CMake `FetchContent` récupère
  nlohmann/json, GoogleTest et l'amalgamation SQLite.
- Pour l'application bureau : **Qt 6** (modules Widgets, WebEngineWidgets,
  WebChannel, Network).

---

## Moteur + tests (sans Qt)

```bash
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Debug -DPROJETPILOTE_BUILD_TESTS=ON
cmake --build build -j
ctest --test-dir build --output-on-failure
```

Le CLI de démonstration (`simulator_cli`) lit le catalogue SQLite et calcule
les rayons d'effet :

```bash
./build/src/demo/simulator_cli 45.5017 -73.5673 little_boy air data/weapons.db
```

---

## Application bureau Qt 6

Indiquer à CMake où trouver Qt 6 via `CMAKE_PREFIX_PATH` si nécessaire.

```bash
cmake -S . -B build-app -G Ninja \
      -DCMAKE_BUILD_TYPE=Release \
      -DPROJETPILOTE_BUILD_APP=ON \
      -DPROJETPILOTE_BUILD_TESTS=OFF \
      -DCMAKE_PREFIX_PATH="/chemin/vers/Qt/6.x/<compilo>"
cmake --build build-app -j
```

L'exécutable est dans `build-app/app/`. Les dossiers `web/` et `data/`
(base SQLite des engins) sont **déployés automatiquement** à côté du binaire.

```bash
./build-app/app/nuclear_simulator        # Linux
build-app\app\nuclear_simulator.exe      # Windows
```

### Windows (MSVC + Ninja)

Depuis une invite *Developer Command Prompt* (ou après avoir sourcé
`vcvars64.bat`) pour que MSVC soit dans le `PATH`, puis lancer les mêmes
commandes CMake.

---

## Base SQLite des engins

La base `data/weapons.db` est versionnée. Pour la régénérer depuis le schéma :

```bash
sqlite3 data/weapons.db < data/schema.sql
```

---

## Tests E2E (front web)

```bash
npm install
npx playwright install chromium   # télécharge le navigateur (une seule fois)
npx playwright test
```

Le front est servi en autonome (`web/`) ; les tests vérifient la carte, la
pose d'un point d'impact, la sélection d'un engin et le tracé des zones.

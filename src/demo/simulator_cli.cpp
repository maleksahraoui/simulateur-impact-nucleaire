// Simulateur d'Impact Nucleaire — CLI de demonstration du moteur.
// Lit le catalogue d'engins depuis la base SQLite (US-07), calcule les
// rayons d'effet par les modeles de Glasstone & Dolan (US-08) et ecrit
// un scenario JSON consommable par le front.
//
// Usage :
//   simulator_cli <lat> <lon> <weapon_id> <burst:air|surface> [weapons.db]
// Exemple :
//   simulator_cli 45.5017 -73.5673 little_boy air data/weapons.db

#include "projetpilote/core/scenario.hpp"
#include "projetpilote/core/scenario_json.hpp"
#include "projetpilote/core/weapon.hpp"
#include "projetpilote/persistence/weapon_repository.hpp"

#include <cstdlib>
#include <iostream>
#include <string>

int main(int argc, char** argv) {
    using namespace projetpilote::core;

    if (argc < 5) {
        std::cerr << "Usage : " << argv[0]
                  << " <lat> <lon> <weapon_id> <air|surface> [weapons.db]\n";
        return EXIT_FAILURE;
    }

    const double lat = std::stod(argv[1]);
    const double lon = std::stod(argv[2]);
    const std::string weapon_id = argv[3];
    const std::string burst_s = argv[4];
    const std::string db_path = (argc >= 6) ? argv[5] : "data/weapons.db";

    const auto catalog = projetpilote::persistence::load_weapons(db_path);
    const Weapon* w = find_weapon(catalog, weapon_id);
    if (!w) {
        std::cerr << "Erreur : engin inconnu '" << weapon_id << "'. Engins : ";
        for (const auto& c : catalog) std::cerr << c.id << " ";
        std::cerr << "\n";
        return EXIT_FAILURE;
    }
    if (!is_valid_coordinate({lat, lon})) {
        std::cerr << "Erreur : coordonnees hors domaine WGS84.\n";
        return EXIT_FAILURE;
    }
    const BurstType burst =
        (burst_s == "surface") ? BurstType::Surface : BurstType::Air;

    Scenario scenario;
    scenario.name = w->name + " - " + burst_s;
    scenario.detonations.push_back({{lat, lon}, w->yield_kt, burst, w->id});

    std::cout << scenario_to_json(scenario).dump(2) << "\n";

    // Resume lisible des rayons sur stderr.
    std::cerr << "Engin : " << w->name << " (" << w->yield_kt << " kt)\n";
    for (const auto& r : detonation_rings(scenario.detonations.front())) {
        std::cerr << "  " << effect_label(r.type) << " ~ "
                  << static_cast<long>(r.radius_m) << " m\n";
    }
    return EXIT_SUCCESS;
}

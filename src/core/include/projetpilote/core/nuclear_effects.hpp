#pragma once

#include "projetpilote/core/weapon.hpp"

#include <cmath>
#include <string>
#include <vector>

namespace projetpilote::core {

/**
 * Type d'effet physique d'une détonation nucléaire. L'ordre des valeurs
 * suit la gravité décroissante au centre, mais l'étendue relative des
 * rayons dépend de la puissance (elle n'est pas fixe).
 */
enum class EffectType {
    Fireball,    // boule de feu — vaporisation
    Overpressure,// surpression — destruction des bâtiments
    Thermal,     // rayonnement thermique — brûlures
    Radiation    // rayonnement ionisant — dose mortelle
};

inline std::string effect_label(EffectType e) {
    switch (e) {
        case EffectType::Fireball:     return "Boule de feu";
        case EffectType::Overpressure: return "Surpression";
        case EffectType::Thermal:      return "Effets thermiques";
        case EffectType::Radiation:    return "Rayonnement ionisant";
    }
    return "Inconnu";
}

/**
 * Un anneau d'effet : type, rayon en mètres, et taux de létalité
 * indicatif utilisé pour l'estimation des conséquences humaines.
 */
struct EffectRing {
    EffectType type;
    double radius_m;
    double lethality;  // proportion de décès dans l'anneau [0, 1]
};

/**
 * Rayons des zones d'effet selon les formules empiriques de
 * Glasstone & Dolan, « The Effects of Nuclear Weapons » (1977).
 * W est la puissance en kilotonnes ; les rayons sont retournés en mètres.
 *
 *   Boule de feu        : r = 0,07 · W^0,40  (km)
 *   Surpression 20 psi  : r = 0,28 · W^0,33  (km)
 *   Thermique 3e degré  : r = 1,00 · W^0,41  (km)
 *   Radiation 500 rem   : r = 0,72 · W^0,19  (km)
 *
 * Pour une explosion au sol, un facteur correctif réduit l'étendue du
 * souffle et du thermique (l'énergie est en partie absorbée par le sol).
 * Ces valeurs sont des ORDRES DE GRANDEUR à but éducatif, jamais des
 * prédictions exactes.
 */
inline std::vector<EffectRing> effect_rings(double yield_kt,
                                            BurstType burst) {
    const double W = yield_kt;
    const double surface_factor = (burst == BurstType::Surface) ? 0.8 : 1.0;

    auto km_to_m = [](double km) { return km * 1000.0; };

    std::vector<EffectRing> rings;
    rings.push_back({EffectType::Fireball,
                     km_to_m(0.07 * std::pow(W, 0.40)), 1.00});
    rings.push_back({EffectType::Overpressure,
                     km_to_m(0.28 * std::pow(W, 0.33) * surface_factor), 0.90});
    rings.push_back({EffectType::Radiation,
                     km_to_m(0.72 * std::pow(W, 0.19)), 0.50});
    rings.push_back({EffectType::Thermal,
                     km_to_m(1.00 * std::pow(W, 0.41) * surface_factor), 0.25});
    return rings;
}

/**
 * Surcharge prenant un engin du catalogue.
 */
inline std::vector<EffectRing> effect_rings(const Weapon& w, BurstType burst) {
    return effect_rings(w.yield_kt, burst);
}

}  // namespace projetpilote::core

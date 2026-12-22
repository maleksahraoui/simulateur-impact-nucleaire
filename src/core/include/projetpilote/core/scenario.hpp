#pragma once

#include "projetpilote/core/coordinate.hpp"
#include "projetpilote/core/nuclear_effects.hpp"

#include <string>
#include <vector>

namespace projetpilote::core {

/**
 * Une détonation : un point d'impact, une puissance et un mode de
 * détonation. C'est l'unité de base d'un scénario.
 */
struct Detonation {
    Coordinate center;
    double yield_kt;
    BurstType burst;
    std::string weapon_id;  // référence au catalogue (facultatif)
};

/**
 * Un scénario regroupe une ou plusieurs détonations. Le mode « simulation
 * simple » correspond à une seule détonation ; le mode « frappes
 * multiples » en regroupe plusieurs.
 */
struct Scenario {
    std::string name;
    std::vector<Detonation> detonations;
};

/**
 * Rayons d'effet d'une détonation.
 */
inline std::vector<EffectRing> detonation_rings(const Detonation& d) {
    return effect_rings(d.yield_kt, d.burst);
}

/**
 * Rayon d'effet maximal (le plus étendu) d'une détonation, en mètres.
 * Sert à délimiter l'emprise géographique du scénario.
 */
inline double max_effect_radius_m(const Detonation& d) {
    double m = 0.0;
    for (const auto& r : detonation_rings(d)) {
        if (r.radius_m > m) {
            m = r.radius_m;
        }
    }
    return m;
}

}  // namespace projetpilote::core

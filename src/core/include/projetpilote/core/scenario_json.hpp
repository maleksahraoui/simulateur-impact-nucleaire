#pragma once

#include "projetpilote/core/casualty_estimator.hpp"
#include "projetpilote/core/json_io.hpp"
#include "projetpilote/core/nuclear_effects.hpp"
#include "projetpilote/core/scenario.hpp"
#include "projetpilote/core/weapon.hpp"

#include <nlohmann/json.hpp>

namespace projetpilote::core {

/**
 * Sérialisation JSON du domaine « simulation nucléaire ». Produit un
 * document lisible directement par le front (carte web encapsulée). Schéma :
 *
 *   Weapon       : { id, name, country, era, yield_kt }
 *   EffectRing   : { type, label, radius_m, lethality }
 *   Detonation   : { center, yield_kt, burst, weapon_id, rings:[EffectRing] }
 *   Casualty     : { affected_population, estimated_fatalities,
 *                    affected_area_km2, uncertainty_fraction }
 *   Scenario     : { name, detonations:[Detonation], casualties }
 */

inline std::string to_string(BurstType b) {
    return b == BurstType::Surface ? "surface" : "air";
}

inline std::string to_string(EffectType e) {
    switch (e) {
        case EffectType::Fireball:     return "fireball";
        case EffectType::Overpressure: return "overpressure";
        case EffectType::Thermal:      return "thermal";
        case EffectType::Radiation:    return "radiation";
    }
    return "unknown";
}

inline void to_json(nlohmann::json& j, const Weapon& w) {
    j = nlohmann::json{
        {"id", w.id}, {"name", w.name}, {"country", w.country},
        {"era", w.era}, {"yield_kt", w.yield_kt}};
}

inline void to_json(nlohmann::json& j, const EffectRing& r) {
    j = nlohmann::json{
        {"type", to_string(r.type)},
        {"label", effect_label(r.type)},
        {"radius_m", r.radius_m},
        {"lethality", r.lethality}};
}

inline nlohmann::json detonation_to_json(const Detonation& d) {
    nlohmann::json rings = nlohmann::json::array();
    for (const auto& r : detonation_rings(d)) {
        rings.push_back(r);
    }
    return nlohmann::json{
        {"center", d.center},
        {"yield_kt", d.yield_kt},
        {"burst", to_string(d.burst)},
        {"weapon_id", d.weapon_id},
        {"rings", rings}};
}

inline void to_json(nlohmann::json& j, const CasualtyEstimate& c) {
    j = nlohmann::json{
        {"affected_population", c.affected_population},
        {"estimated_fatalities", c.estimated_fatalities},
        {"severe_injuries", c.severe_injuries},
        {"light_injuries", c.light_injuries},
        {"affected_area_km2", c.affected_area_km2}};
}

/**
 * Désérialisation (chargement d'une simulation). Reconstruit un Scenario à
 * partir du JSON produit par scenario_to_json. Les anneaux et les victimes
 * sont recalculés par le moteur à l'affichage : on ne lit que les entrées
 * (centre, puissance, mode de détonation, engin).
 */
inline BurstType burst_from_string(const std::string& s) {
    return s == "surface" ? BurstType::Surface : BurstType::Air;
}

inline Detonation detonation_from_json(const nlohmann::json& j) {
    Detonation d;
    j.at("center").get_to(d.center);
    d.yield_kt = j.at("yield_kt").get<double>();
    d.burst = burst_from_string(j.value("burst", std::string{"air"}));
    d.weapon_id = j.value("weapon_id", std::string{});
    return d;
}

inline Scenario scenario_from_json(const nlohmann::json& j) {
    Scenario s;
    s.name = j.value("name", std::string{});
    if (j.contains("detonations")) {
        for (const auto& jd : j.at("detonations")) {
            s.detonations.push_back(detonation_from_json(jd));
        }
    }
    return s;
}

/**
 * Sérialise un scénario complet avec son estimation de victimes.
 */
inline nlohmann::json scenario_to_json(const Scenario& s,
                                       const CasualtyParams& params = {}) {
    nlohmann::json dets = nlohmann::json::array();
    for (const auto& d : s.detonations) {
        dets.push_back(detonation_to_json(d));
    }
    nlohmann::json cas = estimate_casualties(s, params);
    cas["uncertainty_fraction"] = params.uncertainty_fraction;

    return nlohmann::json{
        {"name", s.name},
        {"detonations", dets},
        {"casualties", cas}};
}

}  // namespace projetpilote::core

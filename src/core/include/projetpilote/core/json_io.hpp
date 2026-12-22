#pragma once

#include "projetpilote/core/coordinate.hpp"

#include <nlohmann/json.hpp>

namespace projetpilote::core {

/**
 * Adaptateurs nlohmann/json pour les types du domaine.
 *
 * Les fonctions to_json et from_json sont resolues par ADL et permettent
 * d'utiliser directement nlohmann::json::operator= et json::get<T>() sur
 * le type Coordinate.
 *
 * Schema, lisible par le front Leaflet sans transformation :
 *
 *   Coordinate : { "lat": <double>, "lon": <double> }
 */

inline void to_json(nlohmann::json& j, const Coordinate& c) {
    j = nlohmann::json{{"lat", c.lat}, {"lon", c.lon}};
}

inline void from_json(const nlohmann::json& j, Coordinate& c) {
    j.at("lat").get_to(c.lat);
    j.at("lon").get_to(c.lon);
}

}  // namespace projetpilote::core

#pragma once

namespace projetpilote::core {

/**
 * Coordonnee geographique en degres decimaux (WGS84).
 *
 * Type valeur simple, destine a transiter entre les modules sans
 * possession ni allocation.
 */
struct Coordinate {
    double lat;
    double lon;
};

/**
 * Verifie que la coordonnee est dans le domaine WGS84 standard :
 * latitude dans [-90, 90], longitude dans [-180, 180].
 */
constexpr bool is_valid_coordinate(const Coordinate& c) noexcept {
    return c.lat >= -90.0 && c.lat <= 90.0
        && c.lon >= -180.0 && c.lon <= 180.0;
}

}  // namespace projetpilote::core

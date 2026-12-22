#pragma once

#include "projetpilote/core/coordinate.hpp"

#include <cmath>

namespace projetpilote::core {

/**
 * Rayon moyen de la Terre en metres, valeur de reference WGS84 utilisee
 * par les bibliotheques geodesiques courantes pour la formule de Haversine.
 */
inline constexpr double kEarthRadiusM = 6371008.8;

namespace detail {

inline constexpr double kPi = 3.14159265358979323846;

inline constexpr double to_radians(double degrees) noexcept {
    return degrees * kPi / 180.0;
}

}  // namespace detail

/**
 * Calcule la distance grand-cercle entre deux coordonnees WGS84 en
 * appliquant la formule de Haversine sur une sphere de rayon moyen.
 *
 * Hypothese : Terre spherique. Erreur relative typique inferieure a 0.5 %
 * par rapport a un modele ellipsoidal, suffisante pour des zones de
 * risque cartographiques a l'echelle des sprints.
 *
 * @param a Premiere coordonnee. Doit verifier is_valid_coordinate.
 * @param b Seconde coordonnee. Doit verifier is_valid_coordinate.
 * @return  Distance en metres, toujours positive ou nulle.
 *          Resultat non defini si une coordonnee est hors domaine.
 */
inline double haversine_distance_m(const Coordinate& a,
                                   const Coordinate& b) noexcept {
    const double lat1 = detail::to_radians(a.lat);
    const double lat2 = detail::to_radians(b.lat);
    const double delta_lat = detail::to_radians(b.lat - a.lat);
    const double delta_lon = detail::to_radians(b.lon - a.lon);

    const double sin_half_lat = std::sin(delta_lat / 2.0);
    const double sin_half_lon = std::sin(delta_lon / 2.0);

    const double h = sin_half_lat * sin_half_lat
                   + std::cos(lat1) * std::cos(lat2)
                     * sin_half_lon * sin_half_lon;

    const double c = 2.0 * std::asin(std::sqrt(h));
    return kEarthRadiusM * c;
}

}  // namespace projetpilote::core

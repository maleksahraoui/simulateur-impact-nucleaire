#pragma once

#include "projetpilote/core/coordinate.hpp"
#include "projetpilote/core/haversine.hpp"
#include "projetpilote/core/nuclear_effects.hpp"
#include "projetpilote/core/scenario.hpp"

#include <algorithm>
#include <cmath>
#include <vector>

namespace projetpilote::core {

/**
 * Résultat d'une estimation des conséquences humaines. Tous les nombres
 * sont des ORDRES DE GRANDEUR, encadrés d'une marge d'incertitude, jamais
 * des prédictions exactes.
 */
struct CasualtyEstimate {
    double affected_population;  // personnes dans au moins une zone d'effet
    double estimated_fatalities; // morts (pondérés par la létalité des zones)
    double severe_injuries;      // blessés graves
    double light_injuries;       // blessés légers
    double affected_area_km2;    // surface totale couverte (zones fusionnées)
};

/**
 * Paramètres de l'estimation. La densité de population est uniforme
 * (hypothèse simplificatrice assumée) ; la résolution contrôle la finesse
 * de la grille d'échantillonnage.
 */
struct CasualtyParams {
    double population_density_per_km2 = 4000.0;  // densité urbaine typique
    int grid_resolution = 240;                   // cellules par côté
    double uncertainty_fraction = 0.5;           // ± marge relative
};

/**
 * Estime les conséquences humaines d'un scénario par échantillonnage sur
 * grille. Chaque cellule de la grille est comptée UNE SEULE FOIS : on lui
 * attribue la létalité la plus élevée parmi toutes les détonations qui
 * l'atteignent. Cela évite tout double comptage, y compris lorsque
 * plusieurs zones se chevauchent (frappes multiples).
 */
inline CasualtyEstimate estimate_casualties(const Scenario& scenario,
                                            const CasualtyParams& params) {
    CasualtyEstimate result{0.0, 0.0, 0.0, 0.0, 0.0};
    if (scenario.detonations.empty()) {
        return result;
    }

    // Pré-calcule les anneaux de chaque détonation.
    std::vector<std::vector<EffectRing>> all_rings;
    all_rings.reserve(scenario.detonations.size());
    for (const auto& d : scenario.detonations) {
        all_rings.push_back(detonation_rings(d));
    }

    // Boîte englobante (en degrés) couvrant toutes les zones, avec marge.
    double min_lat = 90.0, max_lat = -90.0, min_lon = 180.0, max_lon = -180.0;
    for (std::size_t i = 0; i < scenario.detonations.size(); ++i) {
        const auto& c = scenario.detonations[i].center;
        double r_m = 0.0;
        for (const auto& ring : all_rings[i]) {
            r_m = std::max(r_m, ring.radius_m);
        }
        // Conversion approximative mètres → degrés autour du point.
        const double dlat = (r_m / 111320.0);
        const double dlon = (r_m / (111320.0 * std::cos(c.lat * 3.14159265358979323846 / 180.0)));
        min_lat = std::min(min_lat, c.lat - dlat);
        max_lat = std::max(max_lat, c.lat + dlat);
        min_lon = std::min(min_lon, c.lon - dlon);
        max_lon = std::max(max_lon, c.lon + dlon);
    }

    const int N = std::max(2, params.grid_resolution);
    const double lat_step = (max_lat - min_lat) / N;
    const double lon_step = (max_lon - min_lon) / N;

    // Aire d'une cellule (m²) au centre de la boîte.
    const double mid_lat = (min_lat + max_lat) / 2.0;
    const double cell_h_m = lat_step * 111320.0;
    const double cell_w_m = lon_step * 111320.0 *
        std::cos(mid_lat * 3.14159265358979323846 / 180.0);
    const double cell_area_km2 = std::abs(cell_h_m * cell_w_m) / 1e6;
    const double density = params.population_density_per_km2;

    for (int iy = 0; iy < N; ++iy) {
        const double lat = min_lat + (iy + 0.5) * lat_step;
        for (int ix = 0; ix < N; ++ix) {
            const double lon = min_lon + (ix + 0.5) * lon_step;
            const Coordinate cell{lat, lon};

            // Létalité maximale atteignant cette cellule.
            double worst_lethality = -1.0;
            for (std::size_t i = 0; i < scenario.detonations.size(); ++i) {
                const double dist =
                    haversine_distance_m(cell, scenario.detonations[i].center);
                for (const auto& ring : all_rings[i]) {
                    if (dist <= ring.radius_m && ring.lethality > worst_lethality) {
                        worst_lethality = ring.lethality;
                    }
                }
            }

            if (worst_lethality >= 0.0) {
                const double pop = density * cell_area_km2;
                // Répartition par gravité, pondérée par la létalité L de la
                // cellule (L dans [0, 1]). Les trois niveaux somment à la
                // population de la cellule :
                //   morts        = pop * L
                //   blessés graves = pop * (1 - L) * L
                //   blessés légers = pop * (1 - L) * (1 - L)
                // Ainsi une zone très létale tue surtout, une zone faible
                // blesse légèrement surtout. Ordres de grandeur, pas exact.
                const double L = std::clamp(worst_lethality, 0.0, 1.0);
                result.affected_population += pop;
                result.estimated_fatalities += pop * L;
                result.severe_injuries += pop * (1.0 - L) * L;
                result.light_injuries += pop * (1.0 - L) * (1.0 - L);
                result.affected_area_km2 += cell_area_km2;
            }
        }
    }

    return result;
}

/**
 * Arrondit un nombre à un ordre de grandeur lisible (2 chiffres
 * significatifs), pour rappeler que le résultat est indicatif.
 */
inline double to_order_of_magnitude(double value) {
    if (value <= 0.0) {
        return 0.0;
    }
    const double mag = std::floor(std::log10(value));
    const double scale = std::pow(10.0, mag - 1.0);
    return std::round(value / scale) * scale;
}

}  // namespace projetpilote::core

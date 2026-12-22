#pragma once

#include <string>
#include <vector>

namespace projetpilote::core {

/**
 * Mode de détonation. Influence l'étendue des zones d'effet :
 * une explosion aérienne maximise le souffle sur une grande surface,
 * une explosion au sol concentre l'énergie et creuse un cratère.
 */
enum class BurstType {
    Surface,  // au sol
    Air       // aérienne (altitude optimale)
};

/**
 * Engin nucléaire du catalogue. La puissance est exprimée en kilotonnes
 * d'équivalent TNT (kt). Données issues de sources publiques, à but
 * strictement éducatif.
 */
struct Weapon {
    std::string id;        // identifiant court, ex. "little_boy"
    std::string name;      // nom affiché, ex. "Little Boy"
    std::string country;   // pays d'origine
    std::string era;       // période, ex. "1945"
    double yield_kt;       // puissance en kilotonnes
};

/**
 * Validité d'un engin : puissance strictement positive et borne haute
 * raisonnable (la plus grosse arme testée, Tsar Bomba, ~50 Mt = 50000 kt).
 */
constexpr bool is_valid_weapon(const Weapon& w) noexcept {
    return w.yield_kt > 0.0 && w.yield_kt <= 100000.0;
}

/**
 * Catalogue intégré d'engins de référence. Valeurs de puissance estimées
 * à partir de sources publiques (Federation of American Scientists,
 * département de la Défense des États-Unis). Aucune donnée classifiée.
 */
inline const std::vector<Weapon>& default_weapon_catalog() {
    static const std::vector<Weapon> catalog = {
        {"little_boy", "Little Boy",  "États-Unis", "1945",        15.0},
        {"fat_man",    "Fat Man",     "États-Unis", "1945",        21.0},
        {"w88",        "W88",         "États-Unis", "Actuel",      475.0},
        {"b83",        "B83",         "États-Unis", "1983-2023",   1200.0},
        {"castle_bravo","Castle Bravo","États-Unis","1954",        15000.0},
        {"tsar_bomba", "Tsar Bomba",  "URSS",       "1961",        50000.0},
    };
    return catalog;
}

/**
 * Recherche un engin par identifiant dans le catalogue fourni.
 * Retourne un pointeur vers l'engin, ou nullptr s'il est absent.
 */
inline const Weapon* find_weapon(const std::vector<Weapon>& catalog,
                                 const std::string& id) {
    for (const auto& w : catalog) {
        if (w.id == id) {
            return &w;
        }
    }
    return nullptr;
}

}  // namespace projetpilote::core

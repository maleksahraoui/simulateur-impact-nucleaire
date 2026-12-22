#pragma once

#include "projetpilote/core/weapon.hpp"

#include <string>
#include <vector>

namespace projetpilote::persistence {

/**
 * Depot du catalogue d'engins, stocke dans une base SQLite locale
 * (US-07). Le catalogue est lu a l'execution depuis `db_path` ; en cas
 * d'absence ou d'erreur de lecture, on retombe sur le catalogue integre
 * (`core::default_weapon_catalog()`) pour ne jamais bloquer la simulation.
 *
 * La table attendue :
 *   CREATE TABLE weapons (
 *     id TEXT PRIMARY KEY, name TEXT, country TEXT, era TEXT, yield_kt REAL);
 */
std::vector<core::Weapon> load_weapons(const std::string& db_path);

}  // namespace projetpilote::persistence

#include "projetpilote/persistence/weapon_repository.hpp"

#include <sqlite3.h>

namespace projetpilote::persistence {

namespace {

// Lit une colonne texte SQLite en gerant le cas NULL.
std::string text_col(sqlite3_stmt* stmt, int col) {
    const unsigned char* t = sqlite3_column_text(stmt, col);
    return t ? reinterpret_cast<const char*>(t) : std::string{};
}

}  // namespace

std::vector<core::Weapon> load_weapons(const std::string& db_path) {
    std::vector<core::Weapon> weapons;

    sqlite3* db = nullptr;
    if (sqlite3_open_v2(db_path.c_str(), &db, SQLITE_OPEN_READONLY, nullptr)
        != SQLITE_OK) {
        if (db) sqlite3_close(db);
        return core::default_weapon_catalog();  // repli : catalogue integre
    }

    const char* sql =
        "SELECT id, name, country, era, yield_kt FROM weapons "
        "ORDER BY yield_kt;";
    sqlite3_stmt* stmt = nullptr;
    if (sqlite3_prepare_v2(db, sql, -1, &stmt, nullptr) == SQLITE_OK) {
        while (sqlite3_step(stmt) == SQLITE_ROW) {
            core::Weapon w;
            w.id = text_col(stmt, 0);
            w.name = text_col(stmt, 1);
            w.country = text_col(stmt, 2);
            w.era = text_col(stmt, 3);
            w.yield_kt = sqlite3_column_double(stmt, 4);
            if (core::is_valid_weapon(w)) {
                weapons.push_back(std::move(w));
            }
        }
    }
    if (stmt) sqlite3_finalize(stmt);
    sqlite3_close(db);

    if (weapons.empty()) {
        return core::default_weapon_catalog();  // base vide ou illisible
    }
    return weapons;
}

}  // namespace projetpilote::persistence

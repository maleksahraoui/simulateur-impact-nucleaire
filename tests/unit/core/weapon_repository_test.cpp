// Tests du depot SQLite du catalogue d'engins (US-07).

#include "projetpilote/persistence/weapon_repository.hpp"

#include <gtest/gtest.h>
#include <sqlite3.h>

#include <cstdio>
#include <string>

using projetpilote::persistence::load_weapons;

namespace {

// Cree une base SQLite temporaire avec quelques engins de test.
std::string make_temp_db() {
    const std::string path = "test_weapons.db";
    std::remove(path.c_str());
    sqlite3* db = nullptr;
    EXPECT_EQ(sqlite3_open(path.c_str(), &db), SQLITE_OK);
    const char* sql =
        "CREATE TABLE weapons (id TEXT PRIMARY KEY, name TEXT, country TEXT,"
        " era TEXT, yield_kt REAL);"
        "INSERT INTO weapons VALUES ('petit','Petit','Test','2026',10.0);"
        "INSERT INTO weapons VALUES ('gros','Gros','Test','2026',500.0);";
    char* err = nullptr;
    EXPECT_EQ(sqlite3_exec(db, sql, nullptr, nullptr, &err), SQLITE_OK);
    if (err) sqlite3_free(err);
    sqlite3_close(db);
    return path;
}

}  // namespace

TEST(WeaponRepository, LoadsRowsFromDatabaseSortedByYield) {
    const std::string path = make_temp_db();
    const auto weapons = load_weapons(path);
    std::remove(path.c_str());

    ASSERT_EQ(weapons.size(), 2u);
    EXPECT_EQ(weapons[0].id, "petit");   // 10 kt avant 500 kt
    EXPECT_EQ(weapons[1].id, "gros");
    EXPECT_DOUBLE_EQ(weapons[1].yield_kt, 500.0);
}

TEST(WeaponRepository, FallsBackToBuiltinCatalogWhenDatabaseMissing) {
    const auto weapons = load_weapons("base_inexistante_xyz.db");
    // Repli sur le catalogue integre : jamais vide.
    EXPECT_FALSE(weapons.empty());
}

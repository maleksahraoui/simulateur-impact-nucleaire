# =============================================================================
# Module persistence — catalogue d'engins en base SQLite (US-07)
# =============================================================================
# Lit le catalogue d'engins depuis une base SQLite locale. SQLite est
# recupere via FetchContent (amalgamation officielle), comme nlohmann/json
# et GoogleTest : aucune dependance systeme requise.
# =============================================================================

include(FetchContent)

FetchContent_Declare(
    sqlite3_amalgamation
    URL https://www.sqlite.org/2024/sqlite-amalgamation-3450100.zip
)
FetchContent_MakeAvailable(sqlite3_amalgamation)

# Bibliotheque SQLite compilee a partir de l'amalgamation (un seul .c).
add_library(sqlite3 STATIC ${sqlite3_amalgamation_SOURCE_DIR}/sqlite3.c)
target_include_directories(sqlite3 PUBLIC ${sqlite3_amalgamation_SOURCE_DIR})
# Code tiers : on coupe les avertissements stricts du projet.
if(MSVC)
    target_compile_options(sqlite3 PRIVATE /w)
else()
    target_compile_options(sqlite3 PRIVATE -w)
endif()

add_library(projetpilote_persistence STATIC src/weapon_repository.cpp)
add_library(projetpilote::persistence ALIAS projetpilote_persistence)

target_include_directories(projetpilote_persistence
    PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include)

target_link_libraries(projetpilote_persistence
    PUBLIC projetpilote::core
    PRIVATE sqlite3)

target_compile_features(projetpilote_persistence PUBLIC cxx_std_17)

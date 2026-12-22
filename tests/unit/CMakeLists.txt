# =============================================================================
# Tests unitaires
# =============================================================================
# Recupere GoogleTest via FetchContent. Pas de dependance systeme requise.
# =============================================================================

include(FetchContent)

FetchContent_Declare(
    googletest
    GIT_REPOSITORY https://github.com/google/googletest.git
    GIT_TAG        v1.14.0
)

# Empeche GoogleTest de surcharger les options du runtime sous MSVC
set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)

FetchContent_MakeAvailable(googletest)

include(GoogleTest)

# -----------------------------------------------------------------------------
# Suite de tests du module core
# -----------------------------------------------------------------------------
add_executable(core_tests
    core/coordinate_test.cpp
    core/haversine_test.cpp
    core/nuclear_effects_test.cpp
    core/weapon_repository_test.cpp
    core/casualty_estimator_test.cpp
    core/scenario_json_test.cpp
)

target_link_libraries(core_tests
    PRIVATE
        projetpilote::core
        projetpilote::persistence
        sqlite3
        GTest::gtest_main
)

gtest_discover_tests(core_tests)

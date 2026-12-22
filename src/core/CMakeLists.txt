# =============================================================================
# Module core
# =============================================================================
# Moteur de calcul. Module de base : aucune dependance vers persistence,
# api ou workflows. Au sprint initial, ne contient que des en-tetes.
# =============================================================================

add_library(projetpilote_core INTERFACE)
add_library(projetpilote::core ALIAS projetpilote_core)

target_include_directories(projetpilote_core
    INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/include
)

target_link_libraries(projetpilote_core
    INTERFACE
        nlohmann_json::nlohmann_json
)

target_compile_features(projetpilote_core INTERFACE cxx_std_17)

cmake_minimum_required(VERSION 3.20)

# =============================================================================
# Projet ProjetPilote — Simulateur d'Impact Nucleaire
# =============================================================================
project(ProjetPilote
    VERSION 0.1.0
    DESCRIPTION "Simulateur cartographique d'impact nucleaire (educatif)"
    LANGUAGES C CXX
)

# Standard C++17 strict, sans extensions du compilateur
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Export des compile_commands pour les outils d'analyse
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Mode debug par defaut si non specifie
if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Debug CACHE STRING "Build type" FORCE)
endif()

# =============================================================================
# Options du projet
# =============================================================================
option(PROJETPILOTE_BUILD_TESTS "Compiler la suite de tests" ON)
option(PROJETPILOTE_ENABLE_WARNINGS "Activer les avertissements stricts" ON)
option(PROJETPILOTE_BUILD_APP "Compiler l'application bureau Qt 6" OFF)

# =============================================================================
# Avertissements stricts (C++ uniquement ; le code tiers C est exempte)
# =============================================================================
if(PROJETPILOTE_ENABLE_WARNINGS)
    if(MSVC)
        add_compile_options($<$<COMPILE_LANGUAGE:CXX>:/W4>
                            $<$<COMPILE_LANGUAGE:CXX>:/permissive->)
    else()
        add_compile_options($<$<COMPILE_LANGUAGE:CXX>:-Wall>
                            $<$<COMPILE_LANGUAGE:CXX>:-Wextra>
                            $<$<COMPILE_LANGUAGE:CXX>:-Wpedantic>
                            $<$<COMPILE_LANGUAGE:CXX>:-Wshadow>)
    endif()
endif()

# =============================================================================
# Dependances externes (nlohmann/json pour la serialisation vers le front)
# =============================================================================
include(FetchContent)

set(JSON_BuildTests OFF CACHE INTERNAL "")
set(JSON_Install OFF CACHE INTERNAL "")
FetchContent_Declare(
    nlohmann_json
    GIT_REPOSITORY https://github.com/nlohmann/json.git
    GIT_TAG        v3.11.3
)
FetchContent_MakeAvailable(nlohmann_json)

# =============================================================================
# Modules sources
# =============================================================================
add_subdirectory(src/core)
add_subdirectory(src/persistence)
add_subdirectory(src/demo)

# Application bureau Qt 6 (option E de l'ADR-002). Desactivee par defaut :
# compilee si -DPROJETPILOTE_BUILD_APP=ON et que Qt 6 est present.
if(PROJETPILOTE_BUILD_APP)
    add_subdirectory(app)
endif()

# =============================================================================
# Tests
# =============================================================================
if(PROJETPILOTE_BUILD_TESTS)
    enable_testing()
    add_subdirectory(tests/unit)
endif()

# =============================================================================
# Resume de configuration
# =============================================================================
message(STATUS "")
message(STATUS "ProjetPilote ${PROJECT_VERSION}")
message(STATUS "  Build type    : ${CMAKE_BUILD_TYPE}")
message(STATUS "  C++ standard  : ${CMAKE_CXX_STANDARD}")
message(STATUS "  Tests         : ${PROJETPILOTE_BUILD_TESTS}")
message(STATUS "  App bureau Qt : ${PROJETPILOTE_BUILD_APP}")
message(STATUS "")

# =============================================================================
# Module demo
# =============================================================================
# Executable CLI de demonstration du moteur : pipeline catalogue SQLite ->
# rayons d'effet (Glasstone & Dolan) -> JSON.
# =============================================================================

add_executable(simulator_cli simulator_cli.cpp)
target_link_libraries(simulator_cli
    PRIVATE
        projetpilote::core
        projetpilote::persistence
)

# =============================================================================
# Application bureau Qt 6 — Simulateur d'Impact Nucleaire
# =============================================================================
# Coquille bureau (Windows / Linux) qui encapsule la couche cartographique
# web dans un QWebEngineView relie au moteur C++ via QWebChannel (ADR-002,
# option E). Necessite Qt 6 : Widgets, WebEngineWidgets, WebChannel, Network.
#
# Compilee seulement si PROJETPILOTE_BUILD_APP=ON ET Qt 6 disponible.
# =============================================================================

find_package(Qt6 COMPONENTS Widgets WebEngineWidgets WebChannel Network QUIET)

if(NOT Qt6_FOUND)
    message(STATUS "Qt6 introuvable : l'application bureau ne sera pas compilee.")
    message(STATUS "  Installez Qt 6 puis reconfigurez avec -DPROJETPILOTE_BUILD_APP=ON.")
    return()
endif()

qt_standard_project_setup()

qt_add_executable(nuclear_simulator
    main.cpp
    main_window.cpp
    main_window.hpp
    simulation_bridge.cpp
    simulation_bridge.hpp
    local_server.cpp
    local_server.hpp
)

target_link_libraries(nuclear_simulator
    PRIVATE
        projetpilote::core
        projetpilote::persistence
        Qt6::Widgets
        Qt6::WebEngineWidgets
        Qt6::WebChannel
        Qt6::Network
)

# Deploie le dossier web/ (front + Leaflet local) a cote de l'executable.
add_custom_target(deploy_web ALL
    COMMAND ${CMAKE_COMMAND} -E rm -rf "$<TARGET_FILE_DIR:nuclear_simulator>/web"
    COMMAND ${CMAKE_COMMAND} -E copy_directory
        "${CMAKE_SOURCE_DIR}/web"
        "$<TARGET_FILE_DIR:nuclear_simulator>/web"
    COMMENT "Deploiement des ressources web a cote de l'executable"
)
add_dependencies(deploy_web nuclear_simulator)

# Deploie la base SQLite des engins (data/weapons.db) a cote de l'executable.
add_custom_target(deploy_data ALL
    COMMAND ${CMAKE_COMMAND} -E make_directory "$<TARGET_FILE_DIR:nuclear_simulator>/data"
    COMMAND ${CMAKE_COMMAND} -E copy
        "${CMAKE_SOURCE_DIR}/data/weapons.db"
        "$<TARGET_FILE_DIR:nuclear_simulator>/data/weapons.db"
    COMMENT "Deploiement de la base SQLite des engins a cote de l'executable"
)
add_dependencies(deploy_data nuclear_simulator)

# Sous Windows, deploiement des DLL Qt (windeployqt) pour une distribution
# autonome. Sous Linux, utiliser linuxdeployqt ou les paquets systeme.
if(WIN32)
    find_program(WINDEPLOYQT_EXE windeployqt HINTS "${Qt6_DIR}/../../../bin")
    if(WINDEPLOYQT_EXE)
        add_custom_command(TARGET nuclear_simulator POST_BUILD
            COMMAND "${WINDEPLOYQT_EXE}" --no-translations
                    "$<TARGET_FILE:nuclear_simulator>"
            COMMENT "Deploiement des bibliotheques Qt (windeployqt)"
        )
    endif()
endif()

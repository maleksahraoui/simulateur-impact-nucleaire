// Simulateur d'Impact Nucléaire — point d'entrée de l'application bureau.
// Application Qt 6 (Windows / Linux) qui encapsule la couche
// cartographique web dans un QWebEngineView relié au moteur C++.

#include "main_window.hpp"

#include <QApplication>

int main(int argc, char** argv) {
    QApplication app(argc, argv);
    QApplication::setApplicationName(QStringLiteral("Rayon 5"));
    QApplication::setOrganizationName(QStringLiteral("ProjetPilote"));

    projetpilote::app::MainWindow window;
    window.show();

    return app.exec();
}

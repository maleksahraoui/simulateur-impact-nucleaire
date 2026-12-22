#pragma once

#include <QMainWindow>

QT_BEGIN_NAMESPACE
class QWebEngineView;
class QWebChannel;
QT_END_NAMESPACE

namespace projetpilote::app {

class SimulationBridge;
class LocalServer;

/**
 * Fenêtre principale de l'application bureau. Encapsule la couche
 * cartographique web (Leaflet) dans un QWebEngineView et y branche le
 * moteur C++ via un QWebChannel exposant l'objet « engine ».
 */
class MainWindow : public QMainWindow {
    Q_OBJECT

public:
    explicit MainWindow(QWidget* parent = nullptr);

private:
    void setup_menu();

    QWebEngineView* view_;
    QWebChannel* channel_;
    SimulationBridge* bridge_;
    LocalServer* server_;
};

}  // namespace projetpilote::app

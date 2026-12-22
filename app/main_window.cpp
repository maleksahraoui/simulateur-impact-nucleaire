#include "main_window.hpp"

#include "local_server.hpp"
#include "simulation_bridge.hpp"

#include <QApplication>
#include <QDir>
#include <QFileInfo>
#include <QMenuBar>
#include <QMessageBox>
#include <QUrl>
#include <QWebChannel>
#include <QWebEngineView>

namespace projetpilote::app {

namespace {

/**
 * Localise le dossier web/ embarqué. En développement, il se trouve à
 * côté de l'exécutable ou à la racine du dépôt ; en distribution, il est
 * copié auprès du binaire.
 */
QString locate_web_dir() {
    const QString exe_dir = QCoreApplication::applicationDirPath();
    const QStringList candidates = {
        exe_dir + "/web",
        exe_dir + "/../web",
        exe_dir + "/../../web",
    };
    for (const QString& c : candidates) {
        if (QFileInfo::exists(c + "/index.html")) {
            return QFileInfo(c).absoluteFilePath();
        }
    }
    return QString{};
}

}  // namespace

MainWindow::MainWindow(QWidget* parent)
    : QMainWindow(parent),
      view_(new QWebEngineView(this)),
      channel_(new QWebChannel(this)),
      bridge_(new SimulationBridge(this)),
      server_(nullptr) {
    setWindowTitle(tr("Rayon 5 — Simulateur d'Impact Nucléaire"));
    resize(1280, 820);

    // Expose le moteur C++ au JavaScript sous le nom « engine ».
    channel_->registerObject(QStringLiteral("engine"), bridge_);
    view_->page()->setWebChannel(channel_);

    const QString web_dir = locate_web_dir();
    if (web_dir.isEmpty()) {
        QMessageBox::critical(
            this, tr("Ressources manquantes"),
            tr("Le dossier web/ est introuvable à côté de l'exécutable."));
    } else {
        // Sert la couche web via un serveur local (origine http://127.0.0.1)
        // afin que les tuiles cartographiques et les requetes reseau se
        // comportent comme dans un navigateur (l'origine file:// les bloque).
        server_ = new LocalServer(web_dir, this);
        if (server_->start()) {
            view_->load(QUrl(server_->base_url() + "/index.html"));
        } else {
            // Repli : chargement direct en file:// (carte hors ligne possible).
            view_->load(QUrl::fromLocalFile(web_dir + "/index.html"));
        }
    }

    setCentralWidget(view_);
    setup_menu();
}

void MainWindow::setup_menu() {
    auto* file_menu = menuBar()->addMenu(tr("&Fichier"));
    file_menu->addAction(tr("&Recharger"), QKeySequence::Refresh,
                         view_, &QWebEngineView::reload);
    file_menu->addSeparator();
    file_menu->addAction(tr("&Quitter"), QKeySequence::Quit,
                         qApp, &QApplication::quit);

    auto* help_menu = menuBar()->addMenu(tr("&Aide"));
    help_menu->addAction(tr("À &propos"), this, [this] {
        QMessageBox::about(
            this, tr("À propos"),
            tr("Simulateur d'Impact Nucléaire — outil éducatif.\n"
               "Moteur C++ (Glasstone & Dolan), carte Leaflet / OpenStreetMap.\n"
               "Les résultats sont des ordres de grandeur, pas des "
               "prédictions exactes. Aucune vocation militaire.\n\n"
               "Projet INM5151 / INF6150."));
    });
}

}  // namespace projetpilote::app

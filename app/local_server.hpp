#pragma once

#include <QObject>
#include <QString>
#include <QTcpServer>

namespace projetpilote::app {

/**
 * Serveur HTTP statique minimal, lie a 127.0.0.1 sur un port ephemere.
 * Sert le dossier web/ embarque afin que la couche de presentation soit
 * chargee via une origine « http://127.0.0.1:<port> » plutot que
 * « file:// ». Cela retablit le comportement normal du navigateur :
 * chargement des tuiles OpenStreetMap (Referer valide) et requetes
 * reseau sans restriction d'origine.
 *
 * Implementation volontairement simple : GET seulement, connexion fermee
 * apres chaque reponse. Suffisant pour servir des fichiers locaux a une
 * unique fenetre applicative.
 */
class LocalServer : public QObject {
    Q_OBJECT

public:
    explicit LocalServer(const QString& root, QObject* parent = nullptr);

    /** Demarre l'ecoute. Retourne true si le serveur ecoute. */
    bool start();

    /** URL de base, ex. « http://127.0.0.1:53124 ». Vide si non demarre. */
    QString base_url() const;

private slots:
    void on_new_connection();

private:
    QString root_;
    QTcpServer server_;
};

}  // namespace projetpilote::app

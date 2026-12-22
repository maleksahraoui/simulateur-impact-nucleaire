#pragma once

#include <QObject>
#include <QString>

QT_BEGIN_NAMESPACE
class QNetworkAccessManager;
QT_END_NAMESPACE

namespace projetpilote::app {

/**
 * Pont entre le moteur de calcul C++ et la couche de présentation web
 * (carte Leaflet encapsulée dans QWebEngineView). Exposé au JavaScript
 * via QWebChannel sous le nom « engine ».
 *
 * Le JavaScript appelle ces slots ; le moteur C++ (projetpilote::core)
 * effectue les calculs faisant autorité et renvoie du JSON. Conformément
 * à l'ADR-002, c'est ce pont d'appel direct — ni fichier intermédiaire,
 * ni serveur HTTP — qui relie les deux couches.
 */
class SimulationBridge : public QObject {
    Q_OBJECT

public:
    explicit SimulationBridge(QObject* parent = nullptr);

signals:
    /**
     * Émis lorsqu'un géocodage (recherche de ville) aboutit ou échoue.
     * Le JavaScript s'y connecte pour recentrer la carte.
     */
    void geocodeResult(const QString& query, double lat, double lon, bool found);

public slots:
    /**
     * Géocode un nom de lieu via le service Nominatim, en passant par la
     * pile réseau native Qt (pas le navigateur). Cela évite les
     * restrictions d'origine « file:// » du QWebEngineView. Le résultat
     * est renvoyé de façon asynchrone par le signal geocodeResult.
     */
    void geocode(const QString& query);

    /**
     * Retourne le catalogue d'engins (JSON) du moteur C++.
     */
    QString catalog() const;

    /**
     * Calcule un scénario complet. Entrée JSON :
     *   { "name": "...", "density": 4000,
     *     "detonations": [
     *       { "lat": .., "lon": .., "weapon_id": "..",
     *         "yield_kt": .., "burst": "air|surface" } ] }
     * Sortie JSON : scénario sérialisé (détonations + anneaux + victimes).
     */
    QString simulate(const QString& request_json) const;

    /**
     * Exporte un rapport HTML autonome via une boîte de dialogue native
     * « Enregistrer sous ». Retourne le chemin écrit, ou une chaîne vide
     * si l'utilisateur annule. Le scénario est fourni en JSON.
     */
    QString exportHtmlReport(const QString& scenario_json) const;

    /**
     * Exporte les données de la simulation en JSON via une boîte de dialogue
     * native « Enregistrer sous ». Retourne le chemin écrit, ou une chaîne
     * vide si l'utilisateur annule. À la différence de saveScenario, l'export
     * laisse l'utilisateur choisir l'emplacement et n'alimente pas l'historique.
     */
    QString exportJson(const QString& scenario_json) const;

    /**
     * Sauvegarde une simulation (JSON) dans le dossier applicatif local.
     * Le nom de fichier dérive du champ « name » du scénario. Retourne le
     * nom du fichier écrit (alimente l'historique), ou une chaîne vide.
     */
    QString saveScenario(const QString& scenario_json) const;

    /**
     * Liste les simulations sauvegardées. Sortie JSON :
     *   [ { "file": "...", "name": "...", "points": N } ]
     * triée du plus récent au plus ancien.
     */
    QString listScenarios() const;

    /**
     * Charge une simulation sauvegardée par nom de fichier (tel que listé
     * par listScenarios). Retourne son contenu JSON, ou une chaîne vide.
     */
    QString loadScenario(const QString& file) const;

private:
    QNetworkAccessManager* net_;
};

}  // namespace projetpilote::app

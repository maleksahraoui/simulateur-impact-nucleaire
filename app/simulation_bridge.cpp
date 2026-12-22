#include "simulation_bridge.hpp"

#include "projetpilote/core/casualty_estimator.hpp"
#include "projetpilote/core/scenario.hpp"
#include "projetpilote/core/scenario_json.hpp"
#include "projetpilote/core/weapon.hpp"

#include <QDir>
#include <QFile>
#include <QFileDialog>
#include <QNetworkAccessManager>
#include <QNetworkReply>
#include <QNetworkRequest>
#include <QStandardPaths>
#include <QTextStream>
#include <QUrl>
#include <QUrlQuery>

#include <nlohmann/json.hpp>

namespace projetpilote::app {

using namespace projetpilote::core;

namespace {
/** Dossier applicatif des simulations sauvegardées (créé au besoin). */
QString scenarios_dir() {
    QString base =
        QStandardPaths::writableLocation(QStandardPaths::AppDataLocation);
    if (base.isEmpty()) {
        base = QDir::homePath() + QStringLiteral("/.rayon5");
    }
    QDir dir(base + QStringLiteral("/scenarios"));
    if (!dir.exists()) {
        dir.mkpath(QStringLiteral("."));
    }
    return dir.absolutePath();
}

/** Nom de fichier sûr dérivé d'un nom de simulation. */
QString safe_name(const QString& name) {
    QString s;
    for (const QChar c : name) {
        s += c.isLetterOrNumber() ? c : QChar('_');
    }
    return s.isEmpty() ? QStringLiteral("simulation") : s;
}
}  // namespace

SimulationBridge::SimulationBridge(QObject* parent)
    : QObject(parent), net_(new QNetworkAccessManager(this)) {}

void SimulationBridge::geocode(const QString& query) {
    QUrl url(QStringLiteral("https://nominatim.openstreetmap.org/search"));
    QUrlQuery q;
    q.addQueryItem(QStringLiteral("format"), QStringLiteral("json"));
    q.addQueryItem(QStringLiteral("limit"), QStringLiteral("1"));
    q.addQueryItem(QStringLiteral("q"), query);
    url.setQuery(q);

    QNetworkRequest req(url);
    // Nominatim exige un User-Agent identifiant l'application.
    req.setHeader(QNetworkRequest::UserAgentHeader,
                  QStringLiteral("NuclearImpactSimulator/0.1 (educatif, INM5151)"));
    req.setRawHeader("Accept-Language", "fr");

    QNetworkReply* reply = net_->get(req);
    connect(reply, &QNetworkReply::finished, this, [this, reply, query]() {
        double lat = 0.0, lon = 0.0;
        bool found = false;
        if (reply->error() == QNetworkReply::NoError) {
            try {
                const auto doc = nlohmann::json::parse(
                    reply->readAll().toStdString());
                if (doc.is_array() && !doc.empty()) {
                    lat = std::stod(doc[0].value("lat", std::string{"0"}));
                    lon = std::stod(doc[0].value("lon", std::string{"0"}));
                    found = true;
                }
            } catch (...) {
                found = false;
            }
        }
        emit geocodeResult(query, lat, lon, found);
        reply->deleteLater();
    });
}

QString SimulationBridge::catalog() const {
    nlohmann::json arr = nlohmann::json::array();
    for (const auto& w : default_weapon_catalog()) {
        arr.push_back(w);
    }
    return QString::fromStdString(arr.dump());
}

QString SimulationBridge::simulate(const QString& request_json) const {
    nlohmann::json req;
    try {
        req = nlohmann::json::parse(request_json.toStdString());
    } catch (...) {
        return QStringLiteral(R"({"error":"requête JSON invalide"})");
    }

    Scenario scenario;
    scenario.name = req.value("name", std::string{"Simulation"});

    for (const auto& d : req.value("detonations", nlohmann::json::array())) {
        const double lat = d.value("lat", 0.0);
        const double lon = d.value("lon", 0.0);
        const std::string burst_s = d.value("burst", std::string{"air"});
        const std::string weapon_id = d.value("weapon_id", std::string{});

        double yield_kt = d.value("yield_kt", 0.0);
        if (yield_kt <= 0.0) {
            if (const Weapon* w =
                    find_weapon(default_weapon_catalog(), weapon_id)) {
                yield_kt = w->yield_kt;
            }
        }
        const BurstType burst =
            (burst_s == "surface") ? BurstType::Surface : BurstType::Air;
        scenario.detonations.push_back({{lat, lon}, yield_kt, burst, weapon_id});
    }

    CasualtyParams params;
    params.population_density_per_km2 = req.value("density", 4000.0);

    return QString::fromStdString(scenario_to_json(scenario, params).dump());
}

QString SimulationBridge::exportHtmlReport(const QString& scenario_json) const {
    const QString path = QFileDialog::getSaveFileName(
        nullptr, QObject::tr("Exporter le rapport HTML"),
        QStringLiteral("rapport.html"),
        QObject::tr("Document HTML (*.html)"));
    if (path.isEmpty()) {
        return QString{};
    }

    // Le rendu HTML détaillé est produit côté présentation (report.js) ;
    // ici on reçoit le HTML final déjà assemblé dans scenario_json.html
    // ou, à défaut, on écrit le JSON brut encadré. On privilégie le HTML.
    nlohmann::json doc;
    try {
        doc = nlohmann::json::parse(scenario_json.toStdString());
    } catch (...) {
        return QString{};
    }

    QFile file(path);
    if (!file.open(QIODevice::WriteOnly | QIODevice::Text)) {
        return QString{};
    }
    QTextStream out(&file);
    if (doc.contains("html")) {
        out << QString::fromStdString(doc["html"].get<std::string>());
    } else {
        out << QString::fromStdString(doc.dump(2));
    }
    file.close();
    return path;
}

QString SimulationBridge::exportJson(const QString& scenario_json) const {
    const QString path = QFileDialog::getSaveFileName(
        nullptr, QObject::tr("Exporter en JSON"),
        QStringLiteral("simulation.json"),
        QObject::tr("Fichier JSON (*.json)"));
    if (path.isEmpty()) {
        return QString{};
    }
    QFile file(path);
    if (!file.open(QIODevice::WriteOnly | QIODevice::Text)) {
        return QString{};
    }
    QTextStream out(&file);
    out << scenario_json;
    file.close();
    return path;
}

QString SimulationBridge::saveScenario(const QString& scenario_json) const {
    nlohmann::json doc;
    try {
        doc = nlohmann::json::parse(scenario_json.toStdString());
    } catch (...) {
        return QString{};
    }
    const QString name =
        QString::fromStdString(doc.value("name", std::string{"simulation"}));
    const QString file = safe_name(name) + QStringLiteral(".json");

    QFile f(scenarios_dir() + QStringLiteral("/") + file);
    if (!f.open(QIODevice::WriteOnly | QIODevice::Text)) {
        return QString{};
    }
    QTextStream out(&f);
    out << QString::fromStdString(doc.dump(2));
    f.close();
    return file;
}

QString SimulationBridge::listScenarios() const {
    nlohmann::json arr = nlohmann::json::array();
    QDir dir(scenarios_dir());
    const auto files = dir.entryList(QStringList{QStringLiteral("*.json")},
                                     QDir::Files, QDir::Time);
    for (const QString& f : files) {
        nlohmann::json item;
        item["file"] = f.toStdString();
        std::string name = f.toStdString();
        int points = 0;
        QFile qf(dir.absoluteFilePath(f));
        if (qf.open(QIODevice::ReadOnly | QIODevice::Text)) {
            try {
                const auto d = nlohmann::json::parse(qf.readAll().toStdString());
                name = d.value("name", name);
                if (d.contains("detonations")) {
                    points = static_cast<int>(d["detonations"].size());
                }
            } catch (...) {
            }
            qf.close();
        }
        item["name"] = name;
        item["points"] = points;
        arr.push_back(item);
    }
    return QString::fromStdString(arr.dump());
}

QString SimulationBridge::loadScenario(const QString& file) const {
    QFile f(scenarios_dir() + QStringLiteral("/") + file);
    if (!f.open(QIODevice::ReadOnly | QIODevice::Text)) {
        return QString{};
    }
    const QString content = QString::fromUtf8(f.readAll());
    f.close();
    return content;
}

}  // namespace projetpilote::app

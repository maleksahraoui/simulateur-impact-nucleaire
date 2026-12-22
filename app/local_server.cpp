#include "local_server.hpp"

#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QHostAddress>
#include <QMimeDatabase>
#include <QTcpSocket>
#include <QUrl>

namespace projetpilote::app {

LocalServer::LocalServer(const QString& root, QObject* parent)
    : QObject(parent), root_(QDir(root).absolutePath()) {
    connect(&server_, &QTcpServer::newConnection,
            this, &LocalServer::on_new_connection);
}

bool LocalServer::start() {
    // Port ephemere (0) attribue par le systeme, sur la boucle locale.
    return server_.listen(QHostAddress::LocalHost, 0);
}

QString LocalServer::base_url() const {
    if (!server_.isListening()) {
        return QString{};
    }
    return QStringLiteral("http://127.0.0.1:%1").arg(server_.serverPort());
}

void LocalServer::on_new_connection() {
    while (QTcpSocket* socket = server_.nextPendingConnection()) {
        connect(socket, &QTcpSocket::readyRead, this, [this, socket]() {
            const QByteArray request = socket->readAll();
            if (!request.startsWith("GET ")) {
                socket->disconnectFromHost();
                return;
            }

            // Extraction du chemin demande.
            const int sp1 = request.indexOf(' ');
            const int sp2 = request.indexOf(' ', sp1 + 1);
            QString path = QString::fromUtf8(request.mid(sp1 + 1, sp2 - sp1 - 1));
            path = QUrl(path).path();  // retire la query string
            if (path.isEmpty() || path == "/") {
                path = "/index.html";
            }

            // Resolution securisee a l'interieur de root_ (anti-traversee).
            const QString candidate =
                QDir(root_).absoluteFilePath('.' + path);
            const QString resolved = QFileInfo(candidate).absoluteFilePath();

            QByteArray body;
            QByteArray status = "200 OK";
            QByteArray content_type = "application/octet-stream";

            if (!resolved.startsWith(root_) || !QFileInfo::exists(resolved)) {
                status = "404 Not Found";
                body = "404";
                content_type = "text/plain";
            } else {
                QFile file(resolved);
                if (file.open(QIODevice::ReadOnly)) {
                    body = file.readAll();
                    content_type = QMimeDatabase()
                                       .mimeTypeForFile(resolved)
                                       .name()
                                       .toUtf8();
                } else {
                    status = "403 Forbidden";
                    body = "403";
                    content_type = "text/plain";
                }
            }

            QByteArray response;
            response += "HTTP/1.1 " + status + "\r\n";
            response += "Content-Type: " + content_type + "\r\n";
            response += "Content-Length: " + QByteArray::number(body.size()) + "\r\n";
            response += "Cache-Control: no-store\r\n";
            response += "Connection: close\r\n\r\n";
            response += body;

            socket->write(response);
            socket->flush();
            socket->disconnectFromHost();
        });
        connect(socket, &QTcpSocket::disconnected,
                socket, &QObject::deleteLater);
    }
}

}  // namespace projetpilote::app

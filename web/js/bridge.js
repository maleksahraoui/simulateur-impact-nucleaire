// Pont optionnel vers le moteur C++ natif (version bureau Qt).
//
// En mode bureau, Qt WebEngine injecte window.qt.webChannelTransport.
// On établit alors un QWebChannel et on expose le moteur C++ sous
// window.NATIVE_ENGINE. En mode autonome (navigateur), rien ne se passe
// et l'application utilise sa physique JavaScript locale (identique aux
// formules du moteur C++).

window.NATIVE_ENGINE = null;

(function () {
  if (!window.qt || !window.qt.webChannelTransport) {
    return;  // mode autonome navigateur
  }
  // Charge qwebchannel.js fourni par Qt, puis établit le canal.
  const s = document.createElement('script');
  s.src = 'qrc:///qtwebchannel/qwebchannel.js';
  s.onload = function () {
    /* global QWebChannel */
    new QWebChannel(window.qt.webChannelTransport, function (channel) {
      window.NATIVE_ENGINE = channel.objects.engine;
      console.info('Moteur C++ natif connecté via QWebChannel.');
      document.dispatchEvent(new Event('native-engine-ready'));
    });
  };
  document.head.appendChild(s);
})();

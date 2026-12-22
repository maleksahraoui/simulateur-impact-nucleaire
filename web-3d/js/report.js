// Génération du rapport HTML autonome (export).
// Produit un document HTML complet, sourcé, ouvrable dans tout navigateur
// sans dépendre de l'application.

function buildHtmlReport(scenario) {
  const d = scenario.detonations;
  const cas = scenario.casualties;
  const now = scenario.timestamp || '';
  const COLORS = { fireball: '#e8443b', overpressure: '#f08a24', radiation: '#7b5cd6', thermal: '#e6c84a' };

  // Localisation : premier lieu nommé trouvé, sinon coordonnées.
  const places = d.map(x => x.place).filter(Boolean);
  const locLabel = places.length ? [...new Set(places)].join(', ')
    : (d[0] ? `${d[0].center.lat.toFixed(4)}, ${d[0].center.lon.toFixed(4)}` : '—');

  const detCards = d.map((det, i) => {
    const w = det.weapon ? det.weapon.name : 'Engin personnalisé';
    const where = det.place
      ? `${det.place} <span class="coord">(${det.center.lat.toFixed(4)}, ${det.center.lon.toFixed(4)})</span>`
      : `${det.center.lat.toFixed(4)}, ${det.center.lon.toFixed(4)}`;
    const maxR = Math.max(...det.rings.map(r => r.radius_m));
    const bars = det.rings
      .slice().sort((a, b) => a.radius_m - b.radius_m)
      .map(r => `
        <div class="ring">
          <span class="rname"><i style="background:${COLORS[r.type] || '#888'}"></i>${r.label}</span>
          <span class="rbar"><span style="width:${Math.round((r.radius_m / maxR) * 100)}%;background:${COLORS[r.type] || '#888'}"></span></span>
          <span class="rval">${(r.radius_m / 1000).toFixed(2)} km</span>
        </div>`).join('');
    return `
      <article class="card">
        <header><span class="badge">${i + 1}</span>
          <div><h3>${w} · ${det.yield_kt} kt</h3>
            <p class="loc">📍 ${where} — détonation ${det.burst === 'air' ? 'aérienne' : 'au sol'}</p></div>
        </header>
        ${bars}
      </article>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rayon 5 — Rapport : ${scenario.name || 'Simulation'}</title>
<style>
  :root{--ink:#1c2533;--muted:#5a6b80;--accent:#c0392b;--line:#e1e7f0;--bg:#f6f8fc}
  *{box-sizing:border-box}
  body{font-family:system-ui,'Segoe UI',Roboto,sans-serif;margin:0;background:var(--bg);color:var(--ink);line-height:1.55}
  .wrap{max-width:840px;margin:0 auto;padding:0 1.2rem 3rem}
  .hero{background:linear-gradient(135deg,#1c2840,#3a1d22);color:#fff;padding:2.2rem 1.2rem;margin-bottom:1.5rem}
  .hero .wrap{padding-bottom:0}
  .brand{font-size:.8rem;letter-spacing:3px;text-transform:uppercase;color:#ffd479}
  .hero h1{margin:.2rem 0 .3rem;font-size:2rem;background:linear-gradient(90deg,#ff6b5b,#ffd479);-webkit-background-clip:text;background-clip:text;color:transparent}
  .hero .meta{color:#b9c5d8;font-size:.9rem}
  .loc-big{font-size:1.05rem;margin-top:.6rem;color:#fff}
  .warn{background:#fff7e0;border-left:4px solid #e6c84a;padding:.85rem 1rem;border-radius:6px;margin:1.2rem 0;font-size:.92rem}
  h2{font-size:.8rem;text-transform:uppercase;letter-spacing:1.5px;color:var(--muted);margin:2rem 0 .8rem;border-bottom:1px solid var(--line);padding-bottom:.4rem}
  .stats{display:flex;gap:1rem;flex-wrap:wrap}
  .stats .s{flex:1;min-width:150px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:1rem}
  .stats .s b{display:block;font-size:1.9rem;color:var(--accent);line-height:1.1}
  .stats .s span{font-size:.82rem;color:var(--muted)}
  .card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:1rem 1.1rem;margin-bottom:1rem;box-shadow:0 2px 10px rgba(20,30,50,.05)}
  .card header{display:flex;gap:.8rem;align-items:center;margin-bottom:.8rem}
  .badge{width:30px;height:30px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-weight:700;flex-shrink:0}
  .card h3{margin:0;font-size:1.05rem}
  .loc{margin:.1rem 0 0;font-size:.85rem;color:var(--muted)}
  .coord{color:#9aa7ba;font-size:.85em}
  .ring{display:flex;align-items:center;gap:.7rem;margin:.35rem 0;font-size:.9rem}
  .rname{width:160px;display:flex;align-items:center;gap:.45rem}
  .rname i{width:12px;height:12px;border-radius:3px;display:inline-block}
  .rbar{flex:1;height:10px;background:#eef1f6;border-radius:5px;overflow:hidden}
  .rbar span{display:block;height:100%;border-radius:5px}
  .rval{width:70px;text-align:right;font-variant-numeric:tabular-nums;color:var(--muted)}
  footer{margin-top:2.5rem;padding-top:1rem;border-top:1px solid var(--line);font-size:.82rem;color:var(--muted)}
</style></head><body>
<div class="hero"><div class="wrap">
  <div class="brand">Rayon 5</div>
  <h1>${scenario.name || 'Simulation'}</h1>
  <div class="meta">Rapport généré le ${now}</div>
  <div class="loc-big">📍 ${locLabel}</div>
</div></div>
<div class="wrap">
  <div class="warn">⚠ <strong>Ordres de grandeur à but éducatif</strong>, non des prédictions exactes.
  Marge d'incertitude : ± ${Math.round((cas.uncertaintyFraction || 0.5) * 100)} %. Aucune vocation militaire.</div>

  <h2>Conséquences humaines estimées</h2>
  <div class="stats">
    <div class="s"><b>${formatMagnitude(cas.affected)}</b><span>Population affectée</span></div>
    <div class="s"><b>${formatMagnitude(cas.fatalities)}</b><span>Décès estimés</span></div>
    <div class="s"><b>${Math.round(cas.areaKm2).toLocaleString('fr-CA')} km²</b><span>Surface touchée</span></div>
  </div>

  <h2>Détonation${d.length > 1 ? 's' : ''} (${d.length})</h2>
  ${detCards}

  <footer>
    <strong>Sources :</strong> formules de Glasstone &amp; Dolan,
    « The Effects of Nuclear Weapons » (1977) ; population SimpleMaps ;
    cartographie OpenStreetMap · géocodage Nominatim.<br>
    Produit par <strong>Rayon 5</strong> — projet éducatif INM5151 / INF6150.
  </footer>
</div>
</body></html>`;
}

function downloadHtmlReport(scenario) {
  const html = buildHtmlReport(scenario);

  // Mode bureau : enregistrement natif via le moteur C++ (boîte de dialogue
  // « Enregistrer sous »). Le HTML assemblé est transmis dans le champ
  // « html » du payload.
  if (window.NATIVE_ENGINE && typeof window.NATIVE_ENGINE.exportHtmlReport === 'function') {
    const payload = JSON.stringify({ name: scenario.name, html });
    window.NATIVE_ENGINE.exportHtmlReport(payload, function (path) {
      if (path) flash('Rapport enregistré : ' + path);
    });
    return;
  }

  // Mode autonome navigateur : téléchargement classique.
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safe = (scenario.name || 'simulation').replace(/[^a-z0-9-]+/gi, '-');
  a.href = url;
  a.download = `rapport-${safe}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

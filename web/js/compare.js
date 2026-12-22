// Comparaison de deux simulations (US-12).
// Module extrait de app.js pour isoler la fonctionnalité. Lit le scénario A
// mémorisé (state.saved) et le scénario courant B (currentScenario()), puis
// affiche un tableau comparatif animé. S'appuie sur les fonctions globales
// state, currentScenario, formatMagnitude.

function openComparison() {
  if (!state.saved || !state.detonations.length) {
    flash('Sauvegardez un scénario A, puis créez un scénario B à comparer.');
    return;
  }
  const a = state.saved;
  const b = currentScenario();

  const metrics = [
    { key: 'affected', label: 'Population affectée', fmt: formatMagnitude },
    { key: 'fatalities', label: 'Décès estimés', fmt: formatMagnitude },
    { key: 'severe', label: 'Blessés graves', fmt: formatMagnitude },
    { key: 'light', label: 'Blessés légers', fmt: formatMagnitude },
    { key: 'areaKm2', label: 'Surface touchée (km²)',
      fmt: (v) => Math.round(v).toLocaleString('fr-CA') },
  ];

  const head = `
    <div class="cmp-grid">
      <div class="cmp-col a"><span class="cmp-tag">A</span><h3>${a.name}</h3>
        <p>${a.detonations.length} détonation(s)</p></div>
      <div class="cmp-col b"><span class="cmp-tag">B</span><h3>${b.name}</h3>
        <p>${b.detonations.length} détonation(s)</p></div>
    </div>`;

  const rows = metrics.map(m => {
    const va = a.casualties[m.key] || 0;
    const vb = b.casualties[m.key] || 0;
    const max = Math.max(va, vb, 1);
    const pa = Math.round((va / max) * 100);
    const pb = Math.round((vb / max) * 100);
    return `
      <div class="cmp-metric">
        <div class="cmp-mlabel">${m.label}</div>
        <div class="cmp-row">
          <div class="cmp-track"><div class="cmp-fill a" data-w="${pa}"></div></div>
          <div class="cmp-num">${m.fmt(va)}</div>
        </div>
        <div class="cmp-row">
          <div class="cmp-track"><div class="cmp-fill b" data-w="${pb}"></div></div>
          <div class="cmp-num">${m.fmt(vb)}</div>
        </div>
      </div>`;
  }).join('');

  document.getElementById('compare-body').innerHTML = head + rows;
  const modal = document.getElementById('compare-modal');
  modal.style.display = 'flex';
  modal.classList.remove('open'); void modal.offsetWidth; modal.classList.add('open');

  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('#compare-body .cmp-fill').forEach(el => {
      el.style.width = el.getAttribute('data-w') + '%';
    });
  }));
}

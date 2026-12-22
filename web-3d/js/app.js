// Simulateur d'Impact Nucléaire — application principale.
// Architecture : la carte 3D (MapLibre + Three.js, voir map3d.js) capture
// les interactions et dessine les zones ; le calcul des effets et
// l'estimation des victimes suivent les mêmes formules que le moteur C++
// (Glasstone & Dolan). Dans la version bureau Qt, ce calcul est délégué au
// moteur C++ via QWebChannel ; ici, en mode autonome, il est exécuté
// localement pour l'interactivité.

const state = {
  detonations: [],     // [{ center, yield_kt, burst, weapon_id, weapon, rings }]
  mode: 'simple',      // 'simple' | 'multi'
  density: 4000,
  saved: null,         // scénario A mémorisé pour la comparaison
  heatmap: false,      // carte de chaleur active (UC-21)
  realtime: false,     // régénération auto à chaque changement (UC-25)
};

function onMapClick(lat, lon) {
  const det = makeDetonation(lat, lon);
  if (state.mode === 'simple') {
    state.detonations = [det];
  } else {
    state.detonations.push(det);
  }
  render(true);
  reverseGeocode(det);
}

// Récupère le nom du lieu (ville) du point d'impact, pour le rapport et
// le panneau. Best-effort : nécessite le réseau, échoue silencieusement.
async function reverseGeocode(det) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${det.center.lat}&lon=${det.center.lon}`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'fr' } });
    const d = await res.json();
    const a = d.address || {};
    det.place = a.city || a.town || a.village || a.municipality ||
                a.county || (d.display_name || '').split(',')[0] || null;
    if (det.place) {
      const el = document.getElementById('place-name');
      if (el && state.detonations[state.detonations.length - 1] === det) {
        el.textContent = det.place;
        el.style.display = 'block';
      }
    }
  } catch (e) { /* best effort */ }
}

// --------------------------------------------------------- détonations
function makeDetonation(lat, lon) {
  const weaponId = document.getElementById('weapon').value;
  const burst = document.getElementById('burst').value;
  let yieldKt;
  let weapon = null;
  if (weaponId === 'custom') {
    yieldKt = Math.max(0.1, parseFloat(document.getElementById('custom-yield').value) || 15);
  } else {
    weapon = findWeapon(weaponId);
    yieldKt = weapon ? weapon.yield_kt : 15;
  }
  return {
    center: { lat, lon },
    yield_kt: yieldKt,
    burst,
    weapon_id: weaponId,
    weapon,
    rings: effectRings(yieldKt, burst),
  };
}

// Recalcule les anneaux de toutes les détonations (après changement de
// paramètre) sans changer leurs centres.
function recomputeAll() {
  for (const d of state.detonations) {
    d.rings = effectRings(d.yield_kt, d.burst);
  }
}

// ----------------------------------------------------------- rendu carte
// Effets DOM de détonation (le rendu cartographique — zones, onde de choc,
// champignon 3D — est pris en charge par Map3D) : éclair plein écran,
// secousse et son.
function detonationEffect(yieldKt) {
  const flash = document.getElementById('map-flash');
  if (flash) { flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); }
  const wrap = document.getElementById('map-wrap');
  if (wrap) { wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake'); }
  if (typeof playBoom === 'function') playBoom(yieldKt);
}

function render(animate) {
  Map3D.render(state.detonations, animate);
  if (state.heatmap) Map3D.setHeatmap(state.detonations, true);  // UC-21
  if (animate) {
    for (const d of state.detonations) detonationEffect(d.yield_kt);
  }
  updatePanel(animate);
}

// ----------------------------------------------------------- panneau
function updatePanel(animate) {
  const has = state.detonations.length > 0;
  document.getElementById('empty-hint').style.display = has ? 'none' : 'block';
  document.getElementById('results').style.display = has ? 'block' : 'none';
  if (!has) return;

  // Légende des effets (depuis la première détonation).
  const first = state.detonations[0];
  const legend = document.getElementById('legend');
  legend.innerHTML = '';
  for (const r of first.rings) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="swatch" style="background:${r.color}"></span>
      <span class="lbl">${r.label}</span>
      <span class="val">${(r.radius_m / 1000).toFixed(2)} km</span>`;
    legend.appendChild(li);
  }

  // Estimation des victimes (valeur immédiate + animation « pop »).
  const est = estimateCasualties(state.detonations, { densityPerKm2: state.density });
  setStat('stat-affected', formatMagnitude(est.affected), animate);
  setStat('stat-fatalities', formatMagnitude(est.fatalities), animate);
  setStat('stat-severe', formatMagnitude(est.severe), animate);
  setStat('stat-light', formatMagnitude(est.light), animate);
  setStat('stat-area', Math.round(est.areaKm2) + ' km²', animate);

  // Statistiques globales (UC-20).
  const gs = computeGlobalStats(state.detonations);
  setStat('stat-nzones', gs.nzones, animate);
  setStat('stat-surface', Math.round(gs.surfaceKm2).toLocaleString('fr-CA'), animate);
  setStat('stat-intensity', gs.intensity.toFixed(1), animate);

  document.getElementById('det-count').textContent = state.detonations.length;
  state._lastEstimate = est;
}

// Met à jour une statistique ; déclenche l'animation « pop » seulement
// lors d'une nouvelle détonation (pas à chaque cran du curseur de densité).
function setStat(id, value, animate) {
  const el = document.getElementById(id);
  el.textContent = value;
  if (!animate) return;
  el.classList.remove('pop');
  void el.offsetWidth;  // force le redémarrage de l'animation
  el.classList.add('pop');
}

// ----------------------------------------------------------- scénario
function currentScenario() {
  return {
    name: document.getElementById('scenario-name').value || 'Simulation',
    timestamp: new Date().toLocaleString('fr-CA'),
    detonations: state.detonations,
    casualties: state._lastEstimate ||
      estimateCasualties(state.detonations, { densityPerKm2: state.density }),
  };
}

// ----------------------------------------------------------- recherche ville
// Place le point d'impact sur les coordonnées trouvées.
function placeFoundCity(lat, lon) {
  Map3D.setView(lat, lon, 12);
  onMapClick(lat, lon);
}

async function searchCity(q) {
  if (!q.trim()) return;

  // Mode bureau : géocodage via le moteur C++ natif (pile réseau Qt),
  // qui contourne les restrictions d'origine file:// du navigateur.
  if (window.NATIVE_ENGINE && typeof window.NATIVE_ENGINE.geocode === 'function') {
    window.NATIVE_ENGINE.geocode(q);  // résultat reçu par geocodeResult
    return;
  }

  // Mode autonome navigateur : requête fetch classique.
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'fr' } });
    const data = await res.json();
    if (data.length) {
      placeFoundCity(parseFloat(data[0].lat), parseFloat(data[0].lon));
    } else {
      flash('Ville introuvable.');
    }
  } catch (e) {
    flash('Recherche indisponible (hors ligne). Cliquez sur la carte.');
  }
}

function flash(msg) {
  const el = document.getElementById('flash');
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 3500);
}

// ----------------------------------------------------------- contrôles
function bindControls() {
  document.getElementById('weapon').addEventListener('change', (e) => {
    document.getElementById('custom-yield-row').style.display =
      e.target.value === 'custom' ? 'flex' : 'none';
  });

  // Mode simple / multi-frappes.
  document.querySelectorAll('input[name="mode"]').forEach(r => {
    r.addEventListener('change', (e) => { state.mode = e.target.value; });
  });

  // Densité de population.
  const dens = document.getElementById('density');
  dens.addEventListener('input', (e) => {
    state.density = parseInt(e.target.value, 10);
    document.getElementById('density-val').textContent =
      state.density.toLocaleString('fr-CA');
    if (state.detonations.length) updatePanel();
  });

  // Recalcul si on change engin/altitude et qu'il y a déjà des détonations
  // (applique les nouveaux paramètres à la dernière détonation posée).
  document.getElementById('apply-params').addEventListener('click', () => {
    if (!state.detonations.length) { flash('Posez d\'abord un point sur la carte.'); return; }
    const last = state.detonations[state.detonations.length - 1];
    const fresh = makeDetonation(last.center.lat, last.center.lon);
    state.detonations[state.detonations.length - 1] = fresh;
    render(true);
  });

  document.getElementById('search-btn').addEventListener('click', () =>
    searchCity(document.getElementById('search').value));
  document.getElementById('search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') searchCity(e.target.value);
  });

  document.getElementById('clear').addEventListener('click', () => {
    state.detonations = []; render();
  });

  document.getElementById('export').addEventListener('click', () => {
    if (!state.detonations.length) { flash('Rien à exporter.'); return; }
    downloadHtmlReport(currentScenario());
  });

  document.getElementById('save').addEventListener('click', () => {
    const s = currentScenario();
    localStorage.setItem('nukesim-scenario', JSON.stringify(serializeScenario(s)));
    state.saved = s;
    flash('Scénario sauvegardé.');
    document.getElementById('compare').disabled = false;
  });

  document.getElementById('load').addEventListener('click', () => {
    const raw = localStorage.getItem('nukesim-scenario');
    if (!raw) { flash('Aucun scénario sauvegardé.'); return; }
    loadScenario(JSON.parse(raw));
  });

  document.getElementById('compare').addEventListener('click', openComparison);

  document.getElementById('export-json').addEventListener('click', () => {
    if (!state.detonations.length) { flash('Rien à exporter.'); return; }
    downloadJson(currentScenario());
  });

  // --- Visualisation avancée ---
  // Régénération auto à chaque changement de paramètre (UC-25).
  const autoApply = () => {
    if (state.realtime && state.detonations.length) {
      const last = state.detonations[state.detonations.length - 1];
      state.detonations[state.detonations.length - 1] =
        makeDetonation(last.center.lat, last.center.lon);
      render(true);
    }
  };
  document.getElementById('burst').addEventListener('change', autoApply);
  document.getElementById('weapon').addEventListener('change', autoApply);
  document.getElementById('realtime-toggle').addEventListener('change', (e) => {
    state.realtime = e.target.checked;
  });

  // Carte de chaleur (UC-21).
  document.getElementById('heatmap-toggle').addEventListener('change', (e) => {
    state.heatmap = e.target.checked;
    Map3D.setHeatmap(state.detonations, state.heatmap);
  });

  // Filtres d'affichage par type d'effet (UC-22).
  buildZoneFilters(document.getElementById('zone-filters'), () => {
    Map3D.filterLabels(hiddenZoneLabels());
  });

  // Infrastructures proches via Overpass (UC-23).
  document.getElementById('infra-btn').addEventListener('click', async () => {
    if (!state.detonations.length) { flash('Posez d\'abord un point sur la carte.'); return; }
    const c = state.detonations[state.detonations.length - 1].center;
    flash('Recherche des infrastructures…');
    try {
      const geo = await fetchInfrastructures(c.lat, c.lon, 8000);
      Map3D.setInfrastructures(geo);
      flash(`${geo.features.length} infrastructure(s) affichée(s).`);
    } catch (e) {
      flash('Service Overpass indisponible.');
    }
  });
}

// Export des données de la simulation au format JSON (UC-16, correctif S2).
function downloadJson(scenario) {
  const data = JSON.stringify(serializeScenario(scenario), null, 2);
  if (window.NATIVE_ENGINE && typeof window.NATIVE_ENGINE.exportJson === 'function') {
    window.NATIVE_ENGINE.exportJson(data, (path) => {
      flash(path ? 'Données JSON exportées.' : 'Export annulé.');
    });
    return;
  }
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `simulation-${(scenario.name || 'sim').replace(/\s+/g, '_')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Sérialisation minimale (données pures, sans objets de la carte).
function serializeScenario(s) {
  return {
    name: s.name,
    detonations: s.detonations.map(d => ({
      center: d.center, yield_kt: d.yield_kt, burst: d.burst, weapon_id: d.weapon_id,
    })),
  };
}

function loadScenario(data) {
  state.detonations = data.detonations.map(d => {
    const weapon = d.weapon_id && d.weapon_id !== 'custom' ? findWeapon(d.weapon_id) : null;
    return { center: d.center, yield_kt: d.yield_kt, burst: d.burst,
             weapon_id: d.weapon_id, weapon, rings: effectRings(d.yield_kt, d.burst) };
  });
  if (state.detonations.length) {
    Map3D.setView(state.detonations[0].center.lat, state.detonations[0].center.lon, 11);
  }
  render(true);
  flash('Scénario chargé.');
}

// ----------------------------------------------------------- comparaison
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
    { key: 'areaKm2', label: 'Surface touchée (km²)', fmt: (v) => Math.round(v).toLocaleString('fr-CA') },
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

  // Animation des barres : largeur 0 -> cible (transition CSS).
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('#compare-body .cmp-fill').forEach(el => {
      el.style.width = el.getAttribute('data-w') + '%';
    });
  }));
}

// Connexion au signal de géocodage du moteur natif dès qu'il est prêt
// (mode bureau). Enregistré au niveau module pour précéder le callback
// asynchrone de QWebChannel.
document.addEventListener('native-engine-ready', () => {
  if (window.NATIVE_ENGINE && window.NATIVE_ENGINE.geocodeResult) {
    window.NATIVE_ENGINE.geocodeResult.connect((query, lat, lon, found) => {
      if (found) placeFoundCity(lat, lon);
      else flash('Ville introuvable.');
    });
  }
});

// ----------------------------------------------------------- thème & son
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem('nukesim-theme', theme); } catch (e) {}
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = theme === 'light' ? '🌙' : '☀️';
}

function initTheme() {
  let theme = 'dark';
  try { theme = localStorage.getItem('nukesim-theme') || 'dark'; } catch (e) {}
  applyTheme(theme);
}

// Icône du bouton de bascule selon la vue active.
function updateViewButton(view) {
  const btn = document.getElementById('view-toggle');
  if (!btn) return;
  btn.textContent = view === '3d' ? '🏙️' : '🗺️';
  btn.title = view === '3d' ? 'Vue 3D — basculer en 2D' : 'Vue 2D — basculer en 3D';
}

// ----------------------------------------------------------- démarrage
window.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'light' ? 'dark' : 'light');
  });
  const muteBtn = document.getElementById('mute-toggle');
  if (muteBtn) muteBtn.addEventListener('click', () => {
    const muted = toggleMute();
    muteBtn.textContent = muted ? '🔇' : '🔊';
    muteBtn.title = muted ? 'Son coupé' : 'Son activé';
  });
  const viewBtn = document.getElementById('view-toggle');
  if (viewBtn) viewBtn.addEventListener('click', () => {
    updateViewButton(Map3D.toggleView());
  });
  // Remplir le catalogue.
  const sel = document.getElementById('weapon');
  for (const w of WEAPON_CATALOG) {
    const o = document.createElement('option');
    o.value = w.id;
    o.textContent = `${w.name} — ${w.yield_kt} kt (${w.country}, ${w.era})`;
    sel.appendChild(o);
  }
  const custom = document.createElement('option');
  custom.value = 'custom'; custom.textContent = 'Puissance personnalisée…';
  sel.appendChild(custom);

  bindControls();
  document.getElementById('compare-close').addEventListener('click', () => {
    document.getElementById('compare-modal').style.display = 'none';
  });

  // Champignon 3D optionnel (préférence persistée par Map3D).
  const mushroomBox = document.getElementById('mushroom-toggle');
  if (mushroomBox) {
    mushroomBox.checked = Map3D.isMushroomEnabled();
    mushroomBox.addEventListener('change', (e) => {
      Map3D.setMushroomEnabled(e.target.checked);
    });
  }

  await Map3D.init({ onClick: onMapClick });
  updateViewButton(window.__simState.view);
});

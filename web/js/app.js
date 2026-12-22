// Simulateur d'Impact Nucléaire — application principale.
// Architecture : la carte (Leaflet) capture les interactions ; le calcul
// des effets et l'estimation des victimes suivent les mêmes formules que
// le moteur C++ (Glasstone & Dolan). Dans la version bureau Qt, ce calcul
// est délégué au moteur C++ via QWebChannel ; ici, en mode autonome, il
// est exécuté localement pour l'interactivité.

const state = {
  map: null,
  layers: [],          // couches Leaflet des cercles + marqueurs
  detonations: [],     // [{ center, yield_kt, burst, weapon_id, weapon, rings }]
  mode: 'simple',      // 'simple' | 'multi'
  density: 4000,
  saved: null,         // scénario A mémorisé pour la comparaison
};

// ---------------------------------------------------------------- carte
function initMap() {
  const map = L.map('map', { zoomControl: true }).setView([45.5017, -73.5673], 11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© OpenStreetMap',
  }).addTo(map);
  map.on('click', (e) => onMapClick(e.latlng.lat, e.latlng.lng));
  state.map = map;
}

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
function clearLayers() {
  for (const h of state._raf || []) cancelAnimationFrame(h);
  state._raf = [];
  for (const l of state.layers) state.map.removeLayer(l);
  state.layers = [];
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// Anime le rayon d'un cercle de 0 jusqu'à sa valeur cible.
function animateCircle(circle, target, duration, delay) {
  let start = null;
  const step = (ts) => {
    if (start === null) start = ts;
    const elapsed = ts - start - (delay || 0);
    if (elapsed < 0) { state._raf.push(requestAnimationFrame(step)); return; }
    const t = Math.min(1, elapsed / duration);
    circle.setRadius(target * easeOutCubic(t));
    if (t < 1) state._raf.push(requestAnimationFrame(step));
  };
  state._raf.push(requestAnimationFrame(step));
}

// Onde de choc : un anneau blanc qui jaillit du point et s'efface.
function spawnShockwave(lat, lon, maxR, delay) {
  const wave = L.circle([lat, lon], {
    radius: 0, color: '#fff', weight: 2, opacity: 0, fill: false,
  }).addTo(state.map);
  state.layers.push(wave);
  let start = null;
  const dur = 700;
  const step = (ts) => {
    if (start === null) start = ts;
    const e = ts - start - (delay || 0);
    if (e < 0) { state._raf.push(requestAnimationFrame(step)); return; }
    const t = Math.min(1, e / dur);
    wave.setRadius(maxR * 1.2 * easeOutCubic(t));
    wave.setStyle({ opacity: 0.9 * (1 - t), weight: 2.5 * (1 - t) + 0.3 });
    if (t < 1) state._raf.push(requestAnimationFrame(step));
    else { state.map.removeLayer(wave); }
  };
  state._raf.push(requestAnimationFrame(step));
}

// Boule de feu : éclat lumineux qui enfle puis se résorbe au centre.
function fireballBloom(lat, lon, peakR) {
  const ball = L.circle([lat, lon], {
    radius: 0, color: '#fff6cf', weight: 0,
    fillColor: '#ffd25a', fillOpacity: 0.95,
  }).addTo(state.map);
  state.layers.push(ball);
  let start = null;
  const dur = 520;
  const step = (ts) => {
    if (start === null) start = ts;
    const t = Math.min(1, (ts - start) / dur);
    // enfle vite (0->1 en 35%), puis se résorbe en fondu.
    const grow = Math.min(1, t / 0.35);
    ball.setRadius(peakR * easeOutCubic(grow));
    ball.setStyle({ fillOpacity: 0.95 * (1 - Math.max(0, (t - 0.35) / 0.65)) });
    if (t < 1) state._raf.push(requestAnimationFrame(step));
    else { state.map.removeLayer(ball); }
  };
  state._raf.push(requestAnimationFrame(step));
}

// Effet de détonation complet : éclair plein écran, secousse, double onde
// de choc, boule de feu et son.
function detonationEffect(lat, lon, maxR, yieldKt) {
  const flash = document.getElementById('map-flash');
  if (flash) { flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); }
  const wrap = document.getElementById('map-wrap');
  if (wrap) { wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake'); }
  fireballBloom(lat, lon, maxR * 0.16);
  spawnShockwave(lat, lon, maxR, 0);
  spawnShockwave(lat, lon, maxR, 140);
  if (typeof playBoom === 'function') playBoom(yieldKt);
}

// Marqueur d'impact pulsant (divIcon animé par CSS).
function impactMarker(lat, lon) {
  const icon = L.divIcon({
    className: 'impact-marker',
    html: '<span class="impact-dot"></span><span class="impact-pulse"></span>',
    iconSize: [18, 18], iconAnchor: [9, 9],
  });
  return L.marker([lat, lon], { icon, interactive: false }).addTo(state.map);
}

function render(animate) {
  clearLayers();

  for (const d of state.detonations) {
    const maxR = Math.max(...d.rings.map(r => r.radius_m));
    // Cercles du plus externe au plus interne (centre visible au-dessus).
    const sorted = [...d.rings].sort((a, b) => b.radius_m - a.radius_m);
    sorted.forEach((r, i) => {
      const c = L.circle([d.center.lat, d.center.lon], {
        radius: animate ? 0 : r.radius_m,
        color: r.color, weight: 1, fillColor: r.color, fillOpacity: 0.18,
        className: 'zone-ring',
      }).addTo(state.map);
      c.bindTooltip(`${r.label} — ${(r.radius_m / 1000).toFixed(2)} km`);
      state.layers.push(c);
      if (animate) animateCircle(c, r.radius_m, 620, i * 60);
    });
    state.layers.push(impactMarker(d.center.lat, d.center.lon));
    if (animate) detonationEffect(d.center.lat, d.center.lon, maxR, d.yield_kt);
  }

  if (state.detonations.length > 1) drawOverlaps();
  updatePanel(animate);
}

// Met en évidence les zones de chevauchement entre frappes voisines (US-11).
// Pour chaque paire dont les rayons maximaux se recoupent, trace un anneau
// pointillé sur la région commune. Le sans-double-comptage des victimes est
// géré par le moteur ; ceci est purement visuel.
function drawOverlaps() {
  const ds = state.detonations;
  for (let i = 0; i < ds.length; i++) {
    for (let j = i + 1; j < ds.length; j++) {
      const ri = Math.max(...ds[i].rings.map(r => r.radius_m));
      const rj = Math.max(...ds[j].rings.map(r => r.radius_m));
      const dist = haversineMeters(ds[i].center, ds[j].center);
      if (dist < ri + rj) {
        const midLat = (ds[i].center.lat + ds[j].center.lat) / 2;
        const midLon = (ds[i].center.lon + ds[j].center.lon) / 2;
        const overlapR = Math.max(50, (ri + rj - dist) / 2);
        const ring = L.circle([midLat, midLon], {
          radius: overlapR, color: '#ffcc00', weight: 2,
          dashArray: '6 6', fill: false, className: 'overlap-ring',
        }).addTo(state.map);
        ring.bindTooltip('Zones qui se chevauchent');
        state.layers.push(ring);
      }
    }
  }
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
  state.map.setView([lat, lon], 12);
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
    state.saved = s;  // mémorise A pour la comparaison
    document.getElementById('compare').disabled = false;
    const payload = serializeScenario(s);
    if (window.NATIVE_ENGINE && typeof window.NATIVE_ENGINE.saveScenario === 'function') {
      window.NATIVE_ENGINE.saveScenario(JSON.stringify(payload), (file) => {
        flash(file ? 'Simulation sauvegardée.' : 'Sauvegarde annulée.');
      });
    } else {
      let hist = [];
      try { hist = JSON.parse(localStorage.getItem('nukesim-history') || '[]'); } catch (e) {}
      hist.unshift({ name: payload.name, points: payload.detonations.length, scenario: payload });
      localStorage.setItem('nukesim-history', JSON.stringify(hist.slice(0, 20)));
      flash('Simulation sauvegardée.');
    }
  });

  document.getElementById('history').addEventListener('click', () => openHistory());

  document.getElementById('export-json').addEventListener('click', () => {
    if (!state.detonations.length) { flash('Rien à exporter.'); return; }
    downloadJson(currentScenario());
  });

  document.getElementById('compare').addEventListener('click', () => openComparison());
}

// Export des données de la simulation au format JSON (US-16). En bureau,
// réutilise la sauvegarde native ; en navigateur, télécharge un fichier.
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

// Sérialisation minimale (sans les objets Leaflet).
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
    state.map.setView([state.detonations[0].center.lat, state.detonations[0].center.lon], 11);
  }
  render(true);
  flash('Scénario chargé.');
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

// ----------------------------------------------------------- démarrage
window.addEventListener('DOMContentLoaded', () => {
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

  initMap();
  bindControls();
  document.getElementById('compare-close').addEventListener('click', () => {
    document.getElementById('compare-modal').style.display = 'none';
  });
});

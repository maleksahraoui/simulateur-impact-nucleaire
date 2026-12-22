// Analytique et données externes : statistiques globales,
// filtres d'affichage et récupération des infrastructures (Overpass).

// Statistiques globales sur les zones affichées (UC-20).
function computeGlobalStats(detonations) {
  let nzones = 0, surfaceKm2 = 0, intensity = 0;
  for (const d of detonations) {
    for (const r of d.rings) {
      nzones++;
      const km2 = Math.PI * Math.pow(r.radius_m / 1000, 2);
      surfaceKm2 += km2;
      intensity += km2 * (r.lethality || 0);
    }
  }
  return { nzones, surfaceKm2, intensity };
}

// Libellés d'effet, base des filtres d'affichage (UC-22).
const EFFECT_LABELS = ['Boule de feu', 'Surpression', 'Effets thermiques', 'Rayonnement ionisant'];
const EFFECT_COLORS = {
  'Boule de feu': '#e74c3c',
  'Surpression': '#e67e22',
  'Effets thermiques': '#f1c40f',
  'Rayonnement ionisant': '#2ecc71',
};
const fltId = (lbl) => 'flt-' + lbl.replace(/\s+/g, '-');

function buildZoneFilters(container, onChange) {
  container.innerHTML = '';
  EFFECT_LABELS.forEach((lbl) => {
    const label = document.createElement('label');
    label.innerHTML = `<input type="checkbox" id="${fltId(lbl)}" checked>` +
      `<span class="dot" style="background:${EFFECT_COLORS[lbl] || '#888'}"></span> ${lbl}`;
    container.appendChild(label);
    label.querySelector('input').addEventListener('change', onChange);
  });
}

// Libellés actuellement masqués (cases décochées).
function hiddenZoneLabels() {
  return EFFECT_LABELS.filter((lbl) => {
    const el = document.getElementById(fltId(lbl));
    return el && !el.checked;
  });
}

// Infrastructures proches via Overpass (UC-23) : hôpitaux, écoles, cliniques.
async function fetchInfrastructures(lat, lon, radiusM) {
  const r = Math.min(radiusM || 8000, 15000);
  const q = `[out:json][timeout:20];(` +
    `node["amenity"="hospital"](around:${r},${lat},${lon});` +
    `node["amenity"="clinic"](around:${r},${lat},${lon});` +
    `node["amenity"="school"](around:${r},${lat},${lon});` +
    `);out body 300;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', body: 'data=' + encodeURIComponent(q),
  });
  const data = await res.json();
  const kindOf = (t) => (t.amenity === 'hospital' || t.amenity === 'clinic') ? 'hopital'
    : t.amenity === 'school' ? 'ecole' : 'autre';
  const features = (data.elements || [])
    .filter((e) => e.lat && e.lon)
    .map((e) => ({
      type: 'Feature',
      properties: { kind: kindOf(e.tags || {}), name: (e.tags || {}).name || '' },
      geometry: { type: 'Point', coordinates: [e.lon, e.lat] },
    }));
  return { type: 'FeatureCollection', features };
}

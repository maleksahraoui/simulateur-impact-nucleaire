// Estimation des conséquences humaines — miroir de
// src/core/include/projetpilote/core/casualty_estimator.hpp
//
// Méthode : échantillonnage sur grille. Chaque cellule est comptée UNE
// SEULE FOIS, avec la létalité la plus élevée qui l'atteint. Cela évite
// tout double comptage, y compris quand des zones se chevauchent.

function haversineMeters(a, b) {
  const R = 6371008.8;
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const la1 = toRad(a.lat), la2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 +
            Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// detonations: [{ center:{lat,lon}, rings:[{radius_m, lethality}] }]
function estimateCasualties(detonations, params) {
  const p = Object.assign({
    densityPerKm2: 4000,
    gridResolution: 200,
    uncertaintyFraction: 0.5,
  }, params || {});

  const result = { affected: 0, fatalities: 0, severe: 0, light: 0,
                   areaKm2: 0, uncertaintyFraction: p.uncertaintyFraction };
  if (!detonations.length) return result;

  // Boîte englobante.
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const d of detonations) {
    const r = maxRadius(d.rings);
    const dLat = r / 111320;
    const dLon = r / (111320 * Math.cos(d.center.lat * Math.PI / 180));
    minLat = Math.min(minLat, d.center.lat - dLat);
    maxLat = Math.max(maxLat, d.center.lat + dLat);
    minLon = Math.min(minLon, d.center.lon - dLon);
    maxLon = Math.max(maxLon, d.center.lon + dLon);
  }

  const N = Math.max(2, p.gridResolution);
  const latStep = (maxLat - minLat) / N;
  const lonStep = (maxLon - minLon) / N;
  const midLat = (minLat + maxLat) / 2;
  const cellH = latStep * 111320;
  const cellW = lonStep * 111320 * Math.cos(midLat * Math.PI / 180);
  const cellAreaKm2 = Math.abs(cellH * cellW) / 1e6;

  for (let iy = 0; iy < N; iy++) {
    const lat = minLat + (iy + 0.5) * latStep;
    for (let ix = 0; ix < N; ix++) {
      const lon = minLon + (ix + 0.5) * lonStep;
      const cell = { lat, lon };
      let worst = -1;
      for (const d of detonations) {
        const dist = haversineMeters(cell, d.center);
        for (const ring of d.rings) {
          if (dist <= ring.radius_m && ring.lethality > worst) {
            worst = ring.lethality;
          }
        }
      }
      if (worst >= 0) {
        const pop = p.densityPerKm2 * cellAreaKm2;
        // Répartition par gravité, pondérée par la létalité L (voir
        // casualty_estimator.hpp) : les trois niveaux somment à la pop.
        const L = Math.max(0, Math.min(1, worst));
        result.affected += pop;
        result.fatalities += pop * L;
        result.severe += pop * (1 - L) * L;
        result.light += pop * (1 - L) * (1 - L);
        result.areaKm2 += cellAreaKm2;
      }
    }
  }
  return result;
}

// Arrondi à un ordre de grandeur lisible (2 chiffres significatifs).
function orderOfMagnitude(value) {
  if (value <= 0) return 0;
  const mag = Math.floor(Math.log10(value));
  const scale = Math.pow(10, mag - 1);
  return Math.round(value / scale) * scale;
}

// Format lisible : 12000 -> « 12 000 », 1500000 -> « 1,5 million ».
function formatMagnitude(value) {
  const v = orderOfMagnitude(value);
  if (v >= 1e6) return (v / 1e6).toLocaleString('fr-CA', { maximumFractionDigits: 1 }) + ' M';
  if (v >= 1e3) return Math.round(v).toLocaleString('fr-CA');
  return Math.round(v).toLocaleString('fr-CA');
}

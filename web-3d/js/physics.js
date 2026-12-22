// Physique des effets — miroir de
// src/core/include/projetpilote/core/nuclear_effects.hpp
// Formules empiriques de Glasstone & Dolan,
// « The Effects of Nuclear Weapons » (1977). W en kilotonnes, rayon en mètres.
//
//   Boule de feu       : r = 0,07 · W^0,40  (km)
//   Surpression 20 psi : r = 0,28 · W^0,33  (km)
//   Thermique 3e degré : r = 1,00 · W^0,41  (km)
//   Radiation 500 rem  : r = 0,72 · W^0,19  (km)
//
// ORDRES DE GRANDEUR à but éducatif, jamais des prédictions exactes.

const EFFECTS = {
  fireball:     { key: 'fireball',     label: 'Boule de feu',         color: '#e8443b', lethality: 1.00 },
  overpressure: { key: 'overpressure', label: 'Surpression',          color: '#f08a24', lethality: 0.90 },
  radiation:    { key: 'radiation',    label: 'Rayonnement ionisant', color: '#7b5cd6', lethality: 0.50 },
  thermal:      { key: 'thermal',      label: 'Effets thermiques',    color: '#e6c84a', lethality: 0.25 },
};

// Rayons d'effet (mètres) pour une puissance et un mode de détonation.
function effectRings(yieldKt, burst /* 'air' | 'surface' */) {
  const W = yieldKt;
  const surfaceFactor = (burst === 'surface') ? 0.8 : 1.0;
  const km = (v) => v * 1000;
  return [
    { ...EFFECTS.fireball,     radius_m: km(0.07 * Math.pow(W, 0.40)) },
    { ...EFFECTS.overpressure, radius_m: km(0.28 * Math.pow(W, 0.33) * surfaceFactor) },
    { ...EFFECTS.radiation,    radius_m: km(0.72 * Math.pow(W, 0.19)) },
    { ...EFFECTS.thermal,      radius_m: km(1.00 * Math.pow(W, 0.41) * surfaceFactor) },
  ];
}

function maxRadius(rings) {
  return rings.reduce((m, r) => Math.max(m, r.radius_m), 0);
}

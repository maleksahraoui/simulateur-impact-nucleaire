// Catalogue d'engins — miroir de src/core/include/projetpilote/core/weapon.hpp
// Données issues de sources publiques, à but strictement éducatif.
// Puissance en kilotonnes (kt) d'équivalent TNT.

const WEAPON_CATALOG = [
  { id: 'little_boy',   name: 'Little Boy',    country: 'États-Unis', era: '1945',      yield_kt: 15 },
  { id: 'fat_man',      name: 'Fat Man',       country: 'États-Unis', era: '1945',      yield_kt: 21 },
  { id: 'w88',          name: 'W88',           country: 'États-Unis', era: 'Actuel',    yield_kt: 475 },
  { id: 'b83',          name: 'B83',           country: 'États-Unis', era: '1983-2023', yield_kt: 1200 },
  { id: 'castle_bravo', name: 'Castle Bravo',  country: 'États-Unis', era: '1954',      yield_kt: 15000 },
  { id: 'tsar_bomba',   name: 'Tsar Bomba',    country: 'URSS',       era: '1961',      yield_kt: 50000 },
];

function findWeapon(id) {
  return WEAPON_CATALOG.find(w => w.id === id) || null;
}

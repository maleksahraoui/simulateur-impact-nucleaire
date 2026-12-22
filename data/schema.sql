-- Base SQLite du catalogue d'engins (US-07).
-- Donnees issues de sources publiques (Federation of American Scientists,
-- departement de la Defense des Etats-Unis). Puissance en kilotonnes (kt)
-- d'equivalent TNT. Aucune donnee classifiee. But strictement educatif.
--
-- Regenerer la base : sqlite3 data/weapons.db < data/schema.sql

DROP TABLE IF EXISTS weapons;

CREATE TABLE weapons (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    country  TEXT NOT NULL,
    era      TEXT NOT NULL,
    yield_kt REAL NOT NULL CHECK (yield_kt > 0)
);

INSERT INTO weapons (id, name, country, era, yield_kt) VALUES
    ('little_boy',   'Little Boy',   'Etats-Unis', '1945',      15.0),
    ('fat_man',      'Fat Man',      'Etats-Unis', '1945',      21.0),
    ('w88',          'W88',          'Etats-Unis', 'Actuel',    475.0),
    ('b83',          'B83',          'Etats-Unis', '1983-2023', 1200.0),
    ('castle_bravo', 'Castle Bravo', 'Etats-Unis', '1954',      15000.0),
    ('tsar_bomba',   'Tsar Bomba',   'URSS',       '1961',      50000.0);

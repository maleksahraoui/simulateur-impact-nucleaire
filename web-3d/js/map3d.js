// Rendu cartographique 3D — MapLibre GL JS (v5) + couche custom Three.js.
// Remplace le rendu Leaflet : zones d'effet en polygones GeoJSON, bâtiments
// extrudés colorés par zone de dégâts, champignon atomique procédural
// (optionnel). La caméra n'est jamais déplacée automatiquement : zoom,
// inclinaison et rotation restent sous le contrôle de l'utilisateur.
// app.js consomme l'API globale Map3D.
//
// Repère du custom layer : MapLibre v5 fournit la matrice de projection via
// args.defaultProjectionData.mainMatrix (v4 passait la matrice directement,
// les deux formes sont acceptées ici). La géométrie Three est construite en
// mètres puis ancrée en coordonnées mercator via MercatorCoordinate.

const Map3D = (() => {
  const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
  const EMPTY = { type: 'FeatureCollection', features: [] };
  const NEUTRAL_BUILDING = '#cfc8bd';
  // Bâtiments par zone : calcinés (boule de feu), roussis (surpression),
  // brunis (thermique). Le rayonnement n'endommage pas les structures.
  const DAMAGE_COLORS = { fireball: '#26100d', overpressure: '#b3401f', thermal: '#8a6d3b' };
  const EARTH_R = 6371000;

  let map = null;
  let onClickCb = null;
  let vectorMode = false;
  let vectorSourceId = null;
  let view = '3d';
  let mushroomEnabled = true; // champignon 3D optionnel (il peut masquer la vue)
  try { mushroomEnabled = localStorage.getItem('nukesim-mushroom') !== '0'; } catch (e) {}
  let markers = [];
  let rafId = null;
  let zoneAnim = null;   // { start, items: [{lat, lon, target, color, label, delay}] }
  let waveAnim = null;   // { start, waves: [{lat, lon, maxR, delay}] }
  let three = null;      // { scene, camera, renderer }
  const explosions = []; // [{ group, start, parts, domeR, headR, H }]

  // État observable par les tests E2E (Playwright).
  const simState = { mapReady: false, detonations: 0, view: '3d', fallbackRaster: false, pitch: 0 };
  window.__simState = simState;

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ------------------------------------------------------------- géométrie
  // Anneau circulaire géodésique (formule du point de destination sur la
  // sphère — exact à toute latitude, contrairement à un cercle en degrés).
  function circlePolygon(lat, lon, radiusM, n = 64) {
    const d = radiusM / EARTH_R;
    const la1 = lat * Math.PI / 180;
    const lo1 = lon * Math.PI / 180;
    const ring = [];
    for (let i = 0; i <= n; i++) {
      const b = 2 * Math.PI * i / n;
      const la2 = Math.asin(Math.sin(la1) * Math.cos(d) +
                            Math.cos(la1) * Math.sin(d) * Math.cos(b));
      const lo2 = lo1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la1),
                                   Math.cos(d) - Math.sin(la1) * Math.sin(la2));
      ring.push([lo2 * 180 / Math.PI, la2 * 180 / Math.PI]);
    }
    return ring;
  }

  function zoneFeature(it, frac) {
    const r = it.target * frac;
    if (r < 1) return null;
    return {
      type: 'Feature',
      properties: { color: it.color, label: it.label },
      geometry: { type: 'Polygon', coordinates: [circlePolygon(it.lat, it.lon, r)] },
    };
  }

  // ------------------------------------------------------------- détection
  function isWebGLAvailable() {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) { return false; }
  }

  function rasterStyle() {
    return {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '© OpenStreetMap',
        },
      },
      layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
    };
  }

  // ------------------------------------------------- couche custom Three.js
  const explosionLayer = {
    id: 'explosion-3d',
    type: 'custom',
    renderingMode: '3d',
    onAdd(m, gl) {
      three = {
        camera: new THREE.Camera(),
        scene: new THREE.Scene(),
        renderer: new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }),
      };
      three.renderer.autoClear = false; // ne pas effacer le rendu de la carte
      three.scene.add(new THREE.AmbientLight(0xffffff, 2.4));
      const sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
      sun.position.set(0.5, 1, 0.6);
      three.scene.add(sun);
    },
    render(gl, args) {
      if (!three || !explosions.length) return;
      const arr = (args && args.defaultProjectionData)
        ? args.defaultProjectionData.mainMatrix
        : args;
      three.camera.projectionMatrix = new THREE.Matrix4().fromArray(arr);
      three.renderer.resetState(); // l'état GL est partagé avec MapLibre
      three.renderer.render(three.scene, three.camera);
    },
  };

  // Champignon atomique procédural : dôme de feu hémisphérique, tige de
  // fumée, tête aplatie + bourrelet torique. Construit en mètres, animé par
  // phases (croissance du dôme, montée, dissipation) sur ~9,5 s.
  function spawnExplosion(d) {
    const rF = (d.rings.find(r => r.key === 'fireball') || {}).radius_m || 200;
    const maxR = Math.max(...d.rings.map(r => r.radius_m));
    const H = Math.min(12000 + 1800 * Math.log(1 + d.yield_kt), 45000);
    const headR = H * 0.35;
    const domeR = Math.max(rF * 2, maxR * 0.12);

    const mc = maplibregl.MercatorCoordinate.fromLngLat({ lng: d.center.lon, lat: d.center.lat }, 0);
    const s = mc.meterInMercatorCoordinateUnits();
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    // T·S(s,−s,s)·RotX(π/2) : géométrie Three (Y vers le haut) → mercator.
    group.matrix = new THREE.Matrix4()
      .makeTranslation(mc.x, mc.y, mc.z)
      .scale(new THREE.Vector3(s, -s, s))
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffb347, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
    dome.scale.setScalar(0.001);
    dome.renderOrder = 4;

    const stemGeo = new THREE.CylinderGeometry(0.32, 0.45, 1, 16, 1, true);
    stemGeo.translate(0, 0.5, 0); // base du cylindre au sol
    const stem = new THREE.Mesh(stemGeo, new THREE.MeshLambertMaterial({
      color: 0x9a8a78, transparent: true, opacity: 0, depthWrite: false,
    }));
    stem.renderOrder = 1;

    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshLambertMaterial({
        color: 0xd96b30, transparent: true, opacity: 0, depthWrite: false,
      }));
    head.renderOrder = 3;

    const torusGeo = new THREE.TorusGeometry(1, 0.32, 10, 28);
    torusGeo.rotateX(Math.PI / 2); // à plat sous la tête
    const torus = new THREE.Mesh(torusGeo, new THREE.MeshLambertMaterial({
      color: 0x8a7f72, transparent: true, opacity: 0, depthWrite: false,
    }));
    torus.renderOrder = 2;

    group.add(dome, stem, head, torus);
    three.scene.add(group);
    explosions.push({ group, start: null, dome, stem, head, torus, domeR, headR, H });
  }

  const FIRE_COLOR = new THREE.Color(0xd96b30);
  const SMOKE_COLOR = new THREE.Color(0x8a7f72);

  function updateExplosions(now) {
    for (let i = explosions.length - 1; i >= 0; i--) {
      const ex = explosions[i];
      if (ex.start === null) ex.start = now;
      const t = (now - ex.start) / 1000;
      if (t > 9.5) { disposeExplosion(ex); explosions.splice(i, 1); continue; }

      // Dôme de feu : croissance 0→0,9 s puis lente extinction.
      const tDome = Math.min(1, t / 0.9);
      ex.dome.scale.setScalar(Math.max(0.001, ex.domeR * easeOutCubic(tDome)));
      ex.dome.material.opacity = t < 0.9 ? 0.9 : Math.max(0, 0.5 * (1 - (t - 0.9) / 4));

      // Montée du champignon : 0,6 s → 5,5 s.
      const rise = easeOutQuint(clamp((t - 0.6) / 4.9, 0, 1));
      const fadeIn = clamp(t / 0.6, 0, 1);
      const headY = (0.12 + 0.88 * rise) * ex.H;
      const grow = 0.45 + 0.55 * rise;
      // Dissipation : 6,5 s → 9,5 s (fondu + légère expansion).
      const f = clamp((t - 6.5) / 3, 0, 1);
      const fade = (1 - f) * fadeIn;
      const swell = 1 + 0.25 * f;

      ex.head.position.y = headY;
      ex.head.scale.set(ex.headR * grow * swell, ex.headR * 0.55 * grow * swell, ex.headR * grow * swell);
      ex.head.material.opacity = 0.88 * fade;
      ex.head.material.color.copy(FIRE_COLOR).lerp(SMOKE_COLOR, Math.min(1, t / 3));

      ex.torus.position.y = headY - ex.headR * 0.3 * grow;
      ex.torus.scale.setScalar(ex.headR * 0.85 * grow * swell);
      ex.torus.material.opacity = 0.8 * fade;

      ex.stem.scale.set(ex.headR * grow * 0.9, Math.max(1, headY), ex.headR * grow * 0.9);
      ex.stem.rotation.y = t * 0.15;
      ex.stem.material.opacity = 0.8 * fade;
    }
    return explosions.length > 0;
  }

  function disposeExplosion(ex) {
    three.scene.remove(ex.group);
    for (const mesh of [ex.dome, ex.stem, ex.head, ex.torus]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }

  // -------------------------------------------------------- couches MapLibre
  function setupLayers() {
    map.addSource('src-zones', { type: 'geojson', data: EMPTY });
    map.addSource('src-waves', { type: 'geojson', data: EMPTY });
    map.addLayer({
      id: 'zones-fill', type: 'fill', source: 'src-zones',
      paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.18 },
    });
    map.addLayer({
      id: 'zones-line', type: 'line', source: 'src-zones',
      paint: { 'line-color': ['get', 'color'], 'line-width': 1.2, 'line-opacity': 0.9 },
    });
    map.addLayer({
      id: 'waves-line', type: 'line', source: 'src-waves',
      paint: {
        'line-color': '#ffffff',
        'line-width': ['get', 'width'],
        'line-opacity': ['get', 'opacity'],
      },
    });
    if (vectorMode) addBuildingsLayer();
    map.addLayer(explosionLayer);
  }

  function addBuildingsLayer() {
    // Masque les bâtiments 2D du style liberty (remplacés par l'extrusion).
    for (const l of map.getStyle().layers) {
      if (l['source-layer'] === 'building') {
        map.setLayoutProperty(l.id, 'visibility', 'none');
      }
    }
    map.addLayer({
      id: 'buildings-3d', type: 'fill-extrusion',
      source: vectorSourceId, 'source-layer': 'building', minzoom: 13,
      layout: { visibility: view === '3d' ? 'visible' : 'none' },
      paint: {
        'fill-extrusion-color': NEUTRAL_BUILDING,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.85,
      },
    });
  }

  // Colore les bâtiments selon la pire zone qui les contient. Recalculé au
  // changement de détonations seulement (jamais par frame). La classification
  // `within` est approximative en bordure de tuile : acceptable, l'outil
  // affiche des ordres de grandeur (± 50 %).
  function updateBuildingDamage(detonations) {
    if (!vectorMode || !map.getLayer('buildings-3d')) return;
    if (!detonations.length) {
      map.setPaintProperty('buildings-3d', 'fill-extrusion-color', NEUTRAL_BUILDING);
      return;
    }
    const polys = { fireball: [], overpressure: [], thermal: [] };
    for (const d of detonations) {
      for (const r of d.rings) {
        if (polys[r.key]) polys[r.key].push([circlePolygon(d.center.lat, d.center.lon, r.radius_m)]);
      }
    }
    const expr = ['case'];
    for (const key of ['fireball', 'overpressure', 'thermal']) {
      if (polys[key].length) {
        expr.push(['within', { type: 'MultiPolygon', coordinates: polys[key] }], DAMAGE_COLORS[key]);
      }
    }
    expr.push(NEUTRAL_BUILDING);
    map.setPaintProperty('buildings-3d', 'fill-extrusion-color',
      expr.length > 2 ? expr : NEUTRAL_BUILDING);
  }

  // ----------------------------------------------------------- animations
  // Boucle rAF unique : zones, ondes et explosion 3D, puis un seul
  // triggerRepaint. Le render() du custom layer ne déclenche jamais de
  // repaint lui-même (sinon boucle de rendu infinie).
  function tick(now) {
    rafId = null;
    let alive = false;
    if (updateZones(now)) alive = true;
    if (updateWaves(now)) alive = true;
    if (updateExplosions(now)) alive = true;
    map.triggerRepaint();
    if (alive) rafId = requestAnimationFrame(tick);
  }

  function ensureTick() {
    if (rafId === null) rafId = requestAnimationFrame(tick);
  }

  function updateZones(now) {
    if (!zoneAnim) return false;
    if (zoneAnim.start === null) zoneAnim.start = now;
    const DUR = 620;
    let done = true;
    const features = [];
    for (const it of zoneAnim.items) {
      const t = clamp((now - zoneAnim.start - it.delay) / DUR, 0, 1);
      if (t < 1) done = false;
      const f = zoneFeature(it, easeOutCubic(t));
      if (f) features.push(f);
    }
    map.getSource('src-zones').setData({ type: 'FeatureCollection', features });
    if (done) zoneAnim = null;
    return !done;
  }

  function updateWaves(now) {
    if (!waveAnim) return false;
    if (waveAnim.start === null) waveAnim.start = now;
    const DUR = 700;
    let done = true;
    const features = [];
    for (const w of waveAnim.waves) {
      const t = clamp((now - waveAnim.start - w.delay) / DUR, 0, 1);
      if (t < 1) done = false;
      const r = w.maxR * 1.2 * easeOutCubic(t);
      if (r < 1 || t >= 1) continue;
      features.push({
        type: 'Feature',
        properties: { opacity: 0.9 * (1 - t), width: 2.5 * (1 - t) + 0.3 },
        geometry: { type: 'LineString', coordinates: circlePolygon(w.lat, w.lon, r) },
      });
    }
    map.getSource('src-waves').setData({ type: 'FeatureCollection', features });
    if (done) waveAnim = null;
    return !done;
  }

  function stopAnimations() {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    zoneAnim = null;
    waveAnim = null;
    while (explosions.length) disposeExplosion(explosions.pop());
    if (map && map.getSource('src-waves')) map.getSource('src-waves').setData(EMPTY);
  }

  function removeMarkers() {
    for (const m of markers) m.remove();
    markers = [];
  }

  function makeMarker(lat, lon) {
    const el = document.createElement('div');
    el.className = 'impact-marker';
    el.style.width = '18px';
    el.style.height = '18px';
    el.innerHTML = '<span class="impact-dot"></span><span class="impact-pulse"></span>';
    return new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).addTo(map);
  }

  // ----------------------------------------------------------- API publique
  async function init(opts) {
    onClickCb = opts && opts.onClick;
    try { view = localStorage.getItem('nukesim-view') || '3d'; } catch (e) {}
    simState.view = view;

    if (!isWebGLAvailable()) {
      const el = document.getElementById('webgl-error');
      if (el) el.style.display = 'flex';
      return;
    }

    // Style vectoriel (bâtiments 3D) avec repli raster OSM hors ligne.
    let style;
    try {
      const signal = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout)
        ? AbortSignal.timeout(4000) : undefined;
      const res = await fetch(STYLE_URL, { signal });
      if (!res.ok) throw new Error('style HTTP ' + res.status);
      style = await res.json();
      vectorSourceId = Object.keys(style.sources).find(k => style.sources[k].type === 'vector');
      vectorMode = !!vectorSourceId;
    } catch (e) {
      style = rasterStyle();
      vectorMode = false;
      simState.fallbackRaster = true;
    }

    map = new maplibregl.Map({
      container: 'map',
      style,
      center: [-73.5673, 45.5017],
      zoom: 11,
      pitch: view === '3d' ? 60 : 0,
      maxPitch: 70,
      antialias: true, // requis pour le custom layer Three.js
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
    map.on('click', (e) => { if (onClickCb) onClickCb(e.lngLat.lat, e.lngLat.lng); });
    map.on('move', () => { simState.pitch = map.getPitch(); });

    await new Promise((resolve) => map.on('load', resolve));
    setupLayers();
    simState.pitch = map.getPitch();
    simState.mapReady = true;
  }

  function render(detonations, animate) {
    if (!map || !simState.mapReady) return;
    stopAnimations();
    removeMarkers();
    simState.detonations = detonations.length;

    for (const d of detonations) markers.push(makeMarker(d.center.lat, d.center.lon));
    updateBuildingDamage(detonations);

    // Anneaux triés du plus grand au plus petit (le centre reste lisible),
    // délais en cascade par anneau comme dans la version 2D.
    const items = [];
    for (const d of detonations) {
      const sorted = [...d.rings].sort((a, b) => b.radius_m - a.radius_m);
      sorted.forEach((r, i) => items.push({
        lat: d.center.lat, lon: d.center.lon,
        target: r.radius_m, color: r.color, label: r.label, delay: i * 60,
      }));
    }
    items.sort((a, b) => b.target - a.target);

    if (!animate || !items.length) {
      const features = items.map(it => zoneFeature(it, 1)).filter(Boolean);
      map.getSource('src-zones').setData({ type: 'FeatureCollection', features });
      return;
    }

    zoneAnim = { start: null, items };
    waveAnim = {
      start: null,
      waves: detonations.flatMap((d) => {
        const maxR = Math.max(...d.rings.map(r => r.radius_m));
        return [
          { lat: d.center.lat, lon: d.center.lon, maxR, delay: 0 },
          { lat: d.center.lat, lon: d.center.lon, maxR, delay: 140 },
        ];
      }),
    };
    if (mushroomEnabled) {
      for (const d of detonations) spawnExplosion(d);
    }
    ensureTick();
  }

  function clear() {
    if (!map || !simState.mapReady) return;
    stopAnimations();
    removeMarkers();
    map.getSource('src-zones').setData(EMPTY);
    updateBuildingDamage([]);
    simState.detonations = 0;
  }

  function setView(lat, lon, zoom) {
    if (!map) return;
    map.easeTo({ center: [lon, lat], zoom: zoom || 11, duration: 800 });
  }

  function toggleView() {
    view = view === '3d' ? '2d' : '3d';
    try { localStorage.setItem('nukesim-view', view); } catch (e) {}
    if (map && simState.mapReady) {
      map.easeTo(view === '3d'
        ? { pitch: 60, duration: 600 }
        : { pitch: 0, bearing: 0, duration: 600 });
      if (map.getLayer('buildings-3d')) {
        map.setLayoutProperty('buildings-3d', 'visibility',
          view === '3d' ? 'visible' : 'none');
      }
    }
    simState.view = view;
    return view;
  }

  // Active/désactive le champignon 3D (les explosions en cours sont
  // retirées immédiatement quand on le coupe).
  function setMushroomEnabled(enabled) {
    mushroomEnabled = !!enabled;
    try { localStorage.setItem('nukesim-mushroom', mushroomEnabled ? '1' : '0'); } catch (e) {}
    if (!mushroomEnabled && explosions.length) {
      while (explosions.length) disposeExplosion(explosions.pop());
      if (map) map.triggerRepaint();
    }
    return mushroomEnabled;
  }

  function isMushroomEnabled() {
    return mushroomEnabled;
  }

  // ---------------------------------------------------------------------
  // Visualisation avancée : carte de chaleur, filtres, calque
  // d'infrastructures. Ces calques s'ajoutent au rendu existant.
  // ---------------------------------------------------------------------
  function ensureHeatLayer() {
    if (map.getSource('src-heat')) return;
    map.addSource('src-heat', { type: 'geojson', data: EMPTY });
    map.addLayer({
      id: 'heat-layer', type: 'heatmap', source: 'src-heat',
      layout: { visibility: 'none' },
      paint: {
        'heatmap-weight': ['get', 'w'],
        'heatmap-intensity': 1.2,
        'heatmap-radius': 70,
        'heatmap-opacity': 0.75,
      },
    }, map.getLayer('zones-fill') ? 'zones-fill' : undefined);
  }

  // Construit la carte de chaleur à partir des détonations (poids ~ puissance).
  function setHeatmap(detonations, enabled) {
    if (!map || !simState.mapReady) return;
    ensureHeatLayer();
    const feats = (detonations || []).map((d) => ({
      type: 'Feature',
      properties: { w: Math.min(1, Math.log10(Math.max(1, d.yield_kt)) / 4) },
      geometry: { type: 'Point', coordinates: [d.center.lon, d.center.lat] },
    }));
    map.getSource('src-heat').setData({ type: 'FeatureCollection', features: feats });
    map.setLayoutProperty('heat-layer', 'visibility', enabled ? 'visible' : 'none');
  }

  // Masque certaines zones par libellé (filtres d'affichage).
  function filterLabels(hidden) {
    if (!map) return;
    const expr = (hidden && hidden.length)
      ? ['!', ['in', ['get', 'label'], ['literal', hidden]]]
      : null;
    for (const id of ['zones-fill', 'zones-line']) {
      if (map.getLayer(id)) map.setFilter(id, expr);
    }
  }

  function ensureInfraLayer() {
    if (map.getSource('src-infra')) return;
    map.addSource('src-infra', { type: 'geojson', data: EMPTY });
    map.addLayer({
      id: 'infra-layer', type: 'circle', source: 'src-infra',
      paint: {
        'circle-radius': 5,
        'circle-color': ['match', ['get', 'kind'],
          'hopital', '#e74c3c', 'ecole', '#3498db', '#2ecc71'],
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1,
      },
    });
  }

  // Affiche un calque d'infrastructures (GeoJSON de points).
  function setInfrastructures(geojson) {
    if (!map || !simState.mapReady) return;
    ensureInfraLayer();
    map.getSource('src-infra').setData(geojson || EMPTY);
  }

  function clearInfrastructures() {
    if (map && map.getSource('src-infra')) map.getSource('src-infra').setData(EMPTY);
  }

  // Accès interne pour diagnostic (console / tests) — pas une API stable.
  function debug() {
    return { map, three, explosions, vectorMode, view };
  }

  return {
    init, render, clear, setView, toggleView,
    setMushroomEnabled, isMushroomEnabled, isWebGLAvailable, debug,
    setHeatmap, filterLabels, setInfrastructures, clearInfrastructures,
  };
})();

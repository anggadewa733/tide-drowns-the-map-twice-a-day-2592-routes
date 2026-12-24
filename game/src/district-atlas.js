// district-atlas.js — the twelve districts of Vesskar, their landmarks, elevations,
// roads, buildings, trees and tide-pearls. One job: what the world IS. The tide
// (tide-engine.js) decides which parts of it are underwater right now.
'use strict';
window.TB = window.TB || {};

TB.WORLD_W = 72;
TB.WORLD_H = 72;

// 12 districts in a 4x3 atlas. base = mean elevation; the tide swings 0.4..3.4,
// so base<1.4 districts drown at high tide, base>3.4 districts never do.
TB.DISTRICTS = [
  { name: 'Gullspire Heights', short: 'Gullspire', col: 0, row: 0, base: 4.6, grass: '#7fae56', roof: '#b5543c', landmark: 'Gullspire Lighthouse', kind: 'lighthouse' },
  { name: 'Bellweather Old Town', short: 'Bellweather', col: 1, row: 0, base: 3.1, grass: '#8cb45c', roof: '#8a5aa0', landmark: 'The Drowned Bell Tower', kind: 'belltower' },
  { name: 'Kitewright Roofs', short: 'Kitewright', col: 2, row: 0, base: 3.8, grass: '#86b364', roof: '#3e7ea6', landmark: 'Kitewright Launch Arch', kind: 'arch' },
  { name: 'Emberfall Terraces', short: 'Emberfall', col: 3, row: 0, base: 5.0, grass: '#a8a95e', roof: '#c96f2e', landmark: 'Emberfall Windmill', kind: 'windmill' },
  { name: 'Saltmarket', short: 'Saltmarket', col: 0, row: 1, base: 1.15, grass: '#93b96a', roof: '#d19a3a', landmark: 'Saltmarket Grand Arch', kind: 'arch' },
  { name: 'Lantern Row', short: 'Lantern Row', col: 1, row: 1, base: 1.9, grass: '#7db06b', roof: '#c94f5e', landmark: 'Lantern Row Pagoda', kind: 'pagoda' },
  { name: 'The Sunken Library', short: 'Library', col: 2, row: 1, base: 0.75, grass: '#6fae7d', roof: '#4a6fa5', landmark: 'Sunken Library Dome', kind: 'dome' },
  { name: 'Orchard Steps', short: 'Orchard', col: 3, row: 1, base: 2.9, grass: '#7fb84f', roof: '#7a9e43', landmark: 'Orchard Step Shrine', kind: 'shrine' },
  { name: 'Mudlark Flats', short: 'Mudlark', col: 0, row: 2, base: 0.35, grass: '#a9b06b', roof: '#96755a', landmark: 'Mudlark Stilt Chapel', kind: 'chapel' },
  { name: 'Pearldiver Quay', short: 'Pearldiver', col: 1, row: 2, base: 0.95, grass: '#8ab06a', roof: '#2e8b8b', landmark: 'Pearldiver Crane', kind: 'crane' },
  { name: 'Reedmarsh Village', short: 'Reedmarsh', col: 2, row: 2, base: 1.45, grass: '#6ea85e', roof: '#a67c52', landmark: 'Reedmarsh Roundhouse', kind: 'roundhouse' },
  { name: 'Crabking Cove', short: 'Crabking', col: 3, row: 2, base: 2.2, grass: '#94b96a', roof: '#d1603d', landmark: 'Crabking Statue', kind: 'statue' },
];
TB.DISTRICT_W = TB.WORLD_W / 4;
TB.DISTRICT_H = TB.WORLD_H / 3;

TB.districtAt = function districtAt(x, y) {
  const col = Math.max(0, Math.min(3, Math.floor(x / TB.DISTRICT_W)));
  const row = Math.max(0, Math.min(2, Math.floor(y / TB.DISTRICT_H)));
  return TB.DISTRICTS[row * 4 + col];
};
TB.districtCenter = function districtCenter(d) {
  return { x: d.col * TB.DISTRICT_W + TB.DISTRICT_W / 2, y: d.row * TB.DISTRICT_H + TB.DISTRICT_H / 2 };
};

// Deterministic hash noise so every visit (and every screenshot) sees the same Vesskar.
TB.hash2 = function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
TB.smoothNoise = function smoothNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = TB.hash2(xi, yi), b = TB.hash2(xi + 1, yi), c = TB.hash2(xi, yi + 1), d = TB.hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

// Elevation in "tide metres". District base, blended at borders, plus hills,
// minus a coastal falloff so the island edge is always sea.
TB.elevationAt = function elevationAt(x, y) {
  const fx = x / TB.DISTRICT_W - 0.5, fy = y / TB.DISTRICT_H - 0.5;
  const c0 = Math.max(0, Math.min(3, Math.floor(fx))), r0 = Math.max(0, Math.min(2, Math.floor(fy)));
  const c1 = Math.min(3, c0 + 1), r1 = Math.min(2, r0 + 1);
  const tx = Math.max(0, Math.min(1, fx - c0)), ty = Math.max(0, Math.min(1, fy - r0));
  const b = (c, r) => TB.DISTRICTS[r * 4 + c].base;
  let e = b(c0, r0) * (1 - tx) * (1 - ty) + b(c1, r0) * tx * (1 - ty) +
          b(c0, r1) * (1 - tx) * ty + b(c1, r1) * tx * ty;
  e += (TB.smoothNoise(x * 0.14, y * 0.14) - 0.5) * 1.7;
  e += (TB.smoothNoise(x * 0.045 + 9, y * 0.045 + 9) - 0.5) * 1.4;
  const edge = Math.min(x, y, TB.WORLD_W - 1 - x, TB.WORLD_H - 1 - y);
  if (edge < 5) e -= (5 - edge) * 0.85;
  return e;
};

// Roads: a ring through every district centre plus spokes — the route network the
// player reads against the flood. A tile is road if it sits on a centre-to-centre leg.
TB.ROAD_LEGS = [];
(function buildRoadLegs() {
  const centres = TB.DISTRICTS.map(TB.districtCenter);
  const legs = [[0,1],[1,2],[2,3],[4,5],[5,6],[6,7],[8,9],[9,10],[10,11],
                [0,4],[4,8],[1,5],[5,9],[2,6],[6,10],[3,7],[7,11],[5,4],[6,9]];
  for (const [a, b] of legs) TB.ROAD_LEGS.push([centres[a], centres[b]]);
})();
TB.isRoad = function isRoad(x, y) {
  for (const [a, b] of TB.ROAD_LEGS) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + dx * t, py = a.y + dy * t;
    if ((x - px) * (x - px) + (y - py) * (y - py) < 0.85) return true;
  }
  return false;
};

// Landmarks stand at district centres (nudged to local high ground so towers read).
TB.LANDMARKS = TB.DISTRICTS.map(function placeLandmark(d, i) {
  const c = TB.districtCenter(d);
  let best = { x: c.x, y: c.y, e: -99 };
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const e = TB.elevationAt(c.x + dx, c.y + dy);
    if (e > best.e) best = { x: c.x + dx, y: c.y + dy, e };
  }
  return { id: i, district: d, name: d.landmark, kind: d.kind, x: best.x, y: best.y, discovered: false };
});

// Buildings: seeded per district, denser in town districts, always on stilts —
// Vesskar builds for the flood, which is why roofs stay dry when streets drown.
TB.BUILDINGS = [];
(function scatterBuildings() {
  for (const d of TB.DISTRICTS) {
    const density = d.base > 2.6 ? 18 : 15;
    for (let i = 0; i < density; i++) {
      const x = d.col * TB.DISTRICT_W + 2 + TB.hash2(i * 3 + d.col * 40, d.row * 17 + i) * (TB.DISTRICT_W - 4);
      const y = d.row * TB.DISTRICT_H + 2 + TB.hash2(d.col * 13 + i, i * 7 + d.row * 31) * (TB.DISTRICT_H - 4);
      if (TB.isRoad(x, y)) continue;
      const lm = TB.LANDMARKS[TB.DISTRICTS.indexOf(d)];
      if (Math.abs(x - lm.x) < 2.4 && Math.abs(y - lm.y) < 2.4) continue;
      TB.BUILDINGS.push({
        x, y, district: d,
        w: 0.75 + TB.hash2(i, d.col) * 0.65,
        h: 20 + TB.hash2(d.row, i * 3) * 44,
        roof: d.roof, seed: TB.hash2(x * 3, y * 3),
      });
    }
  }
})();

TB.TREES = [];
(function scatterTrees() {
  for (let i = 0; i < 420; i++) {
    const x = 2 + TB.hash2(i * 1.7, 4.2) * (TB.WORLD_W - 4);
    const y = 2 + TB.hash2(8.9, i * 2.3) * (TB.WORLD_H - 4);
    if (TB.isRoad(x, y) || TB.elevationAt(x, y) < 0.2) continue;
    TB.TREES.push({ x, y, s: 0.7 + TB.hash2(i, 1) * 0.8, pine: TB.elevationAt(x, y) > 3.6 });
  }
})();

// 60 tide-pearls: half in the basins, only reachable on foot at low tide or by skiff.
TB.PEARLS = [];
(function scatterPearls() {
  let placed = 0, guard = 0;
  while (placed < 60 && guard++ < 4000) {
    const x = 3 + TB.hash2(guard * 3.1, 7.7) * (TB.WORLD_W - 6);
    const y = 3 + TB.hash2(2.9, guard * 1.3) * (TB.WORLD_H - 6);
    const e = TB.elevationAt(x, y);
    const basin = placed % 2 === 0;
    if (basin ? (e < 0.5 || e > 2.2) : e < 1.2) continue;
    TB.PEARLS.push({ x, y, taken: false, basin });
    placed++;
  }
})();

TB.FORMULA = '12 districts × 4 tide states × 18 quests × 3 mounts = 2,592 routes';
TB.HOOK = 'THE TIDE DROWNS THE MAP TWICE A DAY';

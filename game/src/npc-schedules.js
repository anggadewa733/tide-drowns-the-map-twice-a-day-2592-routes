// npc-schedules.js — 24 named Vesskarans who live by the tide table. At LOW they
// work the basins and markets; as the water rises they walk uphill to the roofs
// and towers, so the player can read the flood coming from where people stand.
'use strict';

TB.NPC_DEFS = [
  ['Maren Salt', 4, '#c94f5e', 'Stalls first, feet later. That is the Saltmarket way.'],
  ['Old Tobin', 8, '#96755a', 'Mudlark oysters taste of wherever the sea left them.'],
  ['Pell Diver', 9, '#2e8b8b', 'Pearls hide where the map drowns. Dive the basins at LOW.'],
  ['Sister Wren', 8, '#e8e0cc', 'The chapel steps are a harbour twice a day.'],
  ['Bram Bell', 1, '#8a5aa0', 'I ring RISING, I ring FALLING. The town moves on my bell.'],
  ['Ilsa Gull', 0, '#b5543c', 'From Gullspire you can watch three districts go under.'],
  ['Fen Kitewright', 2, '#3e7ea6', 'Roof-Kite beats any road the sea has eaten. Press F.'],
  ['Hob Ember', 3, '#c96f2e', 'Windmill turns, terraces dry. Emberfall never floods.'],
  ['Luma Lantern', 5, '#d19a3a', 'We light the lamps as the water rises. Follow the glow.'],
  ['Archivist Noll', 6, '#4a6fa5', 'Our books swim. Our readers, ideally, do not.'],
  ['Poma Orchard', 7, '#7a9e43', 'Orchard Steps: every terrace a different tide.'],
  ['King Crabb', 11, '#d1603d', 'The statue is not to scale. The crabs insisted.'],
  ['Reed Mother', 10, '#a67c52', 'Reedmarsh floats a little. We call it breathing.'],
  ['Skiffwright Ana', 9, '#2e8b8b', 'A skiff turns a drowned street into a shortcut.'],
  ['Mudlark Joss', 8, '#a9b06b', 'Found a crown in the flats once. Twice-drowned, it was.'],
  ['Tide-Reader Sef', 4, '#d19a3a', 'Twelve districts, four tides. I read all forty-eight.'],
  ['Gull Boy Tam', 0, '#7fae56', 'Race you to Bellweather — by roof, if it floods.'],
  ['Widow Vess', 1, '#5a4a6a', 'My house has a boat door and a boot door. Both used daily.'],
  ['Cartographer Ime', 6, '#4a6fa5', 'I redraw the map twice a day. It keeps me honest.'],
  ['Ferrywoman Rua', 10, '#6ea85e', 'No bridge survives Vesskar. Ferries are forever.'],
  ['Lantern Boy Kip', 5, '#c94f5e', 'Count the lit lamps: that is the tide gauge of Lantern Row.'],
  ['Salt Girl Noa', 4, '#e8e0cc', 'Salt pans fill at HIGH and glitter at LOW.'],
  ['Kite Girl Rue', 2, '#3e7ea6', 'From the kite, the flood looks like the map is breathing.'],
  ['Shrine Keeper Oto', 7, '#7fb84f', 'Leave a pearl at the shrine, take the dry road home.'],
];

TB.NPCS = TB.NPC_DEFS.map(function spawnNpc(def, i) {
  const lm = TB.LANDMARKS[def[1]];
  return {
    name: def[0], home: def[1], colour: def[2], line: def[3],
    x: lm.x + (TB.hash2(i, 3) - 0.5) * 6,
    y: lm.y + (TB.hash2(5, i) - 0.5) * 6,
    tx: lm.x, ty: lm.y, wait: TB.hash2(i, 9) * 6, speed: 1.1 + TB.hash2(i, 7) * 0.7,
    facing: 1, bob: TB.hash2(i, 11) * 6,
  };
});

// Where an NPC wants to be depends on the tide: work low at LOW, climb at HIGH.
TB.npcDestination = function npcDestination(npc) {
  const lm = TB.LANDMARKS[npc.home];
  const rising = TB.tide.state === 'HIGH' || TB.tide.state === 'RISING';
  if (!rising) {
    return {
      x: lm.x + (TB.hash2(npc.x * 7, npc.y) - 0.5) * 11,
      y: lm.y + (TB.hash2(npc.y * 5, npc.x) - 0.5) * 11,
    };
  }
  // Uphill: sample around home, take the highest dry-ish spot.
  let best = { x: lm.x, y: lm.y, e: TB.elevationAt(lm.x, lm.y) };
  for (let i = 0; i < 14; i++) {
    const x = lm.x + (TB.hash2(i * 3, npc.x) - 0.5) * 16;
    const y = lm.y + (TB.hash2(npc.y, i * 7) - 0.5) * 16;
    const e = TB.elevationAt(x, y);
    if (e > best.e) best = { x, y, e };
  }
  return best;
};

TB.updateNpcs = function updateNpcs(dt) {
  for (const npc of TB.NPCS) {
    npc.bob += dt * 6;
    if (npc.wait > 0) { npc.wait -= dt; continue; }
    const dx = npc.tx - npc.x, dy = npc.ty - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.4) {
      const dest = TB.npcDestination(npc);
      npc.tx = Math.max(2, Math.min(TB.WORLD_W - 3, dest.x));
      npc.ty = Math.max(2, Math.min(TB.WORLD_H - 3, dest.y));
      npc.wait = 1.5 + TB.hash2(npc.x, npc.y * 3) * 5;
      continue;
    }
    const wading = TB.isDeepWater(npc.x, npc.y) ? 0.45 : 1;
    npc.x += dx / dist * npc.speed * wading * dt;
    npc.y += dy / dist * npc.speed * wading * dt;
    npc.facing = dx - dy >= 0 ? 1 : -1;
  }
};

TB.nearestNpc = function nearestNpc(player, range) {
  let best = null, bestDist = range;
  for (const npc of TB.NPCS) {
    const d = Math.hypot(player.x - npc.x, player.y - npc.y);
    if (d < bestDist) { best = npc; bestDist = d; }
  }
  return best;
};

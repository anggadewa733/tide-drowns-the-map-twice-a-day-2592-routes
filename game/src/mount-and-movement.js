// mount-and-movement.js — crossing a world that drowns: three mounts, each the
// right answer to a different tide. Boots for dry roads and LOW basins, the
// Tide-Skiff for flooded streets at HIGH, the Roof-Kite over everything (slow
// to climb, thirsty for stamina). Choosing the mount IS choosing the route.
'use strict';

TB.MOUNTS = [
  { id: 'boots', name: 'Mudlark Boots', land: 5.2, water: 1.6, deep: 0.0, blurb: 'fast on roads, wades shallows, stopped by deep flood' },
  { id: 'skiff', name: 'Tide-Skiff', land: 0.0, water: 7.4, deep: 7.4, blurb: 'sails drowned streets, cannot cross dry land' },
  { id: 'kite', name: 'Roof-Kite', land: 6.6, water: 6.6, deep: 6.6, blurb: 'flies over flood and roof alike, drains stamina' },
];

TB.player = {
  x: 13, y: 34, vx: 0, vy: 0, facing: 1, mount: 0, stamina: 1,
  pearls: 0, districtsVisited: new Set(), landmarksFound: 0, bob: 0, moving: false,
  districtName: '', toast: '', toastUntil: 0,
};

// Screen-relative input mapped onto the isometric axes, with weight: the player
// accelerates and glides to a stop instead of snapping tile to tile.
TB.updatePlayer = function updatePlayer(dt, keys, now) {
  const p = TB.player;
  const mount = TB.MOUNTS[p.mount];
  let ix = 0, iy = 0;
  if (keys.left) { ix -= 1; iy += 1; }
  if (keys.right) { ix += 1; iy -= 1; }
  if (keys.up) { ix -= 1; iy -= 1; }
  if (keys.down) { ix += 1; iy += 1; }
  const len = Math.hypot(ix, iy);
  p.moving = len > 0;
  const depth = TB.waterDepthAt(p.x, p.y);
  let speed = depth > 0.95 ? mount.deep : depth > 0.12 ? mount.water : mount.land;
  if (mount.id === 'kite') {
    if (p.moving) p.stamina = Math.max(0, p.stamina - dt * 0.09);
    else p.stamina = Math.min(1, p.stamina + dt * 0.25);
    if (p.stamina <= 0.01) speed *= 0.35;
  } else {
    p.stamina = Math.min(1, p.stamina + dt * 0.2);
  }
  if (keys.sprint && mount.id === 'boots') speed *= 1.45;
  const accel = mount.id === 'skiff' ? 2.2 : 7;
  if (len > 0 && speed > 0) {
    p.vx += (ix / len * speed - p.vx) * Math.min(1, accel * dt);
    p.vy += (iy / len * speed - p.vy) * Math.min(1, accel * dt);
    p.facing = (ix - iy) >= 0 ? 1 : -1;
  } else {
    const drag = Math.max(0, 1 - dt * (mount.id === 'skiff' ? 0.7 : 6));
    p.vx *= drag; p.vy *= drag;
  }
  // Axis-separated collision so the player slides along a flood edge or shore.
  const tryMove = (nx, ny) => {
    if (nx < 1.5 || ny < 1.5 || nx > TB.WORLD_W - 2.5 || ny > TB.WORLD_H - 2.5) return false;
    const d = TB.waterDepthAt(nx, ny);
    if (mount.id === 'boots' && d > 0.95) return false;   // deep flood stops boots
    if (mount.id === 'skiff' && d < 0.12) return false;   // dry land stops the skiff
    return true;
  };
  if (tryMove(p.x + p.vx * dt, p.y)) p.x += p.vx * dt; else p.vx *= 0.2;
  if (tryMove(p.x, p.y + p.vy * dt)) p.y += p.vy * dt; else p.vy *= 0.2;
  p.bob += dt * (p.moving ? 9 : 2.5);

  // District discovery + landmark discovery feed the HUD counters.
  const district = TB.districtAt(p.x, p.y);
  if (!p.districtsVisited.has(district.name)) {
    p.districtsVisited.add(district.name);
    p.toast = district.name + ' — district ' + p.districtsVisited.size + '/12';
    p.toastUntil = now + 3.5;
  }
  p.districtName = district.name;
  for (const lm of TB.LANDMARKS) {
    if (!lm.discovered && Math.hypot(p.x - lm.x, p.y - lm.y) < 4.5) {
      lm.discovered = true;
      p.landmarksFound++;
      p.toast = 'Landmark found: ' + lm.name + ' (' + p.landmarksFound + '/12)';
      p.toastUntil = now + 3.5;
    }
  }
  for (const pearl of TB.PEARLS) {
    if (!pearl.taken && Math.hypot(p.x - pearl.x, p.y - pearl.y) < 0.9) {
      pearl.taken = true;
      p.pearls++;
      p.toast = 'Tide-pearl ' + p.pearls + '/60' + (pearl.basin ? ' (basin pearl — only the tide lets you reach it)' : '');
      p.toastUntil = now + 3;
    }
  }
};

// F cycles mounts, but the world vetoes nonsense: no launching a skiff on dry
// Saltmarket cobbles, no landing boots in a drowned library.
TB.cycleMount = function cycleMount(now) {
  const p = TB.player;
  const depth = TB.waterDepthAt(p.x, p.y);
  for (let step = 1; step <= 3; step++) {
    const next = TB.MOUNTS[(p.mount + step) % 3];
    if (next.id === 'skiff' && depth < 0.12) continue;
    if (next.id === 'boots' && depth > 0.95) continue;
    p.mount = (p.mount + step) % 3;
    p.toast = next.name + ' — ' + next.blurb;
    p.toastUntil = now + 3.5;
    return next;
  }
  return TB.MOUNTS[p.mount];
};
TB.mountName = function mountName() { return TB.MOUNTS[TB.player.mount].name; };

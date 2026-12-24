// tide-engine.js — the hook, as a system. Twice a day the sea rewrites Vesskar:
// level swings 0.4m (LOW) to 3.4m (HIGH) through RISING and FALLING, flooding
// whole districts, cutting roads, opening skiff channels over the market square.
'use strict';

TB.TIDE_PERIOD = 240; // seconds per full day: two floods, two drainings
TB.TIDE_MIN = 0.4;
TB.TIDE_MAX = 3.4;

TB.tide = {
  phase: 0.62,          // 0..1 of the day; starts mid-RISING so the hook is visible at once
  level: 2.2,
  state: 'RISING',      // LOW | RISING | HIGH | FALLING — the 4 states in the formula
  secondsToNext: 30,
  frozen: false,        // screenshot presets hold the sea still
};

TB.tideLevelAtPhase = function tideLevelAtPhase(phase) {
  // Two humps a day: level peaks at phase .25 and .75, troughs at 0 and .5.
  const s = Math.sin(phase * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5;
  return TB.TIDE_MIN + s * (TB.TIDE_MAX - TB.TIDE_MIN);
};
TB.tideStateAtPhase = function tideStateAtPhase(phase) {
  const seg = Math.floor(((phase % 1) + 1) % 1 * 8) % 8;
  return ['LOW', 'RISING', 'HIGH', 'FALLING', 'LOW', 'RISING', 'HIGH', 'FALLING'][seg];
};

TB.updateTide = function updateTide(dt) {
  if (!TB.tide.frozen) TB.tide.phase = (TB.tide.phase + dt / TB.TIDE_PERIOD) % 1;
  TB.tide.level = TB.tideLevelAtPhase(TB.tide.phase);
  TB.tide.state = TB.tideStateAtPhase(TB.tide.phase);
  const seg = TB.tide.phase * 8;
  TB.tide.secondsToNext = Math.ceil((Math.ceil(seg + 0.0001) - seg) / 8 * TB.TIDE_PERIOD);
  TB.tide.nextState = TB.tideStateAtPhase(TB.tide.phase + 1 / 8);
};

TB.waterDepthAt = function waterDepthAt(x, y) {
  return TB.tide.level - TB.elevationAt(x, y);
};
TB.isFlooded = function isFlooded(x, y) {
  return TB.waterDepthAt(x, y) > 0.12;
};
// Deep enough that boots fail and only the skiff (or the kite) crosses.
TB.isDeepWater = function isDeepWater(x, y) {
  return TB.waterDepthAt(x, y) > 0.95;
};

// How many of the 12 districts are underwater right now (centre tile flooded).
TB.floodedDistrictCount = function floodedDistrictCount() {
  let n = 0;
  for (const d of TB.DISTRICTS) {
    const c = TB.districtCenter(d);
    if (TB.isFlooded(c.x, c.y)) n++;
  }
  return n;
};
// A district counts as drowned when most of it is under, for the atlas overlay.
TB.districtFloodShare = function districtFloodShare(d) {
  let wet = 0, total = 0;
  for (let y = d.row * TB.DISTRICT_H + 2; y < (d.row + 1) * TB.DISTRICT_H - 2; y += 2) {
    for (let x = d.col * TB.DISTRICT_W + 2; x < (d.col + 1) * TB.DISTRICT_W - 2; x += 2) {
      total++;
      if (TB.isFlooded(x, y)) wet++;
    }
  }
  return wet / total;
};

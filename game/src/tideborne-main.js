// tideborne-main.js — boot, input (keyboard + click-to-route mouse), the game
// loop, screenshot presets (?shot=cover|lowtide|atlas|kite) and a headless
// self-test (?autotest=1) that proves movement, tide, mounts and quests work.
'use strict';

(function bootTideborne() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const params = new URLSearchParams(location.search);
  const view = { w: 1280, h: 720 };
  const keys = { left: false, right: false, up: false, down: false, sprint: false };
  let clickTarget = null;
  let now = 0;
  let last = performance.now();

  function resize() {
    view.w = window.innerWidth;
    view.h = window.innerHeight;
    canvas.width = view.w;
    canvas.height = view.h;
  }
  window.addEventListener('resize', resize);
  resize();

  const KEYMAP = {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };
  window.addEventListener('keydown', (event) => {
    TB.ui.started = true;
    if (KEYMAP[event.code]) { keys[KEYMAP[event.code]] = true; clickTarget = null; event.preventDefault(); }
    if (event.code === 'KeyF') TB.cycleMount(now);
    if (event.code === 'KeyE') TB.tryQuestInteract(TB.player, now);
    if (event.code === 'KeyM') TB.ui.atlasOpen = !TB.ui.atlasOpen;
    if (event.code === 'KeyT') TB.tide.phase = (TB.tide.phase + 1 / 8) % 1; // wait for the next tide
  });
  window.addEventListener('keyup', (event) => {
    if (KEYMAP[event.code]) keys[KEYMAP[event.code]] = false;
  });
  // Mouse: click the world to route there — the player walks/sails/flies to the pin.
  canvas.addEventListener('pointerdown', (event) => {
    TB.ui.started = true;
    const sx = event.clientX - view.w / 2;
    const sy = event.clientY - view.h * 0.54;
    const camIso = TB.iso(TB.camera.x, TB.camera.y, 0);
    const isoX = sx + camIso.x, isoY = sy + camIso.y;
    const wx = (isoX / (TB.TILE_W / 2) + isoY / (TB.TILE_H / 2)) / 2;
    const wy = (isoY / (TB.TILE_H / 2) - isoX / (TB.TILE_W / 2)) / 2;
    clickTarget = {
      x: Math.max(2, Math.min(TB.WORLD_W - 3, wx)),
      y: Math.max(2, Math.min(TB.WORLD_H - 3, wy)),
    };
  });

  function keysTowardClickTarget() {
    if (!clickTarget) return keys;
    const dx = clickTarget.x - TB.player.x;
    const dy = clickTarget.y - TB.player.y;
    if (Math.hypot(dx, dy) < 0.7) { clickTarget = null; return keys; }
    // World delta -> screen delta -> the same four directions the keys produce.
    const screenX = dx - dy, screenY = dx + dy;
    return {
      left: screenX < -0.4, right: screenX > 0.4,
      up: screenY < -0.4, down: screenY > 0.4, sprint: keys.sprint,
    };
  }

  function placePlayer(x, y, mountIndex) {
    TB.player.x = x; TB.player.y = y;
    TB.player.vx = 0; TB.player.vy = 0;
    TB.player.mount = mountIndex;
    TB.camera.x = x; TB.camera.y = y;
  }
  function seedProgress(districts, pearls, questsDone) {
    TB.player.districtsVisited = new Set(TB.DISTRICTS.slice(0, districts).map((d) => d.name));
    TB.player.districtsVisited.add(TB.districtAt(TB.player.x, TB.player.y).name);
    TB.player.pearls = pearls;
    TB.quest.completed = questsDone;
    TB.quest.index = questsDone;
    TB.quest.stage = 'deliver';
    let found = 0;
    for (const lm of TB.LANDMARKS) { lm.discovered = found < districts; if (lm.discovered) found++; }
    TB.player.landmarksFound = found;
  }

  // Screenshot presets: real gameplay states, tide held still, HUD live.
  const shot = params.get('shot');
  if (shot) {
    TB.ui.started = true;
    TB.tide.frozen = true;
    if (shot === 'cover') {
      TB.tide.phase = 0.25; // HIGH: the Saltmarket road is a canal
      placePlayer(17.5, 30.5, 1); // Tide-Skiff foreground, dry north + sky behind
      TB.viewOffset = { x: -150, y: 70 }; // hero low-left, route to the pagoda
      seedProgress(5, 17, 0); // quest 1: cod to Lantern Row, star across the flood
    } else if (shot === 'lowtide') {
      TB.tide.phase = 0.0; // LOW: Mudlark basins drained, pearls on the mud
      placePlayer(13.5, 61, 0);
      TB.viewOffset = { x: -110, y: 70 };
      seedProgress(7, 23, 4);
      TB.quest.stage = 'fetch';
    } else if (shot === 'atlas') {
      TB.tide.phase = 0.19; // RISING toward HIGH
      placePlayer(14, 38, 1);
      seedProgress(8, 31, 7);
      TB.ui.atlasOpen = true;
    } else if (shot === 'kite') {
      TB.tide.phase = 0.75; // second HIGH of the day, over the Sunken Library
      placePlayer(37.5, 43.5, 2); // Roof-Kite foreground, drowned dome behind
      TB.viewOffset = { x: -120, y: 66 };
      seedProgress(10, 42, 13);
    }
    TB.updateTide(0);
    TB.player.districtName = TB.districtAt(TB.player.x, TB.player.y).name;
  } else {
    placePlayer(13, 34, 0);
    TB.updateTide(0);
  }

  function step(dt) {
    now += dt;
    TB.updateTide(dt);
    TB.updatePlayer(dt, keysTowardClickTarget(), now);
    TB.updateNpcs(dt);
    // Camera glides with lag and looks a little ahead of travel.
    const lookX = TB.player.x + TB.player.vx * 0.55;
    const lookY = TB.player.y + TB.player.vy * 0.55;
    TB.camera.x += (lookX - TB.camera.x) * Math.min(1, dt * 3.2);
    TB.camera.y += (lookY - TB.camera.y) * Math.min(1, dt * 3.2);
  }

  function frame(timestamp) {
    const dt = Math.min(0.05, (timestamp - last) / 1000);
    last = timestamp;
    step(dt);
    TB.renderWorld(ctx, view, now);
    TB.drawHud(ctx, view, now);
    if (clickTarget) {
      const pin = TB.worldToScreen(clickTarget.x, clickTarget.y, 30, view);
      ctx.fillStyle = '#ff5964';
      ctx.beginPath(); ctx.arc(pin.x, pin.y, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(pin.x, pin.y, 3.5, 0, 7); ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Headless proof for the maker: movement, tide swing, mount veto, quest flip.
  if (params.get('autotest')) {
    const results = {};
    TB.ui.started = true;
    TB.tide.frozen = false;
    TB.tide.phase = 0.0; TB.updateTide(0);
    results.lowLevel = +TB.tide.level.toFixed(2);
    results.lowFlooded = TB.floodedDistrictCount();
    TB.tide.phase = 0.25; TB.updateTide(0);
    results.highLevel = +TB.tide.level.toFixed(2);
    results.highFlooded = TB.floodedDistrictCount();
    results.tideStates = [0, 0.125, 0.25, 0.375].map((p) => TB.tideStateAtPhase(p));
    placePlayer(9, 36, 1); // skiff in flooded Saltmarket
    const startX = TB.player.x;
    for (let i = 0; i < 90; i++) step(1 / 30);
    keys.right = true;
    for (let i = 0; i < 90; i++) step(1 / 30);
    keys.right = false;
    results.skiffMoved = +(TB.player.x - startX).toFixed(2);
    results.mountBefore = TB.mountName();
    TB.cycleMount(now);
    results.mountAfter = TB.mountName();
    TB.quest.index = 0; TB.quest.stage = 'fetch'; TB.quest.completed = 0;
    const giver = TB.questTarget();
    placePlayer(giver.x + 1, giver.y, 2);
    results.questFetch = TB.tryQuestInteract(TB.player, now) && TB.quest.stage === 'deliver';
    results.pearlsPlaced = TB.PEARLS.length;
    results.npcs = TB.NPCS.length;
    results.quests = TB.QUEST_DEFS.length;
    results.districts = TB.DISTRICTS.length;
    results.formula = TB.FORMULA;
    window.__TIDEBORNE_TEST__ = results;
    status.textContent = 'AUTOTEST ' + JSON.stringify(results);
    document.title = 'AUTOTEST ' + JSON.stringify(results);
  }
  window.__TIDEBORNE__ = TB;
})();

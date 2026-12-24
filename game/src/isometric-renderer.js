// isometric-renderer.js — Vesskar drawn as a tilted, extruded island: horizon and
// sea behind the north shore, stilt houses and landmark towers rising out of the
// flood, water animated over drowned streets. Camera glides behind the player
// and frames the distance so the next landmark pulls you forward.
'use strict';

TB.TILE_W = 66;
TB.TILE_H = 33;
TB.camera = { x: 13, y: 34 };
TB.viewOffset = { x: 0, y: 0 }; // screenshot framing: hero low-left, route across

TB.iso = function iso(x, y, lift) {
  return {
    x: (x - y) * TB.TILE_W / 2,
    y: (x + y) * TB.TILE_H / 2 - (lift || 0),
  };
};
TB.worldToScreen = function worldToScreen(x, y, lift, view) {
  const p = TB.iso(x, y, lift);
  const c = TB.iso(TB.camera.x, TB.camera.y, 0);
  return { x: p.x - c.x + view.w / 2 + TB.viewOffset.x, y: p.y - c.y + view.h * 0.54 + TB.viewOffset.y };
};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round((n >> 16) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
TB.shade = shade;

TB.drawSkyAndHorizon = function drawSkyAndHorizon(ctx, view, now) {
  const phase = TB.tide.phase;
  const dusk = 0.5 + 0.5 * Math.sin(phase * Math.PI * 4);
  const sky = ctx.createLinearGradient(0, 0, 0, view.h * 0.62);
  sky.addColorStop(0, dusk > 0.6 ? '#7ec8e8' : '#5d8fc4');
  sky.addColorStop(0.55, dusk > 0.6 ? '#cfe9ef' : '#f2c99a');
  sky.addColorStop(1, '#f7e3bd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.w, view.h);
  // Sun low over the sea, gulls crossing it.
  const sunX = view.w * 0.78, sunY = view.h * 0.13;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255,236,170,0.95)');
  glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,80,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const gx = ((now * 22 + i * 173) % (view.w + 120)) - 60;
    const gy = 46 + (i % 4) * 26 + Math.sin(now * 2 + i) * 5;
    const flap = Math.sin(now * 7 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(gx - 9, gy + flap); ctx.quadraticCurveTo(gx, gy - 4, gx + 1, gy);
    ctx.quadraticCurveTo(gx + 4, gy - 4, gx + 11, gy + flap);
    ctx.stroke();
  }
  // Far headlands: the horizon landmarks hold their silhouette at any tide.
  ctx.fillStyle = 'rgba(74,110,140,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, view.h * 0.30);
  for (let x = 0; x <= view.w; x += 40) {
    ctx.lineTo(x, view.h * 0.30 - 26 - 44 * Math.abs(Math.sin(x * 0.004 + 1.7)) - 18 * Math.sin(x * 0.011));
  }
  ctx.lineTo(view.w, view.h * 0.34); ctx.lineTo(0, view.h * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(52,88,120,0.65)';
  ctx.beginPath();
  ctx.moveTo(0, view.h * 0.335);
  for (let x = 0; x <= view.w; x += 40) {
    ctx.lineTo(x, view.h * 0.335 - 12 - 26 * Math.abs(Math.sin(x * 0.005 + 4.1)));
  }
  ctx.lineTo(view.w, view.h * 0.37); ctx.lineTo(0, view.h * 0.37);
  ctx.closePath(); ctx.fill();
};

TB.tileColour = function tileColour(x, y, elev, depth) {
  const d = TB.districtAt(x, y);
  const jitter = 0.92 + TB.hash2(x, y) * 0.16;
  if (depth > 0.12) {
    const deep = Math.min(1, depth / 2.4);
    const j = (TB.hash2(x * 7, y * 3) - 0.5) * 10;
    return 'rgb(' + Math.round(34 + 34 * (1 - deep) + j) + ',' + Math.round(112 + 46 * (1 - deep) + j) + ',' + Math.round(166 + 34 * (1 - deep)) + ')';
  }
  if (elev < 1.7 && elev > 0.05) return shade('#e3cf9a', jitter); // wet sand / mudflat band
  if (TB.isRoad(x, y)) return shade('#c9b18c', jitter);
  if (elev > 4.4) return shade('#9aa3a8', jitter);
  if (elev > 3.7) return shade('#a9b47a', jitter);
  return shade(d.grass, jitter);
};

TB.drawTile = function drawTile(ctx, x, y, view, now) {
  const elev = TB.elevationAt(x + 0.5, y + 0.5);
  const depth = TB.tide.level - elev;
  const lift = Math.max(0, elev) * 6.5;
  const c = TB.worldToScreen(x + 0.5, y + 0.5, lift, view);
  const hw = TB.TILE_W / 2 + 1, hh = TB.TILE_H / 2 + 0.6;
  if (c.x < -90 || c.x > view.w + 90 || c.y < -70 || c.y > view.h + 70) return;
  // Cliff skirt on the south edges so terraces read as raised ground, not carpet.
  if (elev > 0.4 && depth <= 0.12) {
    ctx.fillStyle = shade('#8a6f4d', 0.82);
    ctx.beginPath();
    ctx.moveTo(c.x - hw, c.y); ctx.lineTo(c.x, c.y + hh); ctx.lineTo(c.x + hw, c.y);
    ctx.lineTo(c.x + hw, c.y + 9); ctx.lineTo(c.x, c.y + hh + 9); ctx.lineTo(c.x - hw, c.y + 9);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = TB.tileColour(x, y, elev, depth);
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - hh); ctx.lineTo(c.x + hw, c.y); ctx.lineTo(c.x, c.y + hh); ctx.lineTo(c.x - hw, c.y);
  ctx.closePath(); ctx.fill();
  if (depth > 0.12) {
    // Animated water: drifting sparkle strokes + foam where the flood meets dry land.
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.16 + 0.13 * Math.sin(now * 2.4 + x * 1.3 + y)) + ')';
    ctx.lineWidth = 1.6;
    const off = ((now * 14 + TB.hash2(x, y) * 40) % 26) - 13;
    ctx.beginPath();
    ctx.moveTo(c.x - 14 + off * 0.4, c.y + off * 0.18);
    ctx.lineTo(c.x + 2 + off * 0.4, c.y + 3 + off * 0.18);
    ctx.stroke();
    const dryNeighbour = TB.elevationAt(x + 1.5, y + 0.5) > TB.tide.level || TB.elevationAt(x + 0.5, y + 1.5) > TB.tide.level;
    if (dryNeighbour) {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(c.x - hw * 0.72, c.y + hh * 0.28);
      ctx.quadraticCurveTo(c.x, c.y + hh * 0.95, c.x + hw * 0.72, c.y + hh * 0.28);
      ctx.stroke();
    }
  } else if (TB.hash2(x * 3, y * 5) > 0.82 && elev > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(c.x - 2, c.y - 2, 3, 3);
    ctx.fillStyle = 'rgba(240,180,90,0.8)';
    ctx.fillRect(c.x + 7, c.y + 3, 3, 3);
  }
};

TB.drawIsoBox = function drawIsoBox(ctx, cx, cy, w, h, wall, roof) {
  const hw = w * TB.TILE_W / 2, hh = w * TB.TILE_H / 2;
  // Left wall, right wall (darker), pyramid roof.
  ctx.fillStyle = shade(wall, 0.86);
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy); ctx.lineTo(cx, cy + hh); ctx.lineTo(cx, cy + hh - h); ctx.lineTo(cx - hw, cy - h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(wall, 0.68);
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy); ctx.lineTo(cx, cy + hh); ctx.lineTo(cx, cy + hh - h); ctx.lineTo(cx + hw, cy - h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(cx - hw - 4, cy - h); ctx.lineTo(cx, cy - hh - h - h * 0.34); ctx.lineTo(cx + hw + 4, cy - h);
  ctx.lineTo(cx, cy + hh - h + 3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(roof, 0.78);
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh - h - h * 0.34); ctx.lineTo(cx + hw + 4, cy - h); ctx.lineTo(cx, cy + hh - h + 3);
  ctx.closePath(); ctx.fill();
};

TB.drawBuilding = function drawBuilding(ctx, b, view, now) {
  const elev = TB.elevationAt(b.x, b.y);
  const depth = TB.tide.level - elev;
  const groundLift = Math.max(0, elev) * 6.5;
  const c = TB.worldToScreen(b.x, b.y, groundLift, view);
  if (c.x < -110 || c.x > view.w + 110 || c.y < -160 || c.y > view.h + 90) return;
  const walls = ['#f2e3c2', '#e9d3ae', '#f6ead2', '#e3cfae'][Math.floor(b.seed * 4) % 4];
  // Stilts: when the street drowns the house stands in the water on its legs.
  if (depth > 0.12) {
    ctx.strokeStyle = '#6b4f33';
    ctx.lineWidth = 3.4;
    const legTop = c.y - 4, legBottom = c.y + Math.min(30, depth * 13);
    for (const dx of [-b.w * 26, -b.w * 8, b.w * 10, b.w * 27]) {
      ctx.beginPath(); ctx.moveTo(c.x + dx, legTop); ctx.lineTo(c.x + dx, legBottom); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(c.x, legBottom, b.w * 34, 7, 0, 0, 7); ctx.stroke();
  }
  TB.drawIsoBox(ctx, c.x, c.y - 4, b.w, b.h, walls, b.roof);
  // Lit windows + door + awning: a lived-in street, flooded or not.
  ctx.fillStyle = 'rgba(255,214,120,0.95)';
  const rows = Math.max(1, Math.floor(b.h / 30));
  for (let r = 0; r < rows; r++) {
    ctx.fillRect(c.x - b.w * 24, c.y - 16 - r * 26, 8, 11);
    ctx.fillRect(c.x + b.w * 13, c.y - 12 - r * 26, 8, 11);
  }
  ctx.fillStyle = '#5d4230';
  ctx.fillRect(c.x - 5, c.y - 18, 10, 18);
  ctx.fillStyle = shade(b.roof, 1.12);
  ctx.beginPath();
  ctx.moveTo(c.x - b.w * 30, c.y - 20); ctx.lineTo(c.x + b.w * 30, c.y - 20);
  ctx.lineTo(c.x + b.w * 22, c.y - 10); ctx.lineTo(c.x - b.w * 22, c.y - 10);
  ctx.closePath(); ctx.fill();
};

TB.drawLandmark = function drawLandmark(ctx, lm, view, now) {
  const elev = TB.elevationAt(lm.x, lm.y);
  const c = TB.worldToScreen(lm.x, lm.y, Math.max(0, elev) * 6.5, view);
  if (c.x < -170 || c.x > view.w + 170 || c.y < -320 || c.y > view.h + 120) return;
  const roof = lm.district.roof;
  const heights = { lighthouse: 168, belltower: 150, pagoda: 132, dome: 104, windmill: 138, arch: 96, shrine: 84, chapel: 112, crane: 126, roundhouse: 88, statue: 118 };
  const h = heights[lm.kind] || 110;
  TB.drawIsoBox(ctx, c.x, c.y, 1.35, h, '#f4e8ce', roof);
  // Painted bands + arched windows so towers read as landmarks, not houses.
  ctx.fillStyle = shade(roof, 1.05);
  for (let band = 1; band <= 3; band++) {
    const by = c.y - h * band / 3.4;
    ctx.fillRect(c.x - 42, by, 42, 7);
    ctx.fillStyle = shade(roof, 0.82);
    ctx.fillRect(c.x, by + 10, 42, 7);
    ctx.fillStyle = shade(roof, 1.05);
  }
  ctx.fillStyle = 'rgba(255,214,120,0.95)';
  for (let r = 0; r < Math.floor(h / 34); r++) {
    ctx.beginPath(); ctx.arc(c.x - 20, c.y - 26 - r * 34, 7, Math.PI, 0); ctx.fill();
    ctx.fillRect(c.x - 27, c.y - 26 - r * 34, 14, 13);
    ctx.beginPath(); ctx.arc(c.x + 20, c.y - 16 - r * 34, 7, Math.PI, 0); ctx.fill();
    ctx.fillRect(c.x + 13, c.y - 16 - r * 34, 14, 13);
  }
  if (lm.kind === 'pagoda') {
    for (let tier = 0; tier < 3; tier++) {
      const tw = 118 - tier * 26, ty = c.y - h * 0.42 - tier * h * 0.24;
      ctx.fillStyle = shade(roof, 1 + tier * 0.08);
      ctx.beginPath();
      ctx.moveTo(c.x - tw / 2, ty); ctx.lineTo(c.x, ty - 24); ctx.lineTo(c.x + tw / 2, ty);
      ctx.lineTo(c.x, ty + 13);
      ctx.closePath(); ctx.fill();
    }
  }
  // Kind-specific crown so each landmark is recognisable from across the flood.
  ctx.fillStyle = shade(roof, 1.15);
  if (lm.kind === 'lighthouse') {
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.arc(c.x, c.y - h - 34, 13, 0, 7); ctx.fill();
    const beam = ctx.createLinearGradient(c.x, c.y - h - 34, c.x + 260, c.y - h + 26);
    beam.addColorStop(0, 'rgba(255,240,170,0.5)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - h - 40); ctx.lineTo(c.x + 270, c.y - h - 6); ctx.lineTo(c.x + 270, c.y - h + 58);
    ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'windmill') {
    ctx.strokeStyle = '#f4e8ce'; ctx.lineWidth = 7;
    for (let i = 0; i < 4; i++) {
      const a = now * 0.7 + i * Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - h - 26);
      ctx.lineTo(c.x + Math.cos(a) * 54, c.y - h - 26 + Math.sin(a) * 54);
      ctx.stroke();
    }
  } else if (lm.kind === 'belltower' || lm.kind === 'chapel') {
    ctx.fillStyle = '#e8b84b';
    ctx.beginPath(); ctx.arc(c.x, c.y - h - 30, 15, Math.PI, 0); ctx.fill();
    ctx.fillRect(c.x - 15, c.y - h - 30, 30, 6);
  } else if (lm.kind === 'dome') {
    ctx.fillStyle = shade(roof, 1.1);
    ctx.beginPath(); ctx.arc(c.x, c.y - h - 12, 44, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e8b84b';
    ctx.beginPath(); ctx.arc(c.x, c.y - h - 62, 7, 0, 7); ctx.fill();
  } else if (lm.kind === 'crane') {
    ctx.strokeStyle = '#6b4f33'; ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - h - 20); ctx.lineTo(c.x + 88, c.y - h - 44); ctx.lineTo(c.x + 88, c.y - h + 30);
    ctx.stroke();
    ctx.fillStyle = '#2e8b8b';
    ctx.fillRect(c.x + 72, c.y - h + 28, 32, 22);
  } else if (lm.kind === 'statue') {
    ctx.fillStyle = '#d1603d';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - h - 34, 42, 24, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d1603d'; ctx.lineWidth = 9;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(c.x + s * 34, c.y - h - 40);
      ctx.quadraticCurveTo(c.x + s * 72, c.y - h - 74, c.x + s * 62, c.y - h - 30);
      ctx.stroke();
    }
  }
  // Pennant + name pill: landmarks pull the player forward across the map.
  ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(c.x, c.y - h - 44); ctx.lineTo(c.x, c.y - h - 78); ctx.stroke();
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - h - 78);
  ctx.lineTo(c.x + 30 + Math.sin(now * 5 + lm.id) * 4, c.y - h - 70);
  ctx.lineTo(c.x, c.y - h - 61);
  ctx.closePath(); ctx.fill();
  ctx.font = '700 14px system-ui, sans-serif';
  const label = lm.name;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(12,34,48,0.78)';
  ctx.beginPath(); ctx.roundRect(c.x - tw / 2 - 9, c.y - h - 112, tw + 18, 23, 11); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.fillText(label, c.x, c.y - h - 96);
};

TB.drawTree = function drawTree(ctx, t, view) {
  const elev = TB.elevationAt(t.x, t.y);
  if (TB.tide.level - elev > 0.85) return; // drowned trees are just water
  const c = TB.worldToScreen(t.x, t.y, Math.max(0, elev) * 6.5, view);
  if (c.x < -60 || c.x > view.w + 60 || c.y < -90 || c.y > view.h + 60) return;
  ctx.strokeStyle = '#6b4f33'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, c.y - 16 * t.s); ctx.stroke();
  if (t.pine) {
    ctx.fillStyle = '#3e7a4a';
    for (let i = 0; i < 3; i++) {
      const w = (26 - i * 6) * t.s, y = c.y - 14 * t.s - i * 15 * t.s;
      ctx.beginPath();
      ctx.moveTo(c.x - w / 2, y); ctx.lineTo(c.x + w / 2, y); ctx.lineTo(c.x, y - 24 * t.s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(62,130,66,0.95)';
    ctx.beginPath(); ctx.arc(c.x, c.y - 30 * t.s, 17 * t.s, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(96,168,84,0.95)';
    ctx.beginPath(); ctx.arc(c.x - 10 * t.s, c.y - 22 * t.s, 12 * t.s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(c.x + 11 * t.s, c.y - 24 * t.s, 11 * t.s, 0, 7); ctx.fill();
  }
};

TB.drawFigure = function drawFigure(ctx, sx, sy, colour, facing, bob, scale, isPlayer) {
  const s = scale || 1;
  const bounce = Math.abs(Math.sin(bob)) * 3 * s;
  ctx.fillStyle = 'rgba(20,40,50,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 3, 15 * s, 5 * s, 0, 0, 7); ctx.fill();
  // Cloak body, head, wide hat, fluttering scarf — readable at thumbnail size.
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(sx - 13 * s, sy - bounce);
  ctx.quadraticCurveTo(sx - 9 * s, sy - 34 * s - bounce, sx, sy - 38 * s - bounce);
  ctx.quadraticCurveTo(sx + 9 * s, sy - 34 * s - bounce, sx + 13 * s, sy - bounce);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(colour, 0.75);
  ctx.beginPath();
  ctx.moveTo(sx, sy - 38 * s - bounce);
  ctx.quadraticCurveTo(sx + 9 * s, sy - 34 * s - bounce, sx + 13 * s, sy - bounce);
  ctx.lineTo(sx, sy - bounce);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(sx, sy - 44 * s - bounce, 9 * s, 0, 7); ctx.fill();
  ctx.fillStyle = isPlayer ? '#e8b84b' : shade(colour, 1.25);
  ctx.beginPath(); ctx.ellipse(sx, sy - 50 * s - bounce, 15 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy - 52 * s - bounce, 8 * s, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = isPlayer ? '#c94f5e' : '#f2e3c2';
  ctx.lineWidth = 5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 38 * s - bounce);
  ctx.quadraticCurveTo(sx - facing * 13 * s, sy - 35 * s - bounce + Math.sin(bob * 1.7) * 3,
                       sx - facing * 19 * s, sy - 29 * s - bounce + Math.sin(bob * 1.7 + 1) * 4);
  ctx.stroke();
  // Arms swinging with the stride, satchel at the hip.
  ctx.strokeStyle = shade(colour, 0.8);
  ctx.lineWidth = 6 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx + side * 8 * s, sy - 32 * s - bounce);
    ctx.lineTo(sx + side * 14 * s, sy - 18 * s - bounce + Math.sin(bob + (side > 0 ? 0 : Math.PI)) * 4 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a36';
  ctx.fillRect(sx + facing * 9 * s - 5 * s, sy - 22 * s - bounce, 10 * s, 9 * s);
};

TB.drawPlayerAndMount = function drawPlayerAndMount(ctx, view, now) {
  const p = TB.player;
  const elev = TB.elevationAt(p.x, p.y);
  const depth = TB.tide.level - elev;
  const mount = TB.MOUNTS[p.mount].id;
  const lift = Math.max(0, elev) * 6.5 + (mount === 'kite' ? 74 + Math.sin(now * 2.2) * 7 : 0);
  const c = TB.worldToScreen(p.x, p.y, lift, view);
  if (mount === 'kite') {
    // Ground shadow far below sells the altitude over the drowned streets.
    const g = TB.worldToScreen(p.x, p.y, Math.max(0, elev) * 6.5, view);
    ctx.fillStyle = 'rgba(20,40,50,0.28)';
    ctx.beginPath(); ctx.ellipse(g.x, g.y + 4, 17, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,30,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 44); ctx.lineTo(c.x + 6, c.y - 118); ctx.stroke();
    ctx.fillStyle = '#c94f5e';
    ctx.beginPath();
    ctx.moveTo(c.x - 72, c.y - 96); ctx.lineTo(c.x + 6, c.y - 142); ctx.lineTo(c.x + 84, c.y - 96);
    ctx.lineTo(c.x + 6, c.y - 112);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8b84b';
    ctx.beginPath();
    ctx.moveTo(c.x + 6, c.y - 142); ctx.lineTo(c.x + 84, c.y - 96); ctx.lineTo(c.x + 6, c.y - 112);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x - 72, c.y - 96); ctx.lineTo(c.x + 6, c.y - 142); ctx.lineTo(c.x + 84, c.y - 96);
    ctx.stroke();
  }
  if (mount === 'skiff') {
    const wake = Math.sin(now * 6) * 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 8, 46 + wake, 13, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#8a5a36';
    ctx.beginPath();
    ctx.moveTo(c.x - 46, c.y - 6); ctx.lineTo(c.x + 46, c.y - 6);
    ctx.lineTo(c.x + 30, c.y + 12); ctx.lineTo(c.x - 30, c.y + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a87348';
    ctx.beginPath();
    ctx.moveTo(c.x - 46, c.y - 6); ctx.lineTo(c.x + 46, c.y - 6); ctx.lineTo(c.x + 38, c.y + 1); ctx.lineTo(c.x - 38, c.y + 1);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6b4f33'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(c.x - 16, c.y - 6); ctx.lineTo(c.x - 16, c.y - 78); ctx.stroke();
    ctx.fillStyle = '#f6ead2';
    ctx.beginPath();
    ctx.moveTo(c.x - 14, c.y - 78); ctx.lineTo(c.x + 30, c.y - 14); ctx.lineTo(c.x - 14, c.y - 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c94f5e';
    ctx.beginPath();
    ctx.moveTo(c.x - 14, c.y - 78); ctx.lineTo(c.x + 12, c.y - 46); ctx.lineTo(c.x - 14, c.y - 46);
    ctx.closePath(); ctx.fill();
  }
  const wading = mount === 'boots' && depth > 0.12;
  if (wading) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 2, 22 + Math.sin(now * 7) * 4, 7, 0, 0, 7); ctx.stroke();
  }
  TB.drawFigure(ctx, c.x, c.y - (mount === 'skiff' ? 4 : 0), '#1f6f8b', p.facing, p.bob, 1.38, true);
  // Name plate so the character reads instantly on the cover.
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(12,34,48,0.8)';
  const plateY = c.y - (mount === 'skiff' ? 112 : 96);
  ctx.beginPath(); ctx.roundRect(c.x - 34, plateY, 68, 20, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('YOU · ' + TB.MOUNTS[p.mount].id.toUpperCase(), c.x, plateY + 14);
};

TB.drawQuestRoute = function drawQuestRoute(ctx, view, now) {
  const target = TB.questTarget();
  if (!target) return;
  const p = TB.player;
  const a = TB.worldToScreen(p.x, p.y, 46, view);
  const b = TB.worldToScreen(target.x, target.y, Math.max(0, TB.elevationAt(target.x, target.y)) * 6.5 + 150, view);
  // Dotted route across the flood, bowed like a chart line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = 4;
  ctx.setLineDash([2, 13]);
  ctx.lineCap = 'round';
  ctx.lineDashOffset = -now * 26;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 70, b.x, b.y);
  ctx.stroke();
  ctx.restore();
  // Light beam + bouncing star at the destination landmark.
  const beamGrad = ctx.createLinearGradient(b.x, b.y - 190, b.x, b.y + 60);
  beamGrad.addColorStop(0, 'rgba(255,209,102,0)');
  beamGrad.addColorStop(1, 'rgba(255,209,102,0.4)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(b.x - 15, b.y - 190, 30, 250);
  const starY = b.y - 34 + Math.sin(now * 3.4) * 7;
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 11 : 24, ang = -Math.PI / 2 + i * Math.PI / 5;
    const px = b.x + Math.cos(ang) * r, py = starY + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
};

TB.renderWorld = function renderWorld(ctx, view, now) {
  TB.drawSkyAndHorizon(ctx, view, now);
  // Visible tile window around the camera.
  const span = 30;
  const x0 = Math.max(0, Math.floor(TB.camera.x - span)), x1 = Math.min(TB.WORLD_W - 1, Math.ceil(TB.camera.x + span));
  const y0 = Math.max(0, Math.floor(TB.camera.y - span)), y1 = Math.min(TB.WORLD_H - 1, Math.ceil(TB.camera.y + span));
  for (let s = x0 + y0; s <= x1 + y1; s++) {
    for (let x = x0; x <= x1; x++) {
      const y = s - x;
      if (y < y0 || y > y1) continue;
      TB.drawTile(ctx, x, y, view, now);
    }
  }
  // Entities depth-sorted by x+y so towers occlude streets behind them.
  const drawables = [];
  for (const b of TB.BUILDINGS) drawables.push({ d: b.x + b.y, fn: () => TB.drawBuilding(ctx, b, view, now) });
  for (const t of TB.TREES) drawables.push({ d: t.x + t.y, fn: () => TB.drawTree(ctx, t, view) });
  for (const lm of TB.LANDMARKS) drawables.push({ d: lm.x + lm.y + 0.4, fn: () => TB.drawLandmark(ctx, lm, view, now) });
  for (const pearl of TB.PEARLS) {
    if (pearl.taken) continue;
    drawables.push({ d: pearl.x + pearl.y, fn: () => {
      const elev = TB.elevationAt(pearl.x, pearl.y);
      const c = TB.worldToScreen(pearl.x, pearl.y, Math.max(0, elev) * 6.5, view);
      if (c.x < -30 || c.x > view.w + 30 || c.y < -30 || c.y > view.h + 30) return;
      const pulse = 5 + Math.sin(now * 4 + pearl.x) * 1.6;
      ctx.fillStyle = 'rgba(255,240,200,0.35)';
      ctx.beginPath(); ctx.arc(c.x, c.y - 8, pulse + 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff6dd';
      ctx.beginPath(); ctx.arc(c.x, c.y - 8, pulse, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8b84b';
      ctx.beginPath(); ctx.arc(c.x - 2, c.y - 10, 2, 0, 7); ctx.fill();
    } });
  }
  for (const npc of TB.NPCS) {
    drawables.push({ d: npc.x + npc.y, fn: () => {
      const elev = TB.elevationAt(npc.x, npc.y);
      const c = TB.worldToScreen(npc.x, npc.y, Math.max(0, elev) * 6.5, view);
      if (c.x < -60 || c.x > view.w + 60 || c.y < -90 || c.y > view.h + 60) return;
      TB.drawFigure(ctx, c.x, c.y, npc.colour, npc.facing, npc.bob, 0.92, false);
    } });
  }
  drawables.push({ d: TB.player.x + TB.player.y + 0.2, fn: () => TB.drawPlayerAndMount(ctx, view, now) });
  drawables.sort((a, b) => a.d - b.d);
  for (const item of drawables) item.fn();
  TB.drawQuestRoute(ctx, view, now);
  // Warm vignette holds the handcrafted look at distance.
  const vig = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vig.addColorStop(0, 'rgba(10,30,45,0)');
  vig.addColorStop(1, 'rgba(10,30,45,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, view.w, view.h);
};

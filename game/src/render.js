// render.js — everything the player sees in the garden: sky, hills, beds,
// soil that darkens with moisture, crops drawn stage by stage, the
// gardener with tool in hand, weather light, and seasonal dressing.

import { CROPS, stageOf } from "./crops.js";
import { seasonOfDay } from "./weather.js";
import { tileAt, inBeds, underGlass, MAX_COLS, MAX_ROWS } from "./state.js";

export const VIEW = { w: 924, h: 600 };
const BED_AREA = { x: 56, y: 172, w: 812, h: 414 };

export function tileRect(state, col, row) {
  const tw = BED_AREA.w / state.cols;
  const th = BED_AREA.h / state.rows;
  return { x: BED_AREA.x + col * tw, y: BED_AREA.y + row * th, w: tw, h: th };
}

export function tileAtPoint(state, px, py) {
  const col = Math.floor((px - BED_AREA.x) / (BED_AREA.w / state.cols));
  const row = Math.floor((py - BED_AREA.y) / (BED_AREA.h / state.rows));
  if (!inBeds(state, col, row)) return null;
  return { col, row };
}

const SKY = [
  ["#a8dcf2", "#e6f7dc"], // spring
  ["#8fd4f7", "#fff3c4"], // summer
  ["#f7c98b", "#fdeeda"], // autumn
  ["#b9cfe4", "#eef4fb"], // winter
];
const GRASS = ["#8fce6d", "#7cc35e", "#b5a65e", "#e8eef2"];
const HILL = ["#a9d98a", "#97cc74", "#c9a86a", "#d5e2ec"];

export function drawGarden(ctx, state, view, t) {
  const { season } = seasonOfDay(state.day);
  drawSky(ctx, state, season, t);
  drawHillsAndFence(ctx, season, t);
  drawGround(ctx, season);
  drawBeds(ctx, state, view, t);
  if (state.upgrades.greenhouse) drawGreenhouse(ctx, state);
  drawCursor(ctx, state, view, t);
  drawGardener(ctx, state, view, t);
  drawLight(ctx, state, season);
}

function drawSky(ctx, state, season, t) {
  const [top, bottom] = SKY[season];
  const g = ctx.createLinearGradient(0, 0, 0, 220);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Sun travels with the day's remaining energy; low energy = golden hour.
  const frac = state.energy / 28;
  const sunX = 120 + (1 - frac) * 640;
  const sunY = 56 + (1 - frac) * 46;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.fillStyle = season === 3 ? "#f4e9c8" : "#ffd94d";
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "rgba(242,181,68,.8)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + t * 0.05;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(a) * 34, sunY + Math.sin(a) * 34);
    ctx.lineTo(sunX + Math.cos(a) * 44, sunY + Math.sin(a) * 44);
    ctx.stroke();
  }

  // Drifting clouds; storm clouds are heavy and grey.
  const stormy = state.weather && (state.weather.id === "storm" || state.weather.id === "rain");
  ctx.fillStyle = stormy ? "rgba(120,128,140,.85)" : "rgba(255,255,255,.92)";
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 260 + t * (6 + i * 2)) % (VIEW.w + 220)) - 110;
    const cy = 34 + i * 22;
    cloud(ctx, cx, cy, 1 + (i % 2) * 0.35);
  }
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 20 * s, 0, 6.29);
  ctx.arc(x + 24 * s, y + 3 * s, 16 * s, 0, 6.29);
  ctx.arc(x - 24 * s, y + 4 * s, 15 * s, 0, 6.29);
  ctx.arc(x + 4 * s, y - 8 * s, 16 * s, 0, 6.29);
  ctx.fill();
}

function drawHillsAndFence(ctx, season, t) {
  ctx.fillStyle = HILL[season];
  ctx.beginPath();
  ctx.moveTo(0, 168);
  ctx.quadraticCurveTo(180, 96, 420, 150);
  ctx.quadraticCurveTo(640, 196, 820, 128);
  ctx.quadraticCurveTo(890, 104, VIEW.w, 140);
  ctx.lineTo(VIEW.w, 190); ctx.lineTo(0, 190);
  ctx.closePath(); ctx.fill();

  // The big tree changes with the year.
  drawTree(ctx, 848, 168, season, t);
  drawTree(ctx, 52, 176, season, t + 2);

  // Picket fence along the back of the beds.
  ctx.fillStyle = "#e8dcc4";
  ctx.strokeStyle = "#c9b48a";
  for (let x = 8; x < VIEW.w - 8; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 168); ctx.lineTo(x + 7, 156); ctx.lineTo(x + 14, 168); ctx.lineTo(x + 14, 190); ctx.lineTo(x, 190);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillRect(0, 172, VIEW.w, 5);
}

function drawTree(ctx, x, groundY, season, t) {
  ctx.fillStyle = "#7a4a28";
  ctx.fillRect(x - 5, groundY - 52, 10, 52);
  ctx.strokeStyle = "#7a4a28";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, groundY - 44); ctx.lineTo(x - 20, groundY - 66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, groundY - 48); ctx.lineTo(x + 18, groundY - 70); ctx.stroke();
  const sway = Math.sin(t * 0.8 + x) * 2;
  const canopy = ["#f7c8d8", "#5da24a", "#e08a3c", null][season];
  if (canopy) {
    ctx.fillStyle = canopy;
    for (const [dx, dy, r] of [[0, -84, 30], [-24, -66, 21], [24, -66, 21], [0, -62, 24]]) {
      ctx.beginPath(); ctx.arc(x + dx + sway, groundY + dy, r, 0, 6.29); ctx.fill();
    }
    if (season === 2) { // a few apples hang on
      ctx.fillStyle = "#c8503c";
      for (const [dx, dy] of [[-14, -70], [10, -80], [18, -58], [-4, -56]]) {
        ctx.beginPath(); ctx.arc(x + dx + sway, groundY + dy, 4, 0, 6.29); ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = "rgba(255,255,255,.9)"; // snow caps on bare branches
    for (const [dx, dy] of [[-20, -68], [18, -72], [0, -52]]) {
      ctx.beginPath(); ctx.ellipse(x + dx, groundY + dy, 10, 4, 0, 0, 6.29); ctx.fill();
    }
  }
}

function drawGround(ctx, season) {
  ctx.fillStyle = GRASS[season];
  ctx.fillRect(0, 188, VIEW.w, VIEW.h - 188);
  // Stepping-stone path under the beds.
  ctx.fillStyle = season === 3 ? "#cfd9e2" : "#d9c9a3";
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(110 + i * 88, 584, 30, 10, 0, 0, 6.29);
    ctx.fill();
  }
  // Flower tufts along the fence line.
  const petals = ["#e87ea1", "#f2b544", "#ffffff", "#b388e8"];
  for (let i = 0; i < 26; i++) {
    const x = 18 + i * 36 + ((i * 37) % 13);
    const y = 196 + ((i * 53) % 9);
    ctx.strokeStyle = "#4c8a3c";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = season === 3 ? "#ffffff" : petals[i % petals.length];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * 6.283;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 2.6, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = "#f2b544";
    ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.29); ctx.fill();
  }
}

function soilColor(tile) {
  // Dry soil is pale and dusty; wet soil is dark and rich.
  const m = tile.moisture / 100;
  const r = Math.round(196 - m * 96);
  const g = Math.round(150 - m * 74);
  const b = Math.round(102 - m * 52);
  return `rgb(${r},${g},${b})`;
}

function drawBeds(ctx, state, view, t) {
  for (let row = 0; row < state.rows; row++) {
    for (let col = 0; col < state.cols; col++) {
      const tile = tileAt(state, col, row);
      const r = tileRect(state, col, row);
      drawBed(ctx, tile, r, col, row, t, state);
    }
  }
  // Locked ground beyond the beds: pale grass with a "new beds" hint.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  if (state.cols < MAX_COLS) {
    const r = tileRect(state, state.cols, 0);
    ctx.fillText("＋ beds", r.x + r.w / 2, BED_AREA.y + BED_AREA.h / 2);
  }
  ctx.restore();
}

function drawBed(ctx, tile, r, col, row, t, state) {
  const pad = 5;
  // Wooden frame.
  ctx.fillStyle = "#8a5a33";
  roundRect(ctx, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 10);
  ctx.fill();
  ctx.fillStyle = "#a06a3c";
  roundRect(ctx, r.x + pad + 3, r.y + pad + 3, r.w - pad * 2 - 6, r.h - pad * 2 - 6, 8);
  ctx.fill();
  // Soil.
  const sx = r.x + pad + 7, sy = r.y + pad + 7, sw = r.w - pad * 2 - 14, sh = r.h - pad * 2 - 14;
  ctx.fillStyle = soilColor(tile);
  roundRect(ctx, sx, sy, sw, sh, 6);
  ctx.fill();

  if (tile.tilled) {
    // Furrows, deep enough to read at a glance.
    ctx.strokeStyle = "rgba(90,58,30,.5)";
    ctx.lineWidth = 3.6;
    for (let i = 1; i <= 3; i++) {
      const fy = sy + (sh / 4) * i;
      ctx.beginPath();
      ctx.moveTo(sx + 6, fy);
      ctx.quadraticCurveTo(sx + sw / 2, fy + 3, sx + sw - 6, fy);
      ctx.stroke();
    }
    // Soil speckles.
    ctx.fillStyle = "rgba(90,58,30,.28)";
    for (let i = 0; i < 7; i++) {
      const px = sx + 8 + ((col * 43 + i * 37) % Math.max(20, sw - 16));
      const py = sy + 6 + ((row * 29 + i * 23) % Math.max(14, sh - 12));
      ctx.beginPath(); ctx.arc(px, py, 1.8, 0, 6.29); ctx.fill();
    }
  } else {
    // Untilled: rough, grassy ground that clearly wants the hoe.
    ctx.fillStyle = "rgba(93,162,74,.45)";
    roundRect(ctx, sx, sy, sw, sh, 6);
    ctx.fill();
    ctx.strokeStyle = "#4c8a3c";
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const gx = sx + 10 + ((col * 31 + i * 47) % Math.max(20, sw - 20));
      const gy = sy + sh - 6 - ((row * 41 + i * 29) % Math.max(16, sh - 20));
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 9);
      ctx.stroke();
    }
  }

  if (tile.fatigue >= 2) { // tired soil cracks
    ctx.strokeStyle = "rgba(90,58,30,.4)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.3, sy + sh * 0.7);
    ctx.lineTo(sx + sw * 0.42, sy + sh * 0.55);
    ctx.lineTo(sx + sw * 0.55, sy + sh * 0.66);
    ctx.stroke();
  }

  if (tile.fertilizer > 0) { // golden sparkles on fed soil
    ctx.fillStyle = "rgba(242,181,68,.85)";
    for (let i = 0; i < 4; i++) {
      const fx = sx + 10 + ((i * 53 + col * 17) % Math.max(20, sw - 20));
      const fy = sy + 8 + ((i * 37 + row * 23) % Math.max(16, sh - 16)) + Math.sin(t * 2 + i) * 1.5;
      star(ctx, fx, fy, 3.2);
    }
  }

  if (tile.crop) drawCrop(ctx, tile, sx, sy, sw, sh, t);

  // Winter: snow settles on outdoor frames and soil edges.
  const { season } = seasonOfDay(state.day);
  if (season === 3 && !underGlass(state, col, row)) {
    ctx.fillStyle = "rgba(255,255,255,.92)";
    roundRect(ctx, r.x + pad, r.y + pad, r.w - pad * 2, 7, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath(); ctx.ellipse(sx + sw * 0.24, sy + 5, 16, 4, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx + sw * 0.72, sy + sh - 4, 20, 4.4, 0, 0, 6.29); ctx.fill();
  }

  // Dry-soil warning droplet.
  if (tile.crop && tile.moisture < 25) {
    ctx.font = "15px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("💧", r.x + r.w - 9, r.y + 22);
  }
  if (tile.pests) drawPests(ctx, r, t);
}

function drawPests(ctx, r, t) {
  ctx.fillStyle = "#7fae4c";
  for (let i = 0; i < 6; i++) {
    const px = r.x + 18 + ((i * 41) % Math.max(24, r.w - 36)) + Math.sin(t * 3 + i * 2) * 2;
    const py = r.y + r.h - 22 - ((i * 23) % 26);
    ctx.beginPath(); ctx.arc(px, py, 2.6, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = "#c8503c";
  ctx.beginPath(); ctx.arc(r.x + 16, r.y + 16, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("!", r.x + 16, r.y + 20);
}

function drawGreenhouse(ctx, state) {
  const r0 = tileRect(state, 0, 0);
  const r1 = tileRect(state, state.cols - 1, 1);
  const x = r0.x + 2, y = r0.y - 16, w = r1.x + r1.w - r0.x - 4, h = r1.y + r1.h - r0.y + 16;
  ctx.save();
  ctx.fillStyle = "rgba(165,222,245,.36)";
  ctx.strokeStyle = "rgba(250,253,255,.98)";
  ctx.lineWidth = 3.6;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill(); ctx.stroke();
  // Roof ridge + diagonal glints so the glass reads in every season.
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 8, y + 10); ctx.lineTo(x + w - 8, y + 10); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.4)";
  for (let i = 0; i < 3; i++) {
    const gx = x + 60 + i * 220;
    ctx.beginPath(); ctx.moveTo(gx, y + h - 18); ctx.lineTo(gx + 46, y + 22); ctx.stroke();
  }
  ctx.lineWidth = 1.8;
  for (let i = 1; i < state.cols; i++) {
    const rx = tileRect(state, i, 0).x;
    ctx.beginPath(); ctx.moveTo(rx, y + 4); ctx.lineTo(rx, y + h - 4); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x + 4, r0.y + r0.h); ctx.lineTo(x + w - 4, r0.y + r0.h); ctx.stroke();
  ctx.fillStyle = "#3f7d31";
  ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("🏡 GREENHOUSE", x + 10, y + 16);
  ctx.restore();
}

function drawCursor(ctx, state, view, t) {
  const c = view.cursor;
  if (!c) return;
  const r = tileRect(state, c.col, c.row);
  ctx.strokeStyle = "#fff7e8";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 5]);
  ctx.lineDashOffset = -t * 18;
  roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  if (view.hover && (view.hover.col !== c.col || view.hover.row !== c.row)) {
    const hr = tileRect(state, view.hover.col, view.hover.row);
    ctx.strokeStyle = "rgba(255,247,232,.55)";
    ctx.lineWidth = 2;
    roundRect(ctx, hr.x + 3, hr.y + 3, hr.w - 6, hr.h - 6, 12);
    ctx.stroke();
  }
}

function drawLight(ctx, state, season) {
  // Golden-hour wash as energy runs low; storm gloom when it pours.
  const frac = state.energy / 28;
  if (frac < 0.35) {
    ctx.fillStyle = `rgba(247,160,60,${(0.35 - frac) * 0.5})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (state.weather && (state.weather.id === "storm" || state.weather.id === "rain")) {
    ctx.fillStyle = "rgba(70,90,110,.16)";
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (season === 3) {
    ctx.fillStyle = "rgba(210,228,245,.12)";
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// ---- crops ------------------------------------------------------------------
// Each crop is drawn from simple shapes, recognisable at every stage:
// seed mound, sprout, leafy plant, budding, and ripe with fruit.

function drawCrop(ctx, tile, sx, sy, sw, sh, t) {
  const crop = tile.crop;
  const stage = stageOf(crop);
  const cx = sx + sw / 2;
  const baseY = sy + sh - 6;

  if (stage === 4) { // ripe glow
    const pulse = 0.16 + Math.sin(t * 3) * 0.05;
    ctx.fillStyle = `rgba(255,220,120,${pulse})`;
    ctx.beginPath(); ctx.arc(cx, baseY - sh * 0.36, Math.min(sw, sh) * 0.46, 0, 6.29); ctx.fill();
  }

  if (stage === 0) {
    ctx.fillStyle = "rgba(90,58,30,.55)";
    for (const dx of [-sw * 0.26, 0, sw * 0.26]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, baseY - 2, 8, 3.8, 0, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = "#e8dcc0";
    for (const dx of [-sw * 0.26, 0, sw * 0.26]) {
      ctx.beginPath(); ctx.arc(cx + dx, baseY - 4, 2.4, 0, 6.29); ctx.fill();
    }
    return;
  }

  // A bed holds a little cluster of plants, each a touch out of step.
  const sprawling = crop.id === "pumpkin" || crop.id === "moonmelon";
  const cluster = sprawling
    ? [{ dx: 0, s: 1.15, dg: 0 }]
    : crop.id === "grape"
      ? [{ dx: -sw * 0.2, s: 0.9, dg: -0.05 }, { dx: sw * 0.2, s: 0.95, dg: 0.03 }]
      : [
          { dx: -sw * 0.27, s: 0.85, dg: -0.07 },
          { dx: 0, s: 1.0, dg: 0 },
          { dx: sw * 0.27, s: 0.88, dg: 0.05 },
        ];
  for (const c of cluster) {
    const g = Math.max(0.03, Math.min(1, crop.growth + c.dg));
    const st = g >= 1 ? 4 : g >= 0.66 ? 3 : g >= 0.33 ? 2 : 1;
    ctx.save();
    ctx.translate(cx + c.dx, baseY);
    ctx.scale(c.s, c.s);
    ctx.translate(-(cx + c.dx), -baseY);
    drawCropInstance(ctx, crop.id, st, g, cx + c.dx, baseY, sw, sh, t);
    ctx.restore();
  }

  if (stage === 4) { // bouncing "ready" marker
    const bob = Math.sin(t * 4) * 3;
    ctx.fillStyle = "#f2b544";
    ctx.strokeStyle = "#8a5a33";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, sy + 12 + bob, 8, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#5a3a12";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓", cx, sy + 16 + bob);
  }
}

function drawCropInstance(ctx, cropId, stage, growth, cx, baseY, sw, sh, t) {
  const sway = Math.sin(t * 1.6 + cx * 0.05) * (stage >= 2 ? 2.4 : 0.9);
  const grow = 0.4 + growth * 0.6; // smooth size between stages
  const h = sh * 0.8 * grow;
  switch (cropId) {
    case "carrot": drawCarrot(ctx, cx, baseY, h, stage, sway); break;
    case "strawberry": drawStrawberry(ctx, cx, baseY, sw, h, stage, sway); break;
    case "tomato": drawTomato(ctx, cx, baseY, h, stage, sway); break;
    case "sunflower": drawSunflower(ctx, cx, baseY, h, stage, sway, t); break;
    case "corn": drawCorn(ctx, cx, baseY, h, stage, sway); break;
    case "pumpkin": drawPumpkin(ctx, cx, baseY, sw, h, stage, sway); break;
    case "grape": drawGrape(ctx, cx, baseY, sw, h, stage, sway); break;
    case "moonmelon": drawMoonmelon(ctx, cx, baseY, sw, h, stage, sway, t); break;
  }
}

function stem(ctx, x, y, h, sway, color = "#4c8a3c", width = 4) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.4, y - h * 0.55, x + sway, y - h);
  ctx.stroke();
}

function leaf(ctx, x, y, len, angle, color = "#5da24a") {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len * 0.22, 0, 0, 6.29);
  ctx.fill();
  ctx.restore();
}

function sproutLeaves(ctx, x, y, h, sway) {
  stem(ctx, x, y, h * 0.5, sway, "#6db35a", 3);
  leaf(ctx, x + sway * 0.5, y - h * 0.42, 15, -0.7, "#7cc35e");
  leaf(ctx, x + sway * 0.5, y - h * 0.42, 15, Math.PI + 0.7, "#7cc35e");
}

function drawCarrot(ctx, x, y, h, stage, sway) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  // Feathery tops.
  ctx.strokeStyle = "#5da24a";
  ctx.lineWidth = 2.4;
  for (const dx of [-10, -4, 3, 10]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.4, y);
    ctx.quadraticCurveTo(x + dx + sway, y - h * 0.6, x + dx * 1.5 + sway, y - h);
    ctx.stroke();
  }
  leaf(ctx, x - 4, y - h * 0.55, 14, -0.9);
  leaf(ctx, x + 4, y - h * 0.55, 14, Math.PI + 0.9);
  if (stage >= 3) { // orange shoulders
    ctx.fillStyle = "#e8862e";
    ctx.beginPath(); ctx.ellipse(x, y - 2, 9, 5.5, 0, 0, 6.29); ctx.fill();
  }
  if (stage === 4) {
    ctx.fillStyle = "#f39c3c";
    ctx.beginPath(); ctx.ellipse(x, y - 3, 11, 7, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#d97c1e";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 6, y - 4); ctx.lineTo(x + 6, y - 4); ctx.stroke();
  }
}

function drawStrawberry(ctx, x, y, w, h, stage, sway) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  // Low leafy bush.
  for (const [dx, dy, r] of [[-16, -8, 13], [0, -14, 15], [16, -8, 13], [-8, -4, 11], [9, -4, 11]]) {
    ctx.fillStyle = "#4c8a3c";
    ctx.beginPath(); ctx.arc(x + dx + sway * 0.3, y + dy - h * 0.14, r * (0.5 + h / 90), 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = "#5da24a";
  for (const [dx, dy] of [[-12, -16], [6, -20], [14, -10]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy - h * 0.14, 7, 0, 6.29); ctx.fill();
  }
  if (stage >= 3) { // white blossoms
    ctx.fillStyle = "#ffffff";
    for (const [dx, dy] of [[-14, -18], [10, -22], [2, -12]]) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * 6.283;
        ctx.beginPath(); ctx.arc(x + dx + Math.cos(a) * 3, y + dy - h * 0.14 + Math.sin(a) * 3, 2.2, 0, 6.29); ctx.fill();
      }
    }
  }
  if (stage === 4) { // ripe berries, big and glossy
    for (const [dx, dy] of [[-15, -12], [0, -18], [14, -11], [6, -6], [-6, -8]]) {
      ctx.fillStyle = "#d93b3b";
      ctx.beginPath();
      ctx.moveTo(x + dx - 6.5, y + dy - h * 0.14);
      ctx.quadraticCurveTo(x + dx, y + dy - h * 0.14 + 14, x + dx + 6.5, y + dy - h * 0.14);
      ctx.quadraticCurveTo(x + dx, y + dy - h * 0.14 - 5, x + dx - 6.5, y + dy - h * 0.14);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.4)";
      ctx.beginPath(); ctx.arc(x + dx - 2, y + dy - h * 0.14 + 2, 1.8, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#3f7d31";
      ctx.fillRect(x + dx - 3.5, y + dy - h * 0.14 - 4, 7, 3.4);
    }
  }
}

function drawTomato(ctx, x, y, h, stage, sway) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  // Stake + vine.
  ctx.strokeStyle = "#a06a3c";
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 8, y - h * 1.05); ctx.stroke();
  stem(ctx, x, y, h, sway, "#4c8a3c", 4);
  leaf(ctx, x + sway * 0.5, y - h * 0.45, 20, -0.5);
  leaf(ctx, x + sway * 0.6, y - h * 0.7, 18, Math.PI + 0.55);
  leaf(ctx, x + sway * 0.4, y - h * 0.25, 16, -1.0);
  const fruit = stage === 4 ? "#e0483c" : "#9ccb6d";
  if (stage >= 3) {
    for (const [dx, dy, r] of [[-11, 0.62, 7], [10, 0.78, 8], [-6, 0.88, 6.5]]) {
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.arc(x + dx + sway * dy, y - h * dy, r, 0, 6.29); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.35)";
      ctx.beginPath(); ctx.arc(x + dx + sway * dy - 2, y - h * dy - 2, r * 0.35, 0, 6.29); ctx.fill();
    }
  }
}

function drawSunflower(ctx, x, y, h, stage, sway, t) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  stem(ctx, x, y, h, sway, "#4c8a3c", 5);
  leaf(ctx, x, y - h * 0.35, 22, -0.45);
  leaf(ctx, x, y - h * 0.55, 20, Math.PI + 0.5);
  const hx = x + sway, hy = y - h;
  if (stage === 2) {
    ctx.fillStyle = "#6db35a";
    ctx.beginPath(); ctx.arc(hx, hy, 7, 0, 6.29); ctx.fill();
  } else if (stage === 3) {
    ctx.fillStyle = "#8a6d2f";
    ctx.beginPath(); ctx.arc(hx, hy, 9, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#f2b544";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      ctx.beginPath(); ctx.ellipse(hx + Math.cos(a) * 11, hy + Math.sin(a) * 11, 5, 2.6, a, 0, 6.29); ctx.fill();
    }
  } else {
    ctx.fillStyle = "#f7c948";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283 + Math.sin(t * 1.2) * 0.04;
      ctx.beginPath(); ctx.ellipse(hx + Math.cos(a) * 15, hy + Math.sin(a) * 15, 8, 3.6, a, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = "#7a4a28";
    ctx.beginPath(); ctx.arc(hx, hy, 10.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#5d3a1e";
    for (const [dx, dy] of [[-4, -3], [3, -4], [0, 2], [-3, 4], [4, 3]]) {
      ctx.beginPath(); ctx.arc(hx + dx, hy + dy, 1.6, 0, 6.29); ctx.fill();
    }
  }
}

function drawCorn(ctx, x, y, h, stage, sway) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  stem(ctx, x, y, h, sway, "#6db35a", 5);
  for (const [fy, ang] of [[0.3, -0.9], [0.5, Math.PI + 0.8], [0.68, -1.1], [0.82, Math.PI + 1.0]]) {
    leaf(ctx, x + sway * fy, y - h * fy, 26, ang, "#7cc35e");
  }
  if (stage >= 3) { // tassel
    ctx.strokeStyle = "#d9b45c";
    ctx.lineWidth = 2;
    for (const dx of [-5, 0, 5]) {
      ctx.beginPath(); ctx.moveTo(x + sway, y - h); ctx.lineTo(x + sway + dx, y - h - 9); ctx.stroke();
    }
  }
  if (stage === 4) { // cobs
    for (const [dx, fy] of [[-9, 0.55], [9, 0.68]]) {
      ctx.save();
      ctx.translate(x + dx + sway * fy, y - h * fy);
      ctx.rotate(dx < 0 ? -0.35 : 0.35);
      ctx.fillStyle = "#f7c948";
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 12, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#d9a83c";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(4, -4); ctx.moveTo(-4, 1); ctx.lineTo(4, 1); ctx.stroke();
      ctx.fillStyle = "#5da24a";
      ctx.beginPath(); ctx.ellipse(0, 11, 5, 4, 0, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }
}

function drawPumpkin(ctx, x, y, w, h, stage, sway) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  // Sprawling vine with big round leaves.
  ctx.strokeStyle = "#4c8a3c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y - 4);
  ctx.quadraticCurveTo(x, y - 12, x + w * 0.3, y - 5);
  ctx.stroke();
  for (const [dx, dy, r] of [[-w * 0.26, -14, 12], [-w * 0.05, -20, 14], [w * 0.2, -15, 12], [w * 0.05, -8, 10]]) {
    ctx.fillStyle = "#5da24a";
    ctx.beginPath(); ctx.arc(x + dx + sway * 0.3, y + dy - h * 0.1, r * (0.6 + h / 120), 0, 6.29); ctx.fill();
  }
  if (stage === 3) {
    ctx.fillStyle = "#f2b544";
    ctx.beginPath(); ctx.arc(x + w * 0.14, y - 16 - h * 0.1, 5, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#c9d97a";
    ctx.beginPath(); ctx.ellipse(x - w * 0.12, y - 8, 8, 6, 0, 0, 6.29); ctx.fill();
  }
  if (stage === 4) {
    const px = x - w * 0.1, py = y - 12, pr = 17;
    ctx.fillStyle = "#e8862e";
    ctx.beginPath(); ctx.ellipse(px, py, pr, pr * 0.78, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#c96f1e";
    ctx.lineWidth = 2;
    for (const dx of [-9, 0, 9]) {
      ctx.beginPath(); ctx.ellipse(px + dx * 0.6, py, pr * 0.45, pr * 0.74, 0, 0, 6.29); ctx.stroke();
    }
    ctx.fillStyle = "#4c8a3c";
    ctx.fillRect(px - 2.5, py - pr * 0.78 - 5, 5, 7);
    ctx.fillStyle = "#f39c3c";
    ctx.beginPath(); ctx.ellipse(x + w * 0.22, y - 8, 10, 7.5, 0, 0, 6.29); ctx.fill();
  }
}

function drawGrape(ctx, x, y, w, h, stage, sway) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  // Trellis posts + crossbar.
  ctx.strokeStyle = "#a06a3c";
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x - w * 0.3, y); ctx.lineTo(x - w * 0.3, y - h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w * 0.3, y); ctx.lineTo(x + w * 0.3, y - h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - w * 0.34, y - h * 0.92); ctx.lineTo(x + w * 0.34, y - h * 0.92); ctx.stroke();
  stem(ctx, x, y, h * 0.9, sway, "#6b4a2a", 4);
  for (const [dx, fy] of [[-0.2, 0.7], [0.05, 0.85], [0.22, 0.62], [-0.08, 0.5], [0.15, 0.8]]) {
    leaf(ctx, x + dx * w, y - h * fy, 17, dx < 0 ? -0.8 : Math.PI + 0.8, "#5da24a");
  }
  if (stage >= 3) {
    const ripe = stage === 4;
    for (const [dx, fy] of [[-0.16, 0.66], [0.12, 0.74], [0.02, 0.55]]) {
      const gx = x + dx * w, gy = y - h * fy;
      ctx.fillStyle = ripe ? "#7b4ba8" : "#a9c97a";
      for (const [ox, oy] of [[-4, 0], [4, 0], [0, 5], [-3, 9], [3, 9], [0, 13]]) {
        ctx.beginPath(); ctx.arc(gx + ox, gy + oy, 3.4, 0, 6.29); ctx.fill();
      }
      if (ripe) {
        ctx.fillStyle = "rgba(255,255,255,.3)";
        ctx.beginPath(); ctx.arc(gx - 3, gy + 2, 1.4, 0, 6.29); ctx.fill();
      }
    }
  }
}

function drawMoonmelon(ctx, x, y, w, h, stage, sway, t) {
  if (stage === 1) return sproutLeaves(ctx, x, y, h, sway);
  // Silvery sprawling vine.
  ctx.strokeStyle = "#7fae8c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y - 4);
  ctx.quadraticCurveTo(x + sway, y - 14, x + w * 0.28, y - 6);
  ctx.stroke();
  for (const [dx, dy, r] of [[-w * 0.22, -13, 11], [0, -18, 13], [w * 0.2, -13, 11]]) {
    ctx.fillStyle = "#8fb8a0";
    ctx.beginPath(); ctx.arc(x + dx, y + dy - h * 0.08, r * (0.6 + h / 120), 0, 6.29); ctx.fill();
  }
  if (stage === 3) {
    ctx.fillStyle = "#e8f4e8";
    ctx.beginPath(); ctx.arc(x + w * 0.1, y - 15 - h * 0.08, 4.5, 0, 6.29); ctx.fill();
  }
  if (stage === 4) {
    const mx = x - w * 0.06, my = y - 13;
    const glow = 0.25 + Math.sin(t * 2.2) * 0.08;
    ctx.fillStyle = `rgba(150,240,220,${glow})`;
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#a8e6cf";
    ctx.beginPath(); ctx.ellipse(mx, my, 15, 12, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#6db8a0";
    ctx.lineWidth = 1.8;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath(); ctx.ellipse(mx + dx * 0.6, my, 7, 11, 0, 0, 6.29); ctx.stroke();
    }
    ctx.fillStyle = "#eafff5";
    ctx.beginPath(); ctx.arc(mx - 5, my - 5, 3, 0, 6.29); ctx.fill();
  }
}

// ---- the gardener -------------------------------------------------------------
// A small gardener stands by the cursor bed holding the selected tool —
// the watering can tips and pours while the watering animation runs.

function drawGardener(ctx, state, view, t) {
  const c = view.cursor;
  if (!c) return;
  const r = tileRect(state, c.col, c.row);
  const gx = r.x + r.w - 14;
  const gy = r.y + r.h - 2 + Math.sin(t * 2.2) * 1.2;
  const watering = view.waterAnim > 0;
  const acting = view.actAnim > 0;

  ctx.save();
  ctx.translate(gx, gy);
  ctx.scale(1.32, 1.32);
  ctx.translate(-gx, -gy);
  // shadow
  ctx.fillStyle = "rgba(46,74,42,.3)";
  ctx.beginPath(); ctx.ellipse(gx, gy + 2, 15, 4.5, 0, 0, 6.29); ctx.fill();
  // legs + boots
  ctx.fillStyle = "#5a6e8c";
  ctx.fillRect(gx - 8, gy - 16, 6, 14);
  ctx.fillRect(gx + 2, gy - 16, 6, 14);
  ctx.fillStyle = "#5d3a1e";
  ctx.fillRect(gx - 9, gy - 3, 8, 4);
  ctx.fillRect(gx + 1, gy - 3, 8, 4);
  // body (overalls + shirt)
  ctx.fillStyle = "#7a9e4f";
  roundRect(ctx, gx - 10, gy - 36, 20, 22, 6); ctx.fill();
  ctx.fillStyle = "#f2b544";
  ctx.fillRect(gx - 10, gy - 36, 20, 7);
  // head
  ctx.fillStyle = "#f6c99b";
  ctx.beginPath(); ctx.arc(gx, gy - 44, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#3d2c1e";
  ctx.beginPath(); ctx.arc(gx - 3, gy - 45, 1.3, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(gx + 3, gy - 45, 1.3, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#3d2c1e";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(gx, gy - 41.5, 3, 0.3, 2.8); ctx.stroke();
  // straw hat
  ctx.fillStyle = "#f2d06b";
  ctx.beginPath(); ctx.ellipse(gx, gy - 51, 14, 4, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(gx, gy - 52, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#c8503c";
  ctx.fillRect(gx - 8, gy - 53, 16, 2.6);

  // Arm + tool, angled toward the bed centre.
  const shoulderX = gx - 8, shoulderY = gy - 32;
  const reach = acting ? 4 : 0;
  const handX = shoulderX - 12 - reach, handY = shoulderY + 6 + (watering ? 3 : 0);
  ctx.strokeStyle = "#f6c99b";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY); ctx.lineTo(handX, handY); ctx.stroke();

  drawToolInHand(ctx, view.tool, handX, handY, watering, t);
  ctx.restore();
}

function drawToolInHand(ctx, tool, x, y, watering, t) {
  ctx.save();
  ctx.translate(x, y);
  if (tool === "water") {
    ctx.rotate(watering ? -0.55 : -0.12);
    // watering can: body, spout, handle
    ctx.fillStyle = "#5b9bd5";
    roundRect(ctx, -7, -4, 15, 12, 3); ctx.fill();
    ctx.fillStyle = "#3f7fb8";
    ctx.beginPath();
    ctx.moveTo(-7, 0); ctx.lineTo(-17, -6); ctx.lineTo(-15, -2); ctx.lineTo(-7, 3);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(-16.5, -6.5, 3.2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#3f7fb8";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(1, -6, 6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#2f6ba3";
    ctx.fillRect(-2, -5, 7, 2.4);
  } else if (tool === "hoe") {
    ctx.rotate(-0.5);
    ctx.strokeStyle = "#a06a3c";
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(-8, 10); ctx.stroke();
    ctx.fillStyle = "#9aa4ae";
    ctx.beginPath(); ctx.moveTo(-8, 10); ctx.lineTo(-16, 6); ctx.lineTo(-13, 13); ctx.closePath(); ctx.fill();
  } else if (tool === "shovel") {
    ctx.rotate(-0.5);
    ctx.strokeStyle = "#a06a3c";
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(-6, 8); ctx.stroke();
    ctx.fillStyle = "#b8c0c8";
    ctx.beginPath(); ctx.ellipse(-9, 12, 5, 7, 0.6, 0, 6.29); ctx.fill();
  } else if (tool === "seeds") {
    // seed pouch
    ctx.fillStyle = "#c98a4b";
    ctx.beginPath();
    ctx.moveTo(-7, -2); ctx.quadraticCurveTo(0, -10, 7, -2);
    ctx.quadraticCurveTo(9, 8, 0, 10); ctx.quadraticCurveTo(-9, 8, -7, -2);
    ctx.fill();
    ctx.fillStyle = "#8a5a33";
    ctx.fillRect(-7, -4, 14, 3);
    ctx.fillStyle = "#e8dcc0";
    ctx.beginPath(); ctx.arc(-2, 2, 1.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(3, 4, 1.6, 0, 6.29); ctx.fill();
  } else if (tool === "fertilize") {
    ctx.fillStyle = "#7a9e4f";
    roundRect(ctx, -8, -6, 16, 15, 3); ctx.fill();
    ctx.fillStyle = "#fff7e8";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("NPK", 0, 3);
  } else { // harvest hand: a little basket
    ctx.fillStyle = "#c98a4b";
    ctx.beginPath();
    ctx.moveTo(-9, -2); ctx.lineTo(9, -2); ctx.lineTo(6, 9); ctx.lineTo(-6, 9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#8a5a33";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -2, 8, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#e0483c";
    ctx.beginPath(); ctx.arc(-3, -4, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#f2b544";
    ctx.beginPath(); ctx.arc(3, -4, 3.4, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

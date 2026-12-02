// input.js — the gardener's hands: six tools, what each one does to a bed,
// and the mouse + keyboard wiring that drives them.

import { CROPS, stageOf, qualityOf } from "./crops.js";
import { tileAt, inBeds, addToBasket } from "./state.js";
import { noteGoal } from "./economy.js";
import { tileAtPoint } from "./render.js";

export const TOOLS = [
  { id: "hoe", name: "Hoe", icon: "⛏️", key: "1", hint: "Hoe: click rough ground to till it into soft soil." },
  { id: "seeds", name: "Seeds", icon: "🌰", key: "2", hint: "Seeds: click tilled soil to plant the selected seed." },
  { id: "water", name: "Water", icon: "💧", key: "3", hint: "Watering can: click a bed to soak it. Crops grow on moist nights." },
  { id: "fertilize", name: "Feed", icon: "🧪", key: "4", hint: "Fertilizer: feeds a bed for 3 days of faster growth." },
  { id: "harvest", name: "Harvest", icon: "🧺", key: "5", hint: "Harvest hand: pick ripe crops — and squish aphids." },
  { id: "shovel", name: "Shovel", icon: "🪏", key: "6", hint: "Shovel: clear a plant or smooth a bed back down." },
];

function fail(msg) { return { ok: false, msg }; }
function done(msg, kind, extra = {}) { return { ok: true, msg, kind, ...extra }; }

export function applyTool(state, tool, col, row, selectedSeed) {
  if (!inBeds(state, col, row)) return fail("That is outside your beds.");
  const tile = tileAt(state, col, row);
  if (state.energy <= 0) return fail("Out of energy — end the day and rest. 🌙");

  switch (tool) {
    case "hoe": {
      if (tile.crop) return fail("Something is growing there.");
      if (tile.tilled) return fail("Already tilled and ready.");
      tile.tilled = true;
      state.energy -= 1;
      return done("Soil tilled.", "till");
    }
    case "seeds": {
      if (!tile.tilled) return fail("Till the soil first.");
      if (tile.crop) return fail("That bed is taken.");
      if (!selectedSeed || (state.seeds[selectedSeed] || 0) <= 0) return fail("No seeds selected — buy some at the shop.");
      state.seeds[selectedSeed] -= 1;
      // Rotation: replanting the same crop tires the soil; a change rests it.
      if (tile.lastCrop === selectedSeed) tile.fatigue = Math.min(4, tile.fatigue + 1);
      else tile.fatigue = Math.max(0, tile.fatigue - 1);
      tile.crop = { id: selectedSeed, growth: 0, careDays: 0, goodDays: 0, dryNights: 0 };
      state.energy -= 1;
      state.stats.planted += 1;
      return done(`${CROPS[selectedSeed].name} planted.`, "plant");
    }
    case "water": {
      const wide = !!state.upgrades.copperCan;
      const cells = [];
      for (let dr = wide ? -1 : 0; dr <= (wide ? 1 : 0); dr++) {
        for (let dc = wide ? -1 : 0; dc <= (wide ? 1 : 0); dc++) {
          const c = col + dc, r = row + dr;
          if (!inBeds(state, c, r)) continue;
          const t = tileAt(state, c, r);
          t.moisture = Math.min(100, t.moisture + 48);
          cells.push({ col: c, row: r });
        }
      }
      state.energy -= 1;
      return done(wide ? "A generous pour over nine beds." : "Watered.", "water", { cells });
    }
    case "fertilize": {
      if (state.fertilizerPacks <= 0) return fail("No fertilizer left — the shop sells packs.");
      if (!tile.tilled) return fail("Till the soil first.");
      if (tile.fertilizer > 0) return fail("Already fed.");
      state.fertilizerPacks -= 1;
      tile.fertilizer = 3;
      state.energy -= 1;
      return done("Fed — growth boosted for 3 days.", "fertilize");
    }
    case "harvest": {
      if (tile.pests) {
        tile.pests = false;
        state.energy -= 1;
        return done("Aphids squished. The bed breathes again.", "squish");
      }
      if (!tile.crop) return fail("Nothing to harvest here.");
      if (stageOf(tile.crop) < 4) return fail("Not ripe yet — give it more nights.");
      const def = CROPS[tile.crop.id];
      const quality = qualityOf(tile.crop);
      const span = def.yield[1] - def.yield[0];
      let qty = def.yield[0] + Math.floor(Math.random() * (span + 1));
      if (tile.fatigue >= 3 && qty > 1) qty -= 1; // tired soil gives less
      addToBasket(state, tile.crop.id, qty, quality);
      state.stats.harvested += qty;
      const goalHit = noteGoal(state, "harvest", tile.crop.id, qty);
      tile.lastCrop = tile.crop.id;
      if (def.regrow) {
        tile.crop.growth = Math.max(0.3, 1 - def.regrowDays / def.growthDays);
        tile.crop.careDays = 0;
        tile.crop.goodDays = 0;
      } else {
        tile.crop = null;
      }
      state.energy -= 1;
      return done(`Harvested ${qty} × ${def.name} ${"★".repeat(quality)}`, "harvest", { qty, quality, cropId: def.id, goalHit });
    }
    case "shovel": {
      if (tile.crop) {
        const name = CROPS[tile.crop.id].name;
        tile.crop = null;
        tile.pests = false;
        state.energy -= 1;
        return done(`Cleared the ${name}.`, "shovel");
      }
      if (tile.tilled) {
        tile.tilled = false;
        state.energy -= 1;
        return done("Bed smoothed down.", "shovel");
      }
      return fail("Nothing to clear.");
    }
  }
  return fail("Unknown tool.");
}

export function describeTile(state, col, row) {
  if (!inBeds(state, col, row)) return "";
  const tile = tileAt(state, col, row);
  const bits = [];
  if (!tile.tilled) bits.push("rough ground");
  else bits.push(`moisture ${Math.round(tile.moisture)}%`);
  if (tile.fertilizer > 0) bits.push(`fed (${tile.fertilizer}d)`);
  if (tile.fatigue >= 2) bits.push("tired soil");
  if (tile.crop) {
    const def = CROPS[tile.crop.id];
    const stage = ["seed", "sprout", "growing", "budding", "RIPE"][stageOf(tile.crop)];
    bits.unshift(`${def.icon} ${def.name} · ${stage} (${Math.round(tile.crop.growth * 100)}%)`);
  }
  if (tile.pests) bits.push("🐛 aphids!");
  return bits.join(" · ");
}

// ---- event wiring -----------------------------------------------------------

export function wireInput(canvas, view, hooks) {
  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  canvas.addEventListener("mousemove", (e) => {
    const p = toCanvas(e);
    view.hover = tileAtPoint(hooks.state(), p.x, p.y);
    hooks.onHover(view.hover);
  });
  canvas.addEventListener("mouseleave", () => { view.hover = null; hooks.onHover(null); });
  canvas.addEventListener("click", (e) => {
    const p = toCanvas(e);
    const hit = tileAtPoint(hooks.state(), p.x, p.y);
    if (hit) {
      view.cursor = hit;
      hooks.onUse(hit.col, hit.row);
    }
  });
  canvas.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    const p = toCanvas(t);
    const hit = tileAtPoint(hooks.state(), p.x, p.y);
    if (hit) {
      view.cursor = hit;
      hooks.onUse(hit.col, hit.row);
    }
    e.preventDefault();
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    const state = hooks.state();
    const k = e.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === k);
    if (tool) { hooks.onTool(tool.id); return; }
    const moves = {
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
      arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    };
    if (moves[k]) {
      const [dc, dr] = moves[k];
      const c = view.cursor || { col: 0, row: 0 };
      view.cursor = {
        col: Math.max(0, Math.min(state.cols - 1, c.col + dc)),
        row: Math.max(0, Math.min(state.rows - 1, c.row + dr)),
      };
      hooks.onHover(view.cursor);
      e.preventDefault();
      return;
    }
    if (k === " " || k === "enter") {
      if (view.cursor) hooks.onUse(view.cursor.col, view.cursor.row);
      e.preventDefault();
    } else if (k === "e") hooks.onEndDay();
    else if (k === "b") hooks.onShop();
  });
}

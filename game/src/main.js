// main.js — Sunpatch Garden's conductor: boots the garden, runs the
// render loop, turns tool clicks into actions with sound and sparkle,
// ends days, and keeps the save fresh.

import { newGame, loadGame, saveGame, hasSave, tileAt, UPGRADES, MAX_COLS, MAX_ROWS } from "./state.js";
import { endDay } from "./sim.js";
import { rollPrices, refreshOrders, rollGoal, buySeed, buyFertilizer, sellBasket, fillOrder, noteGoal } from "./economy.js";
import { makeRng } from "./weather.js";
import { drawGarden, tileRect, VIEW } from "./render.js";
import { Particles } from "./particles.js";
import { applyTool, describeTile, wireInput, TOOLS } from "./input.js";
import { sfx, setSound, soundOn } from "./audio.js";
import { SCENES } from "./scenes.js";
import * as ui from "./ui.js";

const canvas = document.getElementById("garden");
const ctx = canvas.getContext("2d");
const particles = new Particles();

let state = null;
const view = {
  tool: "hoe",
  selectedSeed: "carrot",
  cursor: { col: 1, row: 1 },
  hover: null,
  waterAnim: 0,
  actAnim: 0,
  openShop: false,
  sceneFx: null,
  started: false,
};

function fitStage() {
  const stage = document.getElementById("stage");
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%,-50%) scale(${scale})`;
}
window.addEventListener("resize", fitStage);
fitStage();

function refreshAll() {
  ui.refreshHud(state);
  ui.refreshToolbar(view, state);
  ui.refreshInventories(state, view, pickSeed, onSellAll);
  ui.refreshOrders(state, onFillOrder);
  ui.refreshGoal(state);
  updateHint();
}

function updateHint() {
  const tool = TOOLS.find((t) => t.id === view.tool);
  ui.setHint(`<b>${tool.icon} ${tool.name}</b> — ${tool.hint.split(": ")[1] || tool.hint}`);
  const c = view.hover || view.cursor;
  ui.setTileInfo(c ? describeTile(state, c.col, c.row) : "");
}

function pickTool(id) {
  view.tool = id;
  sfx.select();
  ui.refreshToolbar(view, state);
  updateHint();
}

function pickSeed(id) {
  view.selectedSeed = id;
  view.tool = "seeds";
  sfx.select();
  ui.refreshToolbar(view, state);
  ui.refreshInventories(state, view, pickSeed, onSellAll);
  updateHint();
}

function useTool(col, row) {
  if (!view.started) return;
  const result = applyTool(state, view.tool, col, row, view.selectedSeed);
  const r = tileRect(state, col, row);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  if (!result.ok) {
    ui.toast(result.msg);
    sfx.error();
    return;
  }
  view.actAnim = 0.45;
  if (result.kind === "till") { particles.burst(cx, cy, "soil", 12); sfx.till(); }
  if (result.kind === "plant") { particles.burst(cx, cy, "leaf", 8); sfx.plant(); }
  if (result.kind === "water") {
    view.waterAnim = 0.7;
    sfx.water();
    for (const cell of result.cells || [{ col, row }]) {
      const cr = tileRect(state, cell.col, cell.row);
      particles.water(cr.x + cr.w / 2, cr.y + cr.h / 2, cr.w * 0.7);
    }
  }
  if (result.kind === "fertilize") { particles.burst(cx, cy, "spark", 12); sfx.plant(); }
  if (result.kind === "squish") { particles.burst(cx, cy, "leaf", 10); sfx.squish(); }
  if (result.kind === "shovel") { particles.burst(cx, cy, "soil", 10); sfx.till(); }
  if (result.kind === "harvest") {
    particles.burst(cx, cy, "spark", 18);
    particles.burst(cx, cy, "leaf", 10);
    particles.note(cx, r.y + 14, `+${result.qty} ${result.cropId === "moonmelon" ? "🍈" : "🧺"}`);
    sfx.harvest();
    if (result.goalHit) { sfx.goal(); ui.toast(`🏆 Season goal met! +${state.goal.reward} 🪙`); }
  }
  ui.toast(result.msg);
  saveGame(state);
  refreshAll();
}

function onSellAll() {
  const { coins, items } = sellBasket(state);
  if (items === 0) return;
  noteGoal(state, "earn", null, coins);
  sfx.coin();
  ui.toast(`Sold ${items} items for ${coins} 🪙`);
  saveGame(state);
  refreshAll();
}

function onFillOrder(orderId) {
  const order = fillOrder(state, orderId);
  if (!order) return;
  noteGoal(state, "earn", null, order.pay);
  const goalHit = noteGoal(state, "orders");
  sfx.coin();
  if (goalHit) sfx.goal();
  ui.toast(`📋 ${order.who} paid ${order.pay} 🪙`);
  const rand = makeRng(state.rngSeed + state.day * 131 + state.stats.ordersFilled);
  refreshOrders(state, rand);
  saveGame(state);
  refreshAll();
}

function onBuySeed(id) {
  if (buySeed(state, id)) {
    sfx.buy();
    view.selectedSeed = id;
  } else sfx.error();
  ui.buildShop(state, onBuySeed, onBuyFertilizer, onBuyUpgrade);
  saveGame(state);
  refreshAll();
}

function onBuyFertilizer() {
  if (buyFertilizer(state)) sfx.buy(); else sfx.error();
  ui.buildShop(state, onBuySeed, onBuyFertilizer, onBuyUpgrade);
  saveGame(state);
  refreshAll();
}

function onBuyUpgrade(id) {
  const u = UPGRADES[id];
  if (state.upgrades[id] || state.coins < u.price) { sfx.error(); return; }
  if (id === "bedsRow") {
    if (state.rows >= MAX_ROWS) return;
    state.rows += 1;
  } else if (id === "bedsCol") {
    if (state.cols >= MAX_COLS) return;
    state.cols += 1;
  } else {
    state.upgrades[id] = true;
  }
  state.coins -= u.price;
  if (id === "energyPlus") state.energy += 8;
  sfx.goal();
  ui.toast(`🔧 ${u.name} installed!`);
  ui.buildShop(state, onBuySeed, onBuyFertilizer, onBuyUpgrade);
  saveGame(state);
  refreshAll();
}

function onEndDay() {
  if (!view.started) return;
  sfx.dayEnd();
  const report = endDay(state);
  report.goalPaid = state.goal?.paid === true;
  saveGame(state);
  refreshAll();
  ui.showSummary(report, state);
}

function startGame(fresh) {
  if (fresh) {
    state = newGame((Date.now() % 100000) + 7);
    const rand = makeRng(state.rngSeed);
    rollPrices(state, rand);
    refreshOrders(state, rand);
    rollGoal(state, rand);
  }
  view.started = true;
  document.getElementById("title").style.display = "none";
  saveGame(state);
  refreshAll();
  ui.toast(fresh ? "🌱 Welcome to Sunpatch! Till a bed to begin." : "🌻 Welcome back, gardener.");
}

function boot() {
  const params = new URLSearchParams(location.search);
  const sceneName = params.get("scene");
  ui.buildToolbar(view, pickTool);
  wireInput(canvas, view, {
    state: () => state,
    onUse: useTool,
    onTool: pickTool,
    onHover: () => updateHint(),
    onEndDay,
    onShop: () => { ui.buildShop(state, onBuySeed, onBuyFertilizer, onBuyUpgrade); ui.openVeil("shopVeil"); },
  });

  document.getElementById("endDayBtn").addEventListener("click", onEndDay);
  document.getElementById("shopBtn").addEventListener("click", () => {
    ui.buildShop(state, onBuySeed, onBuyFertilizer, onBuyUpgrade);
    ui.openVeil("shopVeil");
  });
  document.getElementById("helpBtn").addEventListener("click", () => ui.openVeil("helpVeil"));
  document.getElementById("titleHelpBtn").addEventListener("click", () => ui.openVeil("helpVeil"));
  document.getElementById("soundBtn").addEventListener("click", (e) => {
    setSound(!soundOn());
    e.target.textContent = soundOn() ? "🔊" : "🔇";
  });
  document.querySelectorAll("[data-close]").forEach((b) => {
    b.addEventListener("click", () => ui.closeVeil(b.dataset.close));
  });
  document.getElementById("playBtn").addEventListener("click", () => startGame(true));
  document.getElementById("continueBtn").addEventListener("click", () => startGame(false));

  if (sceneName && SCENES[sceneName]) {
    state = SCENES[sceneName](view);
    view.started = true;
    document.getElementById("title").style.display = "none";
    refreshAll();
    if (view.openShop) {
      ui.buildShop(state, onBuySeed, onBuyFertilizer, onBuyUpgrade);
      ui.openVeil("shopVeil");
    }
  } else {
    state = loadGame() || newGame(12345);
    if (!state.goal) {
      const rand = makeRng(state.rngSeed);
      rollPrices(state, rand);
      refreshOrders(state, rand);
      rollGoal(state, rand);
    }
    if (hasSave()) document.getElementById("continueBtn").style.display = "";
    refreshAll();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (view.waterAnim > 0) {
      view.waterAnim -= dt;
      const r = tileRect(state, view.cursor.col, view.cursor.row);
      if (Math.random() < 0.55) particles.water(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.62);
    }
    if (view.actAnim > 0) view.actAnim -= dt;
    if (view.sceneFx) view.sceneFx(particles, state);
    particles.update(dt, state.weather, { x: 40, y: 150, w: VIEW.w - 80, h: 420 });
    drawGarden(ctx, state, view, t);
    particles.draw(ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();

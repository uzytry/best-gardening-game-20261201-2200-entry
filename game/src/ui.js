// ui.js — the DOM around the garden: calendar and weather chips, the tool
// bar, seed and harvest inventories, orders, goals, the shop, and the
// overnight report.

import { CROPS, CROP_IDS, SEASON_ICONS, STAGE_NAMES } from "./crops.js";
import { seasonOfDay, DAYS_PER_SEASON } from "./weather.js";
import { UPGRADES, gardenLevel, nextLevelAt, basketCount, maxEnergy, MAX_COLS, MAX_ROWS } from "./state.js";
import { sellPrice, seedPrice, goalProgress } from "./economy.js";
import { TOOLS } from "./input.js";

const $ = (id) => document.getElementById(id);

export function buildToolbar(view, onTool) {
  const bar = $("toolbar");
  bar.innerHTML = "";
  for (const tool of TOOLS) {
    const el = document.createElement("div");
    el.className = "tool" + (view.tool === tool.id ? " sel" : "");
    el.id = `tool-${tool.id}`;
    el.innerHTML = `<span class="key">${tool.key}</span><span class="ic">${tool.icon}</span><span class="nm">${tool.name}</span>`;
    el.addEventListener("click", () => onTool(tool.id));
    bar.appendChild(el);
  }
  const card = document.createElement("div");
  card.id = "seedCard";
  bar.appendChild(card);
}

export function refreshToolbar(view, state) {
  for (const tool of TOOLS) {
    const el = $(`tool-${tool.id}`);
    if (el) el.className = "tool" + (view.tool === tool.id ? " sel" : "");
  }
  const card = $("seedCard");
  if (!card) return;
  const id = view.selectedSeed;
  if (id && CROPS[id]) {
    const def = CROPS[id];
    const fav = ["Spring", "Summer", "Autumn", "Winter"][def.season];
    card.innerHTML = `<span style="font-size:20px">${def.icon}</span><b>${def.name}</b>
      ${def.growthDays} nights · sells ~${sellPrice(state, id)}🪙
      <span class="tag">loves ${SEASON_ICONS[def.season]} ${fav}</span>
      <div>${state.seeds[id] || 0} in pouch</div>`;
  } else {
    card.innerHTML = `<span style="font-size:20px">🌰</span><b>No seed picked</b><div>Choose one at right →</div>`;
  }
}

export function refreshHud(state) {
  const { season, dayInSeason, year } = seasonOfDay(state.day);
  $("calText").textContent = `${SEASON_ICONS[season]} ${["Spring", "Summer", "Autumn", "Winter"][season]} · Day ${dayInSeason}/${DAYS_PER_SEASON} · Year ${year}`;
  const dots = $("calDots");
  dots.innerHTML = "";
  for (let d = 1; d <= DAYS_PER_SEASON; d++) {
    const i = document.createElement("i");
    i.className = d < dayInSeason ? "done" : d === dayInSeason ? "today" : "";
    dots.appendChild(i);
  }
  $("wxText").textContent = `${state.weather.icon} ${state.weather.name}`;
  $("wxNext").textContent = `tomorrow: ${state.forecast.icon} ${state.forecast.name}`;
  $("coinText").textContent = state.coins;
  const pips = $("energyPips");
  pips.innerHTML = "";
  const max = maxEnergy(state);
  for (let i = 0; i < max; i++) {
    const pip = document.createElement("i");
    if (i >= state.energy) pip.className = "spent";
    pips.appendChild(pip);
  }
  $("levelText").textContent = gardenLevel(state);
  const next = nextLevelAt(state);
  $("lifeText").textContent = state.lifetimeCoins;
  if (next) $("levelLine").title = `Next level at ${next} lifetime coins`;
  $("shopCoins").textContent = state.coins;
}

export function refreshInventories(state, view, onPickSeed, onSellAll) {
  const seedBox = $("seedInv");
  seedBox.innerHTML = "";
  let anySeed = false;
  for (const id of CROP_IDS) {
    const n = state.seeds[id] || 0;
    if (n <= 0) continue;
    anySeed = true;
    const def = CROPS[id];
    const row = document.createElement("div");
    row.className = "invRow" + (view.selectedSeed === id ? " sel" : "");
    row.innerHTML = `<span>${def.icon} ${def.name}</span><span class="price">${def.growthDays}n</span><span class="cnt">×${n}</span>`;
    row.addEventListener("click", () => onPickSeed(id));
    seedBox.appendChild(row);
  }
  if (!anySeed) seedBox.innerHTML = `<div class="empty">Pouch is empty — visit the shop.</div>`;

  const fert = document.createElement("div");
  fert.className = "invRow";
  fert.innerHTML = `<span>🧪 Fertilizer</span><span class="cnt">×${state.fertilizerPacks}</span>`;
  seedBox.appendChild(fert);

  const basketBox = $("harvestInv");
  basketBox.innerHTML = "";
  let anyHarvest = false;
  for (const id of CROP_IDS) {
    const n = basketCount(state, id);
    if (n <= 0) continue;
    anyHarvest = true;
    const lots = state.basket[id] || [];
    const bestQ = Math.max(...lots.map((l) => l.quality));
    const row = document.createElement("div");
    row.className = "invRow";
    row.innerHTML = `<span>${CROPS[id].icon} ${CROPS[id].name} ${"★".repeat(bestQ)}</span><span class="price">${sellPrice(state, id, bestQ)}🪙 ea</span><span class="cnt">×${n}</span>`;
    basketBox.appendChild(row);
  }
  if (!anyHarvest) basketBox.innerHTML = `<div class="empty">Nothing picked yet.</div>`;
  $("sellAll").disabled = !anyHarvest;
  $("sellAll").onclick = onSellAll;
}

export function refreshOrders(state, onFill) {
  const box = $("orders");
  box.innerHTML = "";
  if (!state.orders.length) {
    box.innerHTML = `<div class="empty">No orders today.</div>`;
    return;
  }
  for (const order of state.orders) {
    const def = CROPS[order.cropId];
    const have = basketCount(state, order.cropId);
    const el = document.createElement("div");
    el.className = "order";
    el.innerHTML = `<button ${have >= order.qty ? "" : "disabled"}>Deliver</button>
      <div class="who">${order.who}</div>
      ${def.icon} ${order.qty}× ${def.name}<br>
      <span class="pay">${order.pay} 🪙</span> · have ${have} · ${order.daysLeft}d left`;
    el.querySelector("button").addEventListener("click", () => onFill(order.id));
    box.appendChild(el);
  }
}

export function refreshGoal(state) {
  const g = state.goal;
  if (!g) {
    $("goalText").textContent = "—";
    $("goalFill").style.width = "0%";
    return;
  }
  $("goalTitle").textContent = g.paid ? "Season Goal ✓" : "Season Goal";
  $("goalText").textContent = `${g.text} — ${Math.min(g.progress, g.target)}/${g.target} · reward ${g.reward} 🪙`;
  $("goalFill").style.width = `${Math.round(goalProgress(state) * 100)}%`;
}

export function buildShop(state, onBuySeed, onBuyFertilizer, onBuyUpgrade) {
  const grid = $("shopGrid");
  grid.innerHTML = "";
  const { season } = seasonOfDay(state.day);
  for (const id of CROP_IDS) {
    const def = CROPS[id];
    const price = seedPrice(state, id);
    const inSeason = def.season === season;
    const el = document.createElement("div");
    el.className = "seedItem";
    el.innerHTML = `<div class="ic">${def.icon}</div><b>${def.name}</b>
      <div class="meta">${def.growthDays} nights${def.regrow ? " · regrows" : ""}<br>
      sells ~${sellPrice(state, id)}🪙 · ${SEASON_ICONS[def.season]} ${["Spring", "Summer", "Autumn", "Winter"][def.season]}${inSeason ? " ⭐ now!" : ""}<br>
      <i>${def.blurb}</i></div>
      <button ${state.coins < price ? "disabled" : ""}>Buy seed · ${price}🪙</button>
      <div class="meta">owned: ${state.seeds[id] || 0}</div>`;
    el.querySelector("button").addEventListener("click", () => onBuySeed(id));
    grid.appendChild(el);
  }
  const fertEl = document.createElement("div");
  fertEl.className = "seedItem";
  fertEl.innerHTML = `<div class="ic">🧪</div><b>Fertilizer</b>
    <div class="meta">3 days of faster growth<br><i>Feed the soil, feed the crop.</i></div>
    <button ${state.coins < 8 ? "disabled" : ""}>Buy pack · 8🪙</button>
    <div class="meta">owned: ${state.fertilizerPacks}</div>`;
  fertEl.querySelector("button").addEventListener("click", onBuyFertilizer);
  grid.appendChild(fertEl);

  const up = $("upgrades");
  up.innerHTML = "";
  for (const id of Object.keys(UPGRADES)) {
    const u = UPGRADES[id];
    const owned = !!state.upgrades[id];
    const maxed = (id === "bedsRow" && state.rows >= MAX_ROWS) || (id === "bedsCol" && state.cols >= MAX_COLS);
    const el = document.createElement("div");
    el.className = "upRow";
    el.innerHTML = `<span class="ic">${u.icon}</span><div><b>${u.name}</b><br><span style="color:#6b5138">${u.blurb}</span></div>
      <button ${owned || maxed || state.coins < u.price ? "disabled" : ""}>${owned ? "Owned ✓" : maxed ? "Maxed" : `Buy · ${u.price}🪙`}</button>`;
    el.querySelector("button").addEventListener("click", () => onBuyUpgrade(id));
    up.appendChild(el);
  }
}

export function showSummary(report, state) {
  const seasonNames = ["Spring", "Summer", "Autumn", "Winter"];
  $("summaryTitle").textContent = report.seasonChanged
    ? `${SEASON_ICONS[report.newSeason]} ${seasonNames[report.newSeason]} arrives!`
    : `🌙 Night of Day ${report.day} — ${report.weather.icon} ${report.weather.name}`;
  const rows = [];
  rows.push(`<div class="row"><span>🌱 Crops that grew</span><b>${report.grew}</b></div>`);
  if (report.ripened.length) rows.push(`<div class="row"><span>✨ Ripened</span><b>${[...new Set(report.ripened)].join(", ")}</b></div>`);
  if (report.goalPaid) rows.push(`<div class="row"><span>🏆 Season goal met!</span><b>+${state.goal.reward} 🪙</b></div>`);
  if (report.seasonChanged) rows.push(`<div class="row"><span>🍂 New season goal</span><b>${state.goal ? state.goal.text : ""}</b></div>`);
  rows.push(`<div class="row"><span>${state.weather.icon} Today's weather</span><b>${state.weather.name}</b></div>`);
  rows.push(`<div class="row"><span>${state.forecast.icon} Tomorrow</span><b>${state.forecast.name}</b></div>`);
  for (const note of report.notes) rows.push(`<div class="row"><span>📌</span><b style="text-align:right">${note}</b></div>`);
  $("summaryBody").innerHTML = rows.join("");
  openVeil("summaryVeil");
}

export function openVeil(id) { $(id).classList.add("open"); }
export function closeVeil(id) { $(id).classList.remove("open"); }

let toastTimer = null;
export function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.style.opacity = "1";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = "0"; }, 2200);
}

export function setHint(text) { $("hintText").innerHTML = text; }
export function setTileInfo(text) { $("tileInfo").textContent = text; }

export function stageLabel(stage) { return STAGE_NAMES[stage]; }

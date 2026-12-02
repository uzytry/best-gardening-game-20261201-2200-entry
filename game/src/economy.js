// economy.js — the market: drifting prices, the seed shop, customer
// orders that pay bonuses, and the season goals that pace the year.

import { CROPS, CROP_IDS, QUALITY_MULT } from "./crops.js";
import { seasonOfDay } from "./weather.js";
import { basketCount, takeFromBasket } from "./state.js";

const CUSTOMERS = [
  "Mabel the Baker", "Old Tomas", "The Sunny Café", "Priya's Pantry",
  "Farmer's Market Stall", "Grandma Rose", "The Night Bistro", "Little Acorn School",
];

// Prices drift daily: a crop in its favourite season is dearer, a glut of
// selling pushes tomorrow's price down a little.
export function rollPrices(state, rand) {
  const { season } = seasonOfDay(state.day);
  for (const id of CROP_IDS) {
    const def = CROPS[id];
    let mult = 0.85 + rand() * 0.4;
    if (season === def.season) mult *= 1.25;
    if (season === (def.season + 2) % 4) mult *= 0.9;
    state.prices[id] = mult;
    state.seedPrices[id] = Math.max(1, Math.round(def.seedPrice * (0.9 + rand() * 0.25)));
  }
}

export function sellPrice(state, cropId, quality = 2) {
  const def = CROPS[cropId];
  return Math.max(1, Math.round(def.sellPrice * (state.prices[cropId] || 1) * QUALITY_MULT[quality]));
}

export function seedPrice(state, cropId) {
  return state.seedPrices[cropId] ?? CROPS[cropId].seedPrice;
}

export function buySeed(state, cropId) {
  const price = seedPrice(state, cropId);
  if (state.coins < price) return false;
  state.coins -= price;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  return true;
}

export function buyFertilizer(state) {
  const price = 8;
  if (state.coins < price) return false;
  state.coins -= price;
  state.fertilizerPacks += 1;
  return true;
}

// Sell the whole basket at today's prices. Returns {coins, items}.
export function sellBasket(state) {
  let coins = 0, items = 0;
  for (const id of CROP_IDS) {
    const lots = state.basket[id] || [];
    for (const lot of lots) {
      coins += sellPrice(state, id, lot.quality) * lot.qty;
      items += lot.qty;
    }
    state.basket[id] = [];
  }
  state.coins += coins;
  state.lifetimeCoins += coins;
  if (coins > state.stats.bestDay) state.stats.bestDay = coins;
  return { coins, items };
}

// ---- orders ---------------------------------------------------------------

export function rollOrder(state, rand) {
  const { season } = seasonOfDay(state.day);
  // Customers mostly ask for what the season grows well.
  let pool = CROP_IDS.filter((id) => CROPS[id].season === season || rand() < 0.35);
  if (pool.length === 0) pool = CROP_IDS.slice(); // winter: anything goes
  const cropId = pool[Math.floor(rand() * pool.length)];
  const qty = 3 + Math.floor(rand() * 6);
  const base = CROPS[cropId].sellPrice * qty;
  return {
    id: `ord-${state.day}-${Math.floor(rand() * 1e9)}`,
    who: CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)],
    cropId, qty,
    pay: Math.round(base * (1.5 + rand() * 0.5)),
    daysLeft: 3 + Math.floor(rand() * 3),
  };
}

export function refreshOrders(state, rand) {
  state.orders = state.orders.filter((o) => o.daysLeft > 0);
  let guard = 0;
  while (state.orders.length < 3 && guard++ < 12) {
    const order = rollOrder(state, rand);
    // One order per customer at a time keeps the board varied.
    if (state.orders.some((o) => o.who === order.who)) continue;
    state.orders.push(order);
  }
}

export function fillOrder(state, orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return null;
  if (basketCount(state, order.cropId) < order.qty) return null;
  takeFromBasket(state, order.cropId, order.qty);
  state.coins += order.pay;
  state.lifetimeCoins += order.pay;
  state.stats.ordersFilled += 1;
  state.orders = state.orders.filter((o) => o.id !== orderId);
  return order;
}

// ---- season goals ---------------------------------------------------------

const GOAL_TEMPLATES = [
  { kind: "earn", text: (n) => `Earn ${n} coins this season`, make: (rand) => 150 + Math.floor(rand() * 4) * 50 },
  { kind: "harvest", text: (n) => `Harvest ${n} crops this season`, make: (rand) => 12 + Math.floor(rand() * 4) * 4 },
  { kind: "orders", text: (n) => `Fill ${n} orders this season`, make: (rand) => 2 + Math.floor(rand() * 3) },
  { kind: "variety", text: (n) => `Harvest ${n} different crops this season`, make: (rand) => 3 + Math.floor(rand() * 3) },
];

export function rollGoal(state, rand) {
  const t = GOAL_TEMPLATES[Math.floor(rand() * GOAL_TEMPLATES.length)];
  const target = t.make(rand);
  state.goal = {
    kind: t.kind, target, text: t.text(target),
    reward: 40 + target, progress: 0, season: seasonOfDay(state.day).season,
    seen: {},
  };
  return state.goal;
}

export function goalProgress(state) {
  const g = state.goal;
  if (!g) return 0;
  return Math.min(1, g.progress / g.target);
}

// Called whenever coins are earned / crops harvested / orders filled.
export function noteGoal(state, kind, cropId = null, amount = 1) {
  const g = state.goal;
  if (!g) return false;
  if (g.kind === "earn" && kind === "earn") g.progress += amount;
  else if (g.kind === "harvest" && kind === "harvest") g.progress += amount;
  else if (g.kind === "orders" && kind === "orders") g.progress += 1;
  else if (g.kind === "variety" && kind === "harvest" && cropId && !g.seen[cropId]) {
    g.seen[cropId] = true;
    g.progress += 1;
  }
  if (g.progress >= g.target && !g.paid) {
    g.paid = true;
    state.coins += g.reward;
    state.lifetimeCoins += g.reward;
    return true;
  }
  return false;
}

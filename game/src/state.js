// state.js — the whole garden in one object: beds, coins, inventory,
// upgrades, orders and goals, plus saving to localStorage.

import { CROP_IDS } from "./crops.js";
import { seasonOfDay, rollWeather, makeRng, WEATHERS } from "./weather.js";

export const MAX_COLS = 6;
export const MAX_ROWS = 4;
export const SAVE_KEY = "sunpatch-garden-save-v1";

export const UPGRADES = {
  copperCan: {
    id: "copperCan", name: "Copper Watering Can", icon: "🫖", price: 120,
    blurb: "Waters a 3×3 patch in one pour.",
  },
  sprinkler: {
    id: "sprinkler", name: "Dawn Sprinkler", icon: "💦", price: 260,
    blurb: "Every bed starts the day nicely damp (+35 moisture).",
  },
  greenhouse: {
    id: "greenhouse", name: "Glass Greenhouse", icon: "🏡", price: 420,
    blurb: "The top two rows grow under glass — winter-proof.",
  },
  energyPlus: {
    id: "energyPlus", name: "Hearty Breakfasts", icon: "🍳", price: 150,
    blurb: "+8 energy every day, forever.",
  },
  bedsRow: {
    id: "bedsRow", name: "Terrace a New Row", icon: "🪵", price: 200,
    blurb: "Adds a whole row of beds (up to 4 rows).",
  },
  bedsCol: {
    id: "bedsCol", name: "Widen the Beds", icon: "🌿", price: 200,
    blurb: "Adds a column of beds (up to 6 columns).",
  },
};

export function emptyTile() {
  return {
    tilled: false, moisture: 30, fertilizer: 0, fatigue: 0,
    lastCrop: null, crop: null, pests: false, sparkle: 0,
  };
}

export function newGame(seed = 12345) {
  const rng = makeRng(seed);
  const state = {
    version: 1,
    day: 1,
    coins: 60,
    lifetimeCoins: 0,
    energy: 20,
    cols: 4,
    rows: 3,
    tiles: [],
    seeds: { carrot: 6, strawberry: 3, tomato: 2 },
    basket: {},            // cropId -> [{qty, quality}]
    fertilizerPacks: 2,
    upgrades: {},
    prices: {},            // cropId -> today's sell price multiplier
    seedPrices: {},
    orders: [],
    goal: null,
    stats: { harvested: 0, planted: 0, ordersFilled: 0, bestDay: 0 },
    weather: null,
    forecast: null,
    rngSeed: seed,
    log: [],
  };
  for (let i = 0; i < MAX_COLS * MAX_ROWS; i++) state.tiles.push(emptyTile());
  const { season } = seasonOfDay(1);
  state.weather = rollWeather(rng, season);
  state.forecast = rollWeather(rng, season);
  return state;
}

export function tileAt(state, col, row) {
  return state.tiles[row * MAX_COLS + col];
}

export function inBeds(state, col, row) {
  return col >= 0 && row >= 0 && col < state.cols && row < state.rows;
}

export function underGlass(state, col, row) {
  return !!state.upgrades.greenhouse && row < 2;
}

export function maxEnergy(state) {
  return 20 + (state.upgrades.energyPlus ? 8 : 0);
}

export function gardenLevel(state) {
  // Level thresholds on lifetime earnings; level 10 = Master Gardener.
  const marks = [0, 120, 300, 550, 900, 1400, 2100, 3000, 4200, 6000];
  let level = 1;
  for (let i = 0; i < marks.length; i++) if (state.lifetimeCoins >= marks[i]) level = i + 1;
  return level;
}

export function nextLevelAt(state) {
  const marks = [0, 120, 300, 550, 900, 1400, 2100, 3000, 4200, 6000];
  const lvl = gardenLevel(state);
  return lvl >= 10 ? null : marks[lvl];
}

export function saveGame(state) {
  try {
    const copy = { ...state, weather: state.weather?.id, forecast: state.forecast?.id };
    localStorage.setItem(SAVE_KEY, JSON.stringify(copy));
  } catch (e) { /* storage unavailable: play on without saving */ }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || state.version !== 1 || !Array.isArray(state.tiles)) return null;
    state.weather = WEATHERS[state.weather] || WEATHERS.sunny;
    state.forecast = WEATHERS[state.forecast] || WEATHERS.sunny;
    for (const id of CROP_IDS) {
      if (state.seeds[id] === undefined) state.seeds[id] = 0;
    }
    return state;
  } catch (e) {
    return null;
  }
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}

export function basketCount(state, cropId) {
  const lots = state.basket[cropId] || [];
  return lots.reduce((sum, lot) => sum + lot.qty, 0);
}

export function addToBasket(state, cropId, qty, quality) {
  if (!state.basket[cropId]) state.basket[cropId] = [];
  const lot = state.basket[cropId].find((l) => l.quality === quality);
  if (lot) lot.qty += qty;
  else state.basket[cropId].push({ qty, quality });
}

export function takeFromBasket(state, cropId, qty) {
  // Takes lowest quality first; returns how many were actually taken.
  const lots = (state.basket[cropId] || []).sort((a, b) => a.quality - b.quality);
  let need = qty;
  for (const lot of lots) {
    const take = Math.min(lot.qty, need);
    lot.qty -= take;
    need -= take;
    if (need === 0) break;
  }
  state.basket[cropId] = lots.filter((l) => l.qty > 0);
  return qty - need;
}

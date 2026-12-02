// scenes.js — staged gardens for screenshots: each scene builds a rich,
// deterministic state so the game's own renderer can show it at its best.

import { newGame, tileAt, addToBasket } from "./state.js";
import { rollPrices, refreshOrders, rollGoal } from "./economy.js";
import { makeRng, WEATHERS } from "./weather.js";
import { tileRect } from "./render.js";

function plant(state, col, row, cropId, growth, moisture = 65) {
  const tile = tileAt(state, col, row);
  tile.tilled = true;
  tile.moisture = moisture;
  tile.crop = { id: cropId, growth, careDays: 4, goodDays: 4, dryNights: 0 };
  tile.lastCrop = cropId;
  return tile;
}

function till(state, col, row, moisture = 40) {
  const tile = tileAt(state, col, row);
  tile.tilled = true;
  tile.moisture = moisture;
  return tile;
}

function base(day, weatherId, forecastId) {
  const state = newGame(777);
  state.day = day;
  state.weather = WEATHERS[weatherId];
  state.forecast = WEATHERS[forecastId];
  state.cols = 6;
  state.rows = 4;
  state.energy = 17;
  state.coins = 486;
  state.lifetimeCoins = 2130;
  state.upgrades = { copperCan: true, greenhouse: true, energyPlus: true };
  state.seeds = { carrot: 5, strawberry: 4, tomato: 3, sunflower: 2, corn: 3, pumpkin: 2, grape: 1, moonmelon: 1 };
  state.fertilizerPacks = 3;
  const rand = makeRng(4242);
  rollPrices(state, rand);
  refreshOrders(state, rand);
  rollGoal(state, rand);
  state.goal.progress = Math.floor(state.goal.target * 0.55);
  return state;
}

// Summer, day 4: every bed busy, crops at every stage, the gardener mid-pour.
export function sceneCover(view) {
  const state = base(11, "sunny", "rain");
  state.energy = 19;
  // Row 0 (greenhouse): grapes and moonmelon coming along.
  plant(state, 0, 0, "grape", 1);
  plant(state, 1, 0, "grape", 0.72);
  plant(state, 2, 0, "moonmelon", 0.55, 70);
  plant(state, 3, 0, "strawberry", 1);
  plant(state, 4, 0, "tomato", 0.8);
  plant(state, 5, 0, "strawberry", 0.4);
  // Row 1 (greenhouse): tomatoes and sunflowers.
  plant(state, 0, 1, "tomato", 1);
  plant(state, 1, 1, "sunflower", 1);
  plant(state, 2, 1, "sunflower", 0.68);
  plant(state, 3, 1, "tomato", 0.45);
  plant(state, 4, 1, "corn", 0.6);
  plant(state, 5, 1, "sunflower", 0.2);
  // Row 2: corn and carrots, one bed freshly seeded, one being watered.
  plant(state, 0, 2, "corn", 1);
  plant(state, 1, 2, "corn", 0.78);
  plant(state, 2, 2, "carrot", 1);
  const watered = plant(state, 3, 2, "carrot", 0.5, 88);
  watered.fertilizer = 2;
  plant(state, 4, 2, "carrot", 0.05);
  till(state, 5, 2, 30);
  // Row 3: pumpkins starting, strawberries, one aphid bed for drama.
  plant(state, 0, 3, "pumpkin", 0.35);
  plant(state, 1, 3, "strawberry", 1);
  const pest = plant(state, 2, 3, "tomato", 0.66);
  pest.pests = true;
  plant(state, 3, 3, "pumpkin", 0.12);
  till(state, 4, 3, 55);
  plant(state, 5, 3, "carrot", 0.85);

  addToBasket(state, "tomato", 4, 3);
  addToBasket(state, "strawberry", 6, 2);
  addToBasket(state, "carrot", 3, 3);

  view.tool = "water";
  view.selectedSeed = "tomato";
  view.cursor = { col: 3, row: 2 };
  view.waterAnim = 999;
  return state;
}

// Spring, day 2: the seed shop open over a young garden.
export function sceneShop(view) {
  const state = base(2, "cloudy", "sunny");
  state.cols = 4;
  state.rows = 3;
  state.coins = 132;
  state.lifetimeCoins = 210;
  state.upgrades = {};
  plant(state, 0, 0, "carrot", 0.4);
  plant(state, 1, 0, "carrot", 0.05);
  plant(state, 2, 0, "strawberry", 0.2);
  till(state, 3, 0);
  plant(state, 0, 1, "strawberry", 0.55);
  till(state, 1, 1);
  till(state, 2, 1);
  plant(state, 3, 1, "carrot", 0.8);
  till(state, 0, 2);
  plant(state, 1, 2, "tomato", 0.1);
  till(state, 2, 2);
  till(state, 3, 2);
  addToBasket(state, "carrot", 2, 2);
  view.tool = "seeds";
  view.selectedSeed = "strawberry";
  view.cursor = { col: 1, row: 1 };
  view.openShop = true;
  return state;
}

// Autumn, day 5: pumpkins ripe, harvest sparkles in the air.
export function sceneAutumn(view) {
  const state = base(19, "sunny", "cloudy");
  state.energy = 14;
  plant(state, 0, 0, "grape", 1);
  plant(state, 1, 0, "grape", 1);
  plant(state, 2, 0, "moonmelon", 1);
  plant(state, 3, 0, "grape", 0.7);
  plant(state, 4, 0, "moonmelon", 0.62);
  plant(state, 5, 0, "carrot", 1);
  plant(state, 0, 1, "pumpkin", 1);
  plant(state, 1, 1, "pumpkin", 1);
  plant(state, 2, 1, "pumpkin", 0.8);
  plant(state, 3, 1, "carrot", 0.45);
  plant(state, 4, 1, "grape", 0.9);
  plant(state, 5, 1, "pumpkin", 0.3);
  plant(state, 0, 2, "pumpkin", 1);
  plant(state, 1, 2, "carrot", 1);
  plant(state, 2, 2, "pumpkin", 0.55);
  plant(state, 3, 2, "strawberry", 0.35);
  till(state, 4, 2, 35);
  plant(state, 5, 2, "carrot", 0.15);
  plant(state, 0, 3, "carrot", 0.7);
  till(state, 1, 3, 50);
  plant(state, 2, 3, "pumpkin", 0.2);
  plant(state, 3, 3, "carrot", 0.05);
  till(state, 4, 3, 28);
  plant(state, 5, 3, "grape", 0.45);

  addToBasket(state, "pumpkin", 2, 3);
  addToBasket(state, "grape", 7, 3);
  addToBasket(state, "carrot", 5, 2);

  view.tool = "harvest";
  view.selectedSeed = "pumpkin";
  view.cursor = { col: 1, row: 1 };
  view.actAnim = 999;
  view.sceneFx = (particles, stateNow) => {
    const r = tileRect(stateNow, 1, 1);
    if (Math.random() < 0.25) particles.burst(r.x + r.w / 2, r.y + r.h / 2, "spark", 5);
    if (Math.random() < 0.12) particles.burst(r.x + r.w / 2, r.y + r.h / 2, "leaf", 4);
    if (Math.random() < 0.05) particles.note(r.x + r.w / 2, r.y + 10, "+44 🪙");
  };
  return state;
}

// Winter, day 3: snow outside, life carries on under glass.
export function sceneWinter(view) {
  const state = base(24, "snow", "sunny");
  state.energy = 21;
  plant(state, 0, 0, "tomato", 0.85);
  plant(state, 1, 0, "strawberry", 1);
  plant(state, 2, 0, "sunflower", 0.5);
  plant(state, 3, 0, "tomato", 0.35);
  plant(state, 4, 0, "moonmelon", 0.7);
  plant(state, 5, 0, "strawberry", 0.15);
  plant(state, 0, 1, "carrot", 1);
  plant(state, 1, 1, "grape", 0.6);
  plant(state, 2, 1, "tomato", 1);
  plant(state, 3, 1, "carrot", 0.3);
  plant(state, 4, 1, "strawberry", 0.75);
  plant(state, 5, 1, "sunflower", 0.2);
  // Hardy carrots brave the snow; the rest of the outdoor beds rest.
  plant(state, 0, 2, "carrot", 0.5, 40);
  plant(state, 2, 2, "carrot", 0.25, 38);
  plant(state, 4, 2, "carrot", 0.8, 42);
  till(state, 1, 2, 30);
  till(state, 3, 2, 30);
  till(state, 5, 2, 30);
  till(state, 0, 3, 30);
  plant(state, 2, 3, "carrot", 0.1, 35);
  till(state, 4, 3, 30);

  addToBasket(state, "carrot", 4, 2);
  addToBasket(state, "strawberry", 3, 3);

  view.tool = "water";
  view.selectedSeed = "carrot";
  view.cursor = { col: 2, row: 0 };
  view.waterAnim = 999;
  return state;
}

export const SCENES = {
  cover: sceneCover,
  shop: sceneShop,
  autumn: sceneAutumn,
  winter: sceneWinter,
};

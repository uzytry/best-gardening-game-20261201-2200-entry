// crops.js — every crop the garden can grow: how long it takes, what it
// loves, what it sells for, and how it looks at each stage of growth.

export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
export const SEASON_ICONS = ["🌱", "☀️", "🍂", "❄️"];

// growthDays: nights of good growing to reach maturity.
// regrow: after harvest the plant stays and fruits again (regrowDays nights).
// season: index of the favourite season (grows 1.5x, sells +25% in season;
//         grows 0.45x in the opposite season; winter outdoor growth is 0
//         unless hardy or under glass).
// thirst: moisture the crop drinks each night.
// seedPrice / sellPrice: base market prices in coins (the market drifts them).
// yield: [min, max] items per harvest. quality stars multiply the price.
// tall: storm-vulnerable. hue: palette key used by the renderer.
export const CROPS = {
  carrot: {
    id: "carrot", name: "Carrot", icon: "🥕", growthDays: 2, regrow: false,
    season: 0, thirst: 22, seedPrice: 4, sellPrice: 11, yield: [2, 3],
    tall: false, hardy: true, hue: "orange",
    blurb: "Fast, forgiving, and happy in cool soil.",
  },
  strawberry: {
    id: "strawberry", name: "Strawberry", icon: "🍓", growthDays: 3, regrow: true, regrowDays: 2,
    season: 0, thirst: 26, seedPrice: 9, sellPrice: 16, yield: [2, 4],
    tall: false, hardy: false, hue: "red",
    blurb: "Keeps fruiting after every pick.",
  },
  tomato: {
    id: "tomato", name: "Tomato", icon: "🍅", growthDays: 4, regrow: true, regrowDays: 2,
    season: 1, thirst: 34, seedPrice: 10, sellPrice: 19, yield: [2, 4],
    tall: true, hardy: false, hue: "red",
    blurb: "Sun-hungry vines that fruit again and again.",
  },
  sunflower: {
    id: "sunflower", name: "Sunflower", icon: "🌻", growthDays: 4, regrow: false,
    season: 1, thirst: 30, seedPrice: 12, sellPrice: 26, yield: [1, 2],
    tall: true, hardy: false, hue: "gold",
    blurb: "Tall gold heads; bees adore them.",
  },
  corn: {
    id: "corn", name: "Corn", icon: "🌽", growthDays: 5, regrow: false,
    season: 1, thirst: 38, seedPrice: 14, sellPrice: 30, yield: [2, 3],
    tall: true, hardy: false, hue: "gold",
    blurb: "Thirsty stalks, generous ears.",
  },
  pumpkin: {
    id: "pumpkin", name: "Pumpkin", icon: "🎃", growthDays: 6, regrow: false,
    season: 2, thirst: 32, seedPrice: 16, sellPrice: 44, yield: [1, 2],
    tall: false, hardy: true, hue: "orange",
    blurb: "Slow vines, enormous autumn payoff.",
  },
  grape: {
    id: "grape", name: "Grape", icon: "🍇", growthDays: 7, regrow: true, regrowDays: 3,
    season: 2, thirst: 28, seedPrice: 22, sellPrice: 38, yield: [3, 5],
    tall: true, hardy: true, hue: "purple",
    blurb: "A patient vine that pays for years.",
  },
  moonmelon: {
    id: "moonmelon", name: "Moonmelon", icon: "🍈", growthDays: 8, regrow: false,
    season: 2, thirst: 24, seedPrice: 30, sellPrice: 95, yield: [1, 1],
    tall: false, hardy: false, hue: "teal",
    blurb: "Rare night fruit; the market gasps.",
  },
};

export const CROP_IDS = Object.keys(CROPS);

// Growth stages shown to the player: 0 seed, 1 sprout, 2 growing, 3 budding, 4 ripe.
export function stageOf(crop) {
  if (!crop) return -1;
  if (crop.growth >= 1) return 4;
  if (crop.growth >= 0.66) return 3;
  if (crop.growth >= 0.33) return 2;
  if (crop.growth > 0.02) return 1;
  return 0;
}

export const STAGE_NAMES = ["Seed", "Sprout", "Growing", "Budding", "Ripe!"];

// How fast a crop grows tonight: season match, moisture, fertilizer, soil
// fatigue and pests all fold into one multiplier on its base rate.
export function growthRate(cropDef, tile, seasonIndex, underGlass) {
  let rate = 1 / cropDef.growthDays;
  const fav = cropDef.season;
  if (seasonIndex === fav) rate *= 1.5;
  else if (seasonIndex === (fav + 2) % 4) rate *= 0.45;
  if (seasonIndex === 3 && !underGlass && !cropDef.hardy) rate = 0;
  if (seasonIndex === 3 && underGlass) rate *= 0.9;
  if (tile.moisture < 18) rate *= 0.15;          // parched soil barely grows
  else if (tile.moisture < 45) rate *= 0.6;      // thirsty
  else if (tile.moisture > 92) rate *= 0.75;    // waterlogged
  if (tile.fertilizer > 0) rate *= 1.35;
  rate *= 1 - tile.fatigue * 0.09;               // tired soil, tired crops
  if (tile.pests) rate *= 0.4;
  return rate;
}

// Quality stars (1..3) from how consistently the crop was watered.
export function qualityOf(crop) {
  const care = crop.careDays > 0 ? crop.goodDays / crop.careDays : 0.5;
  if (care >= 0.8) return 3;
  if (care >= 0.5) return 2;
  return 1;
}

export const QUALITY_MULT = [0, 0.8, 1.0, 1.45];

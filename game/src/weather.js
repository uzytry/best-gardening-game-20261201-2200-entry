// weather.js — the turning year: seasons, daily weather, and the forecast
// the gardener plans around.

import { SEASONS } from "./crops.js";

export const DAYS_PER_SEASON = 7;
export const YEAR_DAYS = DAYS_PER_SEASON * 4;

export const WEATHERS = {
  sunny:  { id: "sunny",  name: "Sunny",  icon: "☀️", dry: 16, rain: 0,  storm: false },
  cloudy: { id: "cloudy", name: "Cloudy", icon: "⛅", dry: 10, rain: 0,  storm: false },
  rain:   { id: "rain",   name: "Rain",   icon: "🌧️", dry: 0,  rain: 55, storm: false },
  storm:  { id: "storm",  name: "Storm",  icon: "⛈️", dry: 0,  rain: 70, storm: true },
  drought:{ id: "drought",name: "Heatwave",icon: "🥵", dry: 34, rain: 0,  storm: false },
  snow:   { id: "snow",   name: "Snow",   icon: "🌨️", dry: 4,  rain: 12, storm: false },
};

// Weather odds per season — spring is showery, summer storms and bakes,
// autumn cools, winter snows.
const SEASON_ODDS = [
  { sunny: 34, cloudy: 26, rain: 32, storm: 8,  drought: 0,  snow: 0 },   // Spring
  { sunny: 44, cloudy: 16, rain: 14, storm: 12, drought: 14, snow: 0 },   // Summer
  { sunny: 30, cloudy: 30, rain: 28, storm: 8,  drought: 4,  snow: 0 },   // Autumn
  { sunny: 22, cloudy: 28, rain: 6,  storm: 4,  drought: 0,  snow: 40 },   // Winter
];

export function seasonOfDay(dayNumber) {
  const inYear = (dayNumber - 1) % YEAR_DAYS;
  const season = Math.floor(inYear / DAYS_PER_SEASON);
  return { season, dayInSeason: (inYear % DAYS_PER_SEASON) + 1, year: Math.floor((dayNumber - 1) / YEAR_DAYS) + 1 };
}

export function rollWeather(rand, seasonIndex) {
  const odds = SEASON_ODDS[seasonIndex];
  let total = 0;
  for (const id in odds) total += odds[id];
  let pick = rand() * total;
  for (const id in odds) {
    pick -= odds[id];
    if (pick <= 0) return WEATHERS[id];
  }
  return WEATHERS.sunny;
}

// A tiny deterministic PRNG so screenshot scenes and saves stay stable.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function seasonName(index) {
  return SEASONS[index];
}

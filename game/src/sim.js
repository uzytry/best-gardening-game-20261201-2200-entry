// sim.js — the overnight simulation. When the gardener ends the day, the
// night does its work: rain falls, soil dries or drinks, crops grow (or
// sulk), aphids wander in, prices drift, and a report is written.

import { CROPS, growthRate, stageOf } from "./crops.js";
import { seasonOfDay, rollWeather, makeRng } from "./weather.js";
import { rollPrices, refreshOrders, rollGoal } from "./economy.js";
import { tileAt, inBeds, underGlass, maxEnergy, MAX_COLS, MAX_ROWS } from "./state.js";

export function endDay(state) {
  const rand = makeRng(state.rngSeed + state.day * 7919);
  const before = seasonOfDay(state.day);
  const wx = state.weather;
  const report = {
    day: state.day, season: before.season, weather: wx,
    grew: 0, ripened: [], withered: [], pestTiles: [], stormHit: [],
    seasonChanged: false, newSeason: null, goalPaid: false, notes: [],
  };

  // Tonight's weather works on every bed.
  for (let row = 0; row < MAX_ROWS; row++) {
    for (let col = 0; col < MAX_COLS; col++) {
      if (!inBeds(state, col, row)) continue;
      const tile = tileAt(state, col, row);
      const glass = underGlass(state, col, row);

      if (!glass) {
        tile.moisture = clamp(tile.moisture + wx.rain - wx.dry, 0, 100);
      } else {
        tile.moisture = clamp(tile.moisture - 8, 0, 100); // glasshouse is sheltered
      }
      if (state.upgrades.sprinkler) tile.moisture = clamp(tile.moisture + 35, 0, 100);

      const crop = tile.crop;
      if (crop) {
        const def = CROPS[crop.id];
        crop.careDays += 1;
        const wellWatered = tile.moisture >= 45 && tile.moisture <= 95;
        if (wellWatered) crop.goodDays += 1;

        // Storms batter tall crops; a few lose growth, rarely the plant.
        if (wx.storm && def.tall && !glass) {
          if (rand() < 0.3) {
            crop.growth = Math.max(0, crop.growth - 0.25);
            report.stormHit.push(def.name);
          }
        }

        const wasStage = stageOf(crop);
        const rate = growthRate(def, tile, before.season, glass);
        crop.growth = Math.min(1, crop.growth + rate);
        if (rate > 0.01) report.grew += 1;
        if (stageOf(crop) > wasStage && crop.growth >= 1) report.ripened.push(def.name);

        // The crop drinks; bone-dry soil for too long withers it.
        tile.moisture = clamp(tile.moisture - def.thirst * 0.55, 0, 100);
        if (tile.moisture <= 2) {
          crop.dryNights = (crop.dryNights || 0) + 1;
          if (crop.dryNights >= 3) {
            report.withered.push(def.name);
            tile.crop = null;
            tile.fatigue = Math.min(4, tile.fatigue + 1);
          }
        } else {
          crop.dryNights = 0;
        }
      }

      // Aphids drift in on warm nights and spread to neighbours.
      if (tile.crop && !tile.pests && before.season !== 3) {
        const chance = tile.pests ? 0 : 0.035 + (before.season === 1 ? 0.02 : 0);
        if (rand() < chance) {
          tile.pests = true;
          report.pestTiles.push({ col, row });
        }
      }
      if (tile.fertilizer > 0) tile.fertilizer -= 1;
      tile.sparkle = 0;
    }
  }

  // Pest spread: an infested bed may seed its neighbours.
  const spreadFrom = [];
  for (let row = 0; row < MAX_ROWS; row++) {
    for (let col = 0; col < MAX_COLS; col++) {
      if (!inBeds(state, col, row)) continue;
      if (tileAt(state, col, row).pests) spreadFrom.push({ col, row });
    }
  }
  for (const { col, row } of spreadFrom) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dc, dr] of dirs) {
      const c = col + dc, r = row + dr;
      if (!inBeds(state, c, r)) continue;
      const t = tileAt(state, c, r);
      if (t.crop && !t.pests && rand() < 0.18) {
        t.pests = true;
        report.pestTiles.push({ col: c, row: r });
      }
    }
  }

  // The calendar turns.
  state.day += 1;
  const after = seasonOfDay(state.day);
  state.energy = maxEnergy(state);
  state.weather = state.forecast;
  state.forecast = rollWeather(rand, after.season);
  rollPrices(state, rand);

  for (const order of state.orders) order.daysLeft -= 1;
  refreshOrders(state, rand);

  if (after.season !== before.season) {
    report.seasonChanged = true;
    report.newSeason = after.season;
    if (state.goal && !state.goal.paid) {
      report.notes.push("Last season's goal slipped away unmet.");
    }
    rollGoal(state, rand);
  } else if (!state.goal) {
    rollGoal(state, rand);
  }

  if (report.withered.length) report.notes.push(`Withered from thirst: ${countNames(report.withered)}.`);
  if (report.stormHit.length) report.notes.push(`The storm battered: ${countNames(report.stormHit)}.`);
  if (report.pestTiles.length) report.notes.push(`Aphids moved into ${report.pestTiles.length} bed${report.pestTiles.length > 1 ? "s" : ""} — squish them with the Harvest hand.`);
  return report;
}

function countNames(names) {
  const counts = {};
  for (const n of names) counts[n] = (counts[n] || 0) + 1;
  return Object.entries(counts).map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)).join(", ");
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

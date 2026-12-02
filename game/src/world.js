// Verdant Acres — the garden, the days, the money. The world holds the
// state (plots, coins, seeds, seasons) and the rules that move it: plant,
// water, grow, harvest, pests, rain and the turning of the days.
import {
  CANVAS,
  CAN_CAPACITY,
  CROPS,
  DAY_SECONDS,
  DRY_GROWTH,
  GARDEN,
  MARKET_INCOME,
  PEST_CHANCE,
  PEST_FIRST_DAY,
  PLOT,
  RAIN_CHANCE,
  SEASON_DAYS,
  SEASONS,
  START_COINS,
  TOTAL_DAYS,
  WIN_COINS,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PLANTED = 1;
export const EVENT_WATERED = 2;
export const EVENT_HARVESTED = 4;
export const EVENT_PEST = 8;
export const EVENT_DAY = 16;
export const EVENT_SEASON = 32;
export const EVENT_OVER = 64;
export const EVENT_RAIN = 128;

const PLOT_COUNT = GARDEN.cols * GARDEN.rows;

// Growth stage of a plot: 0 seed, 1 sprout, 2 growing, 3 mature. A plot
// is harvestable once its growth reaches 1.
export function plotStage(plot) {
  if (plot.crop < 0) return -1;
  if (plot.growth >= 1) return 3;
  return Math.min(3, Math.floor(plot.growth * 4));
}

export function plotRect(index) {
  const col = index % GARDEN.cols;
  const row = Math.floor(index / GARDEN.cols);
  return {
    x: GARDEN.x + col * (PLOT.w + GARDEN.gap),
    y: GARDEN.y + row * (PLOT.h + GARDEN.gap),
    w: PLOT.w,
    h: PLOT.h,
  };
}

export function plotAt(x, y) {
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / SEASON_DAYS));
}

export function createWorld(random) {
  const state = {
    day: 1,
    dayTime: 0,
    coins: START_COINS,
    // Seeds on hand, one count per crop.
    seeds: [6, 3, 2, 1],
    // Harvests this season, one count per crop.
    harvest: [0, 0, 0, 0],
    plots: [],
    can: CAN_CAPACITY,
    tool: 0,
    gardener: { x: CANVAS.width / 2, y: 420, tx: CANVAS.width / 2, ty: 420 },
    pest: { plot: -1, active: false },
    rain: false,
    totalHarvest: 0,
    totalEarned: 0,
    won: false,
    over: false,
    overReason: '',
    message: '',
    messageTime: 0,
  };
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    state.plots.push({ crop: -1, growth: 0, moisture: 0.4 });
  }

  function season() {
    return SEASONS[seasonOf(state.day)];
  }

  function say(text) {
    state.message = text;
    state.messageTime = 3;
  }

  // Decide tomorrow's weather and pests, then roll the day over.
  function startDay() {
    state.dayTime = 0;
    state.can = CAN_CAPACITY;
    state.rain = random.chance(RAIN_CHANCE);
    if (state.rain) {
      for (const plot of state.plots) plot.moisture = 1;
    }
    state.pest.active = false;
    state.pest.plot = -1;
    if (state.day >= PEST_FIRST_DAY && random.chance(PEST_CHANCE)) {
      const planted = state.plots
        .map((p, i) => (p.crop >= 0 ? i : -1))
        .filter((i) => i >= 0);
      if (planted.length > 0) {
        state.pest.plot = random.pick(planted);
        state.pest.active = true;
      }
    }
  }

  function endDay() {
    let events = EVENT_DAY;
    // A pest left alone eats its crop.
    if (state.pest.active && state.pest.plot >= 0) {
      const plot = state.plots[state.pest.plot];
      plot.crop = -1;
      plot.growth = 0;
      events |= EVENT_PEST;
      say('A pest ate a crop overnight!');
    }
    state.pest.active = false;
    state.pest.plot = -1;
    const s = season();
    for (const plot of state.plots) {
      if (plot.crop < 0) continue;
      const crop = CROPS[plot.crop];
      const watered = plot.moisture >= 0.3;
      const rate = (1 / crop.daysToGrow) * s.growth * (watered ? 1 : DRY_GROWTH);
      plot.growth = Math.min(1, plot.growth + rate);
      // The soil keeps part of yesterday's water; summer dries it fastest.
      plot.moisture *= s.dry;
    }
    state.coins += MARKET_INCOME;
    const prevSeason = seasonOf(state.day);
    state.day += 1;
    if (seasonOf(state.day) !== prevSeason) events |= EVENT_SEASON;
    if (state.day > TOTAL_DAYS) {
      state.over = true;
      state.won = state.coins >= WIN_COINS;
      state.overReason = state.won
        ? `Harvest Festival! ${state.coins} coins — the target was ${WIN_COINS}.`
        : `The season ended at ${state.coins} coins — the target was ${WIN_COINS}.`;
      return events | EVENT_OVER;
    }
    startDay();
    if (state.rain) events |= EVENT_RAIN;
    return events;
  }

  function plant(plotIndex) {
    const plot = state.plots[plotIndex];
    const crop = state.tool;
    // Only a seed tool can plant; the watering can cannot.
    if (crop < 0 || crop > 3) return EVENT_NONE;
    if (plot.crop >= 0) return EVENT_NONE;
    if (state.seeds[crop] <= 0) {
      say(`${CROPS[crop].name} seeds are gone — buy more below.`);
      return EVENT_NONE;
    }
    state.seeds[crop] -= 1;
    plot.crop = crop;
    plot.growth = 0;
    plot.moisture = Math.max(plot.moisture, 0.4);
    say(`Planted ${CROPS[crop].name}.`);
    return EVENT_PLANTED;
  }

  function water(plotIndex) {
    const plot = state.plots[plotIndex];
    if (plot.crop < 0) return EVENT_NONE;
    if (state.can <= 0) {
      say('The can is empty — it refills each morning.');
      return EVENT_NONE;
    }
    state.can -= 1;
    plot.moisture = 1;
    return EVENT_WATERED;
  }

  function harvest(plotIndex) {
    const plot = state.plots[plotIndex];
    if (plot.crop < 0 || plot.growth < 1) return EVENT_NONE;
    const crop = CROPS[plot.crop];
    state.coins += crop.sellPrice;
    state.totalEarned += crop.sellPrice;
    state.harvest[plot.crop] += 1;
    state.totalHarvest += 1;
    plot.crop = -1;
    plot.growth = 0;
    plot.moisture = 0.4;
    say(`Harvested ${crop.name} for ${crop.sellPrice} coins!`);
    return EVENT_HARVESTED;
  }

  // One interaction on a plot: shoo a pest, harvest, water, or plant —
  // whichever the plot needs and the selected tool allows.
  function interact(plotIndex) {
    if (plotIndex < 0) return EVENT_NONE;
    const plot = state.plots[plotIndex];
    if (state.pest.active && state.pest.plot === plotIndex) {
      state.pest.active = false;
      state.pest.plot = -1;
      say('Shooed the pest away!');
      return EVENT_PEST;
    }
    if (plot.crop >= 0 && plot.growth >= 1) return harvest(plotIndex);
    if (state.tool === 4) return water(plotIndex);
    if (plot.crop < 0) return plant(plotIndex);
    // A planted, thirsty plot with a seed selected: water it instead.
    if (plot.moisture < 0.7) return water(plotIndex);
    return EVENT_NONE;
  }

  // Buy one seed of a crop with coins; returns true when it worked.
  function buySeed(cropIndex) {
    const crop = CROPS[cropIndex];
    if (state.coins < crop.seedCost) return false;
    state.coins -= crop.seedCost;
    state.seeds[cropIndex] += 1;
    say(`Bought a ${crop.name} seed for ${crop.seedCost} coins.`);
    return true;
  }

  return {
    state,
    season,
    // Advance the clock by dt seconds; returns the events that happened.
    step(dt) {
      if (state.over) return EVENT_NONE;
      state.dayTime += dt;
      if (state.messageTime > 0) state.messageTime -= dt;
      if (state.dayTime >= DAY_SECONDS) return endDay();
      return EVENT_NONE;
    },
    // End the day now (the Sleep action).
    sleep() {
      if (state.over) return EVENT_NONE;
      return endDay();
    },
    interact,
    plant,
    water,
    harvest,
    buySeed,
    // Move the gardener toward a point, up to speed px/s.
    moveGardener(x, y, dt) {
      const g = state.gardener;
      g.tx = x;
      g.ty = y;
      const dx = g.tx - g.x;
      const dy = g.ty - g.y;
      const dist = Math.hypot(dx, dy);
      const speed = 420;
      if (dist < 2) return;
      const stepLen = Math.min(dist, speed * dt);
      g.x += (dx / dist) * stepLen;
      g.y += (dy / dist) * stepLen;
    },
    reset() {
      state.day = 1;
      state.dayTime = 0;
      state.coins = START_COINS;
      state.seeds = [6, 3, 2, 1];
      state.harvest = [0, 0, 0, 0];
      for (const plot of state.plots) {
        plot.crop = -1;
        plot.growth = 0;
        plot.moisture = 0.4;
      }
      state.can = CAN_CAPACITY;
      state.tool = 0;
      state.gardener.x = CANVAS.width / 2;
      state.gardener.y = 420;
      state.gardener.tx = state.gardener.x;
      state.gardener.ty = state.gardener.y;
      state.pest.active = false;
      state.pest.plot = -1;
      state.rain = false;
      state.totalHarvest = 0;
      state.totalEarned = 0;
      state.won = false;
      state.over = false;
      state.overReason = '';
      state.message = '';
      state.messageTime = 0;
      startDay();
    },
  };
}

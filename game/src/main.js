// Verdant Acres — the frame loop. Wires input to the world, the world to
// the renderer, and the sounds to the events. Also hosts the staged
// screenshots (?shot=) and the built-in self-test (?selftest=1).
import { BEST_KEY, CANVAS, CROPS, DAY_SECONDS, TOTAL_DAYS, WIN_COINS } from './config.js';
import { createRandom } from './random.js';
import { createInput, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SLEEP } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, plotAt, plotRect, EVENT_DAY, EVENT_HARVESTED, EVENT_OVER, EVENT_PEST, EVENT_PLANTED, EVENT_RAIN, EVENT_SEASON, EVENT_WATERED } from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { makeShotWorld, stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const random = createRandom(Number(params.get('seed') || Date.now() % 2147483647));

let world = createWorld(random);
let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
} catch {
  best = 0;
}
let hoverPlot = -1;
let last = performance.now();
let t = 0;

// UI hit areas in the bottom bar. These numbers must match render.js
// drawBottomBar: four seed slots, the can slot, the Sleep button.
const SEED_SLOTS = [0, 1, 2, 3].map((i) => ({ x: 20 + i * 150, y: 670, w: 140, h: 42, crop: i }));
const CAN_SLOT = { x: 630, y: 670, w: 120, h: 42 };
const SLEEP_BUTTON = { x: 1030, y: 670, w: 110, h: 42 };

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

function handleEvents(events) {
  if (!events) return;
  if (events & EVENT_PLANTED) audio.plant();
  if (events & EVENT_WATERED) audio.water();
  if (events & EVENT_HARVESTED) {
    audio.harvest();
    audio.coin();
  }
  if (events & EVENT_PEST) audio.pest();
  if (events & EVENT_DAY) audio.day();
  if (events & EVENT_SEASON) audio.day();
  if (events & EVENT_RAIN) audio.rain();
  if (events & EVENT_OVER) {
    audio.stopPad();
    screen = SCREEN_OVER;
    const coins = world.state.coins;
    if (coins > best) {
      best = coins;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // Storage may be unavailable; the score still shows.
      }
    }
  }
}

function clickAt(x, y) {
  // Bottom-bar buttons first.
  for (const slot of SEED_SLOTS) {
    if (inside(slot, x, y)) {
      if (world.state.tool === slot.crop) {
        if (!world.buySeed(slot.crop)) audio.error();
      } else {
        world.state.tool = slot.crop;
      }
      return;
    }
  }
  if (inside(CAN_SLOT, x, y)) {
    world.state.tool = 4;
    return;
  }
  if (inside(SLEEP_BUTTON, x, y)) {
    handleEvents(world.sleep());
    return;
  }
  // A bed: tend it, and walk the gardener over.
  const plot = plotAt(x, y);
  if (plot >= 0) {
    handleEvents(world.interact(plot));
    const r = plotRect(plot);
    world.state.gardener.tx = r.x + r.w / 2;
    world.state.gardener.ty = r.y + r.h / 2 + 10;
    return;
  }
  // Open ground: just walk there.
  world.state.gardener.tx = x;
  world.state.gardener.ty = y;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;
  const actions = input.takeActions();
  const toolKey = input.takeToolKey();
  const clicked = input.takeClick();
  const mv = input.move();
  hoverPlot = plotAt(input.mouse.x, input.mouse.y);

  if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
  if (actions & ACTION_RESTART) {
    world.reset();
    screen = SCREEN_PLAY;
    audio.stopPad();
  }

  if (screen === SCREEN_TITLE) {
    if (actions & ACTION_CONFIRM || clicked) {
      audio.unlock();
      audio.stopPad();
      screen = SCREEN_PLAY;
    }
  } else if (screen === SCREEN_PLAY) {
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
    } else {
      if (toolKey >= 0 && toolKey < 5) world.state.tool = toolKey;
      if (actions & ACTION_SLEEP) handleEvents(world.sleep());
      if (actions & ACTION_CONFIRM) {
        const plot = plotAt(world.state.gardener.x, world.state.gardener.y);
        if (plot >= 0) handleEvents(world.interact(plot));
      }
      if (clicked) clickAt(input.mouse.x, input.mouse.y);
      // Walk: keys drive the gardener directly; otherwise ease toward
      // the last clicked spot.
      const g = world.state.gardener;
      if (mv.x !== 0 || mv.y !== 0) {
        const len = Math.hypot(mv.x, mv.y) || 1;
        g.x += (mv.x / len) * 420 * dt;
        g.y += (mv.y / len) * 420 * dt;
        g.x = Math.max(30, Math.min(CANVAS.width - 30, g.x));
        g.y = Math.max(110, Math.min(630, g.y));
        g.tx = g.x;
        g.ty = g.y;
      } else {
        world.moveGardener(g.tx, g.ty, dt);
      }
      handleEvents(world.step(dt));
      if (world.state.over) screen = SCREEN_OVER;
    }
  } else if (screen === SCREEN_PAUSED) {
    if (actions & ACTION_PAUSE) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_OVER) {
    if (actions & ACTION_CONFIRM) {
      world.reset();
      screen = SCREEN_PLAY;
    }
  }

  renderer.draw(world.state, screen, best, t, hoverPlot);
  if (!shotName && !selftest) requestAnimationFrame(frame);
}

// --- Self-test: the game checks its own rules and reports. ---
function runSelfTest() {
  const checks = [];
  function check(name, fn) {
    try {
      const ok = fn();
      checks.push({ name, ok: !!ok });
    } catch (err) {
      checks.push({ name, ok: false, error: String(err) });
    }
  }
  const w = createWorld(createRandom(1234));
  const s = w.state;
  check('fresh world: day 1, 60 coins, 32 empty beds', () => {
    return s.day === 1 && s.coins === 60 && s.plots.length === 32 && s.plots.every((p) => p.crop < 0);
  });
  check('plant: seed consumed, crop in the ground', () => {
    s.tool = 0;
    const before = s.seeds[0];
    const ev = w.plant(0);
    return ev !== 0 && s.seeds[0] === before - 1 && s.plots[0].crop === 0 && s.plots[0].growth === 0;
  });
  check('water: soil soaked, can drained by one', () => {
    s.tool = 4;
    const before = s.can;
    const ev = w.water(0);
    return ev !== 0 && s.plots[0].moisture === 1 && s.can === before - 1;
  });
  check('growth: a watered sproutleaf grows half a day in spring', () => {
    w.sleep();
    return s.plots[0].growth >= 0.49 && s.plots[0].growth <= 0.51;
  });
  check('harvest: ripe crop pays and clears the bed', () => {
    s.plots[0].growth = 1;
    const coins = s.coins;
    const ev = w.harvest(0);
    return ev !== 0 && s.coins === coins + CROPS[0].sellPrice && s.harvest[0] === 1 && s.plots[0].crop < 0;
  });
  check('buy seed: coins fall, seed count rises', () => {
    const coins = s.coins;
    const seeds = s.seeds[1];
    const ok = w.buySeed(1);
    return ok && s.coins === coins - CROPS[1].seedCost && s.seeds[1] === seeds + 1;
  });
  check('pest: click shooes it off the bed', () => {
    s.pest.active = true;
    s.pest.plot = 5;
    s.plots[5].crop = 1;
    s.plots[5].growth = 0.5;
    const ev = w.interact(5);
    return ev !== 0 && !s.pest.active && s.plots[5].crop === 1;
  });
  check('pest: left alone it eats the crop overnight', () => {
    s.pest.active = true;
    s.pest.plot = 5;
    w.sleep();
    return s.plots[5].crop < 0 && !s.pest.active;
  });
  check('season: day 8 is summer, growth is faster', () => {
    s.day = 8;
    return s.day === 8 && w.season().name === 'Summer' && w.season().growth === 1.25;
  });
  check('can empty: watering does nothing', () => {
    s.can = 0;
    s.plots[7].crop = 0;
    s.plots[7].growth = 0.2;
    const before = s.plots[7].moisture;
    const ev = w.water(7);
    return ev === 0 && s.plots[7].moisture === before;
  });
  check('can selected: planting does nothing', () => {
    s.tool = 4;
    const ev = w.plant(10);
    return ev === 0 && s.plots[10].crop < 0;
  });
  check('no seed: planting does nothing', () => {
    s.tool = 0;
    s.seeds[0] = 0;
    const ev = w.plant(9);
    return ev === 0 && s.plots[9].crop < 0;
  });
  check('win: 300 coins at day 28 ends in a festival', () => {
    const w2 = createWorld(createRandom(99));
    w2.state.coins = WIN_COINS;
    w2.state.day = TOTAL_DAYS;
    w2.sleep();
    return w2.state.over && w2.state.won;
  });
  check('lose: under 300 coins at day 28 ends the season', () => {
    const w2 = createWorld(createRandom(99));
    w2.state.coins = 100;
    w2.state.day = TOTAL_DAYS;
    w2.sleep();
    return w2.state.over && !w2.state.won;
  });
  check('day length: 60 seconds of daylight', () => DAY_SECONDS === 60);
  const passed = checks.filter((c) => c.ok).length;
  const result = { passed, failed: checks.length - passed, total: checks.length, checks };
  window.__selftest = result;
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = `SELFTEST ${passed}/${checks.length} PASS\n` + checks.map((c) => `${c.ok ? 'PASS' : 'FAIL'} ${c.name}`).join('\n');
  document.body.appendChild(pre);
  document.title = `SELFTEST ${passed}/${checks.length}`;
  renderer.draw(w.state, SCREEN_PLAY, 0, 0, -1);
  return result;
}

if (selftest) {
  runSelfTest();
} else if (shotName) {
  // Stage the shot with a fixed seed, draw one frame, and stop. The
  // driver screenshots the canvas and reads window.__verdant.
  world = makeShotWorld(20261202);
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  renderer.draw(world.state, screen, best, 1.2, -1);
} else {
  audio.startPad();
  requestAnimationFrame(frame);
}
// Live handle for the driver and the play-test: getters, so the screen
// and best score are always the current values, not a stale snapshot.
window.__verdant = {
  get state() {
    return world.state;
  },
  get screen() {
    return screen;
  },
  get best() {
    return best;
  },
};

// Staged scenes for the screenshots. Each one plays the real rules
// forward with a simple autopilot (plant, water, harvest, sleep), so the
// frame is a genuine render of the game, not a mock-up. The seed is fixed,
// so the same shot is the same frame every time.
import { CROPS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';

export function makeShotWorld(seed) {
  return createWorld(createRandom(seed));
}

// One day of honest play: harvest what is ripe, plant the empty beds in
// a rotating mix of crops (buying seed when the purse allows), water
// everything, then sleep. Returns the events of the day.
function autopilotDay(world, harvestFirst = true) {
  const s = world.state;
  if (harvestFirst) {
    for (let i = 0; i < s.plots.length; i += 1) {
      const p = s.plots[i];
      if (p.crop >= 0 && p.growth >= 1) world.harvest(i);
    }
  }
  const mix = [0, 1, 2, 3];
  let k = 0;
  for (let i = 0; i < s.plots.length; i += 1) {
    const p = s.plots[i];
    if (p.crop < 0) {
      const crop = mix[k % 4];
      k += 1;
      while (s.seeds[crop] <= 0 && s.coins >= CROPS[crop].seedCost) world.buySeed(crop);
      if (s.seeds[crop] > 0) {
        s.tool = crop;
        world.plant(i);
      }
    }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const p = s.plots[i];
    if (p.crop >= 0 && p.moisture < 0.9) {
      s.tool = 4;
      world.water(i);
    }
  }
  return world.sleep();
}

export function stageShot(name, world) {
  switch (name) {
    case 'title': {
      // A garden in full leaf behind the title card.
      for (let d = 0; d < 6; d += 1) autopilotDay(world);
      return { screen: 'title', best: 265 };
    }
    case 'play': {
      // Nine days in: beds at every stage, the can in hand, the season
      // calendar running, seeds and harvests on the bar. The last day
      // skips the harvest so ripe crops stay on screen. A few seeds are
      // bought (not planted) so the seed shop shows stock.
      for (let d = 0; d < 8; d += 1) autopilotDay(world);
      autopilotDay(world, false);
      world.buySeed(0);
      world.buySeed(0);
      world.buySeed(0);
      world.buySeed(1);
      world.buySeed(1);
      world.buySeed(2);
      world.step(30);
      return { screen: 'play', best: 0 };
    }
    case 'harvest': {
      // Twelve days in, two days without harvesting: a garden full of
      // ripe crops. Pick a few by hand so the coins are mid-flight, and
      // buy a few seeds so the seed shop shows stock.
      for (let d = 0; d < 10; d += 1) autopilotDay(world);
      autopilotDay(world, false);
      autopilotDay(world, false);
      world.buySeed(0);
      world.buySeed(0);
      world.buySeed(1);
      const s = world.state;
      let picked = 0;
      for (let i = 0; i < s.plots.length && picked < 3; i += 1) {
        const p = s.plots[i];
        if (p.crop >= 0 && p.growth >= 1) {
          world.harvest(i);
          picked += 1;
        }
      }
      // The gardener stands by the next ripe bed, can in hand.
      for (let i = 0; i < s.plots.length; i += 1) {
        const p = s.plots[i];
        if (p.crop >= 0 && p.growth >= 1) {
          s.gardener.x = 640;
          s.gardener.y = 300;
          break;
        }
      }
      world.step(20);
      return { screen: 'play', best: 0 };
    }
    case 'over': {
      // The whole season, played out: the final screen.
      for (let d = 0; d < 28; d += 1) autopilotDay(world);
      return { screen: 'over', best: world.state.coins };
    }
    default:
      return { screen: 'play', best: 0 };
  }
}

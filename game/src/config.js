// Verdant Acres — tuning constants. One place for every number the game
// balances on, so a balance change is a one-line edit, not a hunt.
export const CANVAS = { width: 1280, height: 720 };

// The day runs on a clock: DAY_SECONDS of daylight, then night falls and
// the crops grow. The player may also end the day early (N / Sleep).
export const DAY_SECONDS = 60;
export const SEASON_DAYS = 7;
export const TOTAL_DAYS = 28;
export const START_COINS = 60;
export const MARKET_INCOME = 8;

// The garden: 8 columns by 4 rows of plots, drawn inside the garden rect.
export const GARDEN = { x: 24, y: 96, cols: 8, rows: 4, gap: 10 };
export const PLOT = { w: 148, h: 128 };

// The watering can: how much it holds, and what one watering costs.
// It refills to full every morning.
export const CAN_CAPACITY = 20;
export const WIN_COINS = 1000;
export const WATER_PER_WATERING = 1;

// A crop that is not watered still creeps forward, just slowly.
export const DRY_GROWTH = 0.25;
// Summer dries the soil faster than the other seasons.
export const SUMMER_DRY = 0.45;

// Crops: four kinds, each with its own schedule, price and payoff. The
// choice that matters is what to plant now against what the season
// rewards: fast and cheap, or slow and rich.
export const CROPS = [
  {
    id: 'sproutleaf',
    name: 'Sproutleaf',
    seedCost: 5,
    sellPrice: 12,
    daysToGrow: 2,
    color: '#7ed957',
    leaf: '#4da33a',
    desc: 'Fast lettuce. Ready in 2 days.',
  },
  {
    id: 'sunberry',
    name: 'Sunberry',
    seedCost: 10,
    sellPrice: 28,
    daysToGrow: 3,
    color: '#ff5d5d',
    leaf: '#2f9e44',
    desc: 'Sweet tomato. Ready in 3 days.',
  },
  {
    id: 'starroot',
    name: 'Starroot',
    seedCost: 12,
    sellPrice: 35,
    daysToGrow: 4,
    color: '#ff9f1c',
    leaf: '#3d8b37',
    desc: 'Crisp carrot. Ready in 4 days.',
  },
  {
    id: 'moonmelon',
    name: 'Moonmelon',
    seedCost: 20,
    sellPrice: 60,
    daysToGrow: 5,
    color: '#9b7ede',
    leaf: '#2b7a3d',
    desc: 'Big melon. Ready in 5 days, worth the wait.',
  },
];

// Seasons: each multiplies growth and sets the mood of the garden. Winter
// is hard on everything; summer is fast but thirsty.
export const SEASONS = [
  { name: 'Spring', growth: 1.0, dry: 0.6, sky: '#bfe8ff', grass: '#8fce6e' },
  { name: 'Summer', growth: 1.25, dry: 0.45, sky: '#ffe9a8', grass: '#7cc24f' },
  { name: 'Autumn', growth: 0.75, dry: 0.6, sky: '#ffd9a0', grass: '#c9a24b' },
  { name: 'Winter', growth: 0.5, dry: 0.7, sky: '#dde8f5', grass: '#a8b8a0' },
];

// Rain waters every bed for free; some days bring it, most do not.
export const RAIN_CHANCE = 0.25;
// From day 3 on, a pest may show up on a planted bed each morning.
export const PEST_CHANCE = 0.3;
export const PEST_FIRST_DAY = 3;

// Tools the player picks: four seeds and the watering can.
export const TOOLS = ['seed0', 'seed1', 'seed2', 'seed3', 'can'];
export const BEST_KEY = 'verdant-acres-best';

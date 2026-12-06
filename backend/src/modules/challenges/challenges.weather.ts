import type { DailyWeatherSnapshot } from '../../infrastructure/weather/weather.types';
import type { ChallengePlan } from './challenges.types';

const DAILY_CHALLENGE_COUNT = 5;

function hash(value: string): number {
  let result = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16_777_619);
  }
  return result >>> 0;
}

function rainy(weather: DailyWeatherSnapshot): boolean {
  const code = weather.weatherCode;
  return (
    (weather.precipitationProbabilityMax ?? 0) >= 50 ||
    (code !== null && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95))
  );
}

function snowy(weather: DailyWeatherSnapshot): boolean {
  const code = weather.weatherCode;
  return code !== null && ((code >= 71 && code <= 77) || code === 85 || code === 86);
}

function hot(weather: DailyWeatherSnapshot): boolean {
  return (weather.temperatureMaxC ?? -Infinity) >= 28;
}

function cold(weather: DailyWeatherSnapshot): boolean {
  return (weather.temperatureMaxC ?? Infinity) <= 5;
}

function windy(weather: DailyWeatherSnapshot): boolean {
  return (weather.windSpeedMaxKmh ?? 0) >= 30;
}

function sunny(weather: DailyWeatherSnapshot): boolean {
  return (weather.weatherCode ?? 3) <= 1 && (weather.precipitationProbabilityMax ?? 0) < 30;
}

function highUv(weather: DailyWeatherSnapshot): boolean {
  return (weather.uvIndexMax ?? 0) >= 6;
}

export function summarizeWeather(weather: DailyWeatherSnapshot): string {
  const parts: string[] = [];

  if (weather.temperatureMaxC !== null) {
    parts.push(`${Math.round(weather.temperatureMaxC)}°C high`);
  }
  if (weather.precipitationProbabilityMax !== null) {
    parts.push(`${Math.round(weather.precipitationProbabilityMax)}% rain chance`);
  }
  if (weather.windSpeedMaxKmh !== null && weather.windSpeedMaxKmh >= 20) {
    parts.push(`${Math.round(weather.windSpeedMaxKmh)} km/h wind`);
  }

  return parts.length > 0 ? parts.join(', ') : 'Today’s weather is unavailable';
}

const GENERAL_POOL: ChallengePlan[] = [
  {
    title: 'Use a reusable bag for every errand',
    description: 'Keep one bag by the door or in your pack so a single trip needs no plastic.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Eat one plant-based meal',
    description: 'Build a meal around beans, grains, or vegetables instead of meat.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'climate-action',
  },
  {
    title: 'Turn off unused lights and devices',
    description: 'Walk through your space and switch off anything that is not in use.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Collect and recycle one item',
    description: 'Pick up one piece of recyclable waste and put it in the right bin.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Check a tap for leaks',
    description: 'Inspect one tap or pipe and report or repair a drip you find.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Learn one local recycling rule',
    description: 'Look up what your area accepts and share the rule with someone.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Share an environmental story',
    description: 'Send one useful climate or nature story to a friend who would act on it.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
];

const RAIN_POOL: ChallengePlan[] = [
  {
    title: 'Do a 10-minute indoor declutter',
    description: 'Clear one drawer or shelf and set aside items to reuse, donate, or recycle.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Mend one item instead of replacing it',
    description: 'Sew a seam, glue a handle, or tighten a loose part on something you already own.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Plan a low-waste meal',
    description: 'Cook from what you already have and keep the leftovers for tomorrow.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Unplug idle electronics for an hour',
    description: 'Switch off chargers and standby devices while you work or rest.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Read one local environmental story',
    description: 'Spend a few minutes learning about an issue near you and one action it suggests.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
];

const HOT_POOL: ChallengePlan[] = [
  {
    title: 'Shade a sunny window',
    description: 'Close a curtain or blind during the hottest hours to cut cooling demand.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Drink from a reusable bottle all day',
    description: 'Stay hydrated without buying a single-use bottle.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Water a plant in the early morning',
    description: 'Water before the heat peaks so less moisture evaporates.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'biodiversity',
  },
  {
    title: 'Skip one car trip',
    description: 'Walk, cycle, or combine the errand with public transport instead.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'climate-action',
  },
];

const COLD_POOL: ChallengePlan[] = [
  {
    title: 'Seal one drafty window or door',
    description: 'Check for a draft and add a seal, towel, or weather strip.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'climate-action',
  },
  {
    title: 'Wear a layer instead of turning up the heat',
    description: 'Add a sweater or blanket for an hour and keep the thermostat steady.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Mend one warm garment',
    description: 'Repair a button, seam, or patch on a jacket, sock, or blanket.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Take a short walk and notice winter wildlife',
    description: 'Look for birds, tracks, or evergreen plants on a ten-minute walk.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'biodiversity',
  },
];

const WINDY_POOL: ChallengePlan[] = [
  {
    title: 'Secure loose outdoor items',
    description: 'Bring in or tie down anything that could blow away or become litter.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Air-dry laundry indoors',
    description: 'Use a rack instead of a dryer while the wind makes outdoor drying unreliable.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Inspect a tree or plant for storm damage',
    description: 'Check one nearby plant for broken branches or loose supports.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'biodiversity',
  },
];

const SUNNY_POOL: ChallengePlan[] = [
  {
    title: 'Take a 20-minute walk outside',
    description: 'Leave the phone in your pocket and spend twenty minutes outdoors.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Pick up litter on your street',
    description: 'Take a bag and gloves and collect one small patch of litter.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'climate-action',
  },
  {
    title: 'Tend or plant a native plant',
    description: 'Water, weed, or plant something that supports local pollinators.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'biodiversity',
  },
  {
    title: 'Use natural light today',
    description: 'Open the curtains and keep electric lights off while the sun is up.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
];

const HIGH_UV_POOL: ChallengePlan[] = [
  {
    title: 'Protect yourself from midday sun',
    description: 'Use shade, a hat, and sunscreen, and move outdoor work earlier or later.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Shade a young plant or garden bed',
    description: 'Give a seedling or bed some cover during the strongest UV hours.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'biodiversity',
  },
];

function dedupe(plans: ChallengePlan[]): ChallengePlan[] {
  const byTitle = new Map<string, ChallengePlan>();
  for (const plan of plans) {
    if (!byTitle.has(plan.title)) {
      byTitle.set(plan.title, plan);
    }
  }
  return [...byTitle.values()];
}

/**
 * Builds a deterministic five-challenge selection from the day's weather.
 * The first challenge always carries the forecast context; the remaining
 * four are ranked by a date+title hash so the same day is stable.
 */
export function buildWeatherChallenges(
  weather: DailyWeatherSnapshot,
  date: string,
): ChallengePlan[] {
  const context: ChallengePlan = {
    title: 'Plan around today’s weather',
    description: `${summarizeWeather(weather)}. Choose one outdoor task for the best window and one indoor task for later.`,
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  };

  const conditionPool: ChallengePlan[] = [];

  if (rainy(weather)) {
    conditionPool.push(...RAIN_POOL);
  }
  if (snowy(weather)) {
    conditionPool.push(...COLD_POOL);
  }
  if (hot(weather)) {
    conditionPool.push(...HOT_POOL);
  }
  if (cold(weather)) {
    conditionPool.push(...COLD_POOL);
  }
  if (windy(weather)) {
    conditionPool.push(...WINDY_POOL);
  }
  if (sunny(weather)) {
    conditionPool.push(...SUNNY_POOL);
  }
  if (highUv(weather)) {
    conditionPool.push(...HIGH_UV_POOL);
  }

  const candidates = dedupe([...conditionPool, ...GENERAL_POOL])
    .filter((plan) => plan.title !== context.title)
    .sort((left, right) => {
      const difference = hash(`${date}:${left.title}`) - hash(`${date}:${right.title}`);
      return difference !== 0 ? difference : left.title.localeCompare(right.title);
    })
    .slice(0, DAILY_CHALLENGE_COUNT - 1);

  return [context, ...candidates];
}

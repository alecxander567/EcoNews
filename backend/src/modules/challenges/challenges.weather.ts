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
    title: 'Bring a reusable bag to the palengke',
    description:
      'Keep a bayong or tote in your bag so a market or sari-sari store run needs no plastic.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Segregate one day of household waste',
    description:
      'Separate plastics, paper, and food scraps, and check what your barangay collects.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Cook a vegetable-based Filipino meal',
    description:
      'Use kangkong, talong, malunggay, or squash from the palengke for one meat-free meal.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'climate-action',
  },
  {
    title: 'Turn off unused fans, lights, and aircon',
    description: 'Walk through your home and switch off appliances that nobody is using.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Walk or take public transport for one errand',
    description:
      'For a short trip, leave the car behind and walk, bike, or ride a jeepney or tricycle.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'climate-action',
  },
  {
    title: 'Air-dry your laundry',
    description: 'Hang clothes under the sun or by a fan instead of running a dryer.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Water plants with rice-washing water',
    description: 'Reuse the water from rinsing rice on your plants instead of pouring it out.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Unplug idle chargers and appliances',
    description:
      'Cut standby power by unplugging chargers, TVs, and rice cookers that are not in use.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Mend one item instead of replacing it',
    description: 'Sew a torn bag or shirt, or fix a slipper with what you already have at home.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Pick up ten pieces of litter near your home',
    description: 'Bring a bag and gloves, and clean a small patch of your street or school path.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Learn your barangay’s waste collection schedule',
    description:
      'Ask or look up when recyclables and food waste are collected, then tell your household.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Share one local environmental story',
    description: 'Send a useful story about your city or province to a friend who would act on it.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
];

const RAIN_POOL: ChallengePlan[] = [
  {
    title: 'Harvest rainwater in a bucket',
    description: 'Catch rain from the gutter and use it later on plants or for cleaning the floor.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Check your household emergency kit',
    description: 'Prepare water, a flashlight, batteries, and your documents in a waterproof bag.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Unplug electronics during a thunderstorm',
    description:
      'Switch off and unplug devices while lightning is nearby to protect them and save power.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Clear leaves from a clogged gutter',
    description:
      'With gloves, remove leaves or plastic from a visible drain so rainwater can flow.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
    categorySlug: 'waste-reduction',
  },
  {
    title: 'Plan a low-waste meal from what you have',
    description: 'Cook from ingredients already at home and keep the leftovers for tomorrow.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Read one local environmental story',
    description:
      'Spend a few minutes learning about an issue in your area and one action it suggests.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
];

const HOT_POOL: ChallengePlan[] = [
  {
    title: 'Shade a sunny window at midday',
    description: 'Close a curtain or blind during the hottest hours to reduce aircon use.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Drink from a reusable tumbler all day',
    description: 'Stay hydrated without buying a single-use plastic bottle.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
  },
  {
    title: 'Water plants in the early morning or evening',
    description: 'Water when the sun is weak so less moisture evaporates.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'biodiversity',
  },
  {
    title: 'Set aircon to 25°C and use a fan',
    description: 'Each degree higher saves energy while a fan keeps the room comfortable.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Wear a hat and carry an umbrella',
    description: 'Protect yourself from the heat index without turning to more aircon.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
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
    title: 'Secure loose items outside',
    description:
      'Bring in or tie down anything that could blow away during strong wind or a typhoon.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Air-dry laundry indoors',
    description: 'Use a rack instead of a dryer while wind makes outdoor drying unreliable.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'climate-action',
  },
  {
    title: 'Inspect a plant for storm damage',
    description: 'Check one nearby plant for broken branches or loose supports.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'biodiversity',
  },
  {
    title: 'Check on a neighbor or family member',
    description:
      'Send a message or knock to make sure someone nearby is safe and has what they need.',
    difficulty: 'EASY',
    pointsReward: 10,
    categorySlug: 'sustainable-living',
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
    categorySlug: 'waste-reduction',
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

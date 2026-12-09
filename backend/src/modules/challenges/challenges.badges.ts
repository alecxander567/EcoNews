/**
 * Point badge catalog.
 *
 * Every badge is earned once by reaching a total-point threshold. Thresholds
 * grow steeply, so later badges take many completed challenges. The catalog is
 * the single source of truth: the seed script and the award rule both use it,
 * and the rows are upserted by name so edits apply without a migration.
 */

export interface BadgeDefinition {
  name: string;
  description: string;
  criteriaType: 'TOTAL_POINTS';
  criteriaValue: number;
}

function pointsBadge(name: string, points: number): BadgeDefinition {
  return {
    name,
    description: `Earn ${points.toLocaleString('en-US')} points from daily challenges.`,
    criteriaType: 'TOTAL_POINTS',
    criteriaValue: points,
  };
}

export const POINT_BADGE_CATALOG: BadgeDefinition[] = [
  pointsBadge('Sprout Starter', 100),
  pointsBadge('Green Beginner', 150),
  pointsBadge('Fresh Leaf', 230),
  pointsBadge('Compost Cadet', 320),
  pointsBadge('Rain Collector', 430),
  pointsBadge('Reusable Rookie', 560),
  pointsBadge('Bike Commuter', 710),
  pointsBadge('Solar Scout', 880),
  pointsBadge('Tree Planter', 1080),
  pointsBadge('Waste Warrior', 1310),
  pointsBadge('Carbon Cutter', 1570),
  pointsBadge('Eco Explorer', 1860),
  pointsBadge('Water Guardian', 2190),
  pointsBadge('Plastic Fighter', 2560),
  pointsBadge('Soil Steward', 2970),
  pointsBadge('Pollinator Pal', 3430),
  pointsBadge('Habitat Helper', 3940),
  pointsBadge('Climate Champion', 4510),
  pointsBadge('Recycling Ranger', 5140),
  pointsBadge('Energy Saver', 5830),
  pointsBadge('Forest Friend', 6590),
  pointsBadge('Ocean Ally', 7420),
  pointsBadge('Zero Waste Hero', 8330),
  pointsBadge('Green Commuter', 9320),
  pointsBadge('Sustainable Scholar', 10400),
  pointsBadge('Community Grower', 11570),
  pointsBadge('Eco Educator', 12840),
  pointsBadge('Earth Advocate', 14210),
  pointsBadge('Renewables Pro', 15690),
  pointsBadge('Biodiversity Boss', 17290),
  pointsBadge('Carbon Neutral', 19020),
  pointsBadge('Wildlife Warden', 20880),
  pointsBadge('Eco Innovator', 22900),
  pointsBadge('Planet Protector', 25090),
  pointsBadge('Green Architect', 27460),
  pointsBadge('Climate Leader', 30030),
  pointsBadge('Nature Guardian', 32810),
  pointsBadge('Ocean Defender', 35840),
  pointsBadge('Zero Emission', 39130),
  pointsBadge('Earth Steward', 42710),
  pointsBadge('Sustainability Sage', 46590),
  pointsBadge('Eco Legend', 50820),
  pointsBadge('Biome Master', 55400),
  pointsBadge('Carbon Negative', 60350),
  pointsBadge('Climate Visionary', 65730),
  pointsBadge('Planet Guardian', 71570),
  pointsBadge('Green Titan', 77890),
  pointsBadge('Earth Champion', 84790),
  pointsBadge('Eco Immortal', 92270),
  pointsBadge('Planet Legend', 100400),
  pointsBadge('Terra Master', 109230),
  pointsBadge('World Saver', 118840),
];

/** Badges a user with this point total qualifies for, in catalog order. */
export function badgesEarnedAt(totalPoints: number): BadgeDefinition[] {
  return POINT_BADGE_CATALOG.filter((badge) => badge.criteriaValue <= totalPoints);
}

/** The next badge the user has not reached yet, or null at the top tier. */
export function nextBadgeFor(totalPoints: number): BadgeDefinition | null {
  return POINT_BADGE_CATALOG.find((badge) => badge.criteriaValue > totalPoints) ?? null;
}

/** 0..100 progress towards a badge threshold, derived from the point total. */
export function badgeProgressPercent(totalPoints: number, criteriaValue: number): number {
  if (criteriaValue <= 0) {
    return 100;
  }
  const percent = Math.floor((totalPoints / criteriaValue) * 100);
  return Math.min(100, Math.max(0, percent));
}
